import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'crypto';

// Cliente com service_role: só roda no servidor (rotas de API), nunca no navegador.
// Criado sob demanda (e não no topo do arquivo) para não quebrar o build
// quando as variáveis de ambiente não estão disponíveis naquele momento.
// Devolve null se as variáveis não estiverem configuradas.
export function supabaseServidor(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

// Compara segredos sem vazar, pelo tempo de resposta, quantos caracteres batem.
export function segredosIguais(recebido: string | null | undefined, esperado: string | undefined): boolean {
  if (!recebido || !esperado) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}
