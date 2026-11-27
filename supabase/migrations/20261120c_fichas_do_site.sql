-- Fichas dos pacientes do site souzas-odonto-fisio, agora no banco do hgsdental.
-- Rodar UMA vez no SQL Editor do projeto hgsdental, depois das partes a e b.
--
-- Mesmo esquema de souza-integrated-care/drizzle/migrations/0000 e 0001
-- (tabela profiles, regras de acesso e gatilho que cria a ficha no cadastro).
-- Os papéis (user_roles, has_role, is_staff) já foram criados na parte a.

BEGIN;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome_completo text,
  email text,
  telefone text,
  cpf text,
  data_nascimento date,
  endereco text,
  cidade text,
  convenio text,
  area_interesse text,
  observacoes text,
  consentimento_lgpd boolean NOT NULL DEFAULT false,
  consentimento_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
REVOKE ALL ON public.profiles FROM anon;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Paciente vê o próprio cadastro" ON public.profiles;
DROP POLICY IF EXISTS "Paciente cria o próprio cadastro" ON public.profiles;
DROP POLICY IF EXISTS "Paciente atualiza o próprio cadastro" ON public.profiles;
DROP POLICY IF EXISTS "Equipe vê todas as fichas" ON public.profiles;
DROP POLICY IF EXISTS "Equipe atualiza fichas" ON public.profiles;

CREATE POLICY "Paciente vê o próprio cadastro" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Paciente cria o próprio cadastro" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Paciente atualiza o próprio cadastro" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Equipe vê todas as fichas" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Equipe atualiza fichas" ON public.profiles
  FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Cria a ficha vazia quando alguém se cadastra no site (e-mail ou Google).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, nome_completo, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome_completo', NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

COMMIT;

-- Conferência (rode depois, separado):
-- SELECT policyname FROM pg_policies WHERE tablename = 'profiles';
-- SELECT tgname FROM pg_trigger WHERE tgname IN ('on_auth_user_created', 'profiles_updated_at');
