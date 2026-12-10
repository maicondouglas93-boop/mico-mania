'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { BarraInferior } from '@/componentes/BarraInferior';
import { BarraNavegacao } from '@/componentes/BarraNavegacao';
import { BannerInstalarPwa } from '@/componentes/BannerInstalarPwa';
import { SITE_INDISPONIVEL } from '@/configuracoes/modoSite';

export function CascaAplicacao({ children }: { children: React.ReactNode }) {
  const caminhoAtual = usePathname();

  if (SITE_INDISPONIVEL || caminhoAtual === '/404') {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-6xl min-w-0 flex-1 items-center justify-center px-4 py-10">
        {children}
      </main>
    );
  }

  return (
    <>
      <BarraNavegacao />
      <BannerInstalarPwa />
      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-3 py-3 pb-24 sm:px-4 sm:py-6 sm:pb-24">
        {children}
      </main>
      <BarraInferior />
    </>
  );
}
