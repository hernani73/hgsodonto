-- PARTE 1 de 2: papéis da equipe. Rode esta primeiro, sozinha.
-- Depois rode 20261120b_acesso_somente_equipe_regras.sql.
-- Rodar UMA vez no SQL Editor do projeto hgsdental (Supabase → SQL Editor → New query).
--
-- Por quê: hoje qualquer usuário logado enxerga todos os dados. Quando o site
-- souzas-odonto-fisio passar a usar este mesmo banco, pacientes que criarem conta
-- no site também seriam "usuários logados". A partir daqui, só quem tiver papel
-- 'admin' ou 'equipe' em public.user_roles acessa os dados do gerenciador.
--
-- As definições de app_role, user_roles, has_role e is_staff são as mesmas do site
-- (souza-integrated-care/drizzle/migrations/0001_*.sql), para os dois sistemas
-- compartilharem o mesmo controle de papéis.

BEGIN;

-- 1) Papéis -------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'equipe');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin', 'equipe'))
$$;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated;

DROP POLICY IF EXISTS "Usuário vê os próprios papéis" ON public.user_roles;
DROP POLICY IF EXISTS "Admin vê todos os papéis" ON public.user_roles;
DROP POLICY IF EXISTS "Admin adiciona papéis" ON public.user_roles;
DROP POLICY IF EXISTS "Admin remove papéis de outros" ON public.user_roles;

CREATE POLICY "Usuário vê os próprios papéis" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admin vê todos os papéis" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin adiciona papéis" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin remove papéis de outros" ON public.user_roles
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin') AND user_id <> auth.uid());

-- Quem já usa o gerenciador hoje vira admin (hoje existe só 1 usuário).
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users
ON CONFLICT (user_id, role) DO NOTHING;

COMMIT;
