'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownToLine,
  Bomb,
  Castle,
  CheckCircle2,
  Flag,
  ChevronRight,
  Crown,
  Dices,
  Disc3,
  Download,
  Flame,
  Gift,
  LayoutGrid,
  LockKeyhole,
  LogOut,
  Menu,
  Plus,
  QrCode,
  Rocket,
  ShieldCheck,
  Spade,
  Sparkles,
  Trophy,
  User,
  Vault,
  Volume2,
  VolumeX,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { Botao, classesBotao, Esqueleto } from '@/componentes/ui/indice';
import { useAudio } from '@/audio/AudioContexto';
import { PainelAudio } from '@/componentes/PainelAudio';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import { useModalDeposito } from '@/contextos/ModalDepositoContexto';
import { usePwa } from '@/contextos/PwaContexto';
import { formatarBrl } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { tocarCliqueBotao } from '@/utilitarios/somJogo';

const JOGOS_DRAWER = [
  {
    href: '/jogos/codigo-do-mico',
    rotulo: 'Código do Mico',
    imagem: '/imagens/jogo-codigo-do-mico.webp',
    icone: LockKeyhole,
  },
  {
    href: '/jogos/corrida-do-mico',
    rotulo: 'Corrida do Mico',
    imagem: '/imagens/jogo-corrida-do-mico.webp',
    icone: Flag,
  },
  {
    href: '/jogos/cofre-do-mico',
    rotulo: 'Cofre do Mico',
    imagem: '/imagens/jogo-cofre-do-mico.webp',
    icone: Vault,
  },
  {
    href: '/jogos/mico-olimpo',
    rotulo: 'Mico Olimpo',
    imagem: '/imagens/jogo-mico-olimpo.jpg',
    icone: Zap,
  },
  {
    href: '/jogos/hilo',
    rotulo: 'Hi-Lo do Mico',
    imagem: '/imagens/jogo-hilo.jpg',
    icone: Spade,
  },
  {
    href: '/jogos/raspadinha',
    rotulo: 'Raspadinha',
    imagem: '/imagens/jogo-raspadinha.jpg',
    icone: Sparkles,
  },
  {
    href: '/jogos/keno',
    rotulo: 'Keno Mico',
    imagem: '/imagens/jogo-keno.jpg',
    icone: LayoutGrid,
  },
  {
    href: '/jogos/penalti',
    rotulo: 'Pênalti',
    imagem: '/imagens/jogo-penalti.jpg',
    icone: Trophy,
  },
  {
    href: '/jogos/tigre-da-sorte',
    rotulo: 'Tigre 3×3',
    imagem: '/imagens/jogo-tigre-da-sorte.jpg',
    icone: Flame,
  },
  {
    href: '/jogos/crash',
    rotulo: 'Crash',
    imagem: '/imagens/jogo-crash.jpg',
    icone: Rocket,
  },
  {
    href: '/jogos/plinko',
    rotulo: 'Plinko',
    imagem: '/imagens/jogo-plinko.jpg',
    icone: Sparkles,
  },
  {
    href: '/jogos/torre',
    rotulo: 'Torre',
    imagem: '/imagens/jogo-torre.jpg',
    icone: Castle,
  },
  {
    href: '/jogos/roda',
    rotulo: 'Roda Mico',
    imagem: '/imagens/jogo-roda.jpg',
    icone: Disc3,
  },
  {
    href: '/jogos/campo-minado',
    rotulo: 'Minas 5×5',
    imagem: '/imagens/jogo-campo-minado.jpg',
    icone: Bomb,
  },
  {
    href: '/jogos/caca-niquel',
    rotulo: 'Slots 777',
    imagem: '/imagens/jogo-caca-niquel.jpg',
    icone: Crown,
  },
  {
    href: '/jogos/roleta',
    rotulo: 'Roleta',
    imagem: '/imagens/jogo-roleta-europeia.jpg',
    icone: Disc3,
  },
  {
    href: '/jogos/dado-justo',
    rotulo: 'Dado Justo',
    imagem: '/imagens/jogo-dado-justo.jpg',
    icone: Dices,
  },
];

