-- SaaS multi-tenant — FASE 3: onboarding de clínica nova + gate por status.
-- 1) Separa associação pura (e_membro) de "associação + clínica ativa" (is_membro):
--    a RLS dos dados passa a exigir que a clínica esteja ATIVA/trial válido/atrasada,
--    então uma clínica suspensa/cancelada/trial vencido perde acesso aos dados —
--    é o enforcement de cobrança no banco. O dono ainda enxerga a própria clínica
--    (para ver o aviso e pagar), porque as policies de clinicas usam e_membro.
-- 2) Função que cria a clínica nova (trial 14 dias) + o admin, usada pela rota
--    /api/clinicas/cadastrar (service_role).
--
-- Pré-requisito: Fases 0/1/2 aplicadas. Aditiva; testar no staging antes da produção.
-- A clínica #1 (hgsodonto) é 'ativa' — nada muda para ela.

BEGIN;

-- Associação PURA (ignora status) — para as policies de clinicas/clinica_usuarios,
-- assim o dono de uma clínica suspensa ainda vê a própria clínica para regularizar.
CREATE OR REPLACE FUNCTION public.e_membro(_user_id uuid, _clinica_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.clinica_usuarios
    WHERE user_id = _user_id AND clinica_id = _clinica_id AND ativo
  )
$$;

-- is_membro agora é "membro E clínica com acesso liberado" (status).
-- Usada por TODA a RLS de dados e de storage, então controla o acesso por cobrança.
CREATE OR REPLACE FUNCTION public.is_membro(_user_id uuid, _clinica_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.clinica_usuarios cu
    JOIN public.clinicas c ON c.id = cu.clinica_id
    WHERE cu.user_id = _user_id AND cu.clinica_id = _clinica_id AND cu.ativo
      AND (
        c.status IN ('ativa', 'atrasada')
        OR (c.status = 'trial' AND (c.trial_ends_at IS NULL OR c.trial_ends_at > now()))
      )
  )
$$;

GRANT EXECUTE ON FUNCTION public.e_membro(uuid, uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.e_membro(uuid, uuid) FROM anon, PUBLIC;

-- As policies de clinicas/clinica_usuarios passam a usar e_membro (mostram a clínica
-- mesmo suspensa). As de DADOS continuam em is_membro (status-aware) sem mudança.
DROP POLICY IF EXISTS "Membro vê a própria clínica" ON public.clinicas;
CREATE POLICY "Membro vê a própria clínica" ON public.clinicas
  FOR SELECT TO authenticated USING (public.e_membro(auth.uid(), id));

DROP POLICY IF EXISTS "Membro vê a equipe da clínica" ON public.clinica_usuarios;
CREATE POLICY "Membro vê a equipe da clínica" ON public.clinica_usuarios
  FOR SELECT TO authenticated USING (public.e_membro(auth.uid(), clinica_id));

-- Cria clínica nova (trial de 14 dias) + o usuário admin, de forma atômica.
-- Só o service_role chama (via /api/clinicas/cadastrar).
CREATE OR REPLACE FUNCTION public.criar_clinica_com_admin(
  _nome text, _slug text, _plano text, _admin_id uuid
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cid uuid;
BEGIN
  INSERT INTO public.clinicas (nome, slug, plano, status, trial_ends_at)
  VALUES (_nome, _slug, _plano, 'trial', now() + interval '14 days')
  RETURNING id INTO cid;

  INSERT INTO public.clinica_usuarios (clinica_id, user_id, papel)
  VALUES (cid, _admin_id, 'admin');

  RETURN cid;
END $$;

REVOKE EXECUTE ON FUNCTION public.criar_clinica_com_admin(text, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.criar_clinica_com_admin(text, text, text, uuid) TO service_role;

-- Gate de acesso: o usuário é membro ativo de ALGUMA clínica com acesso liberado?
-- Usada no lugar de is_staff pelo app (login) e pelas rotas de API.
CREATE OR REPLACE FUNCTION public.tem_acesso(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.clinica_usuarios cu
    JOIN public.clinicas c ON c.id = cu.clinica_id
    WHERE cu.user_id = _user_id AND cu.ativo
      AND (
        c.status IN ('ativa', 'atrasada')
        OR (c.status = 'trial' AND (c.trial_ends_at IS NULL OR c.trial_ends_at > now()))
      )
  )
$$;

GRANT EXECUTE ON FUNCTION public.tem_acesso(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.tem_acesso(uuid) FROM anon, PUBLIC;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- Conferência:
-- SELECT public.is_membro(u.id, c.id), public.e_membro(u.id, c.id)
--   FROM public.clinica_usuarios cu
--   JOIN auth.users u ON u.id=cu.user_id JOIN public.clinicas c ON c.id=cu.clinica_id;
-- (clínica ativa: ambos true; clínica suspensa: e_membro true, is_membro false)
