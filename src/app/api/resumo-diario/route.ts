import { NextResponse } from 'next/server';
import { segredosIguais, supabaseServidor } from '@/lib/supabase-servidor';
import { dataAmanhaSaoPaulo, enviarAgendaDoDia } from '@/lib/email-agenda';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Chamada pelo cron da Vercel (vercel.json). A Vercel envia
// "Authorization: Bearer <CRON_SECRET>" automaticamente quando a variável existe.
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) {
    console.error('resumo-diario: CRON_SECRET não configurado; rota bloqueada');
    return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });
  }
  if (!segredosIguais(request.headers.get('authorization'), `Bearer ${segredo}`)) {
    return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });
  }

  const supabase = supabaseServidor();
  if (!supabase) {
    console.error('resumo-diario: variáveis do Supabase não configuradas');
    return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });
  }

  try {
    const dataAmanhaISO = dataAmanhaSaoPaulo();
    const total = await enviarAgendaDoDia(supabase, dataAmanhaISO);
    return NextResponse.json({ sucesso: true, data: dataAmanhaISO, total, enviado: total > 0 });
  } catch (error) {
    console.error('Erro no resumo diário:', error);
    return NextResponse.json({ erro: 'Falha ao enviar resumo diário' }, { status: 500 });
  }
}
