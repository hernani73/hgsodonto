-- SaaS multi-tenant — FASE 0: fundação (aditiva, SEM mudar o comportamento atual).
-- Cria a noção de "clínica" (tenant) e a associação usuário↔clínica, semeia a
-- clínica atual (Dr. Hernani) e cria as funções que a Fase 2 usará na RLS.
-- A RLS das tabelas de dados AINDA usa is_staff(auth.uid()) — nada muda nesta fase.
--
-- Rodar UMA vez no SQL Editor do projeto hgsdental, DEPOIS de 20261201.
-- Recomendado: testar antes num projeto Supabase de staging (dados de produção/LGPD).

BEGIN;

-- 1) Clínica (tenant) ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clinicas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  slug text NOT NULL UNIQUE,
  plano text NOT NULL DEFAULT 'consultorio'
    CHECK (plano IN ('essencial', 'consultorio', 'sistema_site')),
  status text NOT NULL DEFAULT 'trial'
    CHECK (status IN ('trial', 'ativa', 'atrasada', 'suspensa', 'cancelada')),
  trial_ends_at timestamptz,
  -- Vínculo com a assinatura do Mercado Pago (preenchido na Fase 4).
  mp_preapproval_id text,
  mp_payer_id text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- 2) Associação usuário ↔ clínica --------------------------------------------
-- Substitui, na prática, o papel GLOBAL de public.user_roles: a partir da Fase 2,
-- o que vale é ser membro ativo de UMA clínica específica.
CREATE TABLE IF NOT EXISTS public.clinica_usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id uuid NOT NULL REFERENCES public.clinicas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  papel text NOT NULL DEFAULT 'equipe' CHECK (papel IN ('admin', 'equipe')),
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinica_id, user_id)
);
CREATE INDEX IF NOT EXISTS clinica_usuarios_user ON public.clinica_usuarios (user_id) WHERE ativo;

-- 3) Semear a clínica #1 (HGSOdonto) e migrar os usuários de equipe de hoje ----
DO $$
DECLARE cid uuid;
BEGIN
  SELECT id INTO cid FROM public.clinicas WHERE slug = 'hgsodonto';
  IF cid IS NULL THEN
    INSERT INTO public.clinicas (nome, slug, plano, status)
    VALUES ('HGSOdonto', 'hgsodonto', 'sistema_site', 'ativa')
    RETURNING id INTO cid;
  END IF;

  -- Quem já é equipe (user_roles) vira membro da clínica #1, preservando o admin.
  INSERT INTO public.clinica_usuarios (clinica_id, user_id, papel)
  SELECT cid, ur.user_id,
         CASE WHEN bool_or(ur.role = 'admin') THEN 'admin' ELSE 'equipe' END
  FROM public.user_roles ur
  GROUP BY ur.user_id
  ON CONFLICT (clinica_id, user_id) DO NOTHING;
END $$;

-- 4) Funções (SECURITY DEFINER) que a Fase 2 usará na RLS ----------------------
-- Clínica "atual" do usuário: a mais antiga em que ele é membro ativo.
CREATE OR REPLACE FUNCTION public.clinica_atual(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT clinica_id
  FROM public.clinica_usuarios
  WHERE user_id = _user_id AND ativo
  ORDER BY criado_em
  LIMIT 1
$$;

-- É membro ativo DAQUELA clínica?
CREATE OR REPLACE FUNCTION public.is_membro(_user_id uuid, _clinica_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.clinica_usuarios
    WHERE user_id = _user_id AND clinica_id = _clinica_id AND ativo
  )
$$;

GRANT EXECUTE ON FUNCTION public.clinica_atual(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_membro(uuid, uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.clinica_atual(uuid), public.is_membro(uuid, uuid) FROM anon, PUBLIC;

-- 5) RLS das tabelas novas ----------------------------------------------------
ALTER TABLE public.clinicas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinica_usuarios ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.clinicas FROM anon;
REVOKE ALL ON public.clinica_usuarios FROM anon;
GRANT SELECT ON public.clinicas TO authenticated;
GRANT SELECT ON public.clinica_usuarios TO authenticated;
GRANT ALL ON public.clinicas TO service_role;
GRANT ALL ON public.clinica_usuarios TO service_role;

DROP POLICY IF EXISTS "Membro vê a própria clínica" ON public.clinicas;
CREATE POLICY "Membro vê a própria clínica" ON public.clinicas
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), id));

DROP POLICY IF EXISTS "Membro vê a equipe da clínica" ON public.clinica_usuarios;
CREATE POLICY "Membro vê a equipe da clínica" ON public.clinica_usuarios
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), clinica_id));

NOTIFY pgrst, 'reload schema';

COMMIT;

-- Conferência (rode depois, separado):
-- SELECT nome, slug, plano, status FROM public.clinicas;
-- SELECT c.slug, u.email, cu.papel
--   FROM public.clinica_usuarios cu
--   JOIN public.clinicas c ON c.id = cu.clinica_id
--   JOIN auth.users u ON u.id = cu.user_id;
