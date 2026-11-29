'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { Sliders } from 'lucide-react';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';

const ABAS_CONFIGURACOES = [
  { rotulo: 'Gerais', href: '/configuracoes', exato: true },
  { rotulo: 'Integrações', href: '/configuracoes/integracoes' },
  { rotulo: 'Parâmetros dos Jogos', href: '/configuracoes/jogos' },
  { rotulo: 'Permissões', href: '/configuracoes/permissoes' },
  { rotulo: 'Administradores', href: '/configuracoes/administradores' },
];

const ROTULOS_SUBPAGINAS: Record<string, string> = {
  '/configuracoes/integracoes': 'Integrações',
  '/configuracoes/jogos': 'Parâmetros dos Jogos',
  '/configuracoes/permissoes': 'Permissões',
  '/configuracoes/administradores': 'Administradores',
};

export default function LayoutModuloConfiguracoes({
  children,
}: {
  children: React.ReactNode;
}) {
  const caminho = usePathname();
  const rotuloSubpagina = ROTULOS_SUBPAGINAS[caminho];

  const breadcrumbs = rotuloSubpagina
    ? [
        { rotulo: 'Início', href: '/' },
        { rotulo: 'Configurações', href: '/configuracoes' },
        { rotulo: rotuloSubpagina },
      ]
    : [{ rotulo: 'Início', href: '/' }, { rotulo: 'Configurações' }];

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={breadcrumbs}
        titulo="Configurações da Plataforma"
        descricao="Saúde operacional, gateways de pagamento PIX, versionamento matemático, RBAC e equipe."
        abas={ABAS_CONFIGURACOES}
        acoes={
          <Link
            href="/configuracoes/jogos"
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20"
          >
            <Sliders className="h-3.5 w-3.5" />
            Configurar RTP
          </Link>
        }
      />
      {children}
    </div>
  );
}
