'use client';

import React from 'react';

export function PainelSecao({
  titulo,
  subtitulo,
  acoes,
  semPadding = false,
  children,
}: {
  titulo?: string;
  subtitulo?: string;
  acoes?: React.ReactNode;
  semPadding?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-stone-800/90 bg-[#131117]">
      {(titulo || subtitulo || acoes) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/80 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            {titulo && (
              <h2 className="text-sm font-semibold text-white">{titulo}</h2>
            )}
            {subtitulo && (
              <p className="mt-0.5 text-xs text-stone-400">{subtitulo}</p>
            )}
          </div>
          {acoes && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {acoes}
            </div>
          )}
        </div>
      )}
      <div className={semPadding ? '' : 'p-4 sm:p-5'}>{children}</div>
    </section>
  );
}
