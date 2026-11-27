import { supabase } from '@/lib/supabase';

/**
 * Um registro do prontuário usa o procedimento quando o texto é exatamente o nome
 * ou o nome seguido de um complemento entre parênteses, como a data importada
 * "(22/06/2017 - Dr.)" ou o grupo "(Grupo: Dentes 11, 12)".
 */
export function usaProcedimento(texto: string, nome: string): boolean {
  return texto === nome || texto.startsWith(`${nome} (`);
}

/** Escapa curingas do LIKE (% e _) e a própria barra. */
function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (c) => '\\' + c);
}

/**
 * Renomeia um procedimento cadastrado pela clínica na tabela de preços e
 * atualiza os prontuários que o usam, mantendo o complemento de cada registro.
 * Retorna quantos registros de prontuário foram atualizados.
 */
export async function renomearProcedimento(antigo: string, novo: string): Promise<number> {
  const { error: erroTabela } = await supabase
    .from('procedimentos_valores')
    .update({ procedimento: novo, atualizado_em: new Date().toISOString() })
    .eq('procedimento', antigo);
  if (erroTabela) throw new Error('Tabela de preços: ' + erroTabela.message);

  const { data: candidatos, error: erroBusca } = await supabase
    .from('odontograma_registros')
    .select('id, procedimento')
    .like('procedimento', `${escaparLike(antigo)}%`);
  if (erroBusca) throw new Error('Prontuários: ' + erroBusca.message);

  // Agrupa por texto completo: cada texto vira "novo nome + mesmo complemento".
  const idsPorTexto = new Map<string, string[]>();
  for (const reg of candidatos ?? []) {
    if (!usaProcedimento(reg.procedimento, antigo)) continue;
    idsPorTexto.set(reg.procedimento, [...(idsPorTexto.get(reg.procedimento) ?? []), reg.id]);
  }

  let atualizados = 0;
  for (const [texto, ids] of idsPorTexto) {
    const novoTexto = novo + texto.slice(antigo.length);
    const { error } = await supabase
      .from('odontograma_registros')
      .update({ procedimento: novoTexto })
      .in('id', ids);
    if (error) {
      throw new Error(
        `Prontuários: ${error.message} (${atualizados} registro(s) já tinham sido atualizados)`
      );
    }
    atualizados += ids.length;
  }
  return atualizados;
}
