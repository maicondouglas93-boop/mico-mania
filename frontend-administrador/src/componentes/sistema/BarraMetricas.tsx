'use client';

import React from 'react';

export interface ItemMetrica {
  rotulo: string;
  valor: string | number;
  subtexto?: string;
  tom?: 'padrao' | 'positivo' | 'negativo' | 'destaque';
}

const COR_TOM: Record<NonNullable<ItemMetrica['tom']>, string> = {
  padrao: 'text-white',
  positivo: 'text-emerald-400',
  negativo: 'text-rose-400',
  destaque: 'text-amber-300',
};

export function BarraMetricas({
  itens,
  colunas = 4,
}: {
  itens: ItemMetrica[];
  colunas?: 2 | 3 | 4 | 5 | 6;
}) {
  const gridCols: Record<2 | 3 | 4 | 5 | 6, string> = {
    2: 'sm:grid-cols-2',
    3: 'sm:grid-cols-3',
    4: 'sm:grid-cols-2 lg:grid-cols-4',
    5: 'sm:grid-cols-2 lg:grid-cols-5',
    6: 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6',
  };

  return (
    <div
      className={`grid divide-y divide-stone-800/90 overflow-hidden rounded-lg border border-stone-800/90 bg-[#131117] sm:divide-x sm:divide-y-0 ${gridCols[colunas]}`}
    >
      {itens.map((item) => (
        <div key={item.rotulo} className="px-4 py-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            {item.rotulo}
          </p>
          <p
            className={`tabular-nums mt-1 font-mono text-lg font-semibold ${
              COR_TOM[item.tom ?? 'padrao']
            }`}
          >
            {item.valor}
          </p>
          {item.subtexto && (
            <p className="tabular-nums mt-0.5 text-[11px] text-stone-500">
              {item.subtexto}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
