-- GERADO por supabase/demo/montar-sql.sh — não edite à mão.
-- Rode UMA vez no SQL Editor do projeto Supabase da DEMONSTRAÇÃO já existente.

-- ===== 20261201_hardening_search_path.sql =====
-- Endurecimento (auditoria de segurança, item F4): fixa o search_path das duas
-- funções auxiliares de gatilho que liam o e-mail do usuário sem defini-lo.
-- Sem search_path fixo, uma função é avaliada com o search_path de quem a chama;
-- as demais funções do projeto já usam "SET search_path = public", então aqui
-- só igualamos a convenção. auth.jwt() já vem qualificado pelo schema, então a
-- função continua resolvendo normalmente.
-- Rodar UMA vez no SQL Editor do projeto hgsdental. Idempotente (CREATE OR REPLACE).

BEGIN;

CREATE OR REPLACE FUNCTION public.usuario_atual_email()
RETURNS text LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT nullif(auth.jwt() ->> 'email', '')
$$;

CREATE OR REPLACE FUNCTION public.crm_email_atual()
RETURNS text LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT nullif(auth.jwt() ->> 'email', '')
$$;

COMMIT;

-- Conferência (rode depois, separado):
-- SELECT proname, proconfig FROM pg_proc
-- WHERE proname IN ('usuario_atual_email', 'crm_email_atual');
-- Espera-se proconfig = {search_path=public} para as duas.

-- ===== 20261202_fase0_multi_tenant.sql =====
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
DROP POLICY IF EXISTS "Membro vê a própria clínica" ON public.clinicas;
CREATE POLICY "Membro vê a própria clínica" ON public.clinicas
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), id));

DROP POLICY IF EXISTS "Membro vê a equipe da clínica" ON public.clinica_usuarios;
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

-- ===== 20261202b_fase1_clinica_id.sql =====
-- SaaS multi-tenant — FASE 1: coluna clinica_id em todas as tabelas de dados.
-- Aditiva e segura: adiciona a coluna (nula) → backfill para a clínica #1 →
-- trigger que preenche clinica_id nos próximos inserts → SET NOT NULL.
-- A RLS AINDA é is_staff(auth.uid()) (trocada na Fase 2); o app continua igual.
--
-- Rodar UMA vez no SQL Editor do projeto hgsdental, DEPOIS de 20261202 (Fase 0).
-- Recomendado: testar antes num projeto Supabase de staging.

BEGIN;

-- Preenche clinica_id automaticamente quando o insert não informa.
-- Pelo usuário logado (clinica_atual); sem usuário (service_role), usa a clínica
-- padrão ENQUANTO houver só uma — comportamento de clínica única da transição.
-- Quando existir mais de uma clínica, os inserts via service_role (ex.: webhook
-- importar-site) deverão passar clinica_id explicitamente (tratado na Fase 3/4).
CREATE OR REPLACE FUNCTION public.preencher_clinica_id()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cid uuid;
BEGIN
  IF NEW.clinica_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  cid := public.clinica_atual(auth.uid());
  IF cid IS NULL THEN
    SELECT id INTO cid FROM public.clinicas ORDER BY criado_em LIMIT 1;
  END IF;
  IF cid IS NULL THEN
    RAISE EXCEPTION 'clinica_id não resolvido: nenhuma clínica para o insert em %', TG_TABLE_NAME;
  END IF;
  NEW.clinica_id := cid;
  RETURN NEW;
END $$;

DO $$
DECLARE
  cid uuid;
  t text;
  tabelas text[] := ARRAY[
    'pacientes', 'pacientes_excluidos', 'agendamentos', 'odontograma_registros',
    'paciente_pagamentos', 'financeiro_lancamentos', 'financeiro_cancelamentos',
    'exames_idoc', 'exames_idoc_backup_fase1', 'procedimentos', 'procedimentos_valores',
    'profissionais', 'convenios', 'anamnese_perguntas', 'anamneses', 'orcamentos',
    'comissoes_pagamentos', 'estoque_itens', 'estoque_movimentos',
    'crm_etapas', 'crm_negociacoes', 'crm_atividades', 'profiles'
  ];
BEGIN
  SELECT id INTO cid FROM public.clinicas WHERE slug = 'hgsodonto';
  IF cid IS NULL THEN
    RAISE EXCEPTION 'clínica "hgsodonto" não encontrada — rode a Fase 0 (20261202) primeiro';
  END IF;

  FOREACH t IN ARRAY tabelas LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE 'tabela % não existe, pulando', t;
      CONTINUE;
    END IF;

    -- coluna (nula por enquanto), com FK para clinicas
    EXECUTE format(
      'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS clinica_id uuid '
      'REFERENCES public.clinicas(id) ON DELETE CASCADE', t);

    -- backfill: tudo que já existe pertence à clínica #1
    EXECUTE format('UPDATE public.%I SET clinica_id = %L WHERE clinica_id IS NULL', t, cid);

    -- índice por clínica (filtro padrão das consultas multi-tenant)
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (clinica_id)', t || '_clinica_idx', t);

    -- trigger que preenche clinica_id nos próximos inserts
    EXECUTE format('DROP TRIGGER IF EXISTS set_clinica_id ON public.%I', t);
    EXECUTE format(
      'CREATE TRIGGER set_clinica_id BEFORE INSERT ON public.%I '
      'FOR EACH ROW EXECUTE FUNCTION public.preencher_clinica_id()', t);

    -- agora que não há mais nulos e o trigger garante valor, exige NOT NULL
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN clinica_id SET NOT NULL', t);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- Conferência (rode depois, separado):
-- SELECT c.relname AS tabela,
--        (SELECT count(*) FROM public.clinicas) AS clinicas,
--        EXISTS (SELECT 1 FROM information_schema.columns
--                WHERE table_name = c.relname AND column_name = 'clinica_id') AS tem_clinica_id
-- FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
-- WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname = 'pacientes';
-- -- Deve não haver nenhuma linha com clinica_id nulo em nenhuma tabela.

-- ===== 20261203_fase2_rls_por_clinica.sql =====
-- SaaS multi-tenant — FASE 2: RLS por clínica (PASSO CRÍTICO DE SEGURANÇA).
-- Troca o predicado de todas as políticas de dados de is_staff(auth.uid())
-- para is_membro(auth.uid(), clinica_id): cada membro só enxerga/escreve as
-- linhas da SUA clínica. Depois desta fase o isolamento multi-tenant está ativo.
--
-- Pré-requisito: Fases 0 e 1 aplicadas (clinica_id existe e está preenchido em todas
-- as tabelas, e as funções clinica_atual/is_membro existem).
-- Rodar UMA vez no SQL Editor. TESTAR NO STAGING com 2 clínicas antes da produção
-- (ver "Teste de isolamento" no rodapé).
--
-- Observação sobre o service_role: as rotas do servidor (importar-site, excluir,
-- rotas públicas por token) usam a chave service_role, que PASSA POR CIMA da RLS —
-- o comportamento delas não muda. Os triggers de clinica_id continuam valendo.
--
-- Storage (buckets fotos_pacientes/exames) NÃO é alterado aqui: continua em
-- is_staff. O isolamento de arquivos por clínica é a Fase 2b (precisa mudar o
-- esquema de caminhos para clinica_id/… e migrar os objetos existentes).

BEGIN;

-- 1) Tabelas FOR ALL "Somente equipe" -> por clínica --------------------------
DO $$
DECLARE
  t text;
  tabelas text[] := ARRAY[
    'pacientes', 'pacientes_excluidos', 'agendamentos', 'odontograma_registros',
    'paciente_pagamentos', 'financeiro_lancamentos', 'exames_idoc',
    'exames_idoc_backup_fase1', 'procedimentos', 'procedimentos_valores',
    'profissionais', 'convenios', 'anamnese_perguntas', 'anamneses', 'orcamentos',
    'comissoes_pagamentos', 'estoque_itens', 'estoque_movimentos',
    'crm_etapas', 'crm_negociacoes', 'crm_atividades'
  ];
