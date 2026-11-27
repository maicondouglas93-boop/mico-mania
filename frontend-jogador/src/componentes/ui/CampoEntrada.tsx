'use client';

import React, { useId } from 'react';
import { cn } from '@/utilitarios/cn';

const CLASSE_BASE_CONTROLE =
  'w-full rounded-xl border bg-[#0d0b09] text-sm text-[#f6f1e9] placeholder:text-[#7c7267] transition ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090807] ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

export interface PropsCampoEntrada
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  rotulo?: string;
  dica?: string;
  erro?: string;
  prefixo?: React.ReactNode;
  sufixo?: React.ReactNode;
}

export const CampoEntrada = React.forwardRef<HTMLInputElement, PropsCampoEntrada>(
  function CampoEntrada(
    { rotulo, dica, erro, prefixo, sufixo, id, className, ...resto },
    ref,
  ) {
    const idGerado = useId();
    const idCampo = id ?? idGerado;
    const idMensagem = erro
      ? `${idCampo}-erro`
      : dica
        ? `${idCampo}-dica`
        : undefined;

    return (
      <div className="space-y-1.5">
        {rotulo && (
          <label
            htmlFor={idCampo}
            className="block text-xs font-medium text-[#d4cabd]"
          >
            {rotulo}
          </label>
        )}

        <div className="relative flex items-center">
          {prefixo && (
            <span className="pointer-events-none absolute left-3.5 text-xs font-medium text-[#9e9386]">
              {prefixo}
            </span>
          )}

          <input
            ref={ref}
            id={idCampo}
            aria-invalid={erro ? true : undefined}
            aria-describedby={idMensagem}
            className={cn(
              CLASSE_BASE_CONTROLE,
              'py-2.5 px-3.5',
              erro
                ? 'border-rose-500/60 focus-visible:border-rose-400'
                : 'border-[#2c2520] hover:border-[#3e352e] focus-visible:border-amber-400',
              prefixo && 'pl-10',
              sufixo && 'pr-10',
              className,
            )}
            {...resto}
          />

          {sufixo && (
            <span className="absolute right-3 flex items-center text-xs text-[#9e9386]">
              {sufixo}
            </span>
          )}
        </div>

        {erro ? (
          <p id={`${idCampo}-erro`} className="text-xs text-rose-300" role="alert">
            {erro}
          </p>
        ) : dica ? (
          <p id={`${idCampo}-dica`} className="text-[11px] text-[#8f8477]">
            {dica}
          </p>
        ) : null}
      </div>
    );
  },
);

export interface PropsCampoSelecao
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  rotulo?: string;
  dica?: string;
  erro?: string;
}

export const CampoSelecao = React.forwardRef<HTMLSelectElement, PropsCampoSelecao>(
  function CampoSelecao(
    { rotulo, dica, erro, id, className, children, ...resto },
    ref,
  ) {
    const idGerado = useId();
    const idCampo = id ?? idGerado;
    const idMensagem = erro
      ? `${idCampo}-erro`
      : dica
        ? `${idCampo}-dica`
        : undefined;

    return (
      <div className="space-y-1.5">
        {rotulo && (
          <label
            htmlFor={idCampo}
            className="block text-xs font-medium text-[#d4cabd]"
          >
            {rotulo}
          </label>
        )}

        <select
          ref={ref}
          id={idCampo}
          aria-invalid={erro ? true : undefined}
          aria-describedby={idMensagem}
          className={cn(
            CLASSE_BASE_CONTROLE,
            'px-3.5 py-2.5',
            erro
              ? 'border-rose-500/60 focus-visible:border-rose-400'
              : 'border-[#2c2520] hover:border-[#3e352e] focus-visible:border-amber-400',
            className,
          )}
          {...resto}
        >
          {children}
        </select>

        {erro ? (
          <p id={`${idCampo}-erro`} className="text-xs text-rose-300" role="alert">
            {erro}
          </p>
        ) : dica ? (
          <p id={`${idCampo}-dica`} className="text-[11px] text-[#8f8477]">
            {dica}
          </p>
        ) : null}
      </div>
    );
  },
);
