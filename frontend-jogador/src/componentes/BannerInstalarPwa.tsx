'use client';

import Image from 'next/image';
import { usePathname } from 'next/navigation';
import React, { useEffect } from 'react';
import {
  Download,
  RefreshCw,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { Botao } from '@/componentes/ui/indice';
import { usePwa } from '@/contextos/PwaContexto';

export function BannerInstalarPwa() {
  const caminhoAtual = usePathname();
  const {
    instalado,
    podeInstalarNativo,
    ehIosSafari,
    offline,
    atualizacaoDisponivel,
    bannerDispensado,
    modalIosAberto,
    instalarApp,
    dispensarBanner,
    abrirModalIos,
    fecharModalIos,
    aplicarAtualizacao,
  } = usePwa();

  useEffect(() => {
    if (!modalIosAberto) return;

    const aoTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        fecharModalIos();
      }
    };
    window.addEventListener('keydown', aoTecla);
    return () => window.removeEventListener('keydown', aoTecla);
  }, [modalIosAberto, fecharModalIos]);

  const mostrarBannerLobby =
    caminhoAtual === '/' &&
    !instalado &&
    !bannerDispensado &&
    (podeInstalarNativo || ehIosSafari);

  return (
    <>
      {offline && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-amber-400/30 bg-amber-500/15 px-3 py-2 text-center text-xs font-semibold text-amber-200"
        >
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sem conexão — reconecte-se para jogar
          </span>
        </div>
      )}

      {atualizacaoDisponivel && (
        <div className="fixed right-3 top-16 z-40 flex items-center gap-2.5 rounded-xl border border-[#01DA7F]/50 bg-[#162229]/95 px-3 py-2 text-xs text-white shadow-xl backdrop-blur-md sm:right-4">
          <span className="font-semibold text-[#01DA7F]">
            Nova versão disponível
          </span>
          <button
            type="button"
            onClick={aplicarAtualizacao}
            className="inline-flex items-center gap-1 rounded-lg bg-[#01DA7F] px-2.5 py-1 text-[11px] font-extrabold text-[#090F1F] transition hover:brightness-105"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Atualizar
          </button>
        </div>
      )}

      {mostrarBannerLobby && (
        <aside
          aria-label="Instalar aplicativo Mico Mania"
          className="fixed bottom-20 left-3 right-3 z-30 mx-auto max-w-md rounded-2xl border border-[#01DA7F]/45 bg-[#162229]/95 p-3 shadow-2xl shadow-black/75 backdrop-blur-md md:bottom-20"
        >
          <div className="flex items-center gap-3">
            <Image
              src="/icones/icon-192x192.png"
              alt="Ícone Mico Mania"
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-xl border border-[#34414D] object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-extrabold text-white">
                Instale o App Mico Mania
              </p>
              <p className="text-[11px] leading-snug text-[#A2B6AC]">
                Acesso direto da tela inicial em tela cheia.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (podeInstalarNativo) {
                  void instalarApp();
                } else {
                  abrirModalIos();
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#01DA7F] px-3 py-2 text-xs font-extrabold text-[#090F1F] transition hover:brightness-105"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Instalar
            </button>
            <button
              type="button"
              onClick={dispensarBanner}
              aria-label="Dispensar aviso de instalação"
              className="rounded-lg p-1 text-white/60 transition hover:bg-[#29353D] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </aside>
      )}

      {modalIosAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Como instalar no iPhone e iPad"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={fecharModalIos}
            aria-hidden="true"
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-sm rounded-2xl border border-[#34414D] bg-[#162229] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#01DA7F]/15 text-[#01DA7F]">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-white">
                    Instalar no iOS
                  </h2>
                  <p className="text-[11px] text-[#A2B6AC]">
                    Adicione à Tela de Início no Safari
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={fecharModalIos}
                aria-label="Fechar instruções"
                className="rounded-lg border border-[#34414D] bg-[#29353D] p-1 text-white/80 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ol className="mt-4 space-y-2.5 rounded-xl border border-[#34414D] bg-[#0B141A] p-3.5 text-xs text-[#D3E0D9]">
              <li className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#01DA7F]">1.</span>
                <span>
                  Toque no botão{' '}
                  <strong className="inline-flex items-center gap-1 text-white">
                    Compartilhar <Share className="h-3.5 w-3.5" aria-hidden="true" />
                  </strong>{' '}
                  na barra do Safari.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#01DA7F]">2.</span>
                <span>
                  Selecione{' '}
                  <strong className="text-white">
                    Adicionar à Tela de Início
                  </strong>{' '}
                  e confirme.
                </span>
              </li>
            </ol>

            <div className="mt-4">
              <Botao
                variante="primario"
                larguraTotal
                onClick={() => {
                  dispensarBanner();
                  fecharModalIos();
                }}
              >
                Entendi
              </Botao>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
