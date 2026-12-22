import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false, // não conta qual tecnologia roda aqui
  agentRules: false,
  // Relato da manutenção leva foto e áudio juntos (o áudio do iPhone chega a ~2 MB): passa de 1 MB. Abaixo dos 4,5 MB da Vercel.
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
  // Os pedaços do Mapa da Rumo são lidos do disco pela rota /mapa-rumo (só com login): vão junto no deploy.
  outputFileTracingIncludes: {
    '/mapa-rumo/[nivel]/[pedaco]': ['./dados/mapa-rumo/**/*'],
  },
  async headers() {
    return [
      // Páginas autenticadas nunca ficam em cache (botão Voltar depois de sair não mostra dados).
      {
        source: "/(admin|portaria|patio|manutencao|producao)/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=(), usb=(), payment=(), interest-cohort=()",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Resource-Policy",
            value: "same-origin",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "off",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          // Content-Security-Policy is intentionally NOT set here: it requires a
          // per-request nonce (script-src 'nonce-<value>' 'strict-dynamic') to allow
          // Next.js's inline RSC flight scripts without 'unsafe-inline'. A static
          // value in next.config.ts can't carry a per-request nonce, so it's
          // generated and set in middleware.ts instead. See middleware.ts.
        ],
      },
    ];
  },
};

export default nextConfig;
