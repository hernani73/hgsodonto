-- Demonstração: permissões básicas das tabelas criadas pelas migrations.
-- Projetos novos do Supabase não dão acesso automático às tabelas novas para os
-- papéis da API. Quem pode ver o quê continua decidido pelas regras de acesso
-- (RLS: só a equipe); aqui só se libera o uso das tabelas pela API.

BEGIN;

GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

COMMIT;
