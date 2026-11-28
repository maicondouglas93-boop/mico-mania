import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Mico Mania — Salão de Jogos',
    short_name: 'Mico Mania',
    description:
      'Mico Mania: salão de jogos digitais em BRL com Pix instantâneo e identidade sonora imersiva.',
    start_url: '/?origem=pwa',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'portrait',
    background_color: '#090F1F',
    theme_color: '#090F1F',
    lang: 'pt-BR',
    dir: 'ltr',
    categories: ['games', 'entertainment'],
    icons: [
      {
        src: '/icones/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icones/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icones/icon-maskable-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icones/icon-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Salão de Jogos',
        short_name: 'Salão',
        url: '/',
        icons: [
          {
            src: '/icones/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
        ],
      },
      {
        name: 'Carteira & Pix',
        short_name: 'Carteira',
        url: '/carteira',
        icons: [
          {
            src: '/icones/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
        ],
      },
      {
        name: 'Crash Foguete',
        short_name: 'Crash',
        url: '/jogos/crash',
        icons: [
          {
            src: '/icones/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
        ],
      },
      {
        name: 'Mico Tower',
        short_name: 'Torre',
        url: '/jogos/torre',
        icons: [
          {
            src: '/icones/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
        ],
      },
    ],
  };
}
