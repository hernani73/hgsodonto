import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Datas e horários dos testes no fuso da clínica, como em produção.
process.env.TZ = 'America/Sao_Paulo';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Valores falsos: alguns módulos criam o cliente do Supabase ao serem importados.
    // Nenhum teste fala com o Supabase de verdade.
    env: {
      NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'chave-de-teste',
    },
  },
});
