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