BEGIN
  FOREACH t IN ARRAY tabelas LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE 'tabela % não existe, pulando', t;
      CONTINUE;
    END IF;
    EXECUTE format('DROP POLICY IF EXISTS "Somente equipe" ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY "Somente equipe" ON public.%I FOR ALL TO authenticated '
      'USING (public.is_membro(auth.uid(), clinica_id)) '
      'WITH CHECK (public.is_membro(auth.uid(), clinica_id))', t);
  END LOOP;
END $$;

-- 2) financeiro_cancelamentos: "Equipe consulta" (somente SELECT) -------------
DROP POLICY IF EXISTS "Equipe consulta" ON public.financeiro_cancelamentos;
DROP POLICY IF EXISTS "Equipe consulta" ON public.financeiro_cancelamentos;
CREATE POLICY "Equipe consulta" ON public.financeiro_cancelamentos
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), clinica_id));

-- 3) profiles: trocar as políticas da EQUIPE (as do paciente continuam) --------
-- Paciente continua vendo/criando/atualizando a própria ficha (auth.uid() = id).
-- A equipe passa a ver/atualizar só as fichas da SUA clínica.
DROP POLICY IF EXISTS "Equipe vê todas as fichas" ON public.profiles;
DROP POLICY IF EXISTS "Equipe atualiza fichas" ON public.profiles;
DROP POLICY IF EXISTS "Equipe vê as fichas da clínica" ON public.profiles;
CREATE POLICY "Equipe vê as fichas da clínica" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), clinica_id));
DROP POLICY IF EXISTS "Equipe atualiza as fichas da clínica" ON public.profiles;
CREATE POLICY "Equipe atualiza as fichas da clínica" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_membro(auth.uid(), clinica_id))
  WITH CHECK (public.is_membro(auth.uid(), clinica_id));

NOTIFY pgrst, 'reload schema';

COMMIT;

-- =====================================================================
-- Teste de isolamento (rode no STAGING, fora desta transação):
--
-- 1) Crie uma 2ª clínica e um 2º usuário membro dela:
--    INSERT INTO public.clinicas (nome, slug, status) VALUES ('Clínica Teste B','teste-b','ativa');
--    -- crie um usuário B no Auth (dashboard) e pegue o id dele, então:
--    INSERT INTO public.clinica_usuarios (clinica_id, user_id, papel)
--    SELECT id, '<UUID_DO_USUARIO_B>', 'admin' FROM public.clinicas WHERE slug='teste-b';
--
-- 2) Insira uma linha de cada clínica (ex.: um paciente para cada) — pelo app
--    logado como cada usuário, ou via service_role informando clinica_id.
--
-- 3) Logado como o usuário B (JWT dele), via PostgREST:
--    GET /rest/v1/pacientes?select=id,clinica_id
--    -> deve retornar SÓ os pacientes da clínica B. Nenhuma linha da clínica A (Dr. Hernani).
--    Repita para orcamentos, financeiro_lancamentos, agendamentos, etc.
--
-- 4) Confirme também que o Dr. Hernani (usuário A) continua vendo TODOS os dados
--    da clínica dele, sem mudança.
-- =====================================================================

-- ===== 20261203b_fase2b_storage.sql =====
-- SaaS multi-tenant — FASE 2b: isolamento do Storage por clínica.
-- Os buckets fotos_pacientes/exames passam a isolar por clínica usando o 1º
-- segmento do caminho do arquivo como clinica_id (ex.: "<clinica_id>/<paciente>_...").
-- Enquanto os arquivos antigos (sem prefixo de clínica) não forem migrados, um
-- FALLBACK os mantém acessíveis apenas à clínica #1 (hgsodonto). Assim nada quebra.
--
-- Pré-requisito: Fases 0, 1 e 2 aplicadas. Rodar UMA vez no SQL Editor (staging antes).
-- O código do app passa a enviar os arquivos já com o prefixo clinica_id/ (ver src/lib/clinica.ts).

BEGIN;

-- Extrai a clínica do caminho: devolve o id SÓ se o 1º segmento for uma clínica real.
-- Caminhos antigos (flat "<paciente>_ts.jpg" ou folder "<paciente>/arquivo") devolvem NULL.
CREATE OR REPLACE FUNCTION public.clinica_do_caminho(_name text)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE seg text := split_part(_name, '/', 1); c uuid;
BEGIN
  BEGIN c := seg::uuid; EXCEPTION WHEN others THEN RETURN NULL; END;
  RETURN (SELECT id FROM public.clinicas WHERE id = c);
END $$;

GRANT EXECUTE ON FUNCTION public.clinica_do_caminho(text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.clinica_do_caminho(text) FROM anon, PUBLIC;

-- Remove as policies antigas (is_staff) dos buckets do gerenciador.
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND (coalesce(qual, '') || coalesce(with_check, '')) ~ '(fotos_pacientes|exames)'
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

-- Novas policies: isola pelo prefixo de clínica; fallback só p/ arquivos legados da clínica #1.
-- (SELECT/UPDATE/DELETE têm o fallback; INSERT exige o prefixo correto — novos uploads já vêm certos.)
DROP POLICY IF EXISTS "Equipe lê arquivos da clínica" ON storage.objects;
CREATE POLICY "Equipe lê arquivos da clínica" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN ('fotos_pacientes', 'exames') AND (
      public.is_membro(auth.uid(), public.clinica_do_caminho(name))
      OR (public.clinica_do_caminho(name) IS NULL
          AND public.is_membro(auth.uid(), (SELECT id FROM public.clinicas WHERE slug = 'hgsodonto')))
    )
  );

DROP POLICY IF EXISTS "Equipe envia arquivos da clínica" ON storage.objects;
CREATE POLICY "Equipe envia arquivos da clínica" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('fotos_pacientes', 'exames')
    AND public.is_membro(auth.uid(), public.clinica_do_caminho(name))
  );

DROP POLICY IF EXISTS "Equipe altera arquivos da clínica" ON storage.objects;
CREATE POLICY "Equipe altera arquivos da clínica" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('fotos_pacientes', 'exames') AND (
      public.is_membro(auth.uid(), public.clinica_do_caminho(name))
      OR (public.clinica_do_caminho(name) IS NULL
          AND public.is_membro(auth.uid(), (SELECT id FROM public.clinicas WHERE slug = 'hgsodonto')))
    )
  )
  WITH CHECK (
    bucket_id IN ('fotos_pacientes', 'exames')
    AND public.is_membro(auth.uid(), public.clinica_do_caminho(name))
  );

DROP POLICY IF EXISTS "Equipe apaga arquivos da clínica" ON storage.objects;
CREATE POLICY "Equipe apaga arquivos da clínica" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('fotos_pacientes', 'exames') AND (
      public.is_membro(auth.uid(), public.clinica_do_caminho(name))
      OR (public.clinica_do_caminho(name) IS NULL
          AND public.is_membro(auth.uid(), (SELECT id FROM public.clinicas WHERE slug = 'hgsodonto')))
    )
  );

COMMIT;

-- Depois de migrar os arquivos legados (scripts/migrar-arquivos-clinica.mjs) para o
-- prefixo clinica_id/, dá para remover o ramo de fallback (clinica_do_caminho IS NULL)
-- destas policies, deixando o isolamento estrito.

-- ===== 20261204_fase3_onboarding.sql =====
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
DROP POLICY IF EXISTS "Membro vê a própria clínica" ON public.clinicas;
CREATE POLICY "Membro vê a própria clínica" ON public.clinicas
  FOR SELECT TO authenticated USING (public.e_membro(auth.uid(), id));

DROP POLICY IF EXISTS "Membro vê a equipe da clínica" ON public.clinica_usuarios;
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

