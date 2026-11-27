-- Envia cada ficha do site (public.profiles) para o gerenciador, que cria ou
-- atualiza o paciente em public.pacientes (rota /api/pacientes/importar-site).
-- Substitui o Database Webhook "enviar_paciente_gerenciador" do banco antigo do site.
--
-- __SEGREDO__ = valor de SITE_WEBHOOK_SECRET do projeto hgsdental na Vercel.
-- Não grave o segredo neste arquivo: troque só na hora de rodar.

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.enviar_paciente_gerenciador()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Mesmo formato de payload dos Database Webhooks do Supabase.
  PERFORM net.http_post(
    url := 'https://hgsdental.vercel.app/api/pacientes/importar-site',
    body := jsonb_build_object(
      'type', TG_OP,
      'table', TG_TABLE_NAME,
      'schema', TG_TABLE_SCHEMA,
      'record', to_jsonb(NEW),
      'old_record', CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) END
    ),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', '__SEGREDO__'
    ),
    timeout_milliseconds := 5000
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enviar_paciente_gerenciador() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enviar_paciente_gerenciador ON public.profiles;
CREATE TRIGGER enviar_paciente_gerenciador AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enviar_paciente_gerenciador();
