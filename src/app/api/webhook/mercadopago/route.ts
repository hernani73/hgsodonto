import { NextResponse } from 'next/server';
import { supabaseServidor } from '@/lib/supabase-servidor';
import { buscarAssinatura, statusClinicaParaPreapproval, validarAssinaturaWebhook } from '@/lib/mercadopago';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Notificação do Mercado Pago sobre uma assinatura (preapproval). Atualiza
// clinicas.status/plano/mp_preapproval_id/mp_payer_id. Sempre confere o id
// direto na API do MP (nunca confia em valores do corpo da notificação) e
// valida a assinatura HMAC do cabeçalho x-signature.
export async function POST(request: Request) {
  const url = new URL(request.url);
  const dataId = url.searchParams.get('data.id') || url.searchParams.get('id');
  const tipo = url.searchParams.get('type') || url.searchParams.get('topic');

  // Consome o corpo (o MP exige 200 rápido; não precisamos do conteúdo —
  // revalidamos tudo buscando o recurso direto na API deles).
  await request.text().catch(() => '');

  if (!dataId) return NextResponse.json({ ignorado: 'sem id' });
  if (tipo && tipo !== 'preapproval' && tipo !== 'subscription_preapproval') {
    return NextResponse.json({ ignorado: 'tipo não tratado' });
  }

  if (!validarAssinaturaWebhook(request, dataId)) {
    return NextResponse.json({ erro: 'assinatura inválida' }, { status: 401 });
  }

  const preapproval = await buscarAssinatura(dataId);
  if (!preapproval) {
    return NextResponse.json({ erro: 'não encontrado no Mercado Pago' }, { status: 404 });
  }

  const clinicaId = preapproval.external_reference;
  if (!clinicaId) return NextResponse.json({ ignorado: 'sem external_reference' });

  const novoStatus = statusClinicaParaPreapproval(preapproval.status);
  if (!novoStatus) return NextResponse.json({ ignorado: `status ${preapproval.status} não altera a clínica` });

  const supabase = supabaseServidor();
  if (!supabase) return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });

  const { error } = await supabase
    .from('clinicas')
    .update({
      status: novoStatus,
      mp_preapproval_id: preapproval.id,
      mp_payer_id: preapproval.payer_id ? String(preapproval.payer_id) : null,
    })
    .eq('id', clinicaId);

  if (error) {
    console.error('webhook mercadopago: erro ao atualizar clínica', error);
    return NextResponse.json({ erro: 'erro ao atualizar clínica' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, clinicaId, status: novoStatus });
}

// O Mercado Pago testa o endpoint com GET ao salvar a URL do webhook.
export async function GET() {
  return NextResponse.json({ ok: true });
}
