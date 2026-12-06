-- Preparo para integração TISS (futura): colunas não-sensíveis que identificam
-- a operadora no padrão TISS, sem armazenar nenhuma credencial ainda (isso só
-- entra quando houver uma operadora real homologada). Aditiva.

BEGIN;

ALTER TABLE public.convenios
  ADD COLUMN IF NOT EXISTS tiss_codigo_operadora text,
  ADD COLUMN IF NOT EXISTS tiss_webservice_url text;

COMMIT;
