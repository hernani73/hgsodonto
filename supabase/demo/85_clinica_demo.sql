-- Demonstração: a clínica única, fictícia, com todos os recursos liberados.
UPDATE public.clinicas
   SET nome = 'Clínica Demonstração', plano = 'sistema_site', status = 'ativa', trial_ends_at = NULL
 WHERE slug = 'hgsodonto';
