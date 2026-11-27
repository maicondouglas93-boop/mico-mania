'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utilitarios/cn';

export type VarianteBotao =
  | 'primario'
  | 'jogo'
  | 'secundario'
  | 'fantasma'
  | 'perigo'
  | 'positivo';

export type TamanhoBotao = 'sm' | 'md' | 'lg' | 'icone';

const ESTILOS_VARIANTE: Record<VarianteBotao, string> = {
  primario:
    'bg-gradient-to-b from-[#f7c948] via-[#f0b429] to-[#d99116] text-stone-950 font-bold shadow-[0_10px_24px_-10px_rgba(245,184,46,0.5)] border border-amber-300/40 hover:brightness-105',
  jogo:
    'bg-gradient-to-r from-[#f59e0b] to-[#dc4c24] text-stone-950 font-extrabold shadow-[0_12px_28px_-10px_rgba(224,79,38,0.55)] border border-amber-300/35 hover:brightness-105',
  secundario:
    'bg-[#1b1714] text-[#f6f1e9] font-semibold border border-[#322b25] hover:border-amber-400/45 hover:bg-[#231d19]',
  fantasma:
    'bg-transparent text-stone-300 font-medium border border-transparent hover:bg-white/[0.06] hover:text-white',
  perigo:
    'bg-rose-500/12 text-rose-200 font-semibold border border-rose-500/35 hover:bg-rose-500/20 hover:border-rose-400/60',
  positivo:
    'bg-emerald-500/15 text-emerald-200 font-semibold border border-emerald-500/35 hover:bg-emerald-500/25 hover:border-emerald-400/60',
};

const ESTILOS_TAMANHO: Record<TamanhoBotao, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-12 px-5 text-sm rounded-xl gap-2',
  icone: 'h-9 w-9 p-0 rounded-lg justify-center',
};

/**
 * Gera classes utilitárias de botão para uso em `<button>` e `<Link>`.
 */
export function classesBotao({
  variante = 'primario',
  tamanho = 'md',
  larguraTotal = false,
  className,
}: {
  variante?: VarianteBotao;
  tamanho?: TamanhoBotao;
  larguraTotal?: boolean;
  className?: string;
} = {}): string {
  return cn(
    'inline-flex items-center justify-center whitespace-nowrap select-none transition duration-150',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090807]',
    'active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50',
    ESTILOS_VARIANTE[variante],
    ESTILOS_TAMANHO[tamanho],
    larguraTotal && 'w-full',
    className,
  );
}

export interface PropsBotao
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBotao;
  tamanho?: TamanhoBotao;
  larguraTotal?: boolean;
  carregando?: boolean;
}

export const Botao = React.forwardRef<HTMLButtonElement, PropsBotao>(
  function Botao(
    {
      variante = 'primario',
      tamanho = 'md',
      larguraTotal = false,
      carregando = false,
      disabled,
      className,
      children,
      type = 'button',
      ...resto
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || carregando}
        aria-busy={carregando || undefined}
        className={classesBotao({ variante, tamanho, larguraTotal, className })}
        {...resto}
      >
        {carregando && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
        )}
        {children}
      </button>
    );
  },
);
