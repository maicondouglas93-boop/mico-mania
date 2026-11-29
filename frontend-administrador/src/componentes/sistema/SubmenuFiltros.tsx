'use client';

import React from 'react';

export interface OpcaoFiltroSegmentado<T extends string> {
  valor: T;
  rotulo: string;
}

export function SubmenuFiltros<T extends string>({
  opcoes,
  valorAtivo,
  aoSelecionar,
  extrasDireita,
}: {
  opcoes: readonly OpcaoFiltroSegmentado<T>[];
  valorAtivo: T;
  aoSelecionar: (valor: T) => void;
  extrasDireita?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800/90 bg-[#131117] px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {opcoes.map((opcao) => {
          const ativo = valorAtivo === opcao.valor;
          return (
            <button
              key={opcao.valor}
              type="button"
              onClick={() => aoSelecionar(opcao.valor)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                ativo
                  ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                  : 'border-stone-800 bg-[#0e0c11] text-stone-400 hover:border-stone-700 hover:text-stone-200'
              }`}
            >
              {opcao.rotulo}
            </button>
          );
        })}
      </div>

      {extrasDireita && (
        <div className="flex flex-wrap items-center gap-2">{extrasDireita}</div>
      )}
    </div>
  );
}
