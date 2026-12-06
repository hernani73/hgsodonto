-- Envio automático do boleto por e-mail: marca quando foi enviado, para não repetir.
-- Rodar UMA vez no SQL Editor, ANTES de publicar o código.

ALTER TABLE public.paciente_boletos ADD COLUMN IF NOT EXISTS email_enviado_em timestamptz;

NOTIFY pgrst, 'reload schema';