const ATALHOS_DRAWER: {
  href: string;
  rotulo: string;
  icone: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  destaque: boolean;
  acao?: 'deposito';
}[] = [
  { href: '/indicacoes', rotulo: 'Indique & Ganhe', icone: Gift, destaque: true },
  { href: '/seguranca', rotulo: 'Segurança & Senha', icone: ShieldCheck, destaque: false },
  {
    href: '/carteira',
    rotulo: 'Depósito Pix',
    icone: QrCode,
    destaque: false,
    acao: 'deposito',
  },
  { href: '/carteira', rotulo: 'Saque Pix', icone: ArrowDownToLine, destaque: false },
  { href: '/jogos/penalti', rotulo: 'Pênalti do Mico', icone: Trophy, destaque: false },
  { href: '/jogos/tigre-da-sorte', rotulo: 'Tigre 3×3', icone: Flame, destaque: false },
  { href: '/jogos/crash', rotulo: 'Crash Foguete', icone: Rocket, destaque: false },
  { href: '/jogos/plinko', rotulo: 'Plinko Mico', icone: Sparkles, destaque: false },
  { href: '/jogos/torre', rotulo: 'Mico Tower', icone: Castle, destaque: false },
  { href: '/jogos/roda', rotulo: 'Roda do Mico', icone: Disc3, destaque: false },
  { href: '/jogos/campo-minado', rotulo: 'Campo Minado', icone: Bomb, destaque: false },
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
  const { abrirModalDeposito } = useModalDeposito();
  const { preferencias, alternarSomGeral } = useAudio();
  const {
    instalado: appInstalado,
    podeInstalarNativo,
    ehIosSafari,
    instalarApp,
    abrirModalIos,
  } = usePwa();

  const [menuAberto, setMenuAberto] = useState(false);
  const [deltaSaldo, setDeltaSaldo] = useState<{
    valor: number;
    chave: number;
  } | null>(null);
  const saldoAnteriorRef = useRef<number | null>(null);

  const ehLobby = caminhoAtual === '/';
  const somAtivo = preferencias.ativo;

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
    alternarSomGeral();
  }

  function alternarMenuLateral() {
    tocarCliqueBotao();
    setMenuAberto((atual) => !atual);
  }

  const iniciais = usuario ? obterIniciais(usuario.nomeCompleto) : '';

  return (
    <>
      <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
        <div
          className={cn(
            'mx-auto flex h-14 items-center justify-between gap-2 border-b border-[#34414D] bg-[#29353D] px-3',
            ehLobby ? 'max-w-[520px] md:border-x md:border-[#34414D]/60' : 'max-w-6xl sm:px-4',
          )}
        >
          {/* Esquerda: Botão Hambúrguer + Logotipo */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={alternarMenuLateral}
              aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={menuAberto}
              aria-controls="menu-mobile-jogador"
              className="inline-flex h-9 w-10 shrink-0 items-center justify-center rounded-lg border border-[#34414D] bg-[#162229] text-white transition hover:border-[#01DA7F] hover:text-[#01DA7F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75"
            >
              {menuAberto ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <Link
              href="/"
              onClick={() => tocarCliqueBotao()}
              className="group flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75"
            >
              <Image
                src="/imagens/mico-mania.jpg"
                alt="Mascote Mico Mania"
                width={32}
                height={32}
                className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-[#01DA7F]/60"
              />
              <span className="truncate font-[family-name:var(--font-display)] text-base font-extrabold tracking-tight sm:text-lg">
                <span className="text-[#D5F108]">MICO</span>{' '}
                <span className="text-white">MANIA</span>
              </span>
            </Link>
          </div>

          {/* Direita: Painel de Áudio + Entrar/Registro ou Saldo/+Pix */}
          <div className="flex shrink-0 items-center gap-2">
            <PainelAudio />
            {carregando ? (
              <Esqueleto className="h-9 w-36 rounded-lg" />
            ) : usuario ? (
              <div className="relative flex items-center gap-1.5 rounded-lg border border-[#34414D] bg-[#121713] p-1 pl-2.5">
                <Link
                  href="/carteira"
                  className="flex items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75"
                >
                  <div>
                    <span className="block text-[9px] font-semibold uppercase leading-none tracking-wider text-white/50">
                      Saldo
                    </span>
                    <span className="tabular-nums font-mono text-xs font-bold text-[#D5F108] sm:text-sm">
                      {formatarBrl(usuario.saldoDisponivel)}
                    </span>
                  </div>
                </Link>

                <button
                  type="button"
                  aria-label="Depositar via Pix"
                  onClick={() => {
                    tocarCliqueBotao();
                    abrirModalDeposito();
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-[#01DA7F] px-2.5 text-xs font-extrabold text-[#090F1F] transition hover:brightness-105"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pix</span>
                </button>

                {deltaSaldo && (
                  <span
                    key={deltaSaldo.chave}
                    className={cn(
                      'anim-subir-delta pointer-events-none absolute -bottom-7 left-2 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold shadow-lg',
                      deltaSaldo.valor > 0
                        ? 'bg-[#01DA7F] text-[#090F1F]'
                        : 'bg-[#29353D] text-white ring-1 ring-[#34414D]',
                    )}
                  >
                    {deltaSaldo.valor > 0 ? '+' : ''}
                    {formatarBrl(deltaSaldo.valor)}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/entrar"
                  onClick={() => tocarCliqueBotao()}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[#D5F108] px-3 text-xs font-extrabold text-[#090F1F] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5F108]"
                >
                  Entrar
                </Link>
                <Link
                  href="/cadastro"
                  onClick={() => tocarCliqueBotao()}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[#01DA7F] px-3 text-xs font-extrabold text-[#090F1F] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]"
                >
                  Registro
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Drawer Lateral Esquerdo em Overlay */}
      <AnimatePresence>
        {menuAberto && (
          <div
            id="menu-mobile-jogador"
            role="dialog"
            aria-modal="true"
            aria-label="Menu principal"
            className="fixed inset-0 z-50 flex justify-start"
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
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex h-full w-[320px] max-w-[90vw] flex-col justify-between overflow-y-auto border-r border-[#34414D] bg-[#162229] p-4 shadow-2xl"
            >
              <div className="space-y-4">
                {/* Topo do Drawer */}
                <div className="flex items-center justify-between border-b border-[#34414D] pb-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setMenuAberto(false)}
                      aria-label="Fechar menu"
                      className="rounded-lg border border-[#34414D] bg-[#29353D] p-1.5 text-white transition hover:border-[#01DA7F]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <Link
                      href="/"
                      onClick={() => {
                        tocarCliqueBotao();
                        setMenuAberto(false);
                      }}
                      className="font-[family-name:var(--font-display)] text-base font-extrabold"
                    >
                      <span className="text-[#D5F108]">MICO</span>{' '}
                      <span className="text-white">MANIA</span>
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={lidarComAlternarSom}
                    aria-label={somAtivo ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#34414D] bg-[#29353D] text-white/80 hover:border-[#01DA7F] hover:text-[#01DA7F]"
                  >
                    {somAtivo ? (
                      <Volume2 className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-white/40" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Bloco Conta */}
                {usuario ? (
                  <Link
                    href="/perfil"
                    onClick={() => {
                      tocarCliqueBotao();
                      setMenuAberto(false);
                    }}
                    className="flex items-center gap-3 rounded-xl border border-[#34414D] bg-[#29353D] p-3 transition hover:border-[#01DA7F]"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#01DA7F]/20 font-mono text-xs font-bold text-[#01DA7F] ring-1 ring-[#01DA7F]/45"
                    >
                      {iniciais}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">
                        {usuario.nomeCompleto}
                      </p>
                      <p className="tabular-nums mt-0.5 font-mono text-xs font-bold text-[#D5F108]">
                        {formatarBrl(usuario.saldoDisponivel)}
                      </p>
                      <span className="mt-0.5 block text-[10px] font-semibold text-[#01DA7F]">
                        Ver meu perfil
                      </span>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-white/50"
                      aria-hidden="true"
                    />
                  </Link>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/entrar"
                      onClick={() => setMenuAberto(false)}
                      className="inline-flex h-10 items-center justify-center rounded-lg bg-[#D5F108] text-xs font-extrabold text-[#090F1F]"
                    >
                      Entrar
                    </Link>
                    <Link
                      href="/cadastro"
                      onClick={() => setMenuAberto(false)}
                      className="inline-flex h-10 items-center justify-center rounded-lg bg-[#01DA7F] text-xs font-extrabold text-[#090F1F]"
                    >
                      Registro
                    </Link>
                  </div>
                )}

                {/* Card Popular (Miniaturas dos Jogos) */}
                <div className="rounded-xl border border-[#34414D] bg-[#29353D] p-3">
                  <div className="mb-2.5 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-white">
                      <Flame className="h-3.5 w-3.5 text-[#01DA7F]" aria-hidden="true" />
                      Popular • Jogos Originais
                    </span>
                    <span className="font-mono text-[11px] text-[#01DA7F]">
                      {JOGOS_DRAWER.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {JOGOS_DRAWER.map((j) => (
                      <Link
                        key={j.href}
                        href={j.href}
                        onClick={() => {
                          tocarCliqueBotao();
                          setMenuAberto(false);
                        }}
                        className="group overflow-hidden rounded-lg border border-[#34414D] bg-[#121713] transition hover:border-[#01DA7F]"
                      >
                        <div className="relative aspect-square w-full">
                          <Image
                            src={j.imagem}
                            alt={j.rotulo}
                            fill
                            sizes="90px"
                            className="object-cover transition group-hover:scale-105"
                          />
                        </div>
                        <span className="block truncate px-1 py-1 text-center text-[10px] font-semibold text-white/90">
                          {j.rotulo}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Grade 2x3 de Atalhos */}
                <div className="grid grid-cols-2 gap-2">
                  {ATALHOS_DRAWER.map((item) => {
                    const Icone = item.icone;
                    const classeAtalho = cn(
                      'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition',
                      item.destaque
                        ? 'border-[#01DA7F]/50 bg-[#01DA7F]/15 text-[#3EFFAE]'
                        : 'border-[#34414D] bg-[#29353D] text-white/90 hover:border-[#01DA7F]',
                    );

                    if (item.acao === 'deposito') {
                      return (
                        <button
                          key={`${item.href}-${item.rotulo}`}
                          type="button"
                          onClick={() => {
                            tocarCliqueBotao();
                            setMenuAberto(false);
                            abrirModalDeposito();
                          }}
                          className={classeAtalho}
                        >
                          <Icone className="h-4 w-4 shrink-0 text-[#01DA7F]" aria-hidden={true} />
                          <span className="truncate">{item.rotulo}</span>
                        </button>
                      );
                    }

                    return (
                      <Link
                        key={`${item.href}-${item.rotulo}`}
                        href={item.href}
                        onClick={() => {
                          tocarCliqueBotao();
                          setMenuAberto(false);
                        }}
                        className={classeAtalho}
                      >
                        <Icone className="h-4 w-4 shrink-0 text-[#01DA7F]" aria-hidden={true} />
                        <span className="truncate">{item.rotulo}</span>
                      </Link>
                    );
                  })}
                </div>

                {/* Navegação Rápida */}
                <nav aria-label="Links principais" className="space-y-1">
                  {[
                    { href: '/', rotulo: 'Salão de Jogos', icone: LayoutGrid },
                    { href: '/indicacoes', rotulo: 'Indique e Ganhe', icone: Gift },
                    { href: '/carteira', rotulo: 'Carteira & Pix', icone: Wallet },
                    { href: '/perfil', rotulo: 'Meu Perfil', icone: User },
                  ].map((item) => {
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
                          'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition',
                          ativo
                            ? 'bg-[#01DA7F]/15 text-[#01DA7F] ring-1 ring-[#01DA7F]/40'
                            : 'text-white/80 hover:bg-[#29353D] hover:text-white',
                        )}
                      >
                        <Icone className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {item.rotulo}
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className="mt-4 space-y-2 border-t border-[#34414D] pt-3">
                {appInstalado ? (
                  <div className="flex items-center justify-center gap-1.5 rounded-xl border border-[#01DA7F]/30 bg-[#01DA7F]/10 px-3 py-2 text-[11px] font-bold text-[#01DA7F]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    App instalado
                  </div>
                ) : podeInstalarNativo || ehIosSafari ? (
                  <Botao
                    variante="secundario"
                    tamanho="md"
                    larguraTotal
                    onClick={() => {
                      tocarCliqueBotao();
                      setMenuAberto(false);
                      if (podeInstalarNativo) {
                        void instalarApp();
                      } else {
                        abrirModalIos();
                      }
                    }}
                  >
                    <Download className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
                    Instalar App Mico Mania
                  </Botao>
                ) : null}

                {usuario ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        tocarCliqueBotao();
                        setMenuAberto(false);
                        abrirModalDeposito();
                      }}
                      className={classesBotao({
                        variante: 'primario',
                        tamanho: 'md',
                        larguraTotal: true,
                      })}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Depositar via Pix
                    </button>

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
                  <p className="text-center text-[11px] text-white/50">
                    +18 • Saldo e prêmios em Reais (BRL)
                  </p>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
