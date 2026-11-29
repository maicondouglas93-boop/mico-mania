'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { Gift } from 'lucide-react';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';

const ABAS_BONUS = [
  { rotulo: 'Campanhas', href: '/bonus', exato: true },
  { rotulo: 'Bônus Disponíveis', href: '/bonus/disponiveis' },
  { rotulo: 'Indicações', href: '/bonus/indicacoes' },
  { rotulo: 'Concessões', href: '/bonus/concessoes' },
  { rotulo: 'Histórico', href: '/bonus/historico' },
];

const ROTULOS_SUBPAGINAS: Record<string, string> = {
  '/bonus/disponiveis': 'Bônus Disponíveis',
  '/bonus/indicacoes': 'Indicações',
  '/bonus/concessoes': 'Concessões',
  '/bonus/historico': 'Histórico',
};

export default function LayoutModuloBonus({
  children,
}: {
  children: React.ReactNode;
}) {
  const caminho = usePathname();
  const rotuloSubpagina = ROTULOS_SUBPAGINAS[caminho];

  const breadcrumbs = rotuloSubpagina
    ? [
        { rotulo: 'Início', href: '/' },
        { rotulo: 'Bônus e Indicações', href: '/bonus' },
        { rotulo: rotuloSubpagina },
      ]
    : [{ rotulo: 'Início', href: '/' }, { rotulo: 'Bônus e Indicações' }];

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={breadcrumbs}
        titulo="Bônus e Indicações"
        descricao="Regras da campanha Indique e Ganhe, concessões manuais de bônus e histórico auditado."
        abas={ABAS_BONUS}
        acoes={
          <Link
            href="/bonus/concessoes"
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20"
          >
            <Gift className="h-3.5 w-3.5" />
            Conceder Bônus
          </Link>
        }
      />
      {children}
    </div>
  );
}
