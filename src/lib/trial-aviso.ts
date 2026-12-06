import { enviarEmail } from '@/lib/enviar-email';
import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { urlBase } from '@/lib/publico';
import { remetenteDoSistema } from '@/lib/remetente';
import { escaparHtml, remetentePaciente } from '@/lib/lembretes';

// Avisa quando faltam até esses dias (ou o trial já venceu) e ainda não avisamos.
const DIAS_AVISO = 3;

interface ClinicaTrial {
  id: string;
  nome: string;
  trial_ends_at: string;
}

async function emailDoAdmin(supabase: SupabaseClient, clinicaId: string): Promise<string | null> {
  const { data } = await supabase
    .from('clinica_usuarios')
    .select('user_id')
    .eq('clinica_id', clinicaId)
    .eq('papel', 'admin')
    .eq('ativo', true)
    .order('criado_em')
    .limit(1)
    .maybeSingle();
  if (!data) return null;

  const { data: usuario, error } = await supabase.auth.admin.getUserById(data.user_id);
  if (error || !usuario?.user?.email) return null;
  return usuario.user.email;
}

async function enviarAviso(clinica: ClinicaTrial, email: string): Promise<void> {
  const link = `${urlBase()}/assinatura`;
  const dias = Math.ceil((new Date(clinica.trial_ends_at).getTime() - Date.now()) / 86_400_000);
  const texto =
    dias > 0
      ? `Faltam ${dias} ${dias === 1 ? 'dia' : 'dias'} do seu período de teste gratuito no SorriGo.`
      : 'Seu período de teste gratuito no SorriGo terminou.';

  const html = `
    <div style="font-family: Arial, sans-serif; font-size: 14px; color: #333; line-height: 1.6; max-width: 520px;">
      <p style="font-size: 16px; font-weight: bold; color: #4048d8; margin: 0 0 12px;">SorriGo</p>
      <p>Olá! ${escaparHtml(texto)} Para continuar usando o gerenciador da ${escaparHtml(clinica.nome)} sem interrupção, assine um dos planos.</p>
      <p style="margin: 24px 0;">
        <a href="${link}" style="background: #4048d8; color: #fff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: bold;">
          Assinar agora
        </a>
      </p>
      <p style="font-size: 12px; color: #777;">Se o botão não abrir, copie este endereço no navegador:<br/>${link}</p>
    </div>`;

  const assunto = dias > 0 ? `Seu teste grátis termina em ${dias} ${dias === 1 ? 'dia' : 'dias'}` : 'Seu teste grátis terminou';
  const { error } = await enviarEmail({
    from: remetenteDoSistema(remetentePaciente()),
    to: email,
    subject: assunto,
    html,
    text: `${texto}\n\nAssine agora: ${link}`,
  });
  if (error) throw new Error(error.message);
}

/**
 * Avisa por e-mail o admin de cada clínica em trial cujo prazo está acabando
 * (ou já acabou), uma única vez por clínica (marca trial_aviso_enviado_em).
 * Chamado pelo cron diário (/api/trial-aviso).
 */
export async function avisarTrialsVencendo(
  supabase: SupabaseClient
): Promise<{ avisados: number; semEmail: number; falhas: number }> {
  const limite = new Date(Date.now() + DIAS_AVISO * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from('clinicas')
    .select('id, nome, trial_ends_at')
    .eq('status', 'trial')
    .is('trial_aviso_enviado_em', null)
    .not('trial_ends_at', 'is', null)
    .lte('trial_ends_at', limite);
  if (error) throw error;

  let avisados = 0;
  let semEmail = 0;
  let falhas = 0;
  for (const clinica of (data ?? []) as ClinicaTrial[]) {
    const email = await emailDoAdmin(supabase, clinica.id);
    if (!email) {
      semEmail++;
      continue;
    }
    try {
      await enviarAviso(clinica, email);
      await supabase.from('clinicas').update({ trial_aviso_enviado_em: new Date().toISOString() }).eq('id', clinica.id);
      avisados++;
    } catch (e) {
      console.error('Falha ao avisar trial vencendo', clinica.id, e);
      falhas++;
    }
  }
  return { avisados, semEmail, falhas };
}
