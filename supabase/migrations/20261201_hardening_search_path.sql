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
