-- SaaS multi-tenant — FASE 2b: isolamento do Storage por clínica.
-- Os buckets fotos_pacientes/exames passam a isolar por clínica usando o 1º
-- segmento do caminho do arquivo como clinica_id (ex.: "<clinica_id>/<paciente>_...").
-- Enquanto os arquivos antigos (sem prefixo de clínica) não forem migrados, um
-- FALLBACK os mantém acessíveis apenas à clínica #1 (hgsodonto). Assim nada quebra.
--
-- Pré-requisito: Fases 0, 1 e 2 aplicadas. Rodar UMA vez no SQL Editor (staging antes).
-- O código do app passa a enviar os arquivos já com o prefixo clinica_id/ (ver src/lib/clinica.ts).

BEGIN;

-- Extrai a clínica do caminho: devolve o id SÓ se o 1º segmento for uma clínica real.
-- Caminhos antigos (flat "<paciente>_ts.jpg" ou folder "<paciente>/arquivo") devolvem NULL.
CREATE OR REPLACE FUNCTION public.clinica_do_caminho(_name text)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE seg text := split_part(_name, '/', 1); c uuid;
BEGIN
  BEGIN c := seg::uuid; EXCEPTION WHEN others THEN RETURN NULL; END;
  RETURN (SELECT id FROM public.clinicas WHERE id = c);
END $$;

GRANT EXECUTE ON FUNCTION public.clinica_do_caminho(text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.clinica_do_caminho(text) FROM anon, PUBLIC;

-- Remove as policies antigas (is_staff) dos buckets do gerenciador.
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND (coalesce(qual, '') || coalesce(with_check, '')) ~ '(fotos_pacientes|exames)'
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

-- Novas policies: isola pelo prefixo de clínica; fallback só p/ arquivos legados da clínica #1.
-- (SELECT/UPDATE/DELETE têm o fallback; INSERT exige o prefixo correto — novos uploads já vêm certos.)
CREATE POLICY "Equipe lê arquivos da clínica" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN ('fotos_pacientes', 'exames') AND (
      public.is_membro(auth.uid(), public.clinica_do_caminho(name))
      OR (public.clinica_do_caminho(name) IS NULL
          AND public.is_membro(auth.uid(), (SELECT id FROM public.clinicas WHERE slug = 'hgsodonto')))
    )
  );

CREATE POLICY "Equipe envia arquivos da clínica" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('fotos_pacientes', 'exames')
    AND public.is_membro(auth.uid(), public.clinica_do_caminho(name))
  );

CREATE POLICY "Equipe altera arquivos da clínica" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('fotos_pacientes', 'exames') AND (
      public.is_membro(auth.uid(), public.clinica_do_caminho(name))
      OR (public.clinica_do_caminho(name) IS NULL
          AND public.is_membro(auth.uid(), (SELECT id FROM public.clinicas WHERE slug = 'hgsodonto')))
    )
  )
  WITH CHECK (
    bucket_id IN ('fotos_pacientes', 'exames')
    AND public.is_membro(auth.uid(), public.clinica_do_caminho(name))
  );

CREATE POLICY "Equipe apaga arquivos da clínica" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('fotos_pacientes', 'exames') AND (
      public.is_membro(auth.uid(), public.clinica_do_caminho(name))
      OR (public.clinica_do_caminho(name) IS NULL
          AND public.is_membro(auth.uid(), (SELECT id FROM public.clinicas WHERE slug = 'hgsodonto')))
    )
  );

COMMIT;

-- Depois de migrar os arquivos legados (scripts/migrar-arquivos-clinica.mjs) para o
-- prefixo clinica_id/, dá para remover o ramo de fallback (clinica_do_caminho IS NULL)
-- destas policies, deixando o isolamento estrito.
