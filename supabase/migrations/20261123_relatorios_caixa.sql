
BEGIN;

ALTER TABLE public.paciente_pagamentos
  ADD COLUMN IF NOT EXISTS criado_em timestamptz,
  ADD COLUMN IF NOT EXISTS criado_por text;
ALTER TABLE public.paciente_pagamentos ALTER COLUMN criado_em SET DEFAULT now();

ALTER TABLE public.financeiro_lancamentos
  ADD COLUMN IF NOT EXISTS criado_em timestamptz,
  ADD COLUMN IF NOT EXISTS criado_por text,
  ADD COLUMN IF NOT EXISTS baixado_em timestamptz,
  ADD COLUMN IF NOT EXISTS baixado_por text;
ALTER TABLE public.financeiro_lancamentos ALTER COLUMN criado_em SET DEFAULT now();

CREATE OR REPLACE FUNCTION public.usuario_atual_email()
RETURNS text LANGUAGE sql STABLE AS $$
  SELECT nullif(auth.jwt() ->> 'email', '')
$$;

CREATE OR REPLACE FUNCTION public.caixa_registrar_autor()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.criado_em := now();
    NEW.criado_por := coalesce(public.usuario_atual_email(), NEW.criado_por, 'sistema');
  END IF;

  IF TG_TABLE_NAME = 'financeiro_lancamentos' THEN
    IF NEW.status = 'PAGO' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'PAGO') THEN
      NEW.baixado_em := now();
      NEW.baixado_por := coalesce(public.usuario_atual_email(), 'sistema');
    ELSIF NEW.status <> 'PAGO' THEN
      NEW.baixado_em := NULL;
      NEW.baixado_por := NULL;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS caixa_registrar_autor ON public.paciente_pagamentos;
CREATE TRIGGER caixa_registrar_autor
  BEFORE INSERT ON public.paciente_pagamentos
  FOR EACH ROW EXECUTE FUNCTION public.caixa_registrar_autor();

DROP TRIGGER IF EXISTS caixa_registrar_autor ON public.financeiro_lancamentos;
CREATE TRIGGER caixa_registrar_autor
  BEFORE INSERT OR UPDATE OF status ON public.financeiro_lancamentos
  FOR EACH ROW EXECUTE FUNCTION public.caixa_registrar_autor();

CREATE TABLE IF NOT EXISTS public.financeiro_cancelamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  origem text NOT NULL CHECK (origem IN ('PAGAMENTO_PACIENTE', 'LANCAMENTO')),
  registro_id uuid,
  acao text NOT NULL CHECK (acao IN ('EXCLUIDO', 'ESTORNADO')),
  tipo text,
  status_anterior text,
  paciente_id uuid,
  descricao text,
  valor numeric(12,2),
  forma_pagamento text,
  data_movimento date,
  dados jsonb NOT NULL,
  usuario text NOT NULL,
  em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS financeiro_cancelamentos_em ON public.financeiro_cancelamentos (em DESC);

CREATE OR REPLACE FUNCTION public.caixa_registrar_cancelamento()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  usuario text := coalesce(public.usuario_atual_email(), 'sistema');
BEGIN
  IF TG_TABLE_NAME = 'paciente_pagamentos' THEN
    INSERT INTO public.financeiro_cancelamentos
      (origem, registro_id, acao, tipo, status_anterior, paciente_id, descricao, valor,
       forma_pagamento, data_movimento, dados, usuario)
    VALUES
      ('PAGAMENTO_PACIENTE', OLD.id, 'EXCLUIDO', 'RECEITA', 'PAGO', OLD.paciente_id,
       coalesce(nullif(OLD.observacao, ''), 'Pagamento de paciente'), OLD.valor,
       OLD.forma_pagamento, OLD.data_pagamento, to_jsonb(OLD), usuario);
    RETURN OLD;
  END IF;

  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.financeiro_cancelamentos
      (origem, registro_id, acao, tipo, status_anterior, paciente_id, descricao, valor,
       forma_pagamento, data_movimento, dados, usuario)
    VALUES
      ('LANCAMENTO', OLD.id, 'EXCLUIDO', OLD.tipo, OLD.status, OLD.paciente_id, OLD.descricao,
       OLD.valor, OLD.forma_pagamento, OLD.data_vencimento, to_jsonb(OLD), usuario);
    RETURN OLD;
  END IF;

  IF OLD.status = 'PAGO' AND NEW.status IS DISTINCT FROM 'PAGO' THEN
    INSERT INTO public.financeiro_cancelamentos
      (origem, registro_id, acao, tipo, status_anterior, paciente_id, descricao, valor,
       forma_pagamento, data_movimento, dados, usuario)
    VALUES
      ('LANCAMENTO', OLD.id, 'ESTORNADO', OLD.tipo, OLD.status, OLD.paciente_id, OLD.descricao,
       OLD.valor, OLD.forma_pagamento, OLD.data_vencimento, to_jsonb(OLD), usuario);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS caixa_registrar_cancelamento ON public.paciente_pagamentos;
CREATE TRIGGER caixa_registrar_cancelamento
  AFTER DELETE ON public.paciente_pagamentos
  FOR EACH ROW EXECUTE FUNCTION public.caixa_registrar_cancelamento();

DROP TRIGGER IF EXISTS caixa_registrar_cancelamento ON public.financeiro_lancamentos;
CREATE TRIGGER caixa_registrar_cancelamento
  AFTER DELETE OR UPDATE OF status ON public.financeiro_lancamentos
  FOR EACH ROW EXECUTE FUNCTION public.caixa_registrar_cancelamento();

ALTER TABLE public.financeiro_cancelamentos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.financeiro_cancelamentos FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.financeiro_cancelamentos FROM authenticated;
DROP POLICY IF EXISTS "Equipe consulta" ON public.financeiro_cancelamentos;
CREATE POLICY "Equipe consulta" ON public.financeiro_cancelamentos
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

COMMIT;
