'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Music,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAudio } from '@/audio/AudioContexto';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import { cn } from '@/utilitarios/cn';

export function PainelAudio({ compacto = false }: { compacto?: boolean }) {
  const {
    preferencias,
    rotuloTrilhaAtual,
    sincronizandoConta,
    atualizarPreferencias,
    alternarSomGeral,
  } = useAudio();
  const { token } = useAutenticacao();

  const [aberto, setAberto] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!aberto) return;

    const aoClicarFora = (evento: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(evento.target as Node)
      ) {
        setAberto(false);
      }
    };

    const aoPressionarTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        setAberto(false);
      }
    };

    document.addEventListener('mousedown', aoClicarFora);
    window.addEventListener('keydown', aoPressionarTecla);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      window.removeEventListener('keydown', aoPressionarTecla);
    };
  }, [aberto]);

  const percentualMusica = Math.round(preferencias.volumeMusica * 100);
  const percentualEfeitos = Math.round(preferencias.volumeEfeitos * 100);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-haspopup="dialog"
        aria-label="Configurações de áudio"
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-lg border px-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75',
          aberto
            ? 'border-[#01DA7F] bg-[#01DA7F]/15 text-[#01DA7F]'
            : preferencias.ativo
              ? 'border-[#34414D] bg-[#121713] text-white hover:border-[#01DA7F]/60'
              : 'border-[#34414D] bg-[#121713] text-white/50 hover:border-white/30',
        )}
      >
        {preferencias.ativo ? (
          <Volume2 className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
        ) : (
          <VolumeX className="h-4 w-4 text-white/45" aria-hidden="true" />
        )}
        {!compacto && (
          <SlidersHorizontal
            className="hidden h-3.5 w-3.5 text-white/60 sm:inline"
            aria-hidden="true"
          />
        )}
      </button>

      {aberto && (
        <div
          role="dialog"
          aria-label="Controle de Áudio Mico Mania"
          className="fixed left-3 right-3 top-16 z-50 rounded-2xl border border-[#34414D] bg-[#162229] p-4 shadow-2xl shadow-black/75 sm:absolute sm:left-auto sm:right-0 sm:top-11 sm:w-80"
        >
          {/* Cabeçalho */}
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#34414D] pb-2.5">
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wider text-white">
                Identidade Sonora
              </p>
              <p className="truncate text-[11px] text-[#01DA7F]">
                ♪ {rotuloTrilhaAtual}
              </p>
            </div>

            <button
              type="button"
              onClick={alternarSomGeral}
              aria-pressed={preferencias.ativo}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition',
                preferencias.ativo
                  ? 'bg-[#01DA7F] text-[#090F1F]'
                  : 'border border-[#34414D] bg-[#0B141A] text-white/70',
              )}
            >
              {preferencias.ativo ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Ativo
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  Silenciado
                </>
              )}
            </button>
          </div>

          <div className="space-y-3.5">
            {/* Música de Fundo */}
            <div className="space-y-1.5 rounded-xl border border-[#34414D] bg-[#0B141A]/80 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Music
                    className="h-3.5 w-3.5 text-[#01DA7F]"
                    aria-hidden="true"
                  />
                  Música de fundo
                </span>

                <div className="flex items-center gap-2">
                  <span className="tabular-nums font-mono text-[11px] text-[#A2B6AC]">
                    {preferencias.musicaAtiva ? `${percentualMusica}%` : 'Off'}
                  </span>
                  <button
                    type="button"
                    aria-label="Alternar música de fundo"
                    aria-pressed={preferencias.musicaAtiva}
                    onClick={() =>
                      atualizarPreferencias({
                        musicaAtiva: !preferencias.musicaAtiva,
                      })
                    }
                    className={cn(
                      'rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase transition',
                      preferencias.musicaAtiva
                        ? 'bg-[#01DA7F]/20 text-[#01DA7F] ring-1 ring-[#01DA7F]/40'
                        : 'bg-[#162229] text-white/50 ring-1 ring-[#34414D]',
                    )}
                  >
                    {preferencias.musicaAtiva ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                step={1}
                aria-label="Volume da música"
                disabled={!preferencias.ativo || !preferencias.musicaAtiva}
                value={percentualMusica}
                onChange={(e) =>
                  atualizarPreferencias({
                    volumeMusica: Number(e.target.value) / 100,
                  })
                }
                className="h-1.5 w-full cursor-pointer accent-[#01DA7F] disabled:cursor-not-allowed disabled:opacity-40"
              />
            </div>

            {/* Efeitos Sonoros */}
            <div className="space-y-1.5 rounded-xl border border-[#34414D] bg-[#0B141A]/80 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Sparkles
                    className="h-3.5 w-3.5 text-[#D5F108]"
                    aria-hidden="true"
                  />
                  Efeitos dos jogos
                </span>

                <div className="flex items-center gap-2">
                  <span className="tabular-nums font-mono text-[11px] text-[#A2B6AC]">
                    {preferencias.efeitosAtivos
                      ? `${percentualEfeitos}%`
                      : 'Off'}
                  </span>
                  <button
                    type="button"
                    aria-label="Alternar efeitos sonoros"
                    aria-pressed={preferencias.efeitosAtivos}
                    onClick={() =>
                      atualizarPreferencias({
                        efeitosAtivos: !preferencias.efeitosAtivos,
                      })
                    }
                    className={cn(
                      'rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase transition',
                      preferencias.efeitosAtivos
                        ? 'bg-[#D5F108]/20 text-[#D5F108] ring-1 ring-[#D5F108]/40'
                        : 'bg-[#162229] text-white/50 ring-1 ring-[#34414D]',
                    )}
                  >
                    {preferencias.efeitosAtivos ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                step={1}
                aria-label="Volume dos efeitos"
                disabled={!preferencias.ativo || !preferencias.efeitosAtivos}
                value={percentualEfeitos}
                onChange={(e) =>
                  atualizarPreferencias({
                    volumeEfeitos: Number(e.target.value) / 100,
                  })
                }
                className="h-1.5 w-full cursor-pointer accent-[#D5F108] disabled:cursor-not-allowed disabled:opacity-40"
              />
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-[10px] text-[#A2B6AC]">
            <span className="flex items-center gap-1">
              <Check className="h-3 w-3 text-[#01DA7F]" aria-hidden="true" />
              {sincronizandoConta
                ? 'Salvando na conta...'
                : token
                  ? 'Preferências salvas na sua conta'
                  : 'Preferências salvas neste dispositivo'}
            </span>
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="font-semibold text-white/75 hover:text-white"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