-- ===== 20261205_fase5_gating_por_plano.sql =====
-- SaaS multi-tenant — FASE 5: gating por plano (aditiva, reversível).
-- O plano Essencial (R$89) não inclui Financeiro/Comissões/Estoque/CRM
-- (ver hernanisouza.com.br/sorrigo/index.html, seção #planos). Até aqui essas
-- telas só eram escondidas no menu (Fase 5 do app); esta migração faz o mesmo
-- valer no banco, para que a restrição não dependa só do cliente confiar na UI.
--
-- Rodar UMA vez no SQL Editor, depois da Fase 4 (billing).

BEGIN;

-- Alguma clínica membro de _user_id, com clinica_id = _clinica_id, cujo plano
-- esteja em _planos? (replica is_membro + confere o plano numa função só, pra
-- não acrescentar mais uma viagem ao banco nas políticas.)
CREATE OR REPLACE FUNCTION public.is_membro_com_plano(_user_id uuid, _clinica_id uuid, _planos text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.clinica_usuarios cu
    JOIN public.clinicas c ON c.id = cu.clinica_id
    WHERE cu.user_id = _user_id
      AND cu.clinica_id = _clinica_id
      AND cu.ativo
      AND c.plano = ANY (_planos)
  )
$$;

GRANT EXECUTE ON FUNCTION public.is_membro_com_plano(uuid, uuid, text[]) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.is_membro_com_plano(uuid, uuid, text[]) FROM anon, PUBLIC;

-- Tabelas que exigem plano Consultório ou Sistema+site (tudo que o Essencial
-- não inclui): Financeiro, Comissões, Estoque e CRM.
DO $$
DECLARE
  t text;
  tabelas text[] := ARRAY[
    'financeiro_lancamentos', 'comissoes_pagamentos',
    'estoque_itens', 'estoque_movimentos',
    'crm_etapas', 'crm_negociacoes', 'crm_atividades'
  ];
BEGIN
  FOREACH t IN ARRAY tabelas LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE 'tabela % não existe, pulando', t;
      CONTINUE;
    END IF;
    EXECUTE format('DROP POLICY IF EXISTS "Somente equipe" ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY "Somente equipe" ON public.%I FOR ALL TO authenticated '
      'USING (public.is_membro_com_plano(auth.uid(), clinica_id, ARRAY[''consultorio'',''sistema_site''])) '
      'WITH CHECK (public.is_membro_com_plano(auth.uid(), clinica_id, ARRAY[''consultorio'',''sistema_site'']))', t);
  END LOOP;
END $$;

-- financeiro_cancelamentos é só leitura ("Equipe consulta" na Fase 2).
DROP POLICY IF EXISTS "Equipe consulta" ON public.financeiro_cancelamentos;
DROP POLICY IF EXISTS "Equipe consulta" ON public.financeiro_cancelamentos;
CREATE POLICY "Equipe consulta" ON public.financeiro_cancelamentos
  FOR SELECT TO authenticated
  USING (public.is_membro_com_plano(auth.uid(), clinica_id, ARRAY['consultorio','sistema_site']));

NOTIFY pgrst, 'reload schema';

COMMIT;

-- =====================================================================
-- Nota: isto só filtra LINHAS (RLS) — uma clínica Essencial passa a ver 0
-- resultados nessas tabelas, sem erro. O app (Fase 5) também esconde esses
-- itens do menu e mostra uma tela de "disponível no plano Consultório" ao
-- acessar a rota direto. O Painel continua liberado para todos os planos;
-- os widgets que dependem de financeiro/estoque simplesmente ficam vazios
-- para quem está no Essencial — é o comportamento esperado.
--
-- Reversão: recriar as mesmas políticas usando public.is_membro(...) em vez
-- de public.is_membro_com_plano(...) (volta ao predicado da Fase 2).

-- ===== 20261206_aviso_trial_vencendo.sql =====
-- SaaS multi-tenant — lembrete de trial vencendo por e-mail (aditiva).
-- Marca quando já avisamos o dono da clínica, para o cron diário não mandar
-- o mesmo e-mail duas vezes.

BEGIN;

ALTER TABLE public.clinicas
  ADD COLUMN IF NOT EXISTS trial_aviso_enviado_em timestamptz;

COMMIT;

-- ===== 20261207_tiss_preparo_convenios.sql =====
-- Preparo para integração TISS (futura): colunas não-sensíveis que identificam
-- a operadora no padrão TISS, sem armazenar nenhuma credencial ainda (isso só
-- entra quando houver uma operadora real homologada). Aditiva.

BEGIN;

ALTER TABLE public.convenios
  ADD COLUMN IF NOT EXISTS tiss_codigo_operadora text,
  ADD COLUMN IF NOT EXISTS tiss_webservice_url text;

COMMIT;

-- ===== 20261207b_denticao_overrides.sql =====
-- Override manual de dentição por posição no odontograma: quando a cronologia
-- por idade não bate com a boca real do paciente (dente decíduo retido,
-- sucessor que nunca vai nascer etc.), o dentista pode travar, por posição, se
-- mostra o dente permanente ou o decíduo correspondente. Chave é sempre o
-- número do dente permanente da posição; valor é 'PERMANENTE' ou 'DECIDUA'.
-- Aditiva.

BEGIN;

ALTER TABLE public.pacientes
  ADD COLUMN IF NOT EXISTS denticao_overrides jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMIT;

-- ===== 20261208_autorizacao_convenios.sql =====
-- Autorização de procedimentos por convênio.
-- 1) Regras de autorização de cada convênio (canal, prazo, perícia, documentos).
-- 2) Solicitações de autorização por paciente (status, senha, prazo, validade).
-- Aditiva: nada existente é alterado. Rodar UMA vez no SQL Editor do projeto.

BEGIN;

ALTER TABLE public.convenios
  ADD COLUMN IF NOT EXISTS autorizacao_canal text
    CHECK (autorizacao_canal IS NULL OR autorizacao_canal IN
      ('PORTAL', 'TELEFONE', 'EMAIL', 'PRESENCIAL', 'NAO_EXIGE')),
  ADD COLUMN IF NOT EXISTS autorizacao_url text,
  ADD COLUMN IF NOT EXISTS autorizacao_prazo_dias_uteis integer
    CHECK (autorizacao_prazo_dias_uteis IS NULL OR autorizacao_prazo_dias_uteis >= 0),
  ADD COLUMN IF NOT EXISTS autorizacao_prazo_complexo_dias_uteis integer
    CHECK (autorizacao_prazo_complexo_dias_uteis IS NULL OR autorizacao_prazo_complexo_dias_uteis >= 0),
  ADD COLUMN IF NOT EXISTS autorizacao_urgencia_dispensa boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS autorizacao_urgencia_prazo_dias_uteis integer
    CHECK (autorizacao_urgencia_prazo_dias_uteis IS NULL OR autorizacao_urgencia_prazo_dias_uteis >= 0),
  ADD COLUMN IF NOT EXISTS autorizacao_pericia_inicial boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS autorizacao_pericia_final boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS autorizacao_documentos text,
  ADD COLUMN IF NOT EXISTS autorizacao_instrucoes text;

CREATE TABLE IF NOT EXISTS public.autorizacoes_convenio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id uuid REFERENCES public.clinicas(id),
  paciente_id uuid NOT NULL REFERENCES public.pacientes(id) ON DELETE CASCADE,
  convenio_id uuid REFERENCES public.convenios(id) ON DELETE SET NULL,
  procedimentos text NOT NULL,
  dentes text,
  urgencia boolean NOT NULL DEFAULT false,
  alta_complexidade boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'A_SOLICITAR' CHECK (status IN
    ('A_SOLICITAR', 'AGUARDANDO', 'PERICIA_INICIAL', 'AUTORIZADA', 'NEGADA',
     'PERICIA_FINAL', 'CONCLUIDA', 'CANCELADA')),
  senha text,
  solicitada_em date,
  prazo_limite date,
  validade date,
  observacoes text,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS autorizacoes_convenio_paciente
  ON public.autorizacoes_convenio (paciente_id);
CREATE INDEX IF NOT EXISTS autorizacoes_convenio_clinica_status
  ON public.autorizacoes_convenio (clinica_id, status);

DROP TRIGGER IF EXISTS autorizacoes_convenio_clinica ON public.autorizacoes_convenio;
DROP TRIGGER IF EXISTS autorizacoes_convenio_clinica ON public.autorizacoes_convenio;
CREATE TRIGGER autorizacoes_convenio_clinica
  BEFORE INSERT ON public.autorizacoes_convenio
  FOR EACH ROW EXECUTE FUNCTION public.preencher_clinica_id();

