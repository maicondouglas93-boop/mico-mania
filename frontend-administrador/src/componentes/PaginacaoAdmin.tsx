'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function PaginacaoAdmin({
  pagina,
  limite,
  total,
  aoMudarPagina,
}: {
  pagina: number;
  limite: number;
  total: number;
  aoMudarPagina: (novaPagina: number) => void;
}) {
  const totalPaginas = Math.max(1, Math.ceil(total / limite));
  const inicio = total === 0 ? 0 : (pagina - 1) * limite + 1;
  const fim = Math.min(total, pagina * limite);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-800 bg-[#141218]/90 px-4 py-3 text-xs text-stone-400">
      <span className="tabular-nums">
        Mostrando <strong className="text-stone-200">{inicio}</strong>–
        <strong className="text-stone-200">{fim}</strong> de{' '}
        <strong className="text-stone-200">{total}</strong> registro(s)
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={pagina <= 1}
          onClick={() => aoMudarPagina(pagina - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-3 py-1.5 font-medium text-stone-200 transition hover:border-amber-400/50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Anterior
        </button>

        <span className="tabular-nums px-2 font-mono text-stone-300">
          Página {pagina} de {totalPaginas}
        </span>

        <button
          type="button"
          disabled={pagina >= totalPaginas}
          onClick={() => aoMudarPagina(pagina + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-3 py-1.5 font-medium text-stone-200 transition hover:border-amber-400/50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Próxima
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
