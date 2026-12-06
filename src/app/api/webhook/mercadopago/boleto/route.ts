import { NextResponse } from 'next/server';
import { supabaseServidor } from '@/lib/supabase-servidor';
import { aplicarStatusPagamento, buscarPagamento, configBoleto } from '@/lib/boletos-servidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Aviso do Mercado Pago sobre um boleto. Nada do aviso é aceito como verdade: o
// pagamento é consultado na API com o token da clínica, e só altera boleto que
// o próprio sistema emitiu (mp_payment_id).
export async function POST(request: Request) {
  const url = new URL(request.url);
  const corpo = (await request.json().catch(() => null)) as { type?: string; data?: { id?: string | number } } | null;
  const tipo = url.searchParams.get('type') || url.searchParams.get('topic') || corpo?.type;
  const id = String(url.searchParams.get('data.id') || url.searchParams.get('id') || corpo?.data?.id || '');
  if (tipo !== 'payment' || !id) return NextResponse.json({ ignorado: true });

  const config = configBoleto();
  const supabase = supabaseServidor();
  if (!config || !supabase) return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });

  const pagamento = await buscarPagamento(config.token, id);
  if (!pagamento) return NextResponse.json({ ignorado: 'pagamento não encontrado' });

  try {
    await aplicarStatusPagamento(supabase, pagamento);
  } catch (error) {
    console.error('webhook boleto:', error);
    return NextResponse.json({ erro: 'erro ao gravar' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
