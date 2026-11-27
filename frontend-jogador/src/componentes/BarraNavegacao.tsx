'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bomb,
  Crown,
  Dices,
  Disc3,
  Flame,
  LayoutGrid,
  LogOut,
  Menu,
  Plus,
  Rocket,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { Botao, classesBotao, Esqueleto } from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import { formatarBrl } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { alternarSom, somEstaAtivo, tocarCliqueBotao } from '@/utilitarios/somJogo';

const LINKS_NAVEGACAO = [
  { href: '/', rotulo: 'Salão', icone: LayoutGrid },
  {
    href: '/jogos/tigre-da-sorte',
    rotulo: 'Tigre da Sorte',
    rotuloCurto: 'Tigre',
    icone: Flame,
  },
  {
    href: '/jogos/crash',
    rotulo: 'Crash Foguete',
    rotuloCurto: 'Crash',
    icone: Rocket,
  },
  {
    href: '/jogos/campo-minado',
    rotulo: 'Campo Minado',
    rotuloCurto: 'Minas',
    icone: Bomb,
  },
  {
    href: '/jogos/caca-niquel',
    rotulo: 'Slots 777',
    rotuloCurto: 'Slots',
    icone: Crown,
  },
  { href: '/jogos/roleta', rotulo: 'Roleta', icone: Disc3 },
  {
    href: '/jogos/dado-justo',
    rotulo: 'Dado Justo',
    rotuloCurto: 'Dado',
    icone: Dices,
  },
  { href: '/carteira', rotulo: 'Carteira', icone: Wallet },
];

function obterIniciais(nomeCompleto: string): string {
  const partes = nomeCompleto.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'MM';
  if (partes.length === 1) return partes[0]!.slice(0, 2).toUpperCase();
  return `${partes[0]![0] ?? ''}${partes[partes.length - 1]![0] ?? ''}`.toUpperCase();
}

