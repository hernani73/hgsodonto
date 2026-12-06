import { NextResponse } from 'next/server';
import { segredosIguais, supabaseServidor } from '@/lib/supabase-servidor';
import { usuarioDaEquipe } from '@/lib/equipe';
import { dataAmanhaSaoPaulo } from '@/lib/email-agenda';
import { enviarLembreteDoAgendamento, enviarLembretesDoDia, explicarErroEmail } from '@/lib/lembretes';
import { avisarTrialsVencendo } from '@/lib/trial-aviso';
import { emitirBoletosAgendados, substituirVencidos } from '@/lib/boletos-servidor';
import { enviarBoletosPorEmail } from '@/lib/boletos-email';
import { TOKEN_UUID } from '@/lib/publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET: cron da Vercel (vercel.json), de manhã. Envia por e-mail o lembrete com o
// link de confirmação para as consultas de amanhã ainda não confirmadas, e
// aproveita o mesmo cron (plano Hobby da Vercel só permite 2) para avisar as
// clínicas cujo trial está acabando.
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
    let trial: Awaited<ReturnType<typeof avisarTrialsVencendo>> | { erro: string };
    try {
      trial = await avisarTrialsVencendo(supabase);
    } catch (error) {
      console.error('Erro nos avisos de trial:', error);
      trial = { erro: 'falha ao avisar trials' };
    }
    // Mesmo cron: emite os boletos parcelados que entraram no prazo de emissão.
    let boletos: Awaited<ReturnType<typeof emitirBoletosAgendados>> | { erro: string };
    try {
      boletos = await emitirBoletosAgendados(supabase);
    } catch (error) {
      console.error('Erro ao emitir boletos agendados:', error);
      boletos = { erro: 'falha ao emitir boletos' };
    }
    let segundasVias: Awaited<ReturnType<typeof substituirVencidos>> | { erro: string };
    try {
      segundasVias = await substituirVencidos(supabase);
    } catch (error) {
      console.error('Erro ao gerar 2ª via de boletos:', error);
      segundasVias = { erro: 'falha ao gerar 2ª via' };
    }
    // Por último, para incluir o que acabou de ser emitido.
    let emailsBoletos: Awaited<ReturnType<typeof enviarBoletosPorEmail>> | { erro: string };
    try {
      emailsBoletos = await enviarBoletosPorEmail(supabase);
    } catch (error) {
      console.error('Erro ao enviar boletos por e-mail:', error);
      emailsBoletos = { erro: 'falha ao enviar boletos' };
    }
    return NextResponse.json({ sucesso: true, data, ...resultado, trial, boletos, segundasVias, emailsBoletos });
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

  // Isolamento multi-tenant: o agendamento precisa ser da clínica do usuário
  // (as rotas de servidor usam service_role e passam por cima da RLS).
  const { data: dono } = await supabase.from('agendamentos').select('clinica_id').eq('id', agendamentoId).maybeSingle();
  if (!dono) return NextResponse.json({ erro: 'agendamento não encontrado' }, { status: 404 });
  const { data: daClinica } = await supabase.rpc('is_membro', {
    _user_id: acesso.user.id,
    _clinica_id: dono.clinica_id,
  });
  if (!daClinica) return NextResponse.json({ erro: 'agendamento de outra clínica' }, { status: 403 });

  try {
    const r = await enviarLembreteDoAgendamento(supabase, agendamentoId);
    if (r.erro) return NextResponse.json({ erro: r.erro }, { status: r.status ?? 400 });
    return NextResponse.json({ sucesso: true });
  } catch (error) {
    console.error('Erro ao enviar lembrete:', error);
    return NextResponse.json({ erro: explicarErroEmail(error) }, { status: 500 });
  }
}
