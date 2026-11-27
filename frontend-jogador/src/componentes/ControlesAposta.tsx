'use client';

import React, { useMemo } from 'react';
import { formatarAtalhoBrl, formatarBrl } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { tocarCliqueBotao } from '@/utilitarios/somJogo';

export interface PropsControlesAposta {
  idInput: string;
  rotulo?: string;
  valor: string;
  aoMudarValor: (proximo: string) => void;
  minimo: number;
  maximo: number;
  saldoDisponivel?: number | null;
  atalhosBase: number[];
  desabilitado?: boolean;
}

function limitarEFormatar(valor: number, minimo: number, maximo: number): string {
  const ajustado = Math.min(maximo, Math.max(minimo, valor));
  return String(Number(ajustado.toFixed(2)));
}

export function ControlesAposta({
  idInput,
  rotulo = 'Valor do Giro',
  valor,
  aoMudarValor,
  minimo,
  maximo,
  saldoDisponivel,
  atalhosBase,
  desabilitado = false,
}: PropsControlesAposta) {
  const atalhosValidos = useMemo(() => {
    const conjunto = new Set<number>(
      atalhosBase.filter((v) => v >= minimo && v <= maximo),
    );
    if (minimo <= maximo) {
      conjunto.add(Number(minimo.toFixed(2)));
    }
    return Array.from(conjunto).sort((a, b) => a - b);
  }, [atalhosBase, minimo, maximo]);

  const valorNumerico = Number(valor);
  const temSaldoDefinido = typeof saldoDisponivel === 'number';
  const saldoInsuficiente =
    temSaldoDefinido &&
    Number.isFinite(valorNumerico) &&
    valorNumerico > saldoDisponivel;

  const tetoMaximoUsuario =
    temSaldoDefinido && saldoDisponivel >= minimo
      ? Math.min(maximo, Math.floor(saldoDisponivel * 100) / 100)
      : maximo;

  function aplicarValor(proximo: number) {
    tocarCliqueBotao();
    aoMudarValor(limitarEFormatar(proximo, minimo, maximo));
  }

  return (
    <div className="space-y-1.5 sm:space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
        <label htmlFor={idInput} className="font-medium text-[#d4cabd]">
          {rotulo}{' '}
          <span className="hidden text-[#8f8477] sm:inline">
            ({formatarBrl(minimo)} a {formatarBrl(maximo)})
          </span>
        </label>

        {temSaldoDefinido && (
          <span
            className={cn(
              'tabular-nums font-mono text-[11px] font-semibold',
              saldoInsuficiente ? 'text-rose-300' : 'text-emerald-400',
            )}
          >
            {saldoInsuficiente
              ? `Saldo insuficiente (${formatarBrl(saldoDisponivel)})`
              : `Saldo: ${formatarBrl(saldoDisponivel)}`}
          </span>
        )}
      </div>

      <div className="flex flex-nowrap items-center gap-1.5 sm:flex-wrap sm:gap-2">
        <div className="relative flex min-w-0 flex-1 items-center sm:min-w-[138px] sm:flex-initial">
          <span className="pointer-events-none absolute left-2.5 font-mono text-xs font-semibold text-[#9e9386] sm:left-3">
            R$
          </span>
          <input
            id={idInput}
            type="number"
            min={minimo}
            max={maximo}
            step="0.01"
            required
            disabled={desabilitado}
            value={valor}
            onChange={(e) => aoMudarValor(e.target.value)}
            className={cn(
              'tabular-nums w-full rounded-xl border bg-[#0d0b09] py-2 pl-8 pr-2 font-mono text-sm text-[#f6f1e9] transition sm:w-36 sm:py-2.5 sm:pl-9 sm:pr-3',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090807]',
              saldoInsuficiente
                ? 'border-rose-500/60 focus-visible:border-rose-400'
                : 'border-[#2c2520] hover:border-[#3e352e] focus-visible:border-amber-400',
            )}
          />
        </div>

        <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-[#2a231e] bg-[#0d0b09] p-1 sm:gap-1">
          {[
            { rotuloBtn: '½', aoClicar: () => aplicarValor((valorNumerico || minimo) / 2) },
            { rotuloBtn: '2×', aoClicar: () => aplicarValor((valorNumerico || minimo) * 2) },
            { rotuloBtn: 'Mín', aoClicar: () => aplicarValor(minimo) },
            { rotuloBtn: 'Máx', aoClicar: () => aplicarValor(tetoMaximoUsuario) },
          ].map((acao) => (
            <button
              key={acao.rotuloBtn}
              type="button"
              disabled={desabilitado}
              onClick={acao.aoClicar}
              className="rounded-lg px-2 py-1.5 font-mono text-[11px] font-semibold text-[#c9beb0] transition hover:bg-[#1d1814] hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 disabled:opacity-50 sm:px-2.5"
            >
              {acao.rotuloBtn}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {atalhosValidos.map((v) => {
          const selecionado = Number(valor) === v;
          return (
            <button
              key={v}
              type="button"
              disabled={desabilitado}
              onClick={() => aplicarValor(v)}
              className={cn(
                'tabular-nums shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition sm:py-1.5',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75',
                selecionado
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                  : 'border-[#2c2520] bg-[#0d0b09] text-[#c9beb0] hover:border-amber-400/50 hover:text-white',
              )}
            >
              {formatarAtalhoBrl(v)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
