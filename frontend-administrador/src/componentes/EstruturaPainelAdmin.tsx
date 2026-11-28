'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  BookOpenCheck,
  CircleDollarSign,
  Gamepad2,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import { obterResumoAuditoria } from '@/servicos/apiAdmin';

interface ItemMenuAdmin {
  href: string;
  rotulo: string;
  icone: React.ComponentType<{ className?: string }>;
  temBadgeSaque?: boolean;
}

const GRUPOS_MENU: { titulo: string; itens: ItemMenuAdmin[] }[] = [
  {
    titulo: 'Principal',
    itens: [{ href: '/', rotulo: 'Visão Geral', icone: LayoutDashboard }],
  },
  {
    titulo: 'Financeiro',
    itens: [
      { href: '/financeiro', rotulo: 'Centro Financeiro', icone: CircleDollarSign },
      { href: '/depositos', rotulo: 'Depósitos Pix', icone: QrCode },
      {
        href: '/saques',
        rotulo: 'Fila de Saques',
        icone: ArrowDownToLine,
        temBadgeSaque: true,
      },
      { href: '/ledger', rotulo: 'Movimentações', icone: BookOpenCheck },
    ],
  },
  {
    titulo: 'Operação & Jogos',
    itens: [
      { href: '/rodadas', rotulo: 'Rodadas & Apostas', icone: Gamepad2 },
      { href: '/usuarios', rotulo: 'Usuários & Créditos', icone: Users },
      { href: '/indicacoes', rotulo: 'Bônus & Indicações', icone: Gift },
      { href: '/configuracoes', rotulo: 'Configurações', icone: Sliders },
    ],
  },
];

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

  const ehRotaLogin = caminhoAtual === '/entrar';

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

    obterResumoAuditoria(token)
      .then((resumo) => setSaquesPendentes(resumo.quantidadeSaquesPendentes ?? 0))
      .catch(() => null);
  }, [token, usuario, ehRotaLogin, caminhoAtual]);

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

  return (
    <>
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Sidebar Desktop */}
        <aside className="hidden border-r border-amber-500/15 bg-[#121016] lg:flex lg:w-64 lg:shrink-0 lg:flex-col">
          <div className="flex items-center justify-between border-b border-amber-500/15 px-5 py-4">
            <Link href="/" className="flex items-center gap-3">
              <Image
                src="/imagens/mico-mania.jpg"
                alt="Mascote Mico Mania"
                width={36}
                height={36}
                className="h-9 w-9 rounded-xl object-cover ring-2 ring-amber-400/75"
              />
              <div>
                <span className="block text-sm font-extrabold text-white">
                  <span className="text-amber-400">Mico</span> Mania
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">
                  Painel Admin
                </span>
              </div>
            </Link>
          </div>

          <nav className="flex flex-col gap-3 p-3">
            {GRUPOS_MENU.map((grupo) => (
              <div key={grupo.titulo} className="space-y-1">
                <p className="px-3.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  {grupo.titulo}
                </p>
                {grupo.itens.map((item) => {
                  const Icone = item.icone;
                  const ativo =
                    item.href === '/'
                      ? caminhoAtual === '/'
                      : caminhoAtual.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                        ativo
                          ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/35'
                          : 'text-stone-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icone className="h-4 w-4" />
                        {item.rotulo}
                      </span>
                      {item.temBadgeSaque && saquesPendentes > 0 && (
                        <span className="tabular-nums rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[10px] font-extrabold text-stone-950">
                          {saquesPendentes}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="mt-auto border-t border-amber-500/15 p-4">
            <p className="truncate text-xs font-medium text-stone-200">
              {usuario.nomeCompleto}
            </p>
            <p className="truncate text-[11px] text-stone-400">{usuario.email}</p>
            <button
              type="button"
              onClick={sair}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-stone-700 px-3 py-2 text-xs font-medium text-stone-300 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Encerrar Sessão
            </button>
          </div>
        </aside>

        {/* Cabeçalho Mobile + Conteúdo principal */}
        <div className="flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-amber-500/15 bg-[#121016]/95 px-4 py-3 backdrop-blur-md lg:hidden">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/imagens/mico-mania.jpg"
                alt="Mascote Mico Mania"
                width={32}
                height={32}
                className="h-8 w-8 rounded-lg object-cover ring-2 ring-amber-400/75"
              />
              <div>
                <span className="block text-sm font-extrabold text-white">
                  <span className="text-amber-400">Mico</span> Mania
                </span>
                <span className="block text-[9px] font-semibold uppercase tracking-wider text-amber-300/80">
                  Painel Admin
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setMenuAberto((v) => !v)}
              aria-label={menuAberto ? 'Fechar menu administrativo' : 'Abrir menu administrativo'}
              aria-expanded={menuAberto}
              aria-controls="menu-mobile-admin"
              className="relative inline-flex items-center justify-center rounded-lg border border-amber-500/30 bg-[#1a1620] p-2 text-amber-200 transition hover:border-amber-400"
            >
              {menuAberto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              {saquesPendentes > 0 && !menuAberto && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[#121016]" />
              )}
            </button>
          </header>

          <main className="anim-entrada mx-auto max-w-6xl p-4 sm:p-6">
            {children}
          </main>
        </div>
      </div>

      {/* Drawer Lateral Mobile Admin */}
      {menuAberto && (
        <div
          id="menu-mobile-admin"
          role="dialog"
          aria-modal="true"
          aria-label="Menu administrativo"
          className="fixed inset-0 z-50 flex justify-end lg:hidden"
        >
          <div
            onClick={() => setMenuAberto(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <aside className="anim-entrada relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between border-l border-amber-500/20 bg-[#121016] p-5 shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-amber-500/15 pb-4">
                <div>
                  <span className="block text-sm font-extrabold text-white">
                    <span className="text-amber-400">Mico Mania</span> Admin
                  </span>
                  <span className="block text-[11px] text-stone-400">
                    Navegação operacional
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuAberto(false)}
                  aria-label="Fechar menu administrativo"
                  className="rounded-lg border border-stone-700 p-1.5 text-stone-300 hover:border-amber-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="space-y-3 overflow-y-auto max-h-[60vh] pr-1">
                {GRUPOS_MENU.map((grupo) => (
                  <div key={grupo.titulo} className="space-y-1">
                    <p className="px-4 pt-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                      {grupo.titulo}
                    </p>
                    {grupo.itens.map((item) => {
                      const Icone = item.icone;
                      const ativo =
                        item.href === '/'
                          ? caminhoAtual === '/'
                          : caminhoAtual.startsWith(item.href);

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMenuAberto(false)}
                          className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                            ativo
                              ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/35'
                              : 'text-stone-200 hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <Icone className="h-4 w-4" />
                            {item.rotulo}
                          </span>
                          {item.temBadgeSaque && saquesPendentes > 0 && (
                            <span className="tabular-nums rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[10px] font-extrabold text-stone-950">
                              {saquesPendentes}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>
            </div>

            <div className="space-y-3 border-t border-amber-500/15 pt-4">
              <div className="rounded-xl border border-stone-800 bg-[#0c0b0e] p-3">
                <p className="truncate text-xs font-semibold text-white">
                  {usuario.nomeCompleto}
                </p>
                <p className="truncate text-[11px] text-stone-400">
                  {usuario.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuAberto(false);
                  sair();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-300"
              >
                <LogOut className="h-4 w-4" />
                Encerrar Sessão
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
