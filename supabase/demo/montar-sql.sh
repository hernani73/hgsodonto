#!/usr/bin/env bash
# Junta tudo o que um projeto NOVO do Supabase precisa para a demonstração em um
# único arquivo (setup-demo.sql), para colar de uma vez no SQL Editor.
# A migration do webhook das fichas do site (20261120d) fica de fora: na demo não
# há site enviando fichas.
set -euo pipefail
cd "$(dirname "$0")"
M=../migrations
{
  echo "-- GERADO por supabase/demo/montar-sql.sh — não edite à mão."
  echo "-- Rode SÓ em um projeto novo do Supabase criado para a demonstração."
  for f in 00_base.sql \
           $M/20261120a_acesso_somente_equipe_papeis.sql \
           $M/20261120b_acesso_somente_equipe_regras.sql \
           $M/20261120c_fichas_do_site.sql \
           $M/20261121_vinculo_ficha_site.sql \
           $M/20261122_gestao_clinica.sql \
           $M/20261123_relatorios_caixa.sql \
           $M/20261124_detalhes_procedimentos.sql \
           $M/20261124b_crm_vendas.sql \
           80_permissoes.sql \
           90_dados_demo.sql; do
    echo; echo "-- ===== $(basename "$f") ====="; cat "$f"
  done
} > setup-demo.sql
echo "setup-demo.sql gerado ($(wc -l < setup-demo.sql) linhas)"
