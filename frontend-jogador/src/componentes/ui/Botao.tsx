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
    'bg-[#01DA7F] text-[#090F1F] font-bold shadow-[0_8px_20px_-8px_rgba(1,218,127,0.55)] border border-[#3EFFAE]/40 hover:brightness-105',
  jogo:
    'bg-gradient-to-r from-[#01DA7F] via-[#3EFFAE] to-[#9BE308] text-[#090F1F] font-extrabold shadow-[0_10px_24px_-8px_rgba(1,218,127,0.5)] border border-[#D5F108]/35 hover:brightness-105',
  secundario:
    'bg-[#29353D] text-white font-semibold border border-[#34414D] hover:border-[#01DA7F]/60 hover:bg-[#2C3942]',
  fantasma:
    'bg-transparent text-white/75 font-medium border border-transparent hover:bg-white/[0.06] hover:text-white',
  perigo:
    'bg-rose-500/15 text-rose-200 font-semibold border border-rose-500/35 hover:bg-rose-500/25 hover:border-rose-400/60',
  positivo:
    'bg-gradient-to-r from-[#178C5B] to-[#01DA7F] text-[#090F1F] font-bold border border-[#3EFFAE]/40 hover:brightness-105',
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
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#162229]',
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
