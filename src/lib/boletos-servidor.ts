import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { usuarioDaEquipe } from '@/lib/equipe';
import {
  CARENCIA_DIAS,
  MAX_SEGUNDAS_VIAS,
  PRAZO_SEGUNDA_VIA,
  corpoPagamentoBoleto,
  descricaoSegundaVia,
  hojeSaoPaulo,
  podeEmitir,
  somarDias,
  valorSegundaVia,
  type Pagador,
} from '@/lib/boletos';
import { urlBase } from '@/lib/publico';

// Boletos da conta do Mercado Pago de UMA clínica (BOLETO_CLINICA_ID). O token é
// separado do das assinaturas, para dar para testar sem mexer na cobrança dos planos.
const API = 'https://api.mercadopago.com/v1/payments';

export function configBoleto(): { token: string; clinicaId: string } | null {
  const token = process.env.MERCADOPAGO_BOLETO_TOKEN?.trim();
  const clinicaId = process.env.BOLETO_CLINICA_ID?.trim();
  return token && clinicaId ? { token, clinicaId } : null;
}

/** Só a equipe da clínica configurada usa os boletos. */
export async function acessoBoleto(supabase: SupabaseClient, request: Request) {
  const acesso = await usuarioDaEquipe(supabase, request);
  if ('erro' in acesso) return acesso;
  const config = configBoleto();
  if (!config) return { erro: 'boleto não configurado', status: 404 as const };
  const { data: membro } = await supabase.rpc('is_membro', {
    _user_id: acesso.user.id,
    _clinica_id: config.clinicaId,
  });
  if (!membro) return { erro: 'boleto não disponível para esta clínica', status: 404 as const };
  return { config };
}

export interface PagamentoMP {
  id: number;
  status: string;
  status_detail?: string;
  external_reference?: string;
  transaction_amount?: number;
  date_approved?: string | null;
  transaction_details?: { external_resource_url?: string; digitable_line?: string };
  barcode?: { content?: string };
}

export async function buscarPagamento(token: string, id: string): Promise<PagamentoMP | null> {
  if (!/^\d+$/.test(id)) return null;
  const r = await fetch(`${API}/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  return r.ok ? ((await r.json()) as PagamentoMP) : null;
}

export async function cancelarPagamento(token: string, id: string): Promise<boolean> {
  const r = await fetch(`${API}/${id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'cancelled' }),
  });
  return r.ok;
}

/**
 * Emite no Mercado Pago um boleto 'agendado'. Reserva a linha antes (status
 * 'emitindo') para dois pedidos ao mesmo tempo não gerarem dois boletos.
 */
export async function emitirBoleto(supabase: SupabaseClient, token: string, id: string): Promise<{ erro?: string }> {
  const { data: b } = await supabase
    .from('paciente_boletos')
    .update({ status: 'emitindo', erro: null })
    .eq('id', id)
    .eq('status', 'agendado')
    .select('*')
    .maybeSingle();
  if (!b) return { erro: 'boleto não está aguardando emissão' };

  const falhar = async (erro: string) => {
    await supabase.from('paciente_boletos').update({ status: 'agendado', erro }).eq('id', id);
    return { erro };
  };
  if (!podeEmitir(b.vencimento, hojeSaoPaulo())) {
    return falhar('Vencimento fora do prazo de emissão (1 a 29 dias à frente).');
  }

  const base = urlBase();
  try {
    const r = await fetch(API, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        // Mesma chave numa nova tentativa: o Mercado Pago não duplica o boleto.
        'X-Idempotency-Key': b.id,
      },
      body: JSON.stringify(
        corpoPagamentoBoleto({
          id: b.id,
          valor: Number(b.valor),
          vencimento: b.vencimento,
          descricao: b.descricao,
          pagador: b.pagador as Pagador,
          urlNotificacao: base.startsWith('https://') ? `${base}/api/webhook/mercadopago/boleto` : undefined,
        })
      ),
    });
    const corpo = (await r.json().catch(() => null)) as (PagamentoMP & { message?: string }) | null;
    if (!r.ok || !corpo?.id) {
      console.error('boleto: Mercado Pago recusou', r.status, corpo?.message);
      return falhar(`Mercado Pago recusou: ${corpo?.message ?? `erro ${r.status}`}`);
    }
    const { error } = await supabase
      .from('paciente_boletos')
      .update({
        status: 'pendente',
        mp_payment_id: String(corpo.id),
        link: corpo.transaction_details?.external_resource_url ?? null,
        linha_digitavel: corpo.transaction_details?.digitable_line ?? corpo.barcode?.content ?? null,
      })
      .eq('id', id);
    if (error) {
      console.error('boleto: emitido mas não gravado', corpo.id, error);
      return falhar('Boleto emitido, mas não foi gravado. Tente emitir de novo.');
    }
    return {};
  } catch (error) {
    console.error('boleto: falha ao falar com o Mercado Pago', error);
    return falhar('Sem resposta do Mercado Pago. Tente de novo.');
  }
}

/** Cron diário: emite os boletos agendados que já entraram no prazo. */
export async function emitirBoletosAgendados(supabase: SupabaseClient) {
  const config = configBoleto();
  if (!config) return { emitidos: 0, falhas: 0 };
  const { data, error } = await supabase
    .from('paciente_boletos')
    .select('id, vencimento')
    .eq('clinica_id', config.clinicaId)
    .eq('status', 'agendado');
  if (error) throw error;
  const hoje = hojeSaoPaulo();
  let emitidos = 0;
  let falhas = 0;
  for (const b of (data ?? []).filter((x) => podeEmitir(x.vencimento, hoje))) {
    if ((await emitirBoleto(supabase, config.token, b.id)).erro) falhas++;
    else emitidos++;
  }
  return { emitidos, falhas };
}