ALTER TABLE public.autorizacoes_convenio ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Somente equipe" ON public.autorizacoes_convenio;
DROP POLICY IF EXISTS "Somente equipe" ON public.autorizacoes_convenio;
CREATE POLICY "Somente equipe" ON public.autorizacoes_convenio FOR ALL TO authenticated
  USING (public.is_membro(auth.uid(), clinica_id))
  WITH CHECK (public.is_membro(auth.uid(), clinica_id));

COMMIT;

-- ===== 20261208_importacao_easydental_ajustes.sql =====
-- Ajustes para a importação completa do Easy Dental, conforme diagnóstico do banco.
-- RLS e a regra "Somente equipe" já existiam nas tabelas novas; aqui entra só o
-- que faltava. Rodar UMA vez no SQL Editor. Idempotente.

BEGIN;

-- 1) Tirar o acesso anônimo (mesmo padrão das demais tabelas) ------------------

-- 2) autorizacoes_convenio: clinica_id obrigatório, índice e trigger -----------
UPDATE public.autorizacoes_convenio a
   SET clinica_id = p.clinica_id
  FROM public.pacientes p
 WHERE a.paciente_id = p.id AND a.clinica_id IS NULL;
ALTER TABLE public.autorizacoes_convenio ALTER COLUMN clinica_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS autorizacoes_convenio_clinica_idx
  ON public.autorizacoes_convenio (clinica_id);
DROP TRIGGER IF EXISTS set_clinica_id ON public.autorizacoes_convenio;
DROP TRIGGER IF EXISTS set_clinica_id ON public.autorizacoes_convenio;
CREATE TRIGGER set_clinica_id BEFORE INSERT ON public.autorizacoes_convenio
  FOR EACH ROW EXECUTE FUNCTION public.preencher_clinica_id();

-- 3) id_easydental onde falta, com o mesmo índice único parcial já usado -------
DO $$
DECLARE
  t text;
  tabelas text[] := ARRAY[
    'pacientes', 'odontograma_registros', 'financeiro_lancamentos',
    'paciente_pagamentos', 'exames_idoc', 'convenios', 'procedimentos',
    'anamneses', 'profissionais'
  ];
BEGIN
  FOREACH t IN ARRAY tabelas LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS id_easydental text', t);
    EXECUTE format(
      'CREATE UNIQUE INDEX IF NOT EXISTS %I ON public.%I (clinica_id, id_easydental) '
      'WHERE id_easydental IS NOT NULL', t || '_id_easydental', t);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- ===== 20261209_boletos.sql =====
-- Boletos do paciente emitidos pelo Mercado Pago (à vista ou parcelado).
-- Rodar UMA vez no SQL Editor, antes de configurar MERCADOPAGO_BOLETO_TOKEN.
-- A equipe só LÊ pelo navegador; quem grava são as rotas do servidor (service_role),
-- para ninguém marcar boleto como pago à mão.

BEGIN;

CREATE TABLE IF NOT EXISTS public.paciente_boletos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id uuid NOT NULL REFERENCES public.clinicas(id) ON DELETE CASCADE,
  paciente_id uuid NOT NULL REFERENCES public.pacientes(id) ON DELETE CASCADE,
  grupo_id uuid NOT NULL,
  parcela integer NOT NULL CHECK (parcela >= 1),
  total_parcelas integer NOT NULL CHECK (total_parcelas >= parcela),
  valor numeric(12,2) NOT NULL CHECK (valor > 0),
  vencimento date NOT NULL,
  descricao text NOT NULL,
  pagador jsonb NOT NULL,
  -- agendado: aguardando a data de emissão; emitindo: pedido em andamento.
  status text NOT NULL DEFAULT 'agendado'
    CHECK (status IN ('agendado', 'emitindo', 'pendente', 'pago', 'cancelado')),
  mp_payment_id text UNIQUE,
  link text,
  linha_digitavel text,
  erro text,
  pago_em date,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS paciente_boletos_paciente_idx ON public.paciente_boletos (paciente_id, vencimento);
CREATE INDEX IF NOT EXISTS paciente_boletos_agendados_idx ON public.paciente_boletos (vencimento) WHERE status = 'agendado';

ALTER TABLE public.paciente_boletos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Equipe consulta" ON public.paciente_boletos;
DROP POLICY IF EXISTS "Equipe consulta" ON public.paciente_boletos;
CREATE POLICY "Equipe consulta" ON public.paciente_boletos
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), clinica_id));

NOTIFY pgrst, 'reload schema';

COMMIT;

-- ===== 20261210_boletos_segunda_via.sql =====
-- 2ª via automática de boleto vencido, com multa e juros.
-- Rodar UMA vez no SQL Editor, ANTES de publicar o código.

BEGIN;

ALTER TABLE public.paciente_boletos
  ADD COLUMN IF NOT EXISTS segunda_via integer NOT NULL DEFAULT 0,
  -- Valor e vencimento da primeira emissão: base do cálculo (não há juro sobre juro).
  ADD COLUMN IF NOT EXISTS valor_original numeric(12,2),
  ADD COLUMN IF NOT EXISTS vencimento_original date,
  -- UNIQUE: um boleto só pode ser substituído uma vez.
  ADD COLUMN IF NOT EXISTS substitui_id uuid UNIQUE REFERENCES public.paciente_boletos(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- ===== 20261211_boletos_email.sql =====
-- Envio automático do boleto por e-mail: marca quando foi enviado, para não repetir.
-- Rodar UMA vez no SQL Editor, ANTES de publicar o código.

ALTER TABLE public.paciente_boletos ADD COLUMN IF NOT EXISTS email_enviado_em timestamptz;

NOTIFY pgrst, 'reload schema';

-- ===== 20261212_guarda_prontuario.sql =====
-- Guarda do prontuário (Código de Ética Odontológica e Lei 13.787/2018):
--   1) Paciente deixa de ser excluído: passa a ser ARQUIVADO (some das listas, mas
--      prontuário, exames e fotos ficam guardados).
--   2) Histórico do prontuário: toda inclusão, alteração ou exclusão em pacientes,
--      odontograma, anamnese e exames fica gravada (quem, quando, antes e depois).
--      O histórico não pode ser alterado nem apagado pelo sistema.
--   3) Registro permanente de cada backup baixado pelo desenvolvedor.
--
-- Rodar UMA vez no SQL Editor, ANTES de publicar o código.
--
-- Exceção controlada: uma rotina que precise mesmo apagar (o reset da demonstração,
-- ou a eliminação após o prazo legal de guarda) roda antes, na mesma transação:
--   SELECT set_config('sorrigo.permitir_exclusao', 'on', true);

BEGIN;

-- Liberação explícita para apagar (só vale dentro da transação que a pediu).
CREATE OR REPLACE FUNCTION public.exclusao_liberada()
RETURNS boolean LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce(current_setting('sorrigo.permitir_exclusao', true), '') = 'on';
$$;

-- 1) Arquivamento do paciente ----------------------------------------------------

ALTER TABLE public.pacientes ADD COLUMN IF NOT EXISTS arquivado_em timestamptz;
ALTER TABLE public.pacientes ADD COLUMN IF NOT EXISTS arquivado_por uuid;
ALTER TABLE public.pacientes ADD COLUMN IF NOT EXISTS motivo_arquivamento text;
CREATE INDEX IF NOT EXISTS pacientes_ativos_idx ON public.pacientes (clinica_id, nome) WHERE arquivado_em IS NULL;

