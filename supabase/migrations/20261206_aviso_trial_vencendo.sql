-- SaaS multi-tenant — lembrete de trial vencendo por e-mail (aditiva).
-- Marca quando já avisamos o dono da clínica, para o cron diário não mandar
-- o mesmo e-mail duas vezes.

BEGIN;

ALTER TABLE public.clinicas
  ADD COLUMN IF NOT EXISTS trial_aviso_enviado_em timestamptz;

COMMIT;
