import React from 'react';
import { cn } from '@/utilitarios/cn';

export interface PropsEstadoVazio {
  icone?: React.ReactNode;
  titulo: string;
  descricao?: string;
  acao?: React.ReactNode;
  className?: string;
}

export function EstadoVazio({
  icone,
  titulo,
  descricao,
  acao,
  className,
}: PropsEstadoVazio) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-[#2f2822] bg-[#0d0b09]/60 px-6 py-8 text-center',
        className,
      )}
    >
      {icone && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#2f2822] bg-[#16120f] text-amber-300">
          {icone}
        </div>
      )}
      <p className="text-sm font-semibold text-[#f6f1e9]">{titulo}</p>
      {descricao && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#9e9386]">
          {descricao}
        </p>
      )}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}
