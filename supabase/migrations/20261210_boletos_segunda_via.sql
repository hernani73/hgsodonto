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