/**
 * Cron diário: troca boleto atrasado por uma 2ª via com multa e juros. O original
 * precisa estar encerrado no Mercado Pago antes, para ninguém pagar os dois.
 */
export async function substituirVencidos(supabase: SupabaseClient) {
  const config = configBoleto();
  if (!config) return { substituidos: 0, falhas: 0 };
  const hoje = hojeSaoPaulo();
  const { data, error } = await supabase
    .from('paciente_boletos')
    .select('*')
    .eq('clinica_id', config.clinicaId)
    .eq('status', 'pendente')
    .lt('segunda_via', MAX_SEGUNDAS_VIAS)
    .lte('vencimento', somarDias(hoje, -CARENCIA_DIAS));
  if (error) throw error;

  const mudar = (id: string, campos: Record<string, unknown>) =>
    supabase.from('paciente_boletos').update(campos).eq('id', id);
  let substituidos = 0;
  let falhas = 0;

  for (const b of data ?? []) {
    try {
      const pagamento = b.mp_payment_id ? await buscarPagamento(config.token, b.mp_payment_id) : null;
      if (!pagamento) {
        falhas++;
        continue;
      }
      const expirado = pagamento.status === 'cancelled' && pagamento.status_detail === 'expired';
      if (!expirado && pagamento.status !== 'pending') {
        // Pago ou cancelado por fora: só registra. Em análise: não mexe.
        await aplicarStatusPagamento(supabase, pagamento);
        continue;
      }

      // Reserva o original ('emitindo' é ignorado pelo aviso de cancelamento do Mercado Pago).
      const { data: reservado } = await mudar(b.id, { status: 'emitindo' }).eq('status', 'pendente').select('id').maybeSingle();
      if (!reservado) continue;

      const valorOriginal = Number(b.valor_original ?? b.valor);
      const vencimentoOriginal: string = b.vencimento_original ?? b.vencimento;
      const vencimento = somarDias(hoje, PRAZO_SEGUNDA_VIA);
      const { data: nova, error: erroNova } = await supabase
        .from('paciente_boletos')
        .insert({
          clinica_id: b.clinica_id,
          paciente_id: b.paciente_id,
          grupo_id: b.grupo_id,
          parcela: b.parcela,
          total_parcelas: b.total_parcelas,
          valor: valorSegundaVia(valorOriginal, vencimentoOriginal, vencimento),
          vencimento,
          descricao: descricaoSegundaVia(b.descricao),
          pagador: b.pagador,
          status: 'emitindo',
          segunda_via: b.segunda_via + 1,
          valor_original: valorOriginal,
          vencimento_original: vencimentoOriginal,
          substitui_id: b.id,
        })
        .select('id')
        .single();

      if (erroNova || !nova || (!expirado && !(await cancelarPagamento(config.token, b.mp_payment_id)))) {
        console.error('boleto: 2ª via não gerada', b.id, erroNova);
        if (nova) await supabase.from('paciente_boletos').delete().eq('id', nova.id);
        await mudar(b.id, { status: 'pendente' });
        falhas++;
        continue;
      }

      await mudar(b.id, { status: 'cancelado', erro: 'Substituído por 2ª via com multa e juros.' });
      await mudar(nova.id, { status: 'agendado' });
      // Se a emissão falhar, fica 'agendado' e o cron de emissão tenta de novo.
      if ((await emitirBoleto(supabase, config.token, nova.id)).erro) falhas++;
      substituidos++;
    } catch (erro) {
      console.error('boleto: erro na 2ª via', b.id, erro);
      falhas++;
    }
  }
  return { substituidos, falhas };
}

/** Aplica no sistema o status que o Mercado Pago informa (pago ou cancelado). */
export async function aplicarStatusPagamento(supabase: SupabaseClient, pagamento: PagamentoMP): Promise<void> {
  const mpId = String(pagamento.id);
  if (pagamento.status === 'cancelled') {
    // Vencido não é cancelado: fica pendente para o cron gerar a 2ª via.
    if (pagamento.status_detail === 'expired') return;
    const { error } = await supabase
      .from('paciente_boletos')
      .update({ status: 'cancelado' })
      .eq('mp_payment_id', mpId)
      .eq('status', 'pendente');
    if (error) throw error;
    return;
  }
  if (pagamento.status !== 'approved') return;

  const pagoEm = hojeSaoPaulo(pagamento.date_approved ? new Date(pagamento.date_approved) : new Date());
  // Só quem consegue mudar para 'pago' lança o pagamento: notificação repetida não duplica.
  const { data: b, error } = await supabase
    .from('paciente_boletos')
    .update({ status: 'pago', pago_em: pagoEm })
    .eq('mp_payment_id', mpId)
    .neq('status', 'pago')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!b) return;

  const { error: erroPagamento } = await supabase.from('paciente_pagamentos').insert({
    clinica_id: b.clinica_id,
    paciente_id: b.paciente_id,
    data_pagamento: pagoEm,
    valor: b.valor,
    forma_pagamento: 'Boleto / Carnê',
    parcelas: 1,
    observacao: `Boleto ${b.parcela}/${b.total_parcelas} — ${b.descricao}`,
  });
  if (erroPagamento) {
    // Desfaz para a próxima notificação do Mercado Pago tentar outra vez.
    await supabase.from('paciente_boletos').update({ status: 'pendente', pago_em: null }).eq('id', b.id);
    throw erroPagamento;
  }
}
