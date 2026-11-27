import React from 'react';
import { cn } from '@/utilitarios/cn';

export type VarianteBadge =
  | 'neutro'
  | 'ouro'
  | 'positivo'
  | 'alerta'
  | 'perigo'
  | 'jogo';

const ESTILOS_BADGE: Record<VarianteBadge, string> = {
  neutro: 'bg-[#1b1714]/90 text-stone-300 ring-[#342c26]',
  ouro: 'bg-amber-500/15 text-amber-200 ring-amber-400/35',
  positivo: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/35',
  alerta: 'bg-orange-500/15 text-orange-200 ring-orange-400/35',
  perigo: 'bg-rose-500/15 text-rose-200 ring-rose-400/35',
  jogo: 'bg-[#2a1510]/90 text-amber-200 ring-orange-400/40',
};

export interface PropsBadge extends React.HTMLAttributes<HTMLSpanElement> {
  variante?: VarianteBadge;
}

export function Badge({
  variante = 'neutro',
  className,
  children,
  ...resto
}: PropsBadge) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ring-1 backdrop-blur-sm',
        ESTILOS_BADGE[variante],
        className,
      )}
      {...resto}
    >
      {children}
    </span>
  );
}
