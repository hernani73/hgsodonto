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
