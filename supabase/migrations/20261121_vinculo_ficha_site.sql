-- Vínculo entre a ficha do site (public.profiles) e o paciente (public.pacientes).
-- Rodar UMA vez no SQL Editor do projeto hgsdental, depois das partes a–d.
-- IMPORTANTE: rode ANTES de publicar a versão nova da rota
-- /api/pacientes/importar-site, que já usa a coluna site_profile_id.
--
-- Por quê: o CPF da ficha é digitado pelo próprio paciente no site e ninguém
-- confere. Antes, a rota casava ficha e paciente pelo CPF, então quem criasse
-- uma conta no site com o CPF de outra pessoa sobrescrevia o cadastro dela
-- (nome, telefone, e-mail, endereço) no gerenciador. Agora o vínculo é pelo id
-- da ficha, e uma ficha nova com CPF já existente só completa campos vazios.

BEGIN;

ALTER TABLE public.pacientes
  ADD COLUMN IF NOT EXISTS site_profile_id uuid UNIQUE
  REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Vincula os pacientes que já vieram do site à ficha de mesmo CPF.
-- Se mais de uma ficha tiver o mesmo CPF, fica a mais antiga.
UPDATE public.pacientes pa
SET site_profile_id = f.id
FROM (
  SELECT DISTINCT ON (regexp_replace(cpf, '\D', '', 'g'))
         id, regexp_replace(cpf, '\D', '', 'g') AS cpf_numeros
  FROM public.profiles
  WHERE cpf IS NOT NULL
  ORDER BY regexp_replace(cpf, '\D', '', 'g'), created_at
) f
WHERE pa.origem = 'site'
  AND pa.site_profile_id IS NULL
  AND regexp_replace(pa.cpf, '\D', '', 'g') = f.cpf_numeros
  AND NOT EXISTS (SELECT 1 FROM public.pacientes x WHERE x.site_profile_id = f.id);

COMMIT;

-- Conferência (rode depois, separado):
-- SELECT count(*) FILTER (WHERE site_profile_id IS NOT NULL) AS vinculados,
--        count(*) FILTER (WHERE origem = 'site') AS do_site
-- FROM public.pacientes;
