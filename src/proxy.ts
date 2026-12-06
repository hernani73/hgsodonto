import { NextResponse, type NextRequest } from 'next/server';

// Na demonstração pública, cadastro de clínica, assinatura, cobranças e backup
// ficam desligados: ninguém cria conta, paga ou baixa dados.
export function proxy(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_DEMO !== 'true') return NextResponse.next();

  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ erro: 'Indisponível na demonstração.' }, { status: 403 });
  }
  return NextResponse.redirect(new URL('/agenda', request.url));
}

export const config = {
  matcher: [
    '/cadastro/:path*',
    '/assinatura/:path*',
    '/desenvolvedor/:path*',
    '/api/assinatura/:path*',
    '/api/boletos/:path*',
    '/api/clinicas/cadastrar/:path*',
    '/api/desenvolvedor/:path*',
    '/api/webhook/:path*',
  ],
};
