import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Prompt } from 'next/font/google';
import './globals.css';
import { BarraInferior } from '@/componentes/BarraInferior';
import { BarraNavegacao } from '@/componentes/BarraNavegacao';
import {
  ProvedorMovimento,
  ProvedorNotificacoes,
} from '@/componentes/ui/indice';
import { ProvedorAutenticacao } from '@/contextos/AutenticacaoContexto';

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
  title: 'Mico Mania — Salão de Jogos em BRL',
  description:
    'Mico Mania: entretenimento digital em BRL com regras transparentes e pagamentos via Pix.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function LayoutRaiz({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`dark ${fontePromptDisplay.variable} ${fontePrompt.variable} ${fonteMono.variable}`}
    >
      <body className="flex min-h-screen flex-col overflow-x-clip bg-[#162229] text-white antialiased selection:bg-[#01DA7F] selection:text-[#090F1F] md:bg-[#090F1F]">
        <ProvedorMovimento>
          <ProvedorNotificacoes>
            <ProvedorAutenticacao>
              <BarraNavegacao />
              <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-3 py-3 pb-24 sm:px-4 sm:py-6 sm:pb-24">
                {children}
              </main>
              <BarraInferior />
            </ProvedorAutenticacao>
          </ProvedorNotificacoes>
        </ProvedorMovimento>
      </body>
    </html>
  );
}
