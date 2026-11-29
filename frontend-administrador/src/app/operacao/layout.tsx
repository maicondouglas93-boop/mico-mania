'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';

const ABAS_OPERACAO = [
  { rotulo: 'Catálogo & Modalidades', href: '/operacao', exato: true },
  { rotulo: 'Monitor & Rodadas', href: '/operacao/rodadas' },
  { rotulo: 'Apostas & Resultados', href: '/operacao/apostas' },
  { rotulo: 'Indicadores de RTP', href: '/operacao/rtp' },
  { rotulo: 'Configurações & Limites', href: '/operacao/configuracoes' },
];

const ROTULOS_SUBPAGINAS: Record<string, string> = {
  '/operacao/rodadas': 'Monitor & Rodadas',
  '/operacao/apostas': 'Apostas & Resultados',
  '/operacao/rtp': 'Indicadores de RTP',
  '/operacao/configuracoes': 'Configurações & Limites',
};

export default function LayoutModuloOperacao({
  children,
}: {
  children: React.ReactNode;
}) {
  const caminho = usePathname();
  const ehDetalheRodada = /^\/operacao\/rodadas\/[^/]+/.test(caminho);

  if (ehDetalheRodada) {
    return <>{children}</>;
  }

  const rotuloSubpagina = ROTULOS_SUBPAGINAS[caminho];
  const breadcrumbs = rotuloSubpagina
    ? [
        { rotulo: 'Início', href: '/' },
        { rotulo: 'Operação e Jogos', href: '/operacao' },
        { rotulo: rotuloSubpagina },
      ]
    : [{ rotulo: 'Início', href: '/' }, { rotulo: 'Operação e Jogos' }];

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={breadcrumbs}
        titulo="Operação e Jogos"
        descricao="Catálogo de modalidades, monitoramento de rodadas RNG, retorno ao jogador (RTP) e limites de aposta."
        abas={ABAS_OPERACAO}
        acoes={
          <Link
            href="/operacao/configuracoes"
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-300"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Ajustar Parâmetros
          </Link>
        }
      />
      {children}
    </div>
  );
}
