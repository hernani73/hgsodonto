import { NextResponse } from 'next/server';
import { supabaseServidor } from '@/lib/supabase-servidor';
import { MAX_PARCELAS, dataValida, hojeSaoPaulo, lerPagador, parcelar, podeEmitir } from '@/lib/boletos';
import { acessoBoleto, emitirBoleto } from '@/lib/boletos-servidor';
import { TOKEN_UUID } from '@/lib/publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET ?pacienteId=: boletos do paciente e dados para preencher o formulário.
export async function GET(request: Request) {
  const supabase = supabaseServidor();
  if (!supabase) return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });
  const acesso = await acessoBoleto(supabase, request);
  if ('erro' in acesso) return NextResponse.json({ erro: acesso.erro }, { status: acesso.status });

  const pacienteId = new URL(request.url).searchParams.get('pacienteId') ?? '';
  if (!TOKEN_UUID.test(pacienteId)) return NextResponse.json({ erro: 'pacienteId inválido' }, { status: 400 });
  const { data: paciente } = await supabase
    .from('pacientes')
    .select('nome, cpf, email, telefone')
    .eq('id', pacienteId)
    .eq('clinica_id', acesso.config.clinicaId)
    .maybeSingle();
  if (!paciente) return NextResponse.json({ erro: 'paciente não encontrado' }, { status: 404 });

  const { data, error } = await supabase
    .from('paciente_boletos')
    .select('id, grupo_id, parcela, total_parcelas, valor, vencimento, status, link, linha_digitavel, erro, segunda_via, email_enviado_em, pagador, criado_em')
    .eq('paciente_id', pacienteId)
    .eq('clinica_id', acesso.config.clinicaId)
    .order('vencimento');
  if (error) {
    console.error('boletos: erro ao listar', error);
    return NextResponse.json({ erro: 'Não foi possível ler os boletos (a migration 20261209 foi rodada?)' }, { status: 500 });
  }

  // O endereço não existe separado no cadastro: reaproveita o do último boleto.
  const ultimo = [...data].sort((a, b) => b.criado_em.localeCompare(a.criado_em))[0];
  return NextResponse.json({
    boletos: data.map((b) => ({ ...b, pagador: undefined })),
    contato: { nome: paciente.nome ?? '', telefone: paciente.telefone ?? '' },
    pagador: ultimo?.pagador ?? { nome: paciente.nome ?? '', cpf: paciente.cpf ?? '', email: paciente.email ?? '' },
  });
}

// POST: cria as parcelas e emite as que já estão no prazo.
export async function POST(request: Request) {
  const supabase = supabaseServidor();
  if (!supabase) return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });
  const acesso = await acessoBoleto(supabase, request);
  if ('erro' in acesso) return NextResponse.json({ erro: acesso.erro }, { status: acesso.status });
  const { token, clinicaId } = acesso.config;

  const corpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!corpo) return NextResponse.json({ erro: 'JSON inválido' }, { status: 400 });
  const invalido = (erro: string) => NextResponse.json({ erro }, { status: 400 });

  const { pacienteId, grupoId } = corpo;
  if (typeof pacienteId !== 'string' || !TOKEN_UUID.test(pacienteId)) return invalido('pacienteId inválido');
  if (typeof grupoId !== 'string' || !TOKEN_UUID.test(grupoId)) return invalido('grupoId inválido');
  const total = Number(corpo.valor);
  const parcelas = Number(corpo.parcelas);
  const vencimento = String(corpo.vencimento ?? '');
  const descricao = String(corpo.descricao ?? '').trim().slice(0, 200) || 'Tratamento odontológico';
  if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > MAX_PARCELAS) return invalido('Parcelas inválidas.');
  if (!Number.isFinite(total) || total <= 0 || total > 1_000_000 || Math.round(total * 100) < parcelas) {
    return invalido('Valor inválido.');
  }
  if (!dataValida(vencimento) || !podeEmitir(vencimento, hojeSaoPaulo())) {
    return invalido('O primeiro vencimento precisa ser de 1 a 29 dias à frente.');
  }
  const lido = lerPagador(corpo.pagador);
  if ('erro' in lido) return invalido(lido.erro);

  const { data: paciente } = await supabase
    .from('pacientes')
    .select('id')
    .eq('id', pacienteId)
    .eq('clinica_id', clinicaId)
    .maybeSingle();
  if (!paciente) return NextResponse.json({ erro: 'paciente não encontrado' }, { status: 404 });

  // Pedido repetido (duplo clique, reenvio) não cria tudo outra vez.
  const { count } = await supabase
    .from('paciente_boletos')
    .select('id', { count: 'exact', head: true })
    .eq('grupo_id', grupoId);
  if (count) return NextResponse.json({ erro: 'Estes boletos já foram criados.' }, { status: 409 });

  const { data: criados, error } = await supabase
    .from('paciente_boletos')
    .insert(
      parcelar(total, parcelas, vencimento).map((p) => ({
        ...p,
        clinica_id: clinicaId,
        paciente_id: pacienteId,
        grupo_id: grupoId,
        total_parcelas: parcelas,
        descricao,
        pagador: lido.pagador,
      }))
    )
    .select('id, vencimento');
  if (error || !criados) {
    console.error('boletos: erro ao criar', error);
    return NextResponse.json({ erro: 'Não foi possível gravar os boletos.' }, { status: 500 });
  }

  const hoje = hojeSaoPaulo();
  const erros: string[] = [];
  for (const b of criados.filter((x) => podeEmitir(x.vencimento, hoje))) {
    const r = await emitirBoleto(supabase, token, b.id);
    if (r.erro) erros.push(r.erro);
  }
  return NextResponse.json({ criados: criados.length, erro: erros[0] });
}
