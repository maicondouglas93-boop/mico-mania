'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { FileCheck2 } from 'lucide-react';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';

const ABAS_AUDITORIA = [
  { rotulo: 'Logs Administrativos', href: '/auditoria', exato: true },
  { rotulo: 'Alterações de Parâmetros', href: '/auditoria/alteracoes' },
  { rotulo: 'Administradores', href: '/auditoria/administradores' },
  { rotulo: 'Registros Operacionais', href: '/auditoria/operacional' },
];

const ROTULOS_SUBPAGINAS: Record<string, string> = {
  '/auditoria/alteracoes': 'Alterações de Parâmetros',
  '/auditoria/administradores': 'Administradores',
  '/auditoria/operacional': 'Registros Operacionais',
};

export default function LayoutModuloAuditoria({
  children,
}: {
  children: React.ReactNode;
}) {
  const caminho = usePathname();
  const rotuloSubpagina = ROTULOS_SUBPAGINAS[caminho];

  const breadcrumbs = rotuloSubpagina
    ? [
        { rotulo: 'Início', href: '/' },
        { rotulo: 'Auditoria', href: '/auditoria' },
        { rotulo: rotuloSubpagina },
      ]
    : [{ rotulo: 'Início', href: '/' }, { rotulo: 'Auditoria' }];

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={breadcrumbs}
        titulo="Auditoria e Conformidade"
        descricao="Trilha de eventos financeiros, versionamento matemático, ações administrativas e registros operacionais."
        abas={ABAS_AUDITORIA}
        acoes={
          <Link
            href="/financeiro/transacoes"
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-300"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Ledger Completo
          </Link>
        }
      />
      {children}
    </div>
  );
}
