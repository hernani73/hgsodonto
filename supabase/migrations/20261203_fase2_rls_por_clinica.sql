-- SaaS multi-tenant — FASE 2: RLS por clínica (PASSO CRÍTICO DE SEGURANÇA).
-- Troca o predicado de todas as políticas de dados de is_staff(auth.uid())
-- para is_membro(auth.uid(), clinica_id): cada membro só enxerga/escreve as
-- linhas da SUA clínica. Depois desta fase o isolamento multi-tenant está ativo.
--
-- Pré-requisito: Fases 0 e 1 aplicadas (clinica_id existe e está preenchido em todas
-- as tabelas, e as funções clinica_atual/is_membro existem).
-- Rodar UMA vez no SQL Editor. TESTAR NO STAGING com 2 clínicas antes da produção
-- (ver "Teste de isolamento" no rodapé).
--
-- Observação sobre o service_role: as rotas do servidor (importar-site, excluir,
-- rotas públicas por token) usam a chave service_role, que PASSA POR CIMA da RLS —
-- o comportamento delas não muda. Os triggers de clinica_id continuam valendo.
--
-- Storage (buckets fotos_pacientes/exames) NÃO é alterado aqui: continua em
-- is_staff. O isolamento de arquivos por clínica é a Fase 2b (precisa mudar o
-- esquema de caminhos para clinica_id/… e migrar os objetos existentes).

BEGIN;

-- 1) Tabelas FOR ALL "Somente equipe" -> por clínica --------------------------
DO $$
DECLARE
  t text;
  tabelas text[] := ARRAY[
    'pacientes', 'pacientes_excluidos', 'agendamentos', 'odontograma_registros',
    'paciente_pagamentos', 'financeiro_lancamentos', 'exames_idoc',
    'exames_idoc_backup_fase1', 'procedimentos', 'procedimentos_valores',
    'profissionais', 'convenios', 'anamnese_perguntas', 'anamneses', 'orcamentos',
    'comissoes_pagamentos', 'estoque_itens', 'estoque_movimentos',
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
      'USING (public.is_membro(auth.uid(), clinica_id)) '
      'WITH CHECK (public.is_membro(auth.uid(), clinica_id))', t);
  END LOOP;
END $$;

-- 2) financeiro_cancelamentos: "Equipe consulta" (somente SELECT) -------------
DROP POLICY IF EXISTS "Equipe consulta" ON public.financeiro_cancelamentos;
CREATE POLICY "Equipe consulta" ON public.financeiro_cancelamentos
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), clinica_id));

-- 3) profiles: trocar as políticas da EQUIPE (as do paciente continuam) --------
-- Paciente continua vendo/criando/atualizando a própria ficha (auth.uid() = id).
-- A equipe passa a ver/atualizar só as fichas da SUA clínica.
DROP POLICY IF EXISTS "Equipe vê todas as fichas" ON public.profiles;
DROP POLICY IF EXISTS "Equipe atualiza fichas" ON public.profiles;
CREATE POLICY "Equipe vê as fichas da clínica" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_membro(auth.uid(), clinica_id));
CREATE POLICY "Equipe atualiza as fichas da clínica" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_membro(auth.uid(), clinica_id))
  WITH CHECK (public.is_membro(auth.uid(), clinica_id));

NOTIFY pgrst, 'reload schema';

COMMIT;

-- =====================================================================
-- Teste de isolamento (rode no STAGING, fora desta transação):
--
-- 1) Crie uma 2ª clínica e um 2º usuário membro dela:
--    INSERT INTO public.clinicas (nome, slug, status) VALUES ('Clínica Teste B','teste-b','ativa');
--    -- crie um usuário B no Auth (dashboard) e pegue o id dele, então:
--    INSERT INTO public.clinica_usuarios (clinica_id, user_id, papel)
--    SELECT id, '<UUID_DO_USUARIO_B>', 'admin' FROM public.clinicas WHERE slug='teste-b';
--
-- 2) Insira uma linha de cada clínica (ex.: um paciente para cada) — pelo app
--    logado como cada usuário, ou via service_role informando clinica_id.
--
-- 3) Logado como o usuário B (JWT dele), via PostgREST:
--    GET /rest/v1/pacientes?select=id,clinica_id
--    -> deve retornar SÓ os pacientes da clínica B. Nenhuma linha da clínica A (Dr. Hernani).
--    Repita para orcamentos, financeiro_lancamentos, agendamentos, etc.
--
-- 4) Confirme também que o Dr. Hernani (usuário A) continua vendo TODOS os dados
--    da clínica dele, sem mudança.
-- =====================================================================
