import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Prompt } from 'next/font/google';
import './globals.css';
import { BarraInferior } from '@/componentes/BarraInferior';
import { BarraNavegacao } from '@/componentes/BarraNavegacao';
import { BannerInstalarPwa } from '@/componentes/BannerInstalarPwa';
import {
  ProvedorMovimento,
  ProvedorNotificacoes,
} from '@/componentes/ui/indice';
import { ProvedorAutenticacao } from '@/contextos/AutenticacaoContexto';
import { ProvedorModalDeposito } from '@/contextos/ModalDepositoContexto';
import { ProvedorPwa } from '@/contextos/PwaContexto';
import { ProvedorAudio } from '@/audio/AudioContexto';

const fontePrompt = Prompt({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
});

const fontePromptDisplay = Prompt({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-display',
});

const fonteMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  applicationName: 'Mico Mania',
  title: 'Mico Mania — Salão de Jogos em BRL',
  description:
    'Mico Mania: entretenimento digital em BRL com regras transparentes e pagamentos via Pix.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Mico Mania',
    statusBarStyle: 'black-translucent',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icones/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icones/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      {
        url: '/icones/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#090F1F',
};

export default function LayoutRaiz({
  children,
}: {
  children: React.ReactNode;
}) {
  const apiDiretaUrl = process.env.NEXT_PUBLIC_API_DIRETA_URL?.trim() || '';

  return (
    <html
      lang="pt-BR"
      className={`dark ${fontePromptDisplay.variable} ${fontePrompt.variable} ${fonteMono.variable}`}
    >
      {apiDiretaUrl ? (
        <head>
          <link rel="preconnect" href={apiDiretaUrl} crossOrigin="anonymous" />
          <link rel="dns-prefetch" href={apiDiretaUrl} />
        </head>
      ) : null}
      <body className="flex min-h-screen flex-col overflow-x-clip bg-[#162229] text-white antialiased selection:bg-[#01DA7F] selection:text-[#090F1F] md:bg-[#090F1F]">
        <ProvedorMovimento>
          <ProvedorNotificacoes>
            <ProvedorAutenticacao>
              <ProvedorAudio>
                <ProvedorPwa>
                  <ProvedorModalDeposito>
                    <BarraNavegacao />
                    <BannerInstalarPwa />
                    <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-3 py-3 pb-24 sm:px-4 sm:py-6 sm:pb-24">
                      {children}
                    </main>
                    <BarraInferior />
                  </ProvedorModalDeposito>
                </ProvedorPwa>
              </ProvedorAudio>
            </ProvedorAutenticacao>
          </ProvedorNotificacoes>
        </ProvedorMovimento>
      </body>
    </html>
  );
}
