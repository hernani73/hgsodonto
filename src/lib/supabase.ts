import { createClient, type PostgrestError } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// O Supabase devolve no máximo 1000 linhas por consulta. Para listas que podem
// passar disso (ex.: todos os pacientes), busca em páginas até acabar.
// A consulta precisa ter uma ordem estável (ex.: .order('id')) para não pular linhas.
const TAMANHO_PAGINA = 1000;

export async function buscarTodos<T>(
  consulta: (
    de: number,
    ate: number
  ) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>
): Promise<{ data: T[]; error: PostgrestError | null }> {
  const todos: T[] = [];
  for (let de = 0; ; de += TAMANHO_PAGINA) {
    const { data, error } = await consulta(de, de + TAMANHO_PAGINA - 1);
    if (error) return { data: todos, error };
    todos.push(...(data ?? []));
    if (!data || data.length < TAMANHO_PAGINA) return { data: todos, error: null };
  }
}
