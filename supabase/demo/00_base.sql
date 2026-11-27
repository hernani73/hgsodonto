-- Demonstração: tabelas-base do gerenciador.
-- No banco original estas tabelas foram criadas pelo painel do Supabase, antes das
-- migrations. Aqui elas são recriadas com a mesma estrutura, para que um projeto
-- novo do Supabase rode o sistema inteiro. Depois vêm as migrations normais.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.pacientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome varchar NOT NULL,
  cpf varchar,
  telefone varchar,
  endereco text,
  profissao text,
  data_nascimento date,
  alergias text,
  criado_em timestamptz DEFAULT now(),
  foto_url text,
  email text,
  convenio text,
  area_interesse text,
  observacoes_site text,
  consentimento_lgpd boolean NOT NULL DEFAULT false,
  consentimento_em timestamptz,
  origem text NOT NULL DEFAULT 'manual'
);

CREATE TABLE IF NOT EXISTS public.pacientes_excluidos (
  cpf_hash text PRIMARY KEY,
  excluido_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.agendamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id uuid REFERENCES public.pacientes(id) ON DELETE CASCADE,
  data_consulta date,
  hora_inicio time,
  duracao_minutos integer DEFAULT 30,
  procedimento varchar,
  dentista varchar DEFAULT 'Dr(a). Principal',
  status varchar DEFAULT 'AGENDADO',
  observacoes text,
  criado_em timestamptz DEFAULT now(),
  categoria text DEFAULT 'paciente',
  motivo text,
  assunto text,
  fone_1 text,
  fone_2 text,
  unidade_sala text,
  duracao_min integer DEFAULT 30,
  cor text DEFAULT '#facc15',
  data date,
  paciente_nome text,
  prestador text DEFAULT 'Dr. Hernani',
  unidade text DEFAULT 'Clínica Principal'
);
CREATE INDEX IF NOT EXISTS agendamentos_data ON public.agendamentos (data);

CREATE TABLE IF NOT EXISTS public.odontograma_registros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id uuid REFERENCES public.pacientes(id) ON DELETE CASCADE,
  numero_dente integer NOT NULL,
  face text,
  procedimento text NOT NULL,
  status text DEFAULT 'PLANEJADO',
  valor numeric,
  criado_em timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS odontograma_registros_paciente ON public.odontograma_registros (paciente_id);

CREATE TABLE IF NOT EXISTS public.financeiro_lancamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id uuid REFERENCES public.pacientes(id) ON DELETE CASCADE,
  tipo varchar NOT NULL,
  categoria varchar NOT NULL,
  descricao varchar NOT NULL,
  valor numeric NOT NULL,
  forma_pagamento varchar DEFAULT 'PIX',
  status varchar DEFAULT 'PAGO',
  data_vencimento date DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS public.paciente_pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id uuid NOT NULL REFERENCES public.pacientes(id) ON DELETE CASCADE,
  data_pagamento date NOT NULL DEFAULT CURRENT_DATE,
  valor numeric NOT NULL,
  forma_pagamento text NOT NULL,
  parcelas integer DEFAULT 1,
  observacao text
);

CREATE TABLE IF NOT EXISTS public.procedimentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  especialidade text NOT NULL,
  valor numeric NOT NULL DEFAULT 0.00,
  ativo boolean DEFAULT true,
  updated_at timestamptz DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.procedimentos_valores (
  procedimento text PRIMARY KEY,
  especialidade text NOT NULL,
  valor numeric NOT NULL DEFAULT 0,
  atualizado_em timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exames_idoc (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id uuid REFERENCES public.pacientes(id) ON DELETE CASCADE,
  titulo varchar NOT NULL,
  tipo varchar,
  dente_relacionado integer,
  url_idoc text,
  imagem_url text,
  data_exame date DEFAULT CURRENT_DATE
);

-- Exclusão completa do paciente (chamada só pelo servidor). As tabelas ligadas ao
-- paciente apagam em cascata.
CREATE OR REPLACE FUNCTION public.excluir_paciente(p_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.pacientes WHERE id = p_id;
$$;

GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;

-- Arquivos dos pacientes (privados: a tela gera links temporários).
INSERT INTO storage.buckets (id, name, public)
VALUES ('fotos_pacientes', 'fotos_pacientes', false), ('exames', 'exames', false)
ON CONFLICT (id) DO NOTHING;

COMMIT;
