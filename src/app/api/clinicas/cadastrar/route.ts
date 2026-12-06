// Cadastro de clínica nova (SaaS): cria o usuário admin (e-mail já confirmado) e a
// clínica em trial de 14 dias, de forma atômica. Usa service_role; chamado pela
// página /cadastro. Não habilita signup público no Supabase — tudo passa por aqui.
import { NextResponse } from 'next/server';
import { supabaseServidor } from '@/lib/supabase-servidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PLANOS = ['essencial', 'consultorio', 'sistema_site'];

function gerarSlug(nome: string): string {
  const s = nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return s || 'clinica';
}

export async function POST(req: Request) {
  const supabase = supabaseServidor();
  if (!supabase) {
    return NextResponse.json({ erro: 'servidor mal configurado' }, { status: 500 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ erro: 'JSON inválido' }, { status: 400 });
  }

  const nome = String(body?.nome ?? '').trim();
  const responsavel = String(body?.responsavel ?? '').trim();
  const email = String(body?.email ?? '').trim().toLowerCase();
  const senha = String(body?.senha ?? '');
  const plano = String(body?.plano ?? 'consultorio');

  if (nome.length < 2) return NextResponse.json({ erro: 'Informe o nome da clínica.' }, { status: 400 });
  if (!email.includes('@')) return NextResponse.json({ erro: 'E-mail inválido.' }, { status: 400 });
  if (senha.length < 6) return NextResponse.json({ erro: 'A senha precisa ter ao menos 6 caracteres.' }, { status: 400 });
  if (!PLANOS.includes(plano)) return NextResponse.json({ erro: 'Plano inválido.' }, { status: 400 });

  // 1) Cria o usuário admin (e-mail já confirmado, sem precisar de link).
  const { data: criado, error: erroUser } = await supabase.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { nome_completo: responsavel || nome },
  });
  if (erroUser || !criado?.user) {
    const existe = /registered|already|exists/i.test(erroUser?.message ?? '');
    return NextResponse.json(
      { erro: existe ? 'Já existe uma conta com esse e-mail.' : 'Não foi possível criar a conta.' },
      { status: 400 }
    );
  }
  const adminId = criado.user.id;

  // 2) Slug único a partir do nome.
  const base = gerarSlug(nome);
  let slug = base;
  for (let i = 0; i < 20; i++) {
    const { data: existe } = await supabase.from('clinicas').select('id').eq('slug', slug).maybeSingle();
    if (!existe) break;
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }

  // 3) Cria a clínica (trial) + o vínculo admin, atômico.
  const { data: cid, error: erroClinica } = await supabase.rpc('criar_clinica_com_admin', {
    _nome: nome,
    _slug: slug,
    _plano: plano,
    _admin_id: adminId,
  });
  if (erroClinica || !cid) {
    // Desfaz o usuário recém-criado para não deixar órfão.
    await supabase.auth.admin.deleteUser(adminId);
    console.error('cadastrar clínica: erro ao criar clínica', erroClinica);
    return NextResponse.json({ erro: 'Não foi possível criar a clínica.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
