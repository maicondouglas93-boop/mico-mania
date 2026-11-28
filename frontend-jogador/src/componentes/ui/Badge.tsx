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
  neutro: 'bg-[#121713]/90 text-white/75 ring-[#34414D]',
  ouro: 'bg-[#D5F108]/15 text-[#D5F108] ring-[#D5F108]/40',
  positivo: 'bg-[#01DA7F]/15 text-[#01DA7F] ring-[#01DA7F]/40',
  alerta: 'bg-orange-500/15 text-orange-200 ring-orange-400/35',
  perigo: 'bg-rose-500/15 text-rose-200 ring-rose-400/35',
  jogo: 'bg-[#178C5B]/35 text-[#3EFFAE] ring-[#01DA7F]/45',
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
