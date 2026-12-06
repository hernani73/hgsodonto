import { NextResponse } from 'next/server';
import { supabaseServidor } from '@/lib/supabase-servidor';
import { acessoBoleto, aplicarStatusPagamento, buscarPagamento, cancelarPagamento, emitirBoleto } from '@/lib/boletos-servidor';
import { TOKEN_UUID } from '@/lib/publico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST { acao }: emitir (parcela agendada), conferir (pergunta ao Mercado Pago) ou cancelar.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = supabaseServidor();
  if (!supabase) return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });
  const acesso = await acessoBoleto(supabase, request);
  if ('erro' in acesso) return NextResponse.json({ erro: acesso.erro }, { status: acesso.status });
  const { token, clinicaId } = acesso.config;

  const { id } = await params;
  if (!TOKEN_UUID.test(id)) return NextResponse.json({ erro: 'id inválido' }, { status: 400 });
  const { acao } = ((await request.json().catch(() => null)) ?? {}) as { acao?: string };

  const { data: b } = await supabase
    .from('paciente_boletos')
    .select('id, status, mp_payment_id')
    .eq('id', id)
    .eq('clinica_id', clinicaId)
    .maybeSingle();
  if (!b) return NextResponse.json({ erro: 'boleto não encontrado' }, { status: 404 });

  if (acao === 'emitir') {
    const r = await emitirBoleto(supabase, token, id);
    return NextResponse.json(r, { status: r.erro ? 400 : 200 });
  }

  if (acao === 'conferir' && b.mp_payment_id) {
    const pagamento = await buscarPagamento(token, b.mp_payment_id);
    if (!pagamento) return NextResponse.json({ erro: 'Sem resposta do Mercado Pago.' }, { status: 502 });
    await aplicarStatusPagamento(supabase, pagamento);
    return NextResponse.json({});
  }

  if (acao === 'cancelar' && (b.status === 'agendado' || b.status === 'pendente')) {
    // Boleto que o Mercado Pago já encerrou (vencido) pode ser cancelado aqui mesmo.
    if (
      b.mp_payment_id &&
      !(await cancelarPagamento(token, b.mp_payment_id)) &&
      (await buscarPagamento(token, b.mp_payment_id))?.status !== 'cancelled'
    ) {
      return NextResponse.json({ erro: 'O Mercado Pago não cancelou. Use "Conferir": ele pode já estar pago.' }, { status: 502 });
    }
    const { error } = await supabase.from('paciente_boletos').update({ status: 'cancelado' }).eq('id', id).eq('status', b.status);
    if (error) return NextResponse.json({ erro: 'Não foi possível gravar o cancelamento.' }, { status: 500 });
    return NextResponse.json({});
  }

  return NextResponse.json({ erro: 'ação inválida para este boleto' }, { status: 400 });
}
