'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { ChevronRight } from 'lucide-react';

export interface ItemBreadcrumb {
  rotulo: string;
  href?: string;
}

export interface AbaModulo {
  rotulo: string;
  href: string;
  exato?: boolean;
  badge?: number;
}

export function CabecalhoModulo({
  breadcrumbs,
  titulo,
  descricao,
  acoes,
  abas,
}: {
  breadcrumbs: ItemBreadcrumb[];
  titulo: string;
  descricao: string;
  acoes?: React.ReactNode;
  abas?: AbaModulo[];
}) {
  const caminhoAtual = usePathname();

  return (
    <header className="space-y-4">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500"
      >
        {breadcrumbs.map((item, idx) => {
          const ultimo = idx === breadcrumbs.length - 1;
          return (
            <React.Fragment key={`${item.rotulo}-${idx}`}>
              {idx > 0 && (
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-stone-600"
                  aria-hidden="true"
                />
              )}
              {item.href && !ultimo ? (
                <Link
                  href={item.href}
                  className="transition hover:text-amber-300"
                >
                  {item.rotulo}
                </Link>
              ) : (
                <span className={ultimo ? 'font-medium text-stone-300' : ''}>
                  {item.rotulo}
                </span>
              )}
            </React.Fragment>
          );
        })}
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
            {titulo}
          </h1>
          <p className="text-sm text-stone-400">{descricao}</p>
        </div>

        {acoes && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {acoes}
          </div>
        )}
      </div>

      {abas && abas.length > 0 && (
        <div className="border-b border-stone-800">
          <nav
            aria-label={`Navegação de ${titulo}`}
            className="-mb-px flex gap-1 overflow-x-auto pb-0"
          >
            {abas.map((aba) => {
              const ativo = aba.exato
                ? caminhoAtual === aba.href
                : caminhoAtual === aba.href ||
                  caminhoAtual.startsWith(`${aba.href}/`);

              return (
                <Link
                  key={aba.href}
                  href={aba.href}
                  aria-current={ativo ? 'page' : undefined}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                    ativo
                      ? 'border-amber-400 text-amber-300'
                      : 'border-transparent text-stone-400 hover:border-stone-700 hover:text-stone-200'
                  }`}
                >
                  <span>{aba.rotulo}</span>
                  {typeof aba.badge === 'number' && aba.badge > 0 && (
                    <span className="tabular-nums rounded-full bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-stone-950">
                      {aba.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
