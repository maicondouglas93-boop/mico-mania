import React from 'react';
import { cn } from '@/utilitarios/cn';

export type VarianteCartao = 'padrao' | 'destaque' | 'rebaixado' | 'feltro';
export type PreenchimentoCartao = 'nenhum' | 'sm' | 'md' | 'lg';

const ESTILOS_VARIANTE: Record<VarianteCartao, string> = {
  padrao:
    'bg-[#29353D]/95 border border-[#34414D] shadow-[0_12px_30px_-14px_rgba(0,0,0,0.65)]',
  destaque:
    'bg-gradient-to-b from-[#2C3942] to-[#162229] border border-[#01DA7F]/35 shadow-[0_16px_38px_-16px_rgba(0,0,0,0.75)]',
  rebaixado: 'bg-[#121713]/95 border border-[#34414D]/80 shadow-inner',
  feltro: 'feltro-cassino border-2 border-[#01DA7F]/35',
};

const ESTILOS_PREENCHIMENTO: Record<PreenchimentoCartao, string> = {
  nenhum: 'p-0',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export interface PropsCartao extends React.HTMLAttributes<HTMLDivElement> {
  variante?: VarianteCartao;
  preenchimento?: PreenchimentoCartao;
}

export function Cartao({
  variante = 'padrao',
  preenchimento = 'md',
  className,
  children,
  ...resto
}: PropsCartao) {
  return (
    <div
      className={cn(
        'min-w-0 rounded-2xl',
        ESTILOS_VARIANTE[variante],
        ESTILOS_PREENCHIMENTO[preenchimento],
        className,
      )}
      {...resto}
    >
      {children}
    </div>
  );
}

export function CabecalhoCartao({
  className,
  ...resto
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('mb-4 flex flex-wrap items-start justify-between gap-3', className)}
      {...resto}
    />
  );
}

export function TituloCartao({
  className,
  ...resto
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        'font-[family-name:var(--font-display)] text-base font-bold tracking-tight text-[#f6f1e9] sm:text-lg',
        className,
      )}
      {...resto}
    />
  );
}

export function DescricaoCartao({
  className,
  ...resto
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('mt-1 text-xs leading-relaxed text-[#b5aa9c]', className)}
      {...resto}
    />
  );
}
