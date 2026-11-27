
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.crm_etapas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  cor text NOT NULL DEFAULT '#94a3b8',
  tipo text NOT NULL DEFAULT 'ABERTA' CHECK (tipo IN ('ABERTA', 'GANHO', 'PERDIDO')),
  criado_em timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.crm_etapas (nome, ordem, cor, tipo)
SELECT v.nome, v.ordem, v.cor, v.tipo
FROM (VALUES
  ('Novo lead', 1, '#38bdf8', 'ABERTA'),
  ('Contato feito', 2, '#a78bfa', 'ABERTA'),
  ('Avaliação agendada', 3, '#facc15', 'ABERTA'),
  ('Orçamento apresentado', 4, '#fb923c', 'ABERTA'),
  ('Em negociação', 5, '#f472b6', 'ABERTA'),
  ('Fechado (ganho)', 6, '#22c55e', 'GANHO'),
  ('Perdido', 7, '#94a3b8', 'PERDIDO')
) AS v(nome, ordem, cor, tipo)
WHERE NOT EXISTS (SELECT 1 FROM public.crm_etapas);

CREATE TABLE IF NOT EXISTS public.crm_negociacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  etapa_id uuid NOT NULL REFERENCES public.crm_etapas(id) ON DELETE RESTRICT,
  nome text NOT NULL,
  telefone text,
  email text,
  origem text,
  campanha text,
  paciente_id uuid REFERENCES public.pacientes(id) ON DELETE SET NULL,
  orcamento_id uuid REFERENCES public.orcamentos(id) ON DELETE SET NULL,
  site_profile_id uuid,
  procedimento_interesse text,
  valor_estimado numeric(12,2) NOT NULL DEFAULT 0,
  responsavel_id uuid REFERENCES public.profissionais(id) ON DELETE SET NULL,
  proxima_acao text,
  proxima_acao_em date,
  motivo_perda text,
  observacoes text,
  fechado_em timestamptz,
  criado_por text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_negociacoes_etapa ON public.crm_negociacoes (etapa_id);
CREATE INDEX IF NOT EXISTS crm_negociacoes_paciente ON public.crm_negociacoes (paciente_id);
-- Evita importar o mesmo orçamento, a mesma ficha do site ou a mesma campanha duas vezes.
CREATE UNIQUE INDEX IF NOT EXISTS crm_negociacoes_orcamento_unico
  ON public.crm_negociacoes (orcamento_id) WHERE orcamento_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS crm_negociacoes_site_unico
  ON public.crm_negociacoes (site_profile_id) WHERE site_profile_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS crm_negociacoes_campanha_unica
  ON public.crm_negociacoes (paciente_id, campanha)
  WHERE paciente_id IS NOT NULL AND campanha IS NOT NULL;

-- 3) Atividades (histórico de contatos e mudanças) -----------------------------
CREATE TABLE IF NOT EXISTS public.crm_atividades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negociacao_id uuid NOT NULL REFERENCES public.crm_negociacoes(id) ON DELETE CASCADE,
  tipo text NOT NULL DEFAULT 'NOTA'
    CHECK (tipo IN ('NOTA', 'LIGACAO', 'WHATSAPP', 'EMAIL', 'REUNIAO', 'ETAPA', 'AGENDAMENTO', 'SISTEMA')),
  descricao text NOT NULL,
  autor text,
  em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_atividades_negociacao ON public.crm_atividades (negociacao_id, em DESC);

-- 4) Automação: autor, datas e registro da troca de etapa ----------------------
CREATE OR REPLACE FUNCTION public.crm_email_atual()
RETURNS text LANGUAGE sql STABLE AS $$
  SELECT nullif(auth.jwt() ->> 'email', '')
$$;

CREATE OR REPLACE FUNCTION public.crm_negociacao_antes()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  tipo_etapa text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.criado_em := now();
    NEW.criado_por := coalesce(public.crm_email_atual(), NEW.criado_por, 'sistema');
  END IF;
  NEW.atualizado_em := now();

  IF TG_OP = 'INSERT' OR NEW.etapa_id IS DISTINCT FROM OLD.etapa_id THEN
    SELECT tipo INTO tipo_etapa FROM public.crm_etapas WHERE id = NEW.etapa_id;
    IF tipo_etapa IN ('GANHO', 'PERDIDO') THEN
      NEW.fechado_em := coalesce(NEW.fechado_em, now());
    ELSE
      NEW.fechado_em := NULL;
      NEW.motivo_perda := NULL;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS crm_negociacao_antes ON public.crm_negociacoes;
CREATE TRIGGER crm_negociacao_antes
  BEFORE INSERT OR UPDATE ON public.crm_negociacoes
  FOR EACH ROW EXECUTE FUNCTION public.crm_negociacao_antes();

CREATE OR REPLACE FUNCTION public.crm_negociacao_depois()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  autor text := coalesce(public.crm_email_atual(), 'sistema');
  etapa_nova text;
  etapa_antiga text;
BEGIN
  SELECT nome INTO etapa_nova FROM public.crm_etapas WHERE id = NEW.etapa_id;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_atividades (negociacao_id, tipo, descricao, autor)
    VALUES (NEW.id, 'SISTEMA',
            'Negociação criada em "' || coalesce(etapa_nova, '?') || '"'
              || coalesce(' (origem: ' || NEW.origem || ')', ''),
            autor);
  ELSIF NEW.etapa_id IS DISTINCT FROM OLD.etapa_id THEN
    SELECT nome INTO etapa_antiga FROM public.crm_etapas WHERE id = OLD.etapa_id;
    INSERT INTO public.crm_atividades (negociacao_id, tipo, descricao, autor)
    VALUES (NEW.id, 'ETAPA',
            'Movida de "' || coalesce(etapa_antiga, '?') || '" para "' || coalesce(etapa_nova, '?') || '"'
              || coalesce(' — motivo: ' || nullif(NEW.motivo_perda, ''), ''),
            autor);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS crm_negociacao_depois ON public.crm_negociacoes;
CREATE TRIGGER crm_negociacao_depois
  AFTER INSERT OR UPDATE OF etapa_id ON public.crm_negociacoes
  FOR EACH ROW EXECUTE FUNCTION public.crm_negociacao_depois();

CREATE OR REPLACE FUNCTION public.crm_atividade_autor()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.autor := coalesce(public.crm_email_atual(), NEW.autor, 'sistema');
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS crm_atividade_autor ON public.crm_atividades;
CREATE TRIGGER crm_atividade_autor
  BEFORE INSERT ON public.crm_atividades
  FOR EACH ROW EXECUTE FUNCTION public.crm_atividade_autor();

-- 5) Regras de acesso: só a equipe ---------------------------------------------
DO $$
DECLARE tabela text;
BEGIN
  FOREACH tabela IN ARRAY ARRAY['crm_etapas', 'crm_negociacoes', 'crm_atividades']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tabela);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', tabela);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', tabela);
    EXECUTE format('DROP POLICY IF EXISTS "Somente equipe" ON public.%I', tabela);
    EXECUTE format(
      'CREATE POLICY "Somente equipe" ON public.%I FOR ALL TO authenticated '
      'USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()))',
      tabela
    );
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;
