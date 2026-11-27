import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { EstruturaPainelAdmin } from '@/componentes/EstruturaPainelAdmin';
import { ProvedorAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';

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
  title: 'Mico Mania Admin — Auditoria e Operações',
  description:
    'Painel administrativo do Mico Mania para fila de saques manuais via Pix, extrato financeiro e versionamento matemático.',
};

export default function LayoutAdmin({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`dark ${fonteSans.variable} ${fonteMono.variable}`}
    >
      <body className="min-h-screen bg-[#0c0b0e] text-stone-100 antialiased selection:bg-amber-400 selection:text-stone-950">
        <ProvedorAutenticacaoAdmin>
          <EstruturaPainelAdmin>{children}</EstruturaPainelAdmin>
        </ProvedorAutenticacaoAdmin>
      </body>
    </html>
  );
}
