'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { PlusCircle } from 'lucide-react';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';

const ABAS_USUARIOS = [
  { rotulo: 'Todos os Usuários', href: '/usuarios', exato: true },
  { rotulo: 'Ativos', href: '/usuarios/ativos' },
  { rotulo: 'Bloqueados', href: '/usuarios/bloqueados' },
  { rotulo: 'Gestão de Créditos', href: '/usuarios/creditos' },
  { rotulo: 'Histórico Financeiro', href: '/usuarios/historico-financeiro' },
  { rotulo: 'Atividades', href: '/usuarios/atividades' },
];

const ROTAS_FIXAS_MODULO: Record<string, string> = {
  '/usuarios': 'Todos os Usuários',
  '/usuarios/ativos': 'Ativos',
  '/usuarios/bloqueados': 'Bloqueados',
  '/usuarios/creditos': 'Gestão de Créditos',
  '/usuarios/historico-financeiro': 'Histórico Financeiro',
  '/usuarios/atividades': 'Atividades',
};

export default function LayoutModuloUsuarios({
  children,
}: {
  children: React.ReactNode;
}) {
  const caminho = usePathname();
  const rotuloSubpagina = ROTAS_FIXAS_MODULO[caminho];

  if (!rotuloSubpagina) {
    return <>{children}</>;
  }

  const breadcrumbs =
    caminho === '/usuarios'
      ? [{ rotulo: 'Início', href: '/' }, { rotulo: 'Usuários e Créditos' }]
      : [
          { rotulo: 'Início', href: '/' },
          { rotulo: 'Usuários e Créditos', href: '/usuarios' },
          { rotulo: rotuloSubpagina },
        ];

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={breadcrumbs}
        titulo="Usuários e Créditos"
        descricao="Gestão de contas, bloqueios de segurança, créditos manuais e histórico de atividades."
        abas={ABAS_USUARIOS}
        acoes={
          <Link
            href="/usuarios/creditos"
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Creditar / Bonificar
          </Link>
        }
      />
      {children}
    </div>
  );
}
