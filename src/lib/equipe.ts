import type { SupabaseClient, User } from '@supabase/supabase-js';

// Só quem tem papel 'admin' ou 'equipe' em public.user_roles usa o gerenciador.
// Pacientes que criam conta no site (mesmo banco) ficam de fora.
export async function ehEquipe(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_staff', { _user_id: userId });
  if (error) {
    console.error('Erro ao verificar papel da equipe', error);
    return false;
  }
  return data === true;
}

// Para rotas de API: valida o token do pedido e exige que o usuário seja da equipe.
// `supabase` deve ser o cliente com service_role do servidor.
export async function usuarioDaEquipe(
  supabase: SupabaseClient,
  request: Request
): Promise<{ user: User } | { erro: string; status: 401 | 403 }> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return { erro: 'não autenticado', status: 401 };

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return { erro: 'sessão inválida', status: 401 };

  if (!(await ehEquipe(supabase, data.user.id))) {
    return { erro: 'acesso restrito à equipe', status: 403 };
  }
  return { user: data.user };
}
