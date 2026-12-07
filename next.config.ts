import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/**
 * Tudo vem do próprio domínio (next/font hospeda as fontes). Scripts inline ficam liberados
 * porque o Next injeta os dele; nonce exigiria renderizar toda página por requisição.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' ws: wss:",
  "media-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // o jogo é embutido no itch.io; HTML5 embeds vêm de *.itch.zone
  "frame-ancestors 'self' itch.io *.itch.io *.itch.zone",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // navegador antigo sem frame-ancestors: ao menos o próprio domínio
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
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
