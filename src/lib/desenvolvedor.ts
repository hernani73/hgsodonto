import type { SupabaseClient, User } from '@supabase/supabase-js';

// Acesso do desenvolvedor do sistema (não é um papel de clínica): só o usuário cujo
// id está em DESENVOLVEDOR_USER_ID, variável que existe apenas no servidor.
// Usa o id (e não o e-mail), que ninguém consegue escolher ao criar conta.
// Sem a variável configurada, ninguém entra.
export async function exigirDesenvolvedor(
  supabase: SupabaseClient,
  request: Request,
  idDesenvolvedor: string | undefined = process.env.DESENVOLVEDOR_USER_ID
): Promise<{ user: User } | { erro: string; status: 401 | 403 }> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return { erro: 'não autenticado', status: 401 };

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return { erro: 'sessão inválida', status: 401 };

  const esperado = idDesenvolvedor?.trim().toLowerCase();
  if (!esperado || data.user.id.toLowerCase() !== esperado) {
    return { erro: 'acesso restrito ao desenvolvedor', status: 403 };
  }
  return { user: data.user };
}
