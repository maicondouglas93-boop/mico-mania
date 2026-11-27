'use client';

import React, { useEffect, useState } from 'react';
import { formatarBrl } from '@/servicos/formatacao';

interface ParticulaMoeda {
  id: number;
  esquerda: number;
  atraso: number;
  duracao: number;
  tamanho: number;
  deriva: number;
}

const MOEDAS_CHUVA: ParticulaMoeda[] = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  esquerda: (i * 37 + 7) % 94 + 3,
  atraso: ((i * 11) % 10) * 0.055,
  duracao: 1.55 + ((i * 7) % 6) * 0.16,
  tamanho: 18 + ((i * 5) % 4) * 4,
  deriva: ((i % 2 === 0 ? 1 : -1) * (14 + ((i * 13) % 28))),
}));

export function CelebracaoPremio({
  ativo,
  epico = false,
}: {
  ativo: boolean;
  epico?: boolean;
}) {
  if (!ativo) return null;

  const lista = epico ? MOEDAS_CHUVA : MOEDAS_CHUVA.slice(0, 14);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {lista.map((m) => (
        <div
          key={m.id}
          style={
            {
              left: `${m.esquerda}%`,
              width: `${m.tamanho}px`,
              height: `${m.tamanho}px`,
              animation: `moeda-chuva ${m.duracao}s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${m.atraso}s forwards`,
              '--deriva-x': `${m.deriva}px`,
            } as React.CSSProperties
          }
          className="absolute -top-10 flex items-center justify-center rounded-full border border-amber-200/80 bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-700 font-mono text-[9px] font-black text-amber-950 shadow-lg shadow-amber-500/30"
        >
          $
        </div>
      ))}
    </div>
  );
}

export function ValorAnimado({
  valor,
  className = '',
}: {
  valor: number;
  className?: string;
}) {
  const [exibido, setExibido] = useState(valor);

  useEffect(() => {
    if (
      valor <= 0 ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      setExibido(valor);
      return;
    }

    let quadro = 0;
    const inicio = performance.now();
    const duracao = 650;

    const animar = (agora: number) => {
      const progresso = Math.min(1, (agora - inicio) / duracao);
      const suavizado = 1 - Math.pow(1 - progresso, 3);
      setExibido(valor * suavizado);
      if (progresso < 1) {
        quadro = requestAnimationFrame(animar);
      }
    };

    quadro = requestAnimationFrame(animar);
    return () => cancelAnimationFrame(quadro);
  }, [valor]);

  return <span className={`tabular-nums ${className}`}>{formatarBrl(exibido)}</span>;
}
