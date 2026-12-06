-- Demonstração: a clínica única, fictícia, com todos os recursos liberados.
UPDATE public.clinicas
   SET nome = 'Clínica Demonstração', plano = 'sistema_site', status = 'ativa', trial_ends_at = NULL
 WHERE slug = 'hgsodonto';

-- O servidor (service_role) confere o acesso por estas funções; projetos novos do
-- Supabase não liberam isso sozinhos.
GRANT EXECUTE ON FUNCTION public.tem_acesso(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_membro(uuid, uuid) TO service_role;
