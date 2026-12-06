import { NextResponse } from 'next/server';
import { clinicaExibida } from '@/lib/clinica-servidor';
import { usuarioDaEquipe } from '@/lib/equipe';
import { supabaseServidor } from '@/lib/supabase-servidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Nome da clínica do usuário logado, usado nas mensagens de WhatsApp.
export async function GET(request: Request) {
  const supabase = supabaseServidor();
  if (!supabase) return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });

  const acesso = await usuarioDaEquipe(supabase, request);
  if ('erro' in acesso) return NextResponse.json({ erro: acesso.erro }, { status: acesso.status });

  const { data } = await supabase
    .from('clinica_usuarios')
    .select('clinica_id')
    .eq('user_id', acesso.user.id)
    .eq('ativo', true)
    .order('criado_em')
    .limit(1)
    .maybeSingle();
  if (!data) return NextResponse.json({ erro: 'clínica não encontrada' }, { status: 404 });

  return NextResponse.json(await clinicaExibida(supabase, data.clinica_id), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
