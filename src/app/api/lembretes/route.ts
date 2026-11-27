import { NextResponse } from 'next/server';
import { segredosIguais, supabaseServidor } from '@/lib/supabase-servidor';
import { usuarioDaEquipe } from '@/lib/equipe';
import { dataAmanhaSaoPaulo } from '@/lib/email-agenda';
import { enviarLembreteDoAgendamento, enviarLembretesDoDia, explicarErroEmail } from '@/lib/lembretes';
import { TOKEN_UUID } from '@/lib/publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET: cron da Vercel (vercel.json), de manhã. Envia por e-mail o lembrete com o
// link de confirmação para as consultas de amanhã ainda não confirmadas.
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) {
    console.error('lembretes: CRON_SECRET não configurado; rota bloqueada');
    return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });
  }
  if (!segredosIguais(request.headers.get('authorization'), `Bearer ${segredo}`)) {
    return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });
  }
  const supabase = supabaseServidor();
  if (!supabase) return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });

  try {
    const data = dataAmanhaSaoPaulo();
    const resultado = await enviarLembretesDoDia(supabase, data);
    return NextResponse.json({ sucesso: true, data, ...resultado });
  } catch (error) {
    console.error('Erro nos lembretes automáticos:', error);
    return NextResponse.json({ erro: 'Falha ao enviar lembretes' }, { status: 500 });
  }
}

// POST: botão "E-mail" da agenda (só a equipe).
export async function POST(request: Request) {
  const supabase = supabaseServidor();
  if (!supabase) return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });

  const acesso = await usuarioDaEquipe(supabase, request);
  if ('erro' in acesso) return NextResponse.json({ erro: acesso.erro }, { status: acesso.status });

  let agendamentoId: unknown;
  try {
    ({ agendamentoId } = await request.json());
  } catch {
    return NextResponse.json({ erro: 'JSON inválido' }, { status: 400 });
  }
  if (typeof agendamentoId !== 'string' || !TOKEN_UUID.test(agendamentoId)) {
    return NextResponse.json({ erro: 'agendamentoId inválido' }, { status: 400 });
  }

  try {
    const r = await enviarLembreteDoAgendamento(supabase, agendamentoId);
    if (r.erro) return NextResponse.json({ erro: r.erro }, { status: r.status ?? 400 });
    return NextResponse.json({ sucesso: true });
  } catch (error) {
    console.error('Erro ao enviar lembrete:', error);
    return NextResponse.json({ erro: explicarErroEmail(error) }, { status: 500 });
  }
}
