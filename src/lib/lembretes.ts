import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { mensagemLembrete } from '@/lib/agenda';
import { NOME_CLINICA, linkConfirmacao } from '@/lib/publico';
import { normalizarRemetente } from '@/lib/remetente';
import { enviarEmail as enviarEmailResend } from '@/lib/enviar-email';

export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Remetente dos e-mails ao paciente. Precisa ser de um domínio verificado no Resend. */
export function remetentePaciente(): string {
  return normalizarRemetente(
    process.env.PACIENTE_EMAIL_REMETENTE || process.env.AGENDA_EMAIL_REMETENTE,
    `${NOME_CLINICA} <onboarding@resend.dev>`
  );
}

/**
 * Motivo legível de uma falha de envio, para mostrar à equipe (as rotas que usam
 * isto exigem login da equipe). Não inclui a chave, só o remetente e o erro.
 */
export function explicarErroEmail(error: unknown): string {
  if (!process.env.RESEND_API_KEY) {
    return 'RESEND_API_KEY não está configurada neste projeto da Vercel';
  }
  const msg = error instanceof Error ? error.message : String(error);
  // Valor bruto da variável, com caracteres invisíveis à mostra (quebra de linha, espaço especial...).
  const bruto = JSON.stringify(process.env.PACIENTE_EMAIL_REMETENTE ?? process.env.AGENDA_EMAIL_REMETENTE ?? null);
  return `Falha ao enviar e-mail (remetente "${remetentePaciente()}", valor cadastrado ${bruto}): ${msg}`;
}

interface AgendamentoLembrete {
  id: string;
  data: string;
  hora_inicio: string;
  paciente_nome: string;
  prestador: string;
  unidade: string;
  status: string;
  procedimento: string;
  confirmacao_token: string;
  pacientes: { email: string | null } | { email: string | null }[] | null;
}

const CAMPOS = 'id, data, hora_inicio, paciente_nome, prestador, unidade, status, procedimento, confirmacao_token, pacientes ( email )';

function emailDoPaciente(ag: AgendamentoLembrete): string | null {
  const p = Array.isArray(ag.pacientes) ? ag.pacientes[0] : ag.pacientes;
  const email = p?.email?.trim();
  return email && email.includes('@') ? email : null;
}

async function enviarEmail(supabase: SupabaseClient, ag: AgendamentoLembrete, email: string) {
  const link = linkConfirmacao(ag.confirmacao_token);
  const texto = mensagemLembrete(ag);
  const html = `
    <div style="font-family: Arial, sans-serif; font-size: 14px; color: #333; line-height: 1.6; max-width: 520px;">
      <p style="font-size: 16px; font-weight: bold; color: #4048d8; margin: 0 0 12px;">${escaparHtml(NOME_CLINICA)}</p>
      <p>${escaparHtml(texto)}</p>
      <p style="margin: 24px 0;">
        <a href="${link}" style="background: #4048d8; color: #fff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: bold;">
          Confirmar ou desmarcar
        </a>
      </p>
      <p style="font-size: 12px; color: #777;">Se o botão não abrir, copie este endereço no navegador:<br/>${link}</p>
    </div>`;

  const { error } = await enviarEmailResend({
    from: remetentePaciente(),
    to: email,
    subject: `Lembrete de consulta - ${NOME_CLINICA}`,
    html,
    text: `${texto}\n\nConfirme ou desmarque: ${link}`,
  });
  if (error) throw new Error(error.message);

  await supabase
    .from('agendamentos')
    .update({ lembrete_enviado_em: new Date().toISOString(), lembrete_canal: 'EMAIL' })
    .eq('id', ag.id);
}

/** Envia o lembrete de um agendamento (botão "E-mail" da agenda). */
export async function enviarLembreteDoAgendamento(
  supabase: SupabaseClient,
  agendamentoId: string
): Promise<{ erro?: string; status?: number }> {
  const { data, error } = await supabase.from('agendamentos').select(CAMPOS).eq('id', agendamentoId).single();
  if (error || !data) return { erro: 'agendamento não encontrado', status: 404 };
  const ag = data as unknown as AgendamentoLembrete;
  const email = emailDoPaciente(ag);
  if (!email) return { erro: 'paciente sem e-mail cadastrado', status: 400 };
  await enviarEmail(supabase, ag, email);
  return {};
}

/**
 * Lembretes automáticos (cron): consultas do dia informado ainda não confirmadas,
 * sem lembrete enviado e com e-mail do paciente. Retorna quantos foram enviados.
 */
export async function enviarLembretesDoDia(
  supabase: SupabaseClient,
  dataISO: string
): Promise<{ enviados: number; semEmail: number; falhas: number }> {
  const { data, error } = await supabase
    .from('agendamentos')
    .select(CAMPOS)
    .eq('data', dataISO)
    .eq('status', 'AGENDADO')
    .is('lembrete_enviado_em', null);
  if (error) throw error;

  let enviados = 0;
  let semEmail = 0;
  let falhas = 0;
  for (const ag of (data ?? []) as unknown as AgendamentoLembrete[]) {
    if (ag.procedimento?.startsWith('COMPROMISSO')) continue;
    const email = emailDoPaciente(ag);
    if (!email) {
      semEmail++;
      continue;
    }
    try {
      await enviarEmail(supabase, ag, email);
      enviados++;
    } catch (e) {
      console.error('Falha no lembrete do agendamento', ag.id, e);
      falhas++;
    }
  }
  return { enviados, semEmail, falhas };
}
