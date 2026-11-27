import { Resend } from 'resend';
import { MODO_DEMO } from '@/lib/demo';

type Mensagem = Parameters<Resend['emails']['send']>[0];
type Opcoes = Parameters<Resend['emails']['send']>[1];

/**
 * Envia um e-mail pelo Resend. No modo demonstração nada sai do servidor:
 * o envio é simulado e o sistema segue como se tivesse enviado.
 */
export async function enviarEmail(mensagem: Mensagem, opcoes?: Opcoes): Promise<{ error: { message: string } | null }> {
  if (MODO_DEMO) {
    console.info('[demo] e-mail não enviado:', mensagem.subject);
    return { error: null };
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send(mensagem, opcoes);
  return { error };
}
