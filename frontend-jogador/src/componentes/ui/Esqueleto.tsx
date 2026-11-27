import React from 'react';
import { cn } from '@/utilitarios/cn';

export function Esqueleto({
  className,
  ...resto
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('esqueleto-brilho rounded-lg bg-[#1d1814]', className)}
      {...resto}
    />
  );
}

export function EsqueletoTabela({
  linhas = 4,
  colunas = 4,
  className,
}: {
  linhas?: number;
  colunas?: number;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={cn('space-y-2.5', className)}>
      {Array.from({ length: linhas }, (_, lIdx) => (
        <div
          key={lIdx}
          className="grid gap-3 rounded-lg border border-[#241e19] bg-[#0d0b09]/70 px-3 py-2.5"
          style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: colunas }, (_, cIdx) => (
            <Esqueleto
              key={cIdx}
              className={cn('h-3.5', cIdx === 0 ? 'w-4/5' : 'ml-auto w-3/5')}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
