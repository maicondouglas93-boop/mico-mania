import type { Metadata, Viewport } from 'next';
import {
  Bricolage_Grotesque,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import './globals.css';
import { BarraNavegacao } from '@/componentes/BarraNavegacao';
import {
  ProvedorMovimento,
  ProvedorNotificacoes,
} from '@/componentes/ui/indice';
import { ProvedorAutenticacao } from '@/contextos/AutenticacaoContexto';

const fonteDisplay = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-display',
});

const fonteSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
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
      className={`dark ${fonteDisplay.variable} ${fonteSans.variable} ${fonteMono.variable}`}
    >
      <body className="flex min-h-screen flex-col overflow-x-clip bg-[#090807] text-[#f6f1e9] antialiased selection:bg-amber-400 selection:text-stone-950">
        <ProvedorMovimento>
          <ProvedorNotificacoes>
            <ProvedorAutenticacao>
              <BarraNavegacao />
              <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-3 py-3 sm:px-4 sm:py-8">
                {children}
              </main>
              <footer className="border-t border-amber-500/10 bg-[#0b0908]/90 py-5 text-center text-xs text-stone-500">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4">
                  <span>+18 • Mico Mania • Jogue com responsabilidade</span>
                  <span>Saldo e prêmios liquidados em Reais (BRL)</span>
                </div>
              </footer>
            </ProvedorAutenticacao>
          </ProvedorNotificacoes>
        </ProvedorMovimento>
      </body>
    </html>
  );
}
