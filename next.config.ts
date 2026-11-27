import type { NextConfig } from "next";

// Cabeçalhos de segurança aplicados a todas as páginas e rotas de API.
const cabecalhosSeguranca = [
  // Impede que o gerenciador seja aberto dentro de um iframe de outro site (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  // O navegador não "adivinha" o tipo de arquivo.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Não vaza o endereço completo (com ids de pacientes) para outros sites.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "geolocation=(), microphone=(), payment=()" },
];

const nextConfig: NextConfig = {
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

export default nextConfig;
