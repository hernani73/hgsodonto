import { supabase } from '@/lib/supabase';

export type Plano = 'essencial' | 'consultorio' | 'sistema_site';

export const NOMES_PLANO: Record<Plano, string> = {
  essencial: 'Essencial',
  consultorio: 'Consultório',
  sistema_site: 'Sistema + site',
};

// Recursos que o plano Essencial não inclui (ver hernanisouza.com.br/sorrigo
// seção #planos) — liberados a partir do Consultório. Mesma restrição vale
// no banco (RLS, migração fase5_gating_por_plano).
export type Recurso = 'crm' | 'financeiro' | 'comissoes' | 'estoque' | 'relatorios';

const PLANOS_QUE_LIBERAM: Record<Recurso, Plano[]> = {
  crm: ['consultorio', 'sistema_site'],
  financeiro: ['consultorio', 'sistema_site'],
  comissoes: ['consultorio', 'sistema_site'],
  estoque: ['consultorio', 'sistema_site'],
  relatorios: ['consultorio', 'sistema_site'],
};

export function planoLibera(plano: Plano | null | undefined, recurso: Recurso): boolean {
  if (!plano) return false;
  return PLANOS_QUE_LIBERAM[recurso].includes(plano);
}

// Plano da clínica do usuário logado. Cacheado por sessão, mesmo padrão de clinicaAtualId.
let cache: Plano | null = null;
let pendente: Promise<Plano | null> | null = null;

export async function planoAtual(): Promise<Plano | null> {
  if (cache) return cache;
  if (pendente) return pendente;
  pendente = (async () => {
    const { data, error } = await supabase
      .from('clinicas')
      .select('plano')
      .order('criado_em')
      .limit(1)
      .maybeSingle();
    pendente = null;
    if (error || !data) return null;
    cache = data.plano as Plano;
    return cache;
  })();
  return pendente;
}

export function limparPlanoCache(): void {
  cache = null;
  pendente = null;
}
