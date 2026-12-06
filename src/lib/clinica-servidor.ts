import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { NOME_CLINICA } from '@/lib/publico';
import { ehClinicaPrincipal } from '@/lib/remetente';

export interface ClinicaExibida {
  /** Nome mostrado ao paciente. */
  nome: string;
  principal: boolean;
}

/** A clínica principal usa o nome configurado; as demais, o nome cadastrado. */
export async function clinicaExibida(supabase: SupabaseClient, clinicaId: string): Promise<ClinicaExibida> {
  if (ehClinicaPrincipal(clinicaId, process.env.CLINICA_PRINCIPAL_ID)) {
    return { nome: NOME_CLINICA, principal: true };
  }
  const { data } = await supabase.from('clinicas').select('nome').eq('id', clinicaId).maybeSingle();
  return { nome: data?.nome?.trim() || 'SorriGo', principal: false };
}