export function BarraNavegacao() {
  const caminhoAtual = usePathname();
  const { usuario, carregando, sair } = useAutenticacao();

  const [somAtivo, setSomAtivo] = useState(true);
  const [menuAberto, setMenuAberto] = useState(false);
  const [deltaSaldo, setDeltaSaldo] = useState<{
    valor: number;
    chave: number;
  } | null>(null);
  const saldoAnteriorRef = useRef<number | null>(null);

  useEffect(() => {
    setSomAtivo(somEstaAtivo());
  }, []);

  useEffect(() => {
    setMenuAberto(false);
  }, [caminhoAtual]);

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

  useEffect(() => {
    if (!usuario) {
      saldoAnteriorRef.current = null;
      return;
    }

    const saldoAtual = usuario.saldoDisponivel;
    if (
      saldoAnteriorRef.current !== null &&
      saldoAtual !== saldoAnteriorRef.current
    ) {
      const diferenca = saldoAtual - saldoAnteriorRef.current;
      setDeltaSaldo({ valor: diferenca, chave: Date.now() });
      const timer = setTimeout(() => setDeltaSaldo(null), 1950);
      saldoAnteriorRef.current = saldoAtual;
      return () => clearTimeout(timer);
    }

    saldoAnteriorRef.current = saldoAtual;
  }, [usuario?.saldoDisponivel, usuario]);

  function lidarComAlternarSom() {
    const proximo = alternarSom();
    setSomAtivo(proximo);
  }

  function alternarMenuMobile() {
    tocarCliqueBotao();
    setMenuAberto((atual) => !atual);
  }

  const iniciais = usuario ? obterIniciais(usuario.nomeCompleto) : '';
  const primeiroNome = usuario ? usuario.nomeCompleto.trim().split(/\s+/)[0] : '';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#251f1a] bg-[#0d0b09]/92 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
          <div className="flex shrink-0 items-center gap-3 xl:gap-5">
            <Link
              href="/"
              onClick={() => tocarCliqueBotao()}
              className="group flex shrink-0 items-center gap-2 rounded-xl text-base font-extrabold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 sm:text-lg"
            >
              <Image
                src="/imagens/mico-mania.jpg"
                alt="Mascote Mico Mania"
                width={38}
                height={38}
                className="h-9 w-9 rounded-xl object-cover ring-1 ring-amber-400/60 transition group-hover:scale-105"
              />
              <span className="font-[family-name:var(--font-display)] tracking-tight">
                <span className="text-amber-400">Mico</span>{' '}
                <span className="text-[#f6f1e9]">Mania</span>
              </span>
            </Link>

            <nav aria-label="Navegação principal" className="hidden items-center gap-0.5 lg:flex xl:gap-1">
              {LINKS_NAVEGACAO.map((item) => {
                const Icone = item.icone;
                const ativo =
                  item.href === '/'
                    ? caminhoAtual === '/'
                    : caminhoAtual.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={ativo ? 'page' : undefined}
                    onClick={() => tocarCliqueBotao()}
                    className={cn(
                      'flex items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-xs font-medium transition xl:gap-1.5 xl:px-2 xl:text-[13px]',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75',
                      ativo
                        ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/35'
                        : 'text-[#c9beb0] hover:bg-white/[0.05] hover:text-white',
                    )}
                  >
                    <Icone
                      className="hidden h-3.5 w-3.5 shrink-0 xl:block"
                      aria-hidden="true"
                    />
                    <span>{item.rotuloCurto ?? item.rotulo}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={lidarComAlternarSom}
              title={somAtivo ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
              aria-label={somAtivo ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#322a24] bg-[#16120f] text-[#c9beb0] transition hover:border-amber-400/45 hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 max-[400px]:hidden"
            >
              {somAtivo ? (
                <Volume2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#7c7267]" aria-hidden="true" />
              )}
            </button>

            {carregando ? (
              <Esqueleto className="h-9 w-36 rounded-xl" />
            ) : usuario ? (
              <>
                <div className="relative flex items-center gap-2 rounded-xl border border-[#2f2721] bg-[#16120f] p-1 pl-2.5 transition hover:border-amber-400/35 sm:pl-3">
                  <Link
                    href="/carteira"
                    className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
                  >
                    <div>
                      <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#9e9386]">
                        Saldo
                      </span>
                      <span className="tabular-nums font-mono text-xs font-bold text-emerald-400 sm:text-sm">
                        {formatarBrl(usuario.saldoDisponivel)}
                      </span>
                    </div>
                    {usuario.saldoBloqueado > 0 && (
                      <div className="hidden border-l border-[#2c2520] pl-2.5 sm:block">
                        <span className="block text-[9px] uppercase tracking-wider text-[#9e9386]">
                          Em saque
                        </span>
                        <span className="tabular-nums font-mono text-xs font-medium text-amber-300">
                          {formatarBrl(usuario.saldoBloqueado)}
                        </span>
                      </div>
                    )}
                  </Link>

                  <Link
                    href="/carteira"
                    aria-label="Depositar via Pix"
                    onClick={() => tocarCliqueBotao()}
                    className={classesBotao({
                      variante: 'primario',
                      tamanho: 'sm',
                      className: 'h-7 px-2 text-xs sm:px-2.5',
                    })}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Pix</span>
                  </Link>

                  {deltaSaldo && (
                    <span
                      key={deltaSaldo.chave}
                      className={cn(
                        'anim-subir-delta pointer-events-none absolute -bottom-7 left-3 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold shadow-lg',
                        deltaSaldo.valor > 0
                          ? 'bg-emerald-500 text-stone-950'
                          : 'bg-[#1b1714] text-stone-200 ring-1 ring-[#3a3129]',
                      )}
                    >
                      {deltaSaldo.valor > 0 ? '+' : ''}
                      {formatarBrl(deltaSaldo.valor)}
                    </span>
                  )}
                </div>

                <div className="hidden items-center gap-2 md:flex">
                  <div
                    title={usuario.nomeCompleto}
                    className="flex items-center gap-2 rounded-lg border border-[#2a231e] bg-[#14100e] px-2 py-1"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/15 font-mono text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/30"
                    >
                      {iniciais}
                    </span>
                    <span className="hidden max-w-[90px] truncate text-xs font-medium text-[#e5ddd2] xl:inline">
                      {primeiroNome}
                    </span>
                  </div>

                  <Botao
                    variante="secundario"
                    tamanho="sm"
                    onClick={() => void sair()}
                    aria-label="Sair da conta"
                    className="h-9 px-2.5 hover:border-rose-500/45 hover:bg-rose-500/10 hover:text-rose-200"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden xl:inline">Sair</span>
                  </Botao>
                </div>
              </>
            ) : (
              <div className="hidden items-center gap-2 md:flex">
                <Link
                  href="/entrar"
                  className={classesBotao({ variante: 'secundario', tamanho: 'sm', className: 'h-9' })}
                >
                  Entrar
                </Link>
                <Link
                  href="/cadastro"
                  className={classesBotao({ variante: 'primario', tamanho: 'sm', className: 'h-9' })}
                >
                  Criar Conta
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={alternarMenuMobile}
              aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={menuAberto}
              aria-controls="menu-mobile-jogador"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-[#16120f] text-amber-200 transition hover:border-amber-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 lg:hidden"
            >
              {menuAberto ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuAberto && (
          <div
            id="menu-mobile-jogador"
            role="dialog"
            aria-modal="true"
            aria-label="Menu principal"
            className="fixed inset-0 z-50 flex justify-end lg:hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMenuAberto(false)}
              aria-hidden="true"
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between border-l border-[#2d251f] bg-[#120f0d] p-5 shadow-2xl"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-[#26201b] pb-4">
                  <Link
                    href="/"
                    onClick={() => {
                      tocarCliqueBotao();
                      setMenuAberto(false);
                    }}
                    className="flex items-center gap-2.5 font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
                  >
                    <Image
                      src="/imagens/mico-mania.jpg"
                      alt="Mascote Mico Mania"
                      width={34}
                      height={34}
                      className="h-8 w-8 rounded-lg object-cover ring-1 ring-amber-400/60"
                    />
                    <span className="font-[family-name:var(--font-display)] text-base">
                      <span className="text-amber-400">Mico</span>{' '}
                      <span className="text-[#f6f1e9]">Mania</span>
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setMenuAberto(false)}
                    aria-label="Fechar menu"
                    className="rounded-lg border border-[#322a24] bg-[#181411] p-1.5 text-[#c9beb0] transition hover:border-amber-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <nav aria-label="Menu mobile" className="space-y-1.5">
                  {LINKS_NAVEGACAO.map((item) => {
                    const Icone = item.icone;
                    const ativo =
                      item.href === '/'
                        ? caminhoAtual === '/'
                        : caminhoAtual.startsWith(item.href);

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={ativo ? 'page' : undefined}
                        onClick={() => {
                          tocarCliqueBotao();
                          setMenuAberto(false);
                        }}
                        className={cn(
                          'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75',
                          ativo
                            ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/35'
                            : 'text-[#e5ddd2] hover:bg-white/[0.05] hover:text-white',
                        )}
                      >
                        <Icone className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {item.rotulo}
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className="space-y-3 border-t border-[#26201b] pt-4">
                <button
                  type="button"
                  onClick={lidarComAlternarSom}
                  className="flex w-full items-center justify-between rounded-xl border border-[#2a231e] bg-[#0d0b09] px-3.5 py-2.5 text-xs font-medium text-[#d4cabd] transition hover:border-amber-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
                >
                  <span>Efeitos sonoros</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-amber-300">
                    {somAtivo ? (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Ligado
                      </>
                    ) : (
                      <>
                        <VolumeX className="h-3.5 w-3.5 text-[#7c7267]" aria-hidden="true" />
                        Silenciado
                      </>
                    )}
                  </span>
                </button>

                {usuario ? (
                  <>
                    <div className="flex items-center gap-3 rounded-xl border border-[#2a231e] bg-[#0d0b09] p-3">
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400/15 font-mono text-xs font-bold text-amber-300 ring-1 ring-amber-400/30"
                      >
                        {iniciais}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#f6f1e9]">
                          {usuario.nomeCompleto}
                        </p>
                        <p className="tabular-nums mt-0.5 font-mono text-xs text-emerald-400">
                          Disponível: {formatarBrl(usuario.saldoDisponivel)}
                        </p>
                        {usuario.saldoBloqueado > 0 && (
                          <p className="tabular-nums font-mono text-[11px] text-amber-300">
                            Em saque: {formatarBrl(usuario.saldoBloqueado)}
                          </p>
                        )}
                      </div>
                    </div>

                    <Link
                      href="/carteira"
                      onClick={() => {
                        tocarCliqueBotao();
                        setMenuAberto(false);
                      }}
                      className={classesBotao({
                        variante: 'primario',
                        tamanho: 'md',
                        larguraTotal: true,
                      })}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Depositar via Pix
                    </Link>

                    <Botao
                      variante="perigo"
                      tamanho="md"
                      larguraTotal
                      onClick={() => {
                        setMenuAberto(false);
                        void sair();
                      }}
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Sair da conta
                    </Botao>
                  </>
                ) : (
                  <div className="grid gap-2">
                    <Link
                      href="/entrar"
                      onClick={() => setMenuAberto(false)}
                      className={classesBotao({
                        variante: 'secundario',
                        tamanho: 'md',
                        larguraTotal: true,
                      })}
                    >
                      Entrar
                    </Link>
                    <Link
                      href="/cadastro"
                      onClick={() => setMenuAberto(false)}
                      className={classesBotao({
                        variante: 'primario',
                        tamanho: 'md',
                        larguraTotal: true,
                      })}
                    >
                      Criar Conta (+18)
                    </Link>
                  </div>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
