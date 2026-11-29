'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  Gamepad2,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import { obterResumoAuditoria } from '@/servicos/apiAdmin';

interface SubitemMenu {
  href: string;
  rotulo: string;
  exato?: boolean;
  temBadgeSaque?: boolean;
}

interface ModuloMenuAdmin {
  id: string;
  hrefPrincipal: string;
  rotulo: string;
  icone: React.ComponentType<{ className?: string }>;
  prefixosAtivos: string[];
  temBadgeSaque?: boolean;
  subitens?: SubitemMenu[];
}

const MODULOS_MENU: ModuloMenuAdmin[] = [
  {
    id: 'visao-geral',
    hrefPrincipal: '/',
    rotulo: 'Visão Geral',
    icone: LayoutDashboard,
    prefixosAtivos: ['/'],
  },
  {
    id: 'financeiro',
    hrefPrincipal: '/financeiro',
    rotulo: 'Financeiro',
    icone: CircleDollarSign,
    prefixosAtivos: ['/financeiro', '/depositos', '/saques', '/ledger'],
    temBadgeSaque: true,
    subitens: [
      { href: '/financeiro', rotulo: 'Visão Geral', exato: true },
      { href: '/financeiro/transacoes', rotulo: 'Transações' },
      { href: '/financeiro/depositos', rotulo: 'Depósitos PIX' },
      { href: '/financeiro/saques', rotulo: 'Saques', temBadgeSaque: true },
      { href: '/financeiro/carteiras', rotulo: 'Carteiras' },
      { href: '/financeiro/conciliacao', rotulo: 'Conciliação' },
      { href: '/financeiro/relatorios', rotulo: 'Relatórios' },
    ],
  },
  {
    id: 'usuarios',
    hrefPrincipal: '/usuarios',
    rotulo: 'Usuários e Créditos',
    icone: Users,
    prefixosAtivos: ['/usuarios'],
    subitens: [
      { href: '/usuarios', rotulo: 'Todos os Usuários', exato: true },
      { href: '/usuarios/ativos', rotulo: 'Usuários Ativos' },
      { href: '/usuarios/bloqueados', rotulo: 'Usuários Bloqueados' },
      { href: '/usuarios/creditos', rotulo: 'Gestão de Créditos' },
      {
        href: '/usuarios/historico-financeiro',
        rotulo: 'Histórico Financeiro',
      },
      { href: '/usuarios/atividades', rotulo: 'Atividades' },
    ],
  },
  {
    id: 'operacao',
    hrefPrincipal: '/operacao',
    rotulo: 'Operação e Jogos',
    icone: Gamepad2,
    prefixosAtivos: ['/operacao', '/rodadas'],
    subitens: [
      { href: '/operacao', rotulo: 'Catálogo & Modalidades', exato: true },
      { href: '/operacao/rodadas', rotulo: 'Monitor & Rodadas' },
      { href: '/operacao/apostas', rotulo: 'Apostas & Resultados' },
      { href: '/operacao/rtp', rotulo: 'Indicadores de RTP' },
      { href: '/operacao/configuracoes', rotulo: 'Configurações & Limites' },
    ],
  },
  {
    id: 'bonus',
    hrefPrincipal: '/bonus',
    rotulo: 'Bônus e Indicações',
    icone: Gift,
    prefixosAtivos: ['/bonus', '/indicacoes'],
    subitens: [
      { href: '/bonus', rotulo: 'Campanhas', exato: true },
      { href: '/bonus/disponiveis', rotulo: 'Bônus Disponíveis' },
      { href: '/bonus/indicacoes', rotulo: 'Indicações' },
      { href: '/bonus/concessoes', rotulo: 'Concessões' },
      { href: '/bonus/historico', rotulo: 'Histórico' },
    ],
  },
  {
    id: 'auditoria',
    hrefPrincipal: '/auditoria',
    rotulo: 'Auditoria',
    icone: ShieldCheck,
    prefixosAtivos: ['/auditoria'],
    subitens: [
      { href: '/auditoria', rotulo: 'Logs Administrativos', exato: true },
      { href: '/auditoria/alteracoes', rotulo: 'Histórico de Alterações' },
      { href: '/auditoria/administradores', rotulo: 'Administradores' },
      { href: '/auditoria/operacional', rotulo: 'Registros Operacionais' },
    ],
  },
  {
    id: 'configuracoes',
    hrefPrincipal: '/configuracoes',
    rotulo: 'Configurações',
    icone: Sliders,
    prefixosAtivos: ['/configuracoes'],
    subitens: [
      { href: '/configuracoes', rotulo: 'Configurações Gerais', exato: true },
      { href: '/configuracoes/integracoes', rotulo: 'Integrações' },
      { href: '/configuracoes/jogos', rotulo: 'Parâmetros dos Jogos' },
      { href: '/configuracoes/permissoes', rotulo: 'Permissões' },
      { href: '/configuracoes/administradores', rotulo: 'Administradores' },
    ],
  },
];

