-- PARTE 2 de 2: regras de acesso. Rode só depois da parte 1.

BEGIN;

-- 2) Tabelas do gerenciador: só a equipe -------------------------------------
-- Apaga as regras antigas (que liberavam para qualquer logado) e cria uma única
-- regra: lê e escreve quem for da equipe. O servidor (service_role) continua
-- passando por cima das regras, como hoje.

DO $$
DECLARE
  tabela text;
  pol record;
BEGIN
  FOREACH tabela IN ARRAY ARRAY[
    'pacientes', 'pacientes_excluidos', 'agendamentos', 'odontograma_registros',
    'paciente_pagamentos', 'financeiro_lancamentos', 'exames_idoc',
    'exames_idoc_backup_fase1', 'procedimentos', 'procedimentos_valores'
  ]
  LOOP
    IF to_regclass('public.' || tabela) IS NULL THEN
      RAISE NOTICE 'tabela % não existe, pulando', tabela;
      CONTINUE;
    END IF;

    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tabela LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', pol.policyname, tabela);
    END LOOP;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tabela);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', tabela);
    EXECUTE format(
      'CREATE POLICY "Somente equipe" ON public.%I FOR ALL TO authenticated '
      'USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()))',
      tabela
    );
  END LOOP;
END $$;

-- Exclusão de paciente: só pelo servidor (rota /api/pacientes/[id]).
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p
           WHERE p.proname = 'excluir_paciente' AND p.pronamespace = 'public'::regnamespace LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;

-- 3) Arquivos (fotos e exames): enviar, trocar e apagar só a equipe -----------
-- Observação: os buckets estão como "public", então quem tiver o link de um
-- arquivo ainda consegue abri-lo. Tornar os buckets privados é um passo à parte.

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

CREATE POLICY "Equipe lê arquivos do gerenciador" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id IN ('fotos_pacientes', 'exames') AND public.is_staff(auth.uid()));
CREATE POLICY "Equipe envia arquivos do gerenciador" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('fotos_pacientes', 'exames') AND public.is_staff(auth.uid()));
CREATE POLICY "Equipe altera arquivos do gerenciador" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id IN ('fotos_pacientes', 'exames') AND public.is_staff(auth.uid()))
  WITH CHECK (bucket_id IN ('fotos_pacientes', 'exames') AND public.is_staff(auth.uid()));
CREATE POLICY "Equipe apaga arquivos do gerenciador" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id IN ('fotos_pacientes', 'exames') AND public.is_staff(auth.uid()));

COMMIT;

-- Conferência (rode depois, separado):
-- SELECT u.email, r.role FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id;
-- SELECT tablename, policyname FROM pg_policies WHERE schemaname IN ('public','storage') ORDER BY 1;
