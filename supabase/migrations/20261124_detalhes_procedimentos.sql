
BEGIN;

ALTER TABLE public.odontograma_registros
  ADD COLUMN IF NOT EXISTS detalhes jsonb;

COMMENT ON COLUMN public.odontograma_registros.detalhes IS
  'Dados técnicos do procedimento: {"endodontia": {...}} ou {"implante": {...}}.';

CREATE INDEX IF NOT EXISTS odontograma_registros_detalhes
  ON public.odontograma_registros USING gin (detalhes);

ALTER TABLE public.odontograma_registros ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.odontograma_registros FROM anon;
DROP POLICY IF EXISTS "Somente equipe" ON public.odontograma_registros;
CREATE POLICY "Somente equipe" ON public.odontograma_registros
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

NOTIFY pgrst, 'reload schema';

COMMIT;
