// Modo demonstração (NEXT_PUBLIC_DEMO=true): mostra a faixa de aviso, preenche o
// login de demonstração e impede que o sistema contate pessoas reais. Nenhum
// e-mail é enviado e os links de WhatsApp abrem sem destinatário.

export const MODO_DEMO = process.env.NEXT_PUBLIC_DEMO === 'true';

export const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL || 'demo@hgsodonto.com.br';
export const DEMO_SENHA = process.env.NEXT_PUBLIC_DEMO_SENHA || '';

/** Link do WhatsApp. Na demo, sem número: abre só a mensagem para escolher o contato. */
export function urlWhatsApp(numero: string, mensagem = ''): string {
  const destino = MODO_DEMO ? '' : numero;
  return `https://wa.me/${destino}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`;
}
