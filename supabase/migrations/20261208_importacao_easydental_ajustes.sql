-- Ajustes para a importação completa do Easy Dental, conforme diagnóstico do banco.
-- RLS e a regra "Somente equipe" já existiam nas tabelas novas; aqui entra só o
-- que faltava. Rodar UMA vez no SQL Editor. Idempotente.

BEGIN;

-- 1) Tirar o acesso anônimo (mesmo padrão das demais tabelas) ------------------
REVOKE ALL ON public.fluxo_caixa, public.fornecedores, public.retornos,
              public.recibos, public.autorizacoes_convenio FROM anon;

-- 2) autorizacoes_convenio: clinica_id obrigatório, índice e trigger -----------
UPDATE public.autorizacoes_convenio a
   SET clinica_id = p.clinica_id
  FROM public.pacientes p
 WHERE a.paciente_id = p.id AND a.clinica_id IS NULL;
ALTER TABLE public.autorizacoes_convenio ALTER COLUMN clinica_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS autorizacoes_convenio_clinica_idx
  ON public.autorizacoes_convenio (clinica_id);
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