-- Arquiva ou reativa (chamada só pela rota do servidor, que já conferiu o usuário).
-- Informa ao gatilho do histórico quem fez a mudança.
CREATE OR REPLACE FUNCTION public.arquivar_paciente(
  p_id uuid, p_arquivar boolean, p_motivo text, p_usuario_id uuid, p_usuario_email text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM set_config('sorrigo.usuario_id', coalesce(p_usuario_id::text, ''), true);
  PERFORM set_config('sorrigo.usuario_email', coalesce(p_usuario_email, ''), true);
  UPDATE public.pacientes
     SET arquivado_em = CASE WHEN p_arquivar THEN now() END,
         arquivado_por = CASE WHEN p_arquivar THEN p_usuario_id END,
         motivo_arquivamento = CASE WHEN p_arquivar THEN left(nullif(trim(p_motivo), ''), 500) END
   WHERE id = p_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.arquivar_paciente(uuid, boolean, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arquivar_paciente(uuid, boolean, text, uuid, text) TO service_role;

-- A exclusão definitiva saiu do sistema.
DROP FUNCTION IF EXISTS public.excluir_paciente(uuid);

CREATE OR REPLACE FUNCTION public.bloquear_exclusao_prontuario()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF public.exclusao_liberada() THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'O prontuário deve ser guardado: arquive o paciente em vez de excluir.'
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS pacientes_sem_exclusao ON public.pacientes;
DROP TRIGGER IF EXISTS pacientes_sem_exclusao ON public.pacientes;
CREATE TRIGGER pacientes_sem_exclusao BEFORE DELETE ON public.pacientes
  FOR EACH ROW EXECUTE FUNCTION public.bloquear_exclusao_prontuario();

-- 2) Histórico do prontuário -----------------------------------------------------

CREATE TABLE IF NOT EXISTS public.prontuario_historico (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- Sem chave estrangeira de propósito: o histórico sobrevive ao registro.
  clinica_id uuid,
  paciente_id uuid,
  tabela text NOT NULL,
  registro_id uuid NOT NULL,
  operacao text NOT NULL CHECK (operacao IN ('INSERT', 'UPDATE', 'DELETE')),
  dados_antes jsonb,
  dados_depois jsonb,
  usuario_id uuid,
  usuario_email text,
  em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS prontuario_historico_paciente_idx
  ON public.prontuario_historico (paciente_id, em DESC);

ALTER TABLE public.prontuario_historico ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Equipe consulta" ON public.prontuario_historico;
DROP POLICY IF EXISTS "Equipe consulta" ON public.prontuario_historico;
CREATE POLICY "Equipe consulta" ON public.prontuario_historico
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), clinica_id));

-- Só o gatilho (SECURITY DEFINER) grava; ninguém edita.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.prontuario_historico FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.historico_imutavel()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' AND public.exclusao_liberada() THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Registros de histórico não podem ser alterados nem apagados.'
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS prontuario_historico_imutavel ON public.prontuario_historico;
DROP TRIGGER IF EXISTS prontuario_historico_imutavel ON public.prontuario_historico;
CREATE TRIGGER prontuario_historico_imutavel BEFORE UPDATE OR DELETE ON public.prontuario_historico
  FOR EACH ROW EXECUTE FUNCTION public.historico_imutavel();

CREATE OR REPLACE FUNCTION public.registrar_historico_prontuario()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  antes jsonb := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END;
  depois jsonb := CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END;
  linha jsonb := coalesce(depois, antes);
BEGIN
  -- O reset da demonstração não deixa rastro.
  IF public.exclusao_liberada() THEN
    RETURN NULL;
  END IF;
  -- Alteração que não mudou nada: não registra.
  IF TG_OP = 'UPDATE' AND antes = depois THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.prontuario_historico
    (clinica_id, paciente_id, tabela, registro_id, operacao, dados_antes, dados_depois,
     usuario_id, usuario_email)
  VALUES (
    nullif(linha ->> 'clinica_id', '')::uuid,
    CASE WHEN TG_TABLE_NAME = 'pacientes' THEN (linha ->> 'id')::uuid
         ELSE nullif(linha ->> 'paciente_id', '')::uuid END,
    TG_TABLE_NAME,
    (linha ->> 'id')::uuid,
    TG_OP,
    antes,
    depois,
    -- Pelo navegador: o usuário logado. Pelas rotas do servidor (service_role):
    -- quem a rota informou em sorrigo.usuario_id / sorrigo.usuario_email.
    coalesce(auth.uid(), nullif(current_setting('sorrigo.usuario_id', true), '')::uuid),
    coalesce(auth.jwt() ->> 'email', nullif(current_setting('sorrigo.usuario_email', true), ''))
  );
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.registrar_historico_prontuario() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['pacientes', 'odontograma_registros', 'anamneses', 'exames_idoc'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_historico', t);
    EXECUTE format(
      'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON public.%I '
      'FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_prontuario()',
      t || '_historico', t);
  END LOOP;
END $$;

-- 3) Backups baixados pelo desenvolvedor ----------------------------------------

CREATE TABLE IF NOT EXISTS public.backups_desenvolvedor (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clinica_id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.backups_desenvolvedor ENABLE ROW LEVEL SECURITY;
-- A clínica vê quando os dados dela foram copiados.
DROP POLICY IF EXISTS "Equipe consulta" ON public.backups_desenvolvedor;
DROP POLICY IF EXISTS "Equipe consulta" ON public.backups_desenvolvedor;
CREATE POLICY "Equipe consulta" ON public.backups_desenvolvedor
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), clinica_id));
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.backups_desenvolvedor FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS backups_desenvolvedor_imutavel ON public.backups_desenvolvedor;
DROP TRIGGER IF EXISTS backups_desenvolvedor_imutavel ON public.backups_desenvolvedor;
CREATE TRIGGER backups_desenvolvedor_imutavel BEFORE UPDATE OR DELETE ON public.backups_desenvolvedor
  FOR EACH ROW EXECUTE FUNCTION public.historico_imutavel();

NOTIFY pgrst, 'reload schema';

COMMIT;

-- ===== 80_permissoes.sql =====
-- Demonstração: permissões básicas das tabelas criadas pelas migrations.
-- Projetos novos do Supabase não dão acesso automático às tabelas novas para os
-- papéis da API. Quem pode ver o quê continua decidido pelas regras de acesso
-- (RLS: só a equipe); aqui só se libera o uso das tabelas pela API.

BEGIN;

GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

COMMIT;

-- ===== 85_clinica_demo.sql =====
-- Demonstração: a clínica única, fictícia, com todos os recursos liberados.
UPDATE public.clinicas
   SET nome = 'Clínica Demonstração', plano = 'sistema_site', status = 'ativa', trial_ends_at = NULL
 WHERE slug = 'hgsodonto';