function moduloEstaAtivo(modulo: ModuloMenuAdmin, caminho: string): boolean {
  if (modulo.hrefPrincipal === '/') {
    return caminho === '/';
  }
  return modulo.prefixosAtivos.some(
    (prefixo) => caminho === prefixo || caminho.startsWith(`${prefixo}/`),
  );
}

export function EstruturaPainelAdmin({
  children,
}: {
  children: React.ReactNode;
}) {
  const caminhoAtual = usePathname();
  const roteador = useRouter();
  const { usuario, token, carregando, sair } = useAutenticacaoAdmin();
  const [menuAberto, setMenuAberto] = useState(false);
  const [saquesPendentes, setSaquesPendentes] = useState(0);
  const [gruposExpandidos, setGruposExpandidos] = useState<
    Record<string, boolean>
  >({});

  const ehRotaLogin = caminhoAtual === '/entrar';

  const moduloAtivoId = useMemo(() => {
    const encontrado = MODULOS_MENU.find((m) => moduloEstaAtivo(m, caminhoAtual));
    return encontrado?.id ?? 'visao-geral';
  }, [caminhoAtual]);

  useEffect(() => {
    if (!carregando && !usuario && !ehRotaLogin) {
      roteador.replace('/entrar');
    }
  }, [carregando, usuario, ehRotaLogin, roteador]);

  useEffect(() => {
    setMenuAberto(false);
  }, [caminhoAtual]);

  useEffect(() => {
    if (!token || !usuario || ehRotaLogin) return;

    let cancelado = false;
    const atualizarBadge = () => {
      obterResumoAuditoria(token)
        .then((resumo) => {
          if (!cancelado) {
            setSaquesPendentes(resumo.quantidadeSaquesPendentes ?? 0);
          }
        })
        .catch(() => null);
    };

    atualizarBadge();
    const intervalo = window.setInterval(atualizarBadge, 60_000);
    return () => {
      cancelado = true;
      window.clearInterval(intervalo);
    };
  }, [token, usuario, ehRotaLogin]);

  useEffect(() => {
    if (!menuAberto) return;

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const aoPressionarTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        setMenuAberto(false);
      }
    };

    window.addEventListener('keydown', aoPressionarTecla);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', aoPressionarTecla);
    };
  }, [menuAberto]);

  function alternarGrupo(id: string) {
    setGruposExpandidos((prev) => {
      const estadoAtual =
        prev[id] !== undefined ? prev[id] : moduloAtivoId === id;
      return { ...prev, [id]: !estadoAtual };
    });
  }

  if (ehRotaLogin) {
    return <main className="min-h-screen px-4 py-10">{children}</main>;
  }

  if (carregando || !usuario) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-stone-400">
        Verificando sessão administrativa...
      </div>
    );
  }

  const renderNavegacao = (aoNavegar?: () => void) => (
    <nav aria-label="Navegação administrativa" className="flex-1 space-y-1 overflow-y-auto p-3">
      {MODULOS_MENU.map((modulo) => {
        const Icone = modulo.icone;
        const ativo = moduloEstaAtivo(modulo, caminhoAtual);
        const expandido =
          gruposExpandidos[modulo.id] !== undefined
            ? gruposExpandidos[modulo.id]
            : ativo;
        const possuiSubitens = Boolean(modulo.subitens && modulo.subitens.length > 0);

        return (
          <div key={modulo.id} className="space-y-0.5">
            <div className="flex items-center gap-1">
              <Link
                href={modulo.hrefPrincipal}
                onClick={aoNavegar}
                className={`flex flex-1 items-center justify-between rounded-md px-3 py-2 text-xs font-semibold transition ${
                  ativo
                    ? 'border-l-2 border-amber-400 bg-amber-400/10 text-amber-300'
                    : 'text-stone-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icone className="h-4 w-4 shrink-0" />
                  <span className="truncate">{modulo.rotulo}</span>
                </span>
                {modulo.temBadgeSaque && saquesPendentes > 0 && (
                  <span className="tabular-nums rounded-full bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-stone-950">
                    {saquesPendentes}
                  </span>
                )}
              </Link>

              {possuiSubitens && (
                <button
                  type="button"
                  onClick={() => alternarGrupo(modulo.id)}
                  aria-label={`Alternar submenu ${modulo.rotulo}`}
                  aria-expanded={expandido}
                  className="rounded-md p-1.5 text-stone-500 transition hover:bg-white/5 hover:text-stone-200"
                >
                  {expandido ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>

            {possuiSubitens && expandido && (
              <div className="ml-4 space-y-0.5 border-l border-stone-800 pl-2.5 py-0.5">
                {modulo.subitens!.map((sub) => {
                  const subAtivo = sub.exato
                    ? caminhoAtual === sub.href
                    : caminhoAtual === sub.href ||
                      caminhoAtual.startsWith(`${sub.href}/`);

                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      onClick={aoNavegar}
                      className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition ${
                        subAtivo
                          ? 'bg-stone-800/80 font-semibold text-amber-300'
                          : 'text-stone-400 hover:bg-white/[0.03] hover:text-stone-200'
                      }`}
                    >
                      <span className="truncate">{sub.rotulo}</span>
                      {sub.temBadgeSaque && saquesPendentes > 0 && (
                        <span className="tabular-nums rounded-full bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                          {saquesPendentes}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Sidebar Desktop */}
        <aside className="hidden border-r border-stone-800/80 bg-[#100e14] lg:flex lg:w-64 lg:shrink-0 lg:flex-col">
          <div className="flex items-center justify-between border-b border-stone-800/80 px-4 py-3.5">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/imagens/mico-mania.jpg"
                alt="Mascote Mico Mania"
                width={32}
                height={32}
                className="h-8 w-8 rounded-lg object-cover ring-1 ring-amber-400/70"
              />
              <div>
                <span className="block text-sm font-bold text-white">
                  <span className="text-amber-400">Mico</span> Mania
                </span>
                <span className="block text-[10px] font-medium uppercase tracking-wider text-stone-400">
                  Administração
                </span>
              </div>
            </Link>
          </div>

          {renderNavegacao()}

          <div className="mt-auto border-t border-stone-800/80 p-3.5">
            <p className="truncate text-xs font-medium text-stone-200">
              {usuario.nomeCompleto}
            </p>
            <p className="truncate text-[11px] text-stone-500">{usuario.email}</p>
            <button
              type="button"
              onClick={sair}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-stone-800 bg-[#15131a] px-3 py-1.5 text-xs font-medium text-stone-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Encerrar Sessão
            </button>
          </div>
        </aside>

        {/* Cabeçalho Mobile + Conteúdo Principal */}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-800/80 bg-[#100e14]/95 px-4 py-3 backdrop-blur-md lg:hidden">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/imagens/mico-mania.jpg"
                alt="Mascote Mico Mania"
                width={30}
                height={30}
                className="h-7 w-7 rounded-md object-cover ring-1 ring-amber-400/70"
              />
              <span className="text-sm font-bold text-white">
                <span className="text-amber-400">Mico</span> Mania Admin
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMenuAberto((v) => !v)}
              aria-label={
                menuAberto ? 'Fechar menu administrativo' : 'Abrir menu administrativo'
              }
              aria-expanded={menuAberto}
              aria-controls="menu-mobile-admin"
              className="relative inline-flex items-center justify-center rounded-md border border-stone-700 bg-[#15131a] p-2 text-amber-300 transition hover:border-amber-400/50"
            >
              {menuAberto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              {saquesPendentes > 0 && !menuAberto && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[#100e14]" />
              )}
            </button>
          </header>

          <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6">
            {children}
          </main>
        </div>
      </div>

      {/* Drawer Lateral Mobile */}
      {menuAberto && (
        <div
          id="menu-mobile-admin"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            onClick={() => setMenuAberto(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-stone-800 bg-[#100e14]">
            <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3.5">
              <span className="text-sm font-bold text-white">
                <span className="text-amber-400">Mico</span> Mania Admin
              </span>
              <button
                type="button"
                onClick={() => setMenuAberto(false)}
                aria-label="Fechar menu"
                className="rounded-md p-1 text-stone-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavegacao(() => setMenuAberto(false))}
            <div className="border-t border-stone-800 p-3.5">
              <p className="truncate text-xs font-medium text-stone-200">
                {usuario.nomeCompleto}
              </p>
              <p className="truncate text-[11px] text-stone-500">
                {usuario.email}
              </p>
              <button
                type="button"
                onClick={sair}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-stone-800 bg-[#15131a] px-3 py-1.5 text-xs font-medium text-stone-300 hover:border-rose-500/40 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Encerrar Sessão
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
