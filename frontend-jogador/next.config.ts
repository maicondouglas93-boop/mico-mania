import type { NextConfig } from 'next';

function resolverOrigemApi(): string {
  const urlBruta =
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    process.env.API_INTERNA_URL?.trim();
  if (!urlBruta) return '';
  try {
    return new URL(urlBruta).origin;
  } catch {
    return '';
  }
}

const ehDesenvolvimento = process.env.NODE_ENV !== 'production';
const origemApi = resolverOrigemApi();

const politicaCsp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https://ik.imagekit.io",
  "media-src 'self' blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline'${ehDesenvolvimento ? " 'unsafe-eval'" : ''}`,
  `connect-src 'self'${origemApi ? ` ${origemApi}` : ''}${ehDesenvolvimento ? ' ws: wss: http://localhost:* http://127.0.0.1:*' : ''}`,
].join('; ');

const nextConfig: NextConfig = {
  // Gera servidor Node autocontido em .next/standalone (imagem Docker enxuta)
  output: 'standalone',
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_API_DIRETA_URL: origemApi,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ik.imagekit.io',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/javascript; charset=utf-8',
          },
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/manifest.webmanifest',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          { key: 'Content-Security-Policy', value: politicaCsp },
        ],
      },
    ];
  },
};

export default nextConfig;
