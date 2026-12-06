-- Boletos do paciente emitidos pelo Mercado Pago (à vista ou parcelado).
-- Rodar UMA vez no SQL Editor, antes de configurar MERCADOPAGO_BOLETO_TOKEN.
-- A equipe só LÊ pelo navegador; quem grava são as rotas do servidor (service_role),
-- para ninguém marcar boleto como pago à mão.

BEGIN;

CREATE TABLE IF NOT EXISTS public.paciente_boletos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id uuid NOT NULL REFERENCES public.clinicas(id) ON DELETE CASCADE,
  paciente_id uuid NOT NULL REFERENCES public.pacientes(id) ON DELETE CASCADE,
  grupo_id uuid NOT NULL,
  parcela integer NOT NULL CHECK (parcela >= 1),
  total_parcelas integer NOT NULL CHECK (total_parcelas >= parcela),
  valor numeric(12,2) NOT NULL CHECK (valor > 0),
  vencimento date NOT NULL,
  descricao text NOT NULL,
  pagador jsonb NOT NULL,
  -- agendado: aguardando a data de emissão; emitindo: pedido em andamento.
  status text NOT NULL DEFAULT 'agendado'
    CHECK (status IN ('agendado', 'emitindo', 'pendente', 'pago', 'cancelado')),
  mp_payment_id text UNIQUE,
  link text,
  linha_digitavel text,
  erro text,
  pago_em date,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS paciente_boletos_paciente_idx ON public.paciente_boletos (paciente_id, vencimento);
CREATE INDEX IF NOT EXISTS paciente_boletos_agendados_idx ON public.paciente_boletos (vencimento) WHERE status = 'agendado';

ALTER TABLE public.paciente_boletos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Equipe consulta" ON public.paciente_boletos;
CREATE POLICY "Equipe consulta" ON public.paciente_boletos
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), clinica_id));

NOTIFY pgrst, 'reload schema';

COMMIT;
