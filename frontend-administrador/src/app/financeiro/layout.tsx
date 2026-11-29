'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { Download } from 'lucide-react';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';

const ABAS_FINANCEIRO = [
  { rotulo: 'Visão Geral', href: '/financeiro', exato: true },
  { rotulo: 'Transações', href: '/financeiro/transacoes' },
  { rotulo: 'Depósitos PIX', href: '/financeiro/depositos' },
  { rotulo: 'Saques', href: '/financeiro/saques' },
  { rotulo: 'Carteiras', href: '/financeiro/carteiras' },
  { rotulo: 'Conciliação', href: '/financeiro/conciliacao' },
  { rotulo: 'Relatórios', href: '/financeiro/relatorios' },
];

const ROTULOS_SUBPAGINAS: Record<string, string> = {
  '/financeiro/transacoes': 'Transações',
  '/financeiro/depositos': 'Depósitos PIX',
  '/financeiro/saques': 'Saques',
  '/financeiro/carteiras': 'Carteiras',
  '/financeiro/conciliacao': 'Conciliação',
  '/financeiro/relatorios': 'Relatórios',
};

export default function LayoutModuloFinanceiro({
  children,
}: {
  children: React.ReactNode;
}) {
  const caminho = usePathname();
  const ehDetalhe = /^\/financeiro\/(transacoes|depositos|saques)\/[^/]+/.test(
    caminho,
  );

  if (ehDetalhe) {
    return <>{children}</>;
  }

  const rotuloSubpagina = ROTULOS_SUBPAGINAS[caminho];
  const breadcrumbs = rotuloSubpagina
    ? [
        { rotulo: 'Início', href: '/' },
        { rotulo: 'Financeiro', href: '/financeiro' },
        { rotulo: rotuloSubpagina },
      ]
    : [{ rotulo: 'Início', href: '/' }, { rotulo: 'Financeiro' }];

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={breadcrumbs}
        titulo="Gestão Financeira"
        descricao="Fluxo de caixa, transações do ledger, liquidações PIX, passivo em carteiras e conciliação."
        abas={ABAS_FINANCEIRO}
        acoes={
          <Link
            href="/financeiro/relatorios"
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-300"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar Relatórios
          </Link>
        }
      />
      {children}
    </div>
  );
}
