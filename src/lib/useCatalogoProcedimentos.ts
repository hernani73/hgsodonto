'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { mesclarCatalogo, type LinhaPrecoProcedimento } from '@/lib/procedimentos';

function buscarLinhas() {
  return supabase.from('procedimentos_valores').select('procedimento, especialidade, valor');
}

/**
 * Catálogo de procedimentos (padrão + cadastrados pela clínica) e a tabela de preços,
 * lidos de procedimentos_valores.
 */
export function useCatalogoProcedimentos() {
  const [linhas, setLinhas] = useState<LinhaPrecoProcedimento[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;
    buscarLinhas().then(({ data, error }) => {
      if (!ativo) return;
      if (!error && data) setLinhas(data as LinhaPrecoProcedimento[]);
      setCarregando(false);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const recarregar = useCallback(async () => {
    const { data, error } = await buscarLinhas();
    if (!error && data) setLinhas(data as LinhaPrecoProcedimento[]);
  }, []);

  const catalogo = useMemo(() => mesclarCatalogo(linhas), [linhas]);
  const precos = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const l of linhas) mapa[l.procedimento] = Number(l.valor);
    return mapa;
  }, [linhas]);

  return { catalogo, precos, carregando, recarregar };
}
