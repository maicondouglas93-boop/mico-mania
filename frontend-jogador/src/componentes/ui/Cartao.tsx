import React from 'react';
import { cn } from '@/utilitarios/cn';

export type VarianteCartao = 'padrao' | 'destaque' | 'rebaixado' | 'feltro';
export type PreenchimentoCartao = 'nenhum' | 'sm' | 'md' | 'lg';

const ESTILOS_VARIANTE: Record<VarianteCartao, string> = {
  padrao: 'superficie-mesa border border-[#2a231e]',
  destaque: 'superficie-ouro border border-amber-400/30',
  rebaixado: 'bg-[#0d0b09]/90 border border-[#251f1a] shadow-inner',
  feltro: 'feltro-cassino border-2 border-amber-500/35',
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
