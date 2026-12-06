import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// Config como função: o Next passa a "phase" (dev/build/start), que é a forma
// confiável de diferenciar desenvolvimento de produção. Não use process.env.NODE_ENV
// aqui — no carregamento do config ele nem sempre já está como "production", e o
// 'unsafe-eval' acabava vazando para o cabeçalho de produção.
export default function config(phase: string): NextConfig {
  const ehDesenvolvimento = phase === PHASE_DEVELOPMENT_SERVER;

  // Content-Security-Policy: além de bloquear iframe (frame-ancestors), limita de
  // onde o navegador pode carregar scripts, imagens e para onde pode conectar.
  // Origens externas realmente usadas pelo app:
  //   - *.supabase.co  → API, Realtime (wss) e imagens via link assinado (fotos/exames)
  //   - cdn.jsdelivr.net → WASM do @mediapipe/tasks-vision (detector de rosto)
  //   - storage.googleapis.com → modelo .tflite do detector de rosto
  // Observações:
  //   - 'unsafe-inline' em script/style é necessário para a hidratação do Next sem nonce.
  //   - 'wasm-unsafe-eval' é exigido pelo WASM do MediaPipe (produção).
  //   - 'unsafe-eval' só em desenvolvimento, para o HMR do Next dev.
  //   - Se a detecção de rosto parar de funcionar em produção, acrescente 'unsafe-eval'
  //     ao script-src (tire o condicional de ehDesenvolvimento).
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data: blob: https://*.supabase.co",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${ehDesenvolvimento ? " 'unsafe-eval'" : ""} https://cdn.jsdelivr.net`,
    "worker-src 'self' blob:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://cdn.jsdelivr.net https://storage.googleapis.com",
  ].join("; ");

  // Cabeçalhos de segurança aplicados a todas as páginas e rotas de API.
  const cabecalhosSeguranca = [
    // Impede que o gerenciador seja aberto dentro de um iframe de outro site (clickjacking).
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Content-Security-Policy", value: csp },
    // O navegador não "adivinha" o tipo de arquivo.
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Não vaza o endereço completo (com ids de pacientes) para outros sites.
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "Permissions-Policy", value: "geolocation=(), microphone=(), payment=()" },
  ];

  return {
    poweredByHeader: false,
    async headers() {
      return [{ source: "/:path*", headers: cabecalhosSeguranca }];
    },
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };
}