-- O servidor (service_role) confere o acesso por estas funções; projetos novos do
-- Supabase não liberam isso sozinhos.
GRANT EXECUTE ON FUNCTION public.tem_acesso(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_membro(uuid, uuid) TO service_role;

-- ===== 90_dados_demo.sql =====
-- Demonstração: dados 100% fictícios.
-- Cria a função public.demo_popular(), que APAGA todos os dados clínicos e
-- recria pacientes, agenda, odontogramas, orçamentos, financeiro, estoque e CRM
-- inventados. As datas são relativas a hoje, então a agenda sempre parece atual.
-- Rode de novo a qualquer momento para restaurar a demo:  SELECT public.demo_popular();
-- NUNCA rode isto no banco real da clínica.

BEGIN;

-- CPF com dígitos verificadores válidos, gerado a partir de um número qualquer.
CREATE OR REPLACE FUNCTION public.demo_cpf(semente integer)
RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  base text := lpad(((semente * 7919 + 123456) % 1000000000)::text, 9, '0');
  soma int; d1 int; d2 int; i int;
BEGIN
  soma := 0;
  FOR i IN 1..9 LOOP soma := soma + substr(base, i, 1)::int * (11 - i); END LOOP;
  d1 := 11 - soma % 11; IF d1 >= 10 THEN d1 := 0; END IF;
  soma := 0;
  FOR i IN 1..9 LOOP soma := soma + substr(base, i, 1)::int * (12 - i); END LOOP;
  soma := soma + d1 * 2;
  d2 := 11 - soma % 11; IF d2 >= 10 THEN d2 := 0; END IF;
  RETURN substr(base,1,3) || '.' || substr(base,4,3) || '.' || substr(base,7,3) || '-' || d1 || d2;
END $$;

CREATE OR REPLACE FUNCTION public.demo_popular()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  nomes text[] := ARRAY[
    'Ana Paula Ribeiro','Bruno Carvalho Lima','Camila Duarte Fonseca','Diego Martins Rocha',
    'Eduarda Nogueira Pires','Felipe Andrade Costa','Gabriela Moreira Teles','Henrique Batista Melo',
    'Isabela Cardoso Vieira','João Pedro Almeida','Juliana Freitas Barros','Lucas Gonçalves Prado',
    'Mariana Lopes Azevedo','Mateus Correia Dias','Natália Rezende Campos','Otávio Siqueira Neves',
    'Patrícia Monteiro Reis','Rafael Teixeira Brandão','Renata Farias Moura','Rodrigo Pacheco Antunes',
    'Sabrina Queiroz Lacerda','Thiago Rangel Cunha','Valéria Bastos Peixoto','Vinícius Leal Coutinho',
    'Yasmin Torres Macedo','Alberto Fontes Guerra','Beatriz Sampaio Vidal','Carlos Eduardo Mendes',
    'Daniela Rios Amaral','Fernando Vasconcelos Paiva'];
  profissoes text[] := ARRAY['Professora','Engenheiro','Advogada','Estudante','Enfermeira','Comerciante',
    'Analista de sistemas','Contador','Arquiteta','Aposentado','Designer','Motorista','Farmacêutica','Vendedor'];
  ruas text[] := ARRAY['Rua das Acácias','Av. dos Ipês','Rua do Bosque','Rua das Palmeiras','Av. Central',
    'Rua dos Girassóis','Rua Primavera','Av. das Flores'];
  alergias text[] := ARRAY[NULL,NULL,NULL,NULL,'Penicilina','Dipirona','Látex',NULL,'Anestésico com vasoconstritor',NULL];
  pac uuid[] := '{}';
  pid uuid;
  prof_hernani uuid; prof_ana uuid; prof_carlos uuid;
  conv_amil uuid; conv_odonto uuid;
  i int; d int; h int; dia date; st text; v_nome text; v_email text;
  horas time[] := ARRAY['08:00','08:30','09:00','10:00','10:30','11:00','13:30','14:00','15:00','16:00','16:30','17:00']::time[];
  procs_ag text[] := ARRAY['Avaliação / Consulta','Procedimento / Tratamento','Retorno / Revisão','Urgência / Dor','Manutenção Ortodôntica'];
  cores_ag text[] := ARRAY['#facc15','#86efac','#67e8f9','#fca5a5','#d8b4fe'];
  orc_id uuid;
  etapa uuid[];
  item_id uuid;
BEGIN
  -- Limpa tudo (ordem respeita as chaves estrangeiras). Na demonstração a guarda
  -- do prontuário é liberada só dentro desta transação (ver 20261212_guarda_prontuario.sql).
  PERFORM set_config('sorrigo.permitir_exclusao', 'on', true);
  DELETE FROM prontuario_historico; DELETE FROM backups_desenvolvedor;
  DELETE FROM crm_atividades; DELETE FROM crm_negociacoes;
  DELETE FROM comissoes_pagamentos; DELETE FROM financeiro_cancelamentos;
  DELETE FROM estoque_movimentos; DELETE FROM estoque_itens;
  DELETE FROM orcamentos; DELETE FROM anamneses;
  DELETE FROM agendamentos; DELETE FROM odontograma_registros;
  DELETE FROM paciente_pagamentos; DELETE FROM financeiro_lancamentos;
  DELETE FROM exames_idoc; DELETE FROM pacientes; DELETE FROM pacientes_excluidos;
  DELETE FROM profissionais; DELETE FROM convenios; DELETE FROM procedimentos_valores;

  -- Profissionais e convênios ----------------------------------------------------
  INSERT INTO profissionais (nome, nome_completo, cro, especialidade, cor, percentual_comissao, padrao)
  VALUES ('Dr. Hernani', 'Hernani Godinho de Souza', 'CRO-SP 00000', 'Clínica Geral', '#facc15', 0, true)
  RETURNING id INTO prof_hernani;
  INSERT INTO profissionais (nome, nome_completo, cro, especialidade, cor, percentual_comissao)
  VALUES ('Dra. Ana', 'Ana Beatriz Fictícia', 'CRO-SP 11111', 'Ortodontia', '#d8b4fe', 40)
  RETURNING id INTO prof_ana;
  INSERT INTO profissionais (nome, nome_completo, cro, especialidade, cor, percentual_comissao)
  VALUES ('Dr. Carlos', 'Carlos Exemplo Junior', 'CRO-SP 22222', 'Endodontia', '#67e8f9', 35)
  RETURNING id INTO prof_carlos;

  INSERT INTO convenios (nome, registro_ans, telefone, desconto_percentual, prazo_recebimento_dias)
  VALUES ('Sorriso Saúde (fictício)', '000001', '(11) 4000-0000', 15, 30) RETURNING id INTO conv_amil;
  INSERT INTO convenios (nome, registro_ans, telefone, desconto_percentual, prazo_recebimento_dias)
  VALUES ('OdontoPlus (fictício)', '000002', '(11) 4000-0001', 10, 45) RETURNING id INTO conv_odonto;

  -- Tabela de preços ---------------------------------------------------------------
  INSERT INTO procedimentos_valores (procedimento, especialidade, valor) VALUES
    ('Consulta Odontológica Inicial / Avaliação Clínica', 'Diagnóstico & Prevenção', 150),
    ('Profilaxia (Limpeza, Polimento Coronário e Jato de Bicarbonato)', 'Diagnóstico & Prevenção', 220),
    ('Aplicação Tópica de Flúor', 'Diagnóstico & Prevenção', 80),
    ('Radiografia Periapical', 'Diagnóstico & Prevenção', 60),
    ('Restauração em Resina Fotopolimerizável (1 Face)', 'Dentística (Restaurações & Estética)', 250),
    ('Restauração em Resina Fotopolimerizável (2 Faces)', 'Dentística (Restaurações & Estética)', 320),
    ('Restauração em Resina Fotopolimerizável (3 Faces - MOD)', 'Dentística (Restaurações & Estética)', 400),
    ('Clareamento Dental de Consultório (Laser/LED)', 'Dentística (Restaurações & Estética)', 1200),
    ('Faceta Direta em Resina Composta', 'Dentística (Restaurações & Estética)', 650),
    ('Tratamento Endodôntico Unirradicular (1 Canal)', 'Endodontia (Tratamento de Canal)', 800),
    ('Tratamento Endodôntico Multirradicular (3 ou mais Canais)', 'Endodontia (Tratamento de Canal)', 1400),
    ('Exodontia Simples', 'Cirurgia', 300),
    ('Coroa Total em Cerâmica', 'Prótese', 2200),
    ('Implante Dentário Unitário', 'Implantodontia', 3500);

  -- Pacientes ------------------------------------------------------------------------
  FOR i IN 1..array_length(nomes, 1) LOOP
    v_nome := nomes[i];
    v_email := lower(translate(split_part(v_nome, ' ', 1) || '.' || split_part(v_nome, ' ', array_length(string_to_array(v_nome, ' '), 1)),
                   'áàâãéêíóôõúçÁÉÍÓÚÇ', 'aaaaeeiooouc AEIOUC')) || '@example.com';
    INSERT INTO pacientes (nome, cpf, telefone, email, endereco, profissao, data_nascimento, alergias,
                           convenio, convenio_id, origem, consentimento_lgpd, consentimento_em, criado_em)
    VALUES (
      v_nome, demo_cpf(i), '(11) 90000-' || lpad((1000 + i)::text, 4, '0'), v_email,
      ruas[1 + i % array_length(ruas, 1)] || ', ' || (100 + i * 7) || ' — Cidade Exemplo/SP',
      profissoes[1 + i % array_length(profissoes, 1)],
      (current_date - ((18 + (i * 37) % 55) * 365 + i * 11) * interval '1 day')::date,
      alergias[1 + i % array_length(alergias, 1)],
      CASE WHEN i % 5 = 0 THEN 'Sorriso Saúde (fictício)' WHEN i % 7 = 0 THEN 'OdontoPlus (fictício)' END,
      CASE WHEN i % 5 = 0 THEN conv_amil WHEN i % 7 = 0 THEN conv_odonto END,
      CASE WHEN i % 4 = 0 THEN 'site' ELSE 'manual' END,
      true, now() - (i || ' days')::interval,
      now() - ((200 - i * 6) || ' days')::interval
    ) RETURNING id INTO pid;
    pac := pac || pid;
  END LOOP;

  -- Anamnese de alguns pacientes ---------------------------------------------------
  INSERT INTO anamneses (paciente_id, respostas, observacoes, atualizado_por)
  SELECT p,
         (SELECT jsonb_agg(jsonb_build_object(
                   'pergunta_id', q.id, 'pergunta', q.texto, 'tipo', q.tipo, 'gera_alerta', q.gera_alerta,
                   'resposta', CASE
                     WHEN q.tipo = 'TEXTO' THEN ''
                     WHEN q.ordem = 30 AND n % 3 = 0 THEN 'SIM'
                     WHEN q.ordem = 40 AND n % 4 = 0 THEN 'SIM'
                     WHEN q.ordem = 130 AND n % 5 = 0 THEN 'SIM'
                     ELSE 'NAO' END,
                   'detalhe', CASE WHEN q.ordem = 30 AND n % 3 = 0 THEN 'Penicilina' ELSE '' END)
                 ORDER BY q.ordem)
          FROM anamnese_perguntas q WHERE q.ativo),
         CASE WHEN n % 3 = 0 THEN 'Paciente relata alergia — conferir antes de prescrever.' END,
         'demo@sorrigo.com.br'
  FROM unnest(pac[1:12]) WITH ORDINALITY AS t(p, n);

  -- Odontograma: procedimentos realizados e planejados -------------------------------
  FOR i IN 1..array_length(pac, 1) LOOP
    INSERT INTO odontograma_registros (paciente_id, numero_dente, face, procedimento, status, valor, profissional_id, criado_em, realizado_em)
    VALUES
      (pac[i], 11 + (i % 7), 'Oclusal', 'Restauração em Resina Fotopolimerizável (1 Face)', 'REALIZADO', 250, prof_hernani,
         now() - ((60 + i) || ' days')::interval, now() - ((40 + i % 25) || ' days')::interval),
      (pac[i], 36, 'Dente Inteiro', 'Profilaxia (Limpeza, Polimento Coronário e Jato de Bicarbonato)', 'REALIZADO', 220, prof_hernani,
         now() - ((30 + i) || ' days')::interval, now() - ((i % 28) || ' days')::interval);
    IF i % 2 = 0 THEN
      INSERT INTO odontograma_registros (paciente_id, numero_dente, face, procedimento, status, valor, profissional_id)
      VALUES (pac[i], 46, 'Dente Inteiro', 'Tratamento Endodôntico Multirradicular (3 ou mais Canais)', 'PLANEJADO', 1400, prof_carlos),
             (pac[i], 24, 'Mesial, Oclusal', 'Restauração em Resina Fotopolimerizável (2 Faces)', 'PLANEJADO', 320, prof_hernani);
    END IF;
    IF i % 3 = 0 THEN
      INSERT INTO odontograma_registros (paciente_id, numero_dente, face, procedimento, status, valor, profissional_id)
      VALUES (pac[i], 21, 'Vestibular', 'Faceta Direta em Resina Composta', 'PLANEJADO', 650, prof_hernani),
             (pac[i], 38, 'Dente Inteiro', 'Exodontia Simples', 'OBSERVADO', 0, prof_hernani);
    END IF;
    IF i % 6 = 0 THEN
      INSERT INTO odontograma_registros (paciente_id, numero_dente, face, procedimento, status, valor, profissional_id, realizado_em)
      VALUES (pac[i], 26, 'Dente Inteiro', 'Tratamento Endodôntico Multirradicular (3 ou mais Canais)', 'REALIZADO', 1400, prof_carlos,
              now() - ((i % 20) || ' days')::interval);
    END IF;
  END LOOP;

  -- Agenda: semana passada, esta semana e a próxima ----------------------------------
  FOR d IN -7..14 LOOP
    dia := current_date + d;
    CONTINUE WHEN extract(isodow FROM dia) IN (6, 7);  -- sem fim de semana
    FOR h IN 1..array_length(horas, 1) LOOP
      CONTINUE WHEN (h + d) % 3 = 0;  -- deixa horários livres
      i := 1 + abs(h * 7 + d * 5) % array_length(pac, 1);
      st := CASE
        WHEN d < 0 THEN (ARRAY['ATENDIDO','ATENDIDO','ATENDIDO','FALTOU','ATENDIDO'])[1 + abs(h + d) % 5]
        WHEN d = 0 AND horas[h] < localtime THEN 'ATENDIDO'
        WHEN d <= 3 THEN (ARRAY['CONFIRMADO','CONFIRMADO','AGENDADO','DESMARCADO'])[1 + abs(h + d) % 4]
        ELSE 'AGENDADO' END;
      INSERT INTO agendamentos (data, data_consulta, hora_inicio, duracao_minutos, duracao_min, paciente_id, paciente_nome,
                                procedimento, prestador, unidade, status, cor, categoria,
                                lembrete_enviado_em, lembrete_canal, confirmado_em, confirmado_por)
      SELECT dia, dia, horas[h], CASE WHEN h % 4 = 1 THEN 60 ELSE 30 END, CASE WHEN h % 4 = 1 THEN 60 ELSE 30 END,
             pac[i], p.nome, procs_ag[1 + (h + d) % 5],
             CASE WHEN h % 5 = 0 THEN 'Dra. Ana' WHEN h % 7 = 0 THEN 'Dr. Carlos' ELSE 'Dr. Hernani' END,
             'Clínica Principal', st, cores_ag[1 + (h + d) % 5], 'paciente',
             CASE WHEN d BETWEEN 0 AND 3 THEN now() - interval '20 hours' END,
             CASE WHEN d BETWEEN 0 AND 3 THEN (ARRAY['WHATSAPP','EMAIL'])[1 + h % 2] END,
             CASE WHEN st IN ('CONFIRMADO','DESMARCADO') THEN now() - interval '5 hours' END,
             CASE WHEN st IN ('CONFIRMADO','DESMARCADO') THEN 'paciente' END
      FROM pacientes p WHERE p.id = pac[i];
    END LOOP;
    -- Um compromisso por semana
    IF extract(isodow FROM dia) = 3 THEN
      INSERT INTO agendamentos (data, data_consulta, hora_inicio, duracao_minutos, duracao_min, paciente_nome, procedimento,
                                prestador, unidade, status, cor, categoria)
      VALUES (dia, dia, '12:00', 60, 60, 'Reunião de equipe', 'COMPROMISSO • Reunião', 'Dr. Hernani',
              'Clínica Principal', 'AGENDADO', '#cbd5e1', 'compromisso');
    END IF;
  END LOOP;

  -- Orçamentos ------------------------------------------------------------------------
  FOR i IN 1..10 LOOP
    INSERT INTO orcamentos (paciente_id, profissional_id, tipo, convenio_id, itens, subtotal, desconto, total, entrada,
                            parcelas, forma_pagamento, validade, status, enviado_em, aprovado_em, aprovado_pelo_paciente, criado_em)
    SELECT pac[i * 2], prof_hernani,
           CASE WHEN i % 4 = 0 THEN 'CONVENIO' ELSE 'PARTICULAR' END,
           CASE WHEN i % 4 = 0 THEN conv_amil END,
           coalesce(jsonb_agg(jsonb_build_object('registro_id', o.id, 'procedimento', o.procedimento,
                                                 'dente', o.numero_dente, 'face', o.face, 'valor', o.valor)), '[]'),
           coalesce(sum(o.valor), 0), CASE WHEN i % 3 = 0 THEN 100 ELSE 0 END,
           coalesce(sum(o.valor), 0) - CASE WHEN i % 3 = 0 THEN 100 ELSE 0 END,
           CASE WHEN i % 2 = 0 THEN 300 ELSE 0 END, 1 + i % 6, 'Cartão de crédito',
           current_date + 30 - i,
           (ARRAY['APROVADO','ENVIADO','RASCUNHO','APROVADO','RECUSADO'])[1 + i % 5],
           CASE WHEN i % 5 <> 2 THEN now() - ((i + 3) || ' days')::interval END,
           CASE WHEN i % 5 IN (0, 3) THEN now() - ((i + 1) || ' days')::interval END,
           i % 5 IN (0, 3),
           now() - ((i + 5) || ' days')::interval
    FROM odontograma_registros o
    WHERE o.paciente_id = pac[i * 2] AND o.status = 'PLANEJADO';
  END LOOP;

  -- Financeiro da clínica (receitas e despesas dos últimos 3 meses) -------------------
  FOR d IN 0..89 LOOP
    dia := current_date - d;
    CONTINUE WHEN extract(isodow FROM dia) IN (6, 7);
    i := 1 + d % array_length(pac, 1);
    INSERT INTO financeiro_lancamentos (paciente_id, tipo, categoria, descricao, valor, forma_pagamento, status, data_vencimento, criado_por)
    VALUES (pac[i], 'RECEITA', 'Tratamento Odontológico',
            (ARRAY['Restauração','Limpeza','Tratamento de canal','Clareamento','Consulta'])[1 + d % 5],
            (ARRAY[250, 220, 1400, 1200, 150])[1 + d % 5],
            (ARRAY['PIX','Cartão de crédito','Cartão de débito','Dinheiro'])[1 + d % 4],
            CASE WHEN d < 10 AND d % 3 = 0 THEN 'PENDENTE' ELSE 'PAGO' END, dia, 'demo@sorrigo.com.br');
  END LOOP;
  FOR d IN 0..2 LOOP
    dia := (date_trunc('month', current_date) - (d || ' months')::interval)::date;
    INSERT INTO financeiro_lancamentos (tipo, categoria, descricao, valor, forma_pagamento, status, data_vencimento, criado_por) VALUES
      ('DESPESA', 'Aluguel', 'Aluguel do consultório', 3200, 'PIX', 'PAGO', dia + 4, 'demo@sorrigo.com.br'),
      ('DESPESA', 'Materiais / Dental', 'Compra de materiais — Dental Exemplo', 1850, 'Boleto', CASE WHEN d = 0 THEN 'PENDENTE' ELSE 'PAGO' END, dia + 14, 'demo@sorrigo.com.br'),
      ('DESPESA', 'Laboratório', 'Laboratório de prótese (coroas)', 980, 'PIX', 'PAGO', dia + 19, 'demo@sorrigo.com.br'),
      ('DESPESA', 'Salários', 'Salário — auxiliar de saúde bucal', 2400, 'PIX', 'PAGO', dia + 5, 'demo@sorrigo.com.br');
  END LOOP;

  -- Pagamentos lançados na ficha dos pacientes ----------------------------------------
  INSERT INTO paciente_pagamentos (paciente_id, data_pagamento, valor, forma_pagamento, parcelas, observacao, criado_por)
  SELECT pac[n], current_date - (n * 2), (ARRAY[250, 470, 1400, 220])[1 + n % 4],
         (ARRAY['PIX','Cartão de crédito','Dinheiro'])[1 + n % 3], 1 + n % 3, 'Pagamento de procedimento realizado',
         'demo@sorrigo.com.br'
  FROM generate_series(1, 20) n;

  -- Exames (registros sem arquivo) --------------------------------------------------------
  INSERT INTO exames_idoc (paciente_id, titulo, tipo, dente_relacionado, data_exame)
  SELECT pac[n], (ARRAY['Radiografia panorâmica','Radiografia periapical','Tomografia'])[1 + n % 3],
         (ARRAY['PANORAMICA','PERIAPICAL','TOMOGRAFIA'])[1 + n % 3], CASE WHEN n % 3 = 1 THEN 46 END,
         current_date - n * 9
  FROM generate_series(1, 8) n;

  -- Estoque ---------------------------------------------------------------------------
  INSERT INTO estoque_itens (nome, categoria, unidade, quantidade, quantidade_minima, custo_unitario, fornecedor, validade) VALUES
    ('Resina composta A2', 'Dentística', 'seringa', 0, 4, 89.90, 'Dental Exemplo', current_date + 300),
    ('Anestésico lidocaína 2%', 'Anestesia', 'caixa', 0, 2, 145.00, 'Dental Exemplo', current_date + 180),
    ('Luvas de procedimento M', 'Descartáveis', 'caixa', 0, 5, 32.50, 'Distribuidora Fictícia', NULL),
    ('Sugador descartável', 'Descartáveis', 'pacote', 0, 3, 12.90, 'Distribuidora Fictícia', NULL),
    ('Ácido fosfórico 37%', 'Dentística', 'seringa', 0, 3, 18.00, 'Dental Exemplo', current_date + 25),
    ('Lima endodôntica K #15', 'Endodontia', 'caixa', 0, 2, 54.00, 'Endo Exemplo', NULL),
    ('Gel clareador 35%', 'Estética', 'kit', 0, 2, 210.00, 'Dental Exemplo', current_date + 90);
  -- As entradas/saídas atualizam a quantidade pelo gatilho do estoque.
  FOR item_id IN SELECT id FROM estoque_itens LOOP
    INSERT INTO estoque_movimentos (item_id, tipo, quantidade, motivo, criado_por)
    VALUES (item_id, 'ENTRADA', 10, 'Compra inicial', 'demo@sorrigo.com.br');
  END LOOP;
  INSERT INTO estoque_movimentos (item_id, tipo, quantidade, motivo, criado_por)
  SELECT e.id, 'SAIDA', CASE WHEN e.nome LIKE 'Anestésico%' THEN 9 WHEN e.nome LIKE 'Resina%' THEN 7 ELSE 3 END,
         'Uso em atendimentos', 'demo@sorrigo.com.br'
  FROM estoque_itens e;

  -- CRM: funil de vendas --------------------------------------------------------------
  SELECT array_agg(id ORDER BY ordem) INTO etapa FROM crm_etapas;
  IF etapa IS NOT NULL THEN
    INSERT INTO crm_negociacoes (etapa_id, nome, telefone, email, origem, campanha, procedimento_interesse,
                                 valor_estimado, responsavel_id, proxima_acao, proxima_acao_em, criado_por)
    VALUES
      (etapa[1], 'Lead Instagram — Clareamento', '(11) 90000-2001', 'lead1@example.com', 'Instagram', 'Clareamento de verão', 'Clareamento Dental de Consultório (Laser/LED)', 1200, prof_hernani, 'Ligar para agendar avaliação', current_date + 1, 'demo@sorrigo.com.br'),
      (etapa[1], 'Lead Google — Implante', '(11) 90000-2002', 'lead2@example.com', 'Google', NULL, 'Implante Dentário Unitário', 3500, prof_hernani, 'Enviar mensagem no WhatsApp', current_date, 'demo@sorrigo.com.br'),
      (etapa[least(2, array_length(etapa, 1))], 'Indicação — Facetas', '(11) 90000-2003', 'lead3@example.com', 'Indicação', NULL, 'Faceta Direta em Resina Composta', 2600, prof_hernani, 'Avaliação marcada', current_date + 3, 'demo@sorrigo.com.br'),
      (etapa[least(3, array_length(etapa, 1))], 'Site — Tratamento de canal', '(11) 90000-2004', 'lead4@example.com', 'Site', NULL, 'Tratamento Endodôntico Multirradicular (3 ou mais Canais)', 1400, prof_carlos, 'Cobrar retorno do orçamento', current_date + 2, 'demo@sorrigo.com.br'),
      (etapa[least(3, array_length(etapa, 1))], 'Instagram — Ortodontia', '(11) 90000-2005', 'lead5@example.com', 'Instagram', 'Sorriso alinhado', 'Aparelho ortodôntico', 4800, prof_ana, 'Enviar orçamento', current_date + 4, 'demo@sorrigo.com.br');
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.demo_popular() FROM PUBLIC, anon, authenticated;

SELECT public.demo_popular();

COMMIT;

-- Opcional: restaurar a demo todo dia às 3h (Brasília). Ative a extensão pg_cron
-- em Database → Extensions e rode, separado:
--   SELECT cron.schedule('restaurar-demo', '0 6 * * *', 'SELECT public.demo_popular()');
