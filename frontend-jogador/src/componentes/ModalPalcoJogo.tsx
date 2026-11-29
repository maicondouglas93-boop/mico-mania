'use client';

import Image from 'next/image';
import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, History, Plus } from 'lucide-react';
import { PainelAudio } from '@/componentes/PainelAudio';
import { Badge, Esqueleto, Modal } from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import { useModalDeposito } from '@/contextos/ModalDepositoContexto';
import { formatarBrl } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { tocarCliqueBotao } from '@/utilitarios/somJogo';

export interface PropsModalPalcoJogo {
  titulo: string;
  subtitulo?: string;
  imagem: string;
  selo?: string;
  acoesTopo?: React.ReactNode;
  tituloAuxiliar?: string;
  descricaoAuxiliar?: string;
  conteudoAuxiliar?: React.ReactNode;
  children: React.ReactNode;
}

export function ModalPalcoJogo({
  titulo,
  subtitulo,
  imagem,
  selo,
  acoesTopo,
  tituloAuxiliar,
  descricaoAuxiliar,
  conteudoAuxiliar,
  children,
}: PropsModalPalcoJogo) {
  const { usuario, carregando } = useAutenticacao();
  const { abrirModalDeposito } = useModalDeposito();
  const [auxiliarAberto, setAuxiliarAberto] = useState(false);
  const [deltaSaldo, setDeltaSaldo] = useState<{
    valor: number;
    chave: number;
  } | null>(null);
  const saldoAnteriorRef = useRef<number | null>(null);

  // Trava a rolagem do documento de fundo enquanto o modal do jogo estiver aberto
  useEffect(() => {
    const overflowAnterior = document.body.style.overflow;
    const overscrollAnterior = document.documentElement.style.overscrollBehavior;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';

    return () => {
      document.body.style.overflow = overflowAnterior;
      document.documentElement.style.overscrollBehavior = overscrollAnterior;
    };
  }, []);

  // Animação flutuante de variação de saldo na barra do modal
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

  return (
    <>
      <div
        data-modal-jogo="true"
        role="region"
        aria-label={`Modo Jogo — ${titulo}`}
        className="fixed inset-0 z-[45] flex h-[100dvh] w-full flex-col bg-[#060B14]/95 p-1 pt-[max(0.25rem,env(safe-area-inset-top))] pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:p-2.5 lg:p-4"
      >
        <div className="relative mx-auto flex h-full w-full max-w-5xl flex-col rounded-2xl border border-[#34414D] bg-[#0D161C] shadow-[0_24px_70px_rgba(0,0,0,0.85)] sm:rounded-3xl">
          {/* Barra Superior Compacta do Modal */}
          <div className="relative z-20 flex h-12 shrink-0 items-center justify-between gap-1.5 rounded-t-2xl border-b border-[#34414D] bg-[#141F27] px-2 sm:h-14 sm:gap-2.5 sm:rounded-t-3xl sm:px-4">
            {/* Esquerda: Voltar ao Salão + Identidade do Jogo */}
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
              <Link
                href="/"
                aria-label="Voltar ao Salão"
                onClick={() => tocarCliqueBotao()}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#34414D] bg-[#0B141A] text-xs font-bold text-[#C8D8D0] transition hover:border-[#01DA7F]/65 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75 sm:h-9 sm:w-auto sm:px-2.5"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Salão</span>
              </Link>

              <Image
                src={imagem}
                alt={titulo}
                width={32}
                height={32}
                className="hidden h-8 w-8 shrink-0 rounded-lg border border-[#01DA7F]/45 object-cover sm:block"
              />

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="truncate font-[family-name:var(--font-display)] text-[13px] font-extrabold tracking-tight text-white sm:text-base">
                    {titulo}
                  </h1>
                  {selo && (
                    <Badge
                      variante="ouro"
                      className="hidden shrink-0 text-[10px] md:inline-flex"
                    >
                      {selo}
                    </Badge>
                  )}
                </div>
                {subtitulo && (
                  <p className="hidden truncate text-[11px] text-[#A2B6AC] lg:block">
                    {subtitulo}
                  </p>
                )}
              </div>
            </div>

            {/* Direita: Ações Rápidas + Histórico/Tabela + Áudio + Carteira */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              {acoesTopo}

              {conteudoAuxiliar && (
                <button
                  type="button"
                  onClick={() => {
                    tocarCliqueBotao();
                    setAuxiliarAberto(true);
                  }}
                  aria-label="Histórico e informações"
                  title="Histórico e tabela do jogo"
                  className="inline-flex h-8 w-8 items-center justify-center gap-1.5 rounded-lg border border-[#34414D] bg-[#0B141A] text-xs font-bold text-[#E8F8F0] transition hover:border-[#01DA7F]/65 hover:text-[#01DA7F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75 sm:h-9 sm:w-auto sm:px-2.5"
                >
                  <History
                    className="h-3.5 w-3.5 text-[#01DA7F] sm:h-4 sm:w-4"
                    aria-hidden="true"
                  />
                  <span className="hidden md:inline">Histórico</span>
                </button>
              )}

              <PainelAudio compacto />

              {carregando ? (
                <Esqueleto className="h-8 w-24 rounded-lg sm:h-9 sm:w-32" />
              ) : usuario ? (
                <div className="relative flex h-8 items-center gap-1 rounded-lg border border-[#34414D] bg-[#0B141A] pl-2 pr-1 sm:h-9 sm:gap-1.5 sm:pl-2.5">
                  <Link
                    href="/carteira"
                    onClick={() => tocarCliqueBotao()}
                    className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75"
                  >
                    <span className="hidden text-[9px] font-semibold uppercase leading-none tracking-wider text-white/50 sm:block">
                      Saldo
                    </span>
                    <span className="tabular-nums block font-mono text-[11px] font-bold leading-tight text-[#D5F108] sm:text-xs">
                      {formatarBrl(usuario.saldoDisponivel)}
                    </span>
                  </Link>

                  <button
                    type="button"
                    aria-label="Depositar via Pix"
                    onClick={() => {
                      tocarCliqueBotao();
                      abrirModalDeposito();
                    }}
                    className="inline-flex h-6 items-center gap-0.5 rounded-md bg-[#01DA7F] px-1.5 text-[10px] font-extrabold text-[#090F1F] transition hover:brightness-105 sm:h-7 sm:px-2 sm:text-xs"
                  >
                    <Plus className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Pix</span>
                  </button>

                  {deltaSaldo && (
                    <span
                      key={deltaSaldo.chave}
                      className={cn(
                        'anim-subir-delta pointer-events-none absolute -bottom-7 right-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold shadow-lg',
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
                <Link
                  href="/entrar"
                  onClick={() => tocarCliqueBotao()}
                  className="inline-flex h-8 items-center justify-center rounded-lg bg-[#D5F108] px-2.5 text-xs font-extrabold text-[#090F1F] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5F108] sm:h-9 sm:px-3"
                >
                  Entrar
                </Link>
              )}
            </div>
          </div>

          {/* Palco Principal do Jogo (ocupa o restante da altura da tela sem fluxo da página) */}
          <div
            data-palco-corpo="true"
            className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-b-2xl p-2 sm:rounded-b-3xl sm:p-4"
          >
            <div className="my-auto w-full">{children}</div>
          </div>
        </div>
      </div>

      {/* Modal Auxiliar Sob Demanda: Histórico Recente, Tabela de Pagamentos e Auditoria */}
      {conteudoAuxiliar && (
        <Modal
          aberto={auxiliarAberto}
          aoFechar={() => setAuxiliarAberto(false)}
          titulo={tituloAuxiliar ?? `Histórico e Tabela — ${titulo}`}
          descricao={
            descricaoAuxiliar ??
            'Consulte pagamentos, auditoria e suas últimas rodadas sem sair da partida.'
          }
          larguraMaxClass="max-w-3xl"
        >
          <div className="space-y-4">{conteudoAuxiliar}</div>
        </Modal>
      )}
    </>
  );
}
