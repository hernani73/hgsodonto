import { NextResponse } from 'next/server';
import { supabaseServidor } from '@/lib/supabase-servidor';
import { exigirDesenvolvedor } from '@/lib/desenvolvedor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Lista as clínicas para a tela de backup. Só para o desenvolvedor.
export async function GET(request: Request) {
  const supabase = supabaseServidor();
  if (!supabase) return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });

  const acesso = await exigirDesenvolvedor(supabase, request);
  if ('erro' in acesso) return NextResponse.json({ erro: acesso.erro }, { status: acesso.status });

  const { data, error } = await supabase
    .from('clinicas')
    .select('id, nome, slug, status, plano, criado_em')
    .order('criado_em')
    .limit(1000);
  if (error) return NextResponse.json({ erro: 'erro ao listar clínicas' }, { status: 500 });

  return NextResponse.json({ clinicas: data }, { headers: { 'Cache-Control': 'no-store' } });
}
