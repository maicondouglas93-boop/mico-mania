import type { Metadata } from 'next';
import { ConteudoPagina404 } from '@/componentes/ConteudoPagina404';

export const metadata: Metadata = {
  title: '404 — Página não encontrada',
  robots: {
    index: false,
    follow: false,
  },
};

export default function Pagina404() {
  return <ConteudoPagina404 />;
}
