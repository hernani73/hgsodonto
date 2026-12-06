import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ehEquipe, usuarioDaEquipe } from './equipe';

// Cliente falso do Supabase: só o que usuarioDaEquipe usa (auth.getUser e rpc tem_acesso).
function clienteFalso({
  usuario = { id: 'u1', email: 'recepcao@clinica.com.br' } as { id: string; email: string } | null,
  ehStaff = true,
  erroRpc = null as { message: string } | null,
} = {}) {
  const getUser = vi.fn(async (token: string) =>
    token === 'token-valido' && usuario
      ? { data: { user: usuario }, error: null }
      : { data: { user: null }, error: { message: 'invalid JWT' } }
  );
  const rpc = vi.fn(async () => ({ data: erroRpc ? null : ehStaff, error: erroRpc }));
  return { cliente: { auth: { getUser }, rpc } as unknown as SupabaseClient, getUser, rpc };
}

const pedido = (authorization?: string) =>
  new Request('http://localhost/api/teste', {
    headers: authorization ? { authorization } : {},
  });

describe('usuarioDaEquipe (proteção das rotas /api)', () => {
  it('recusa pedido sem token com 401', async () => {
    const { cliente, getUser } = clienteFalso();
    expect(await usuarioDaEquipe(cliente, pedido())).toEqual({ erro: 'não autenticado', status: 401 });
    expect(getUser).not.toHaveBeenCalled();
  });

  it('recusa token inválido ou expirado com 401', async () => {
    const { cliente } = clienteFalso();
    expect(await usuarioDaEquipe(cliente, pedido('Bearer token-falso'))).toEqual({
      erro: 'sessão inválida',
      status: 401,
    });
  });

  it('recusa usuário logado que não é da equipe (ex.: paciente do site) com 403', async () => {
    const { cliente, rpc } = clienteFalso({ ehStaff: false });
    expect(await usuarioDaEquipe(cliente, pedido('Bearer token-valido'))).toEqual({
      erro: 'acesso restrito à equipe',
      status: 403,
    });
    expect(rpc).toHaveBeenCalledWith('tem_acesso', { _user_id: 'u1' });
  });

  it('libera membro da equipe e devolve o usuário', async () => {
    const { cliente, getUser } = clienteFalso();
    const resultado = await usuarioDaEquipe(cliente, pedido('Bearer token-valido'));
    expect(resultado).toEqual({ user: { id: 'u1', email: 'recepcao@clinica.com.br' } });
    expect(getUser).toHaveBeenCalledWith('token-valido');
  });

  it('aceita "bearer" em minúsculas no cabeçalho', async () => {
    const { cliente } = clienteFalso();
    expect(await usuarioDaEquipe(cliente, pedido('bearer token-valido'))).toHaveProperty('user');
  });
});

describe('ehEquipe', () => {
  it('em caso de erro na verificação, nega o acesso', async () => {
    const erroConsole = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { cliente } = clienteFalso({ erroRpc: { message: 'função não existe' } });
    expect(await ehEquipe(cliente, 'u1')).toBe(false);
    erroConsole.mockRestore();
  });
});
