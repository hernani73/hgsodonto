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
CREATE TRIGGER autorizacoes_convenio_clinica
  BEFORE INSERT ON public.autorizacoes_convenio
  FOR EACH ROW EXECUTE FUNCTION public.preencher_clinica_id();

ALTER TABLE public.autorizacoes_convenio ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Somente equipe" ON public.autorizacoes_convenio;
CREATE POLICY "Somente equipe" ON public.autorizacoes_convenio FOR ALL TO authenticated
  USING (public.is_membro(auth.uid(), clinica_id))
  WITH CHECK (public.is_membro(auth.uid(), clinica_id));

COMMIT;
