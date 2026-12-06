-- SaaS multi-tenant — FASE 5: gating por plano (aditiva, reversível).
-- O plano Essencial (R$89) não inclui Financeiro/Comissões/Estoque/CRM
-- (ver hernani.github.io/hgsodonto/index.html, seção #planos). Até aqui essas
-- telas só eram escondidas no menu (Fase 5 do app); esta migração faz o mesmo
-- valer no banco, para que a restrição não dependa só do cliente confiar na UI.
--
-- Rodar UMA vez no SQL Editor, depois da Fase 4 (billing).

BEGIN;

-- Alguma clínica membro de _user_id, com clinica_id = _clinica_id, cujo plano
-- esteja em _planos? (replica is_membro + confere o plano numa função só, pra
-- não acrescentar mais uma viagem ao banco nas políticas.)
CREATE OR REPLACE FUNCTION public.is_membro_com_plano(_user_id uuid, _clinica_id uuid, _planos text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.clinica_usuarios cu
    JOIN public.clinicas c ON c.id = cu.clinica_id
    WHERE cu.user_id = _user_id
      AND cu.clinica_id = _clinica_id
      AND cu.ativo
      AND c.plano = ANY (_planos)
  )
$$;

GRANT EXECUTE ON FUNCTION public.is_membro_com_plano(uuid, uuid, text[]) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.is_membro_com_plano(uuid, uuid, text[]) FROM anon, PUBLIC;

-- Tabelas que exigem plano Consultório ou Sistema+site (tudo que o Essencial
-- não inclui): Financeiro, Comissões, Estoque e CRM.
DO $$
DECLARE
  t text;
  tabelas text[] := ARRAY[
    'financeiro_lancamentos', 'comissoes_pagamentos',
    'estoque_itens', 'estoque_movimentos',
    'crm_etapas', 'crm_negociacoes', 'crm_atividades'
  ];
BEGIN
  FOREACH t IN ARRAY tabelas LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE 'tabela % não existe, pulando', t;
      CONTINUE;
    END IF;
    EXECUTE format('DROP POLICY IF EXISTS "Somente equipe" ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY "Somente equipe" ON public.%I FOR ALL TO authenticated '
      'USING (public.is_membro_com_plano(auth.uid(), clinica_id, ARRAY[''consultorio'',''sistema_site''])) '
      'WITH CHECK (public.is_membro_com_plano(auth.uid(), clinica_id, ARRAY[''consultorio'',''sistema_site'']))', t);
  END LOOP;
END $$;

-- financeiro_cancelamentos é só leitura ("Equipe consulta" na Fase 2).
DROP POLICY IF EXISTS "Equipe consulta" ON public.financeiro_cancelamentos;
CREATE POLICY "Equipe consulta" ON public.financeiro_cancelamentos
  FOR SELECT TO authenticated
  USING (public.is_membro_com_plano(auth.uid(), clinica_id, ARRAY['consultorio','sistema_site']));

NOTIFY pgrst, 'reload schema';

COMMIT;

-- =====================================================================
-- Nota: isto só filtra LINHAS (RLS) — uma clínica Essencial passa a ver 0
-- resultados nessas tabelas, sem erro. O app (Fase 5) também esconde esses
-- itens do menu e mostra uma tela de "disponível no plano Consultório" ao
-- acessar a rota direto. O Painel continua liberado para todos os planos;
-- os widgets que dependem de financeiro/estoque simplesmente ficam vazios
-- para quem está no Essencial — é o comportamento esperado.
--
-- Reversão: recriar as mesmas políticas usando public.is_membro(...) em vez
-- de public.is_membro_com_plano(...) (volta ao predicado da Fase 2).
