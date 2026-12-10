'use client';

import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import { Cartao, classesBotao } from '@/componentes/ui/indice';
import { SITE_INDISPONIVEL } from '@/configuracoes/modoSite';

export function ConteudoPagina404() {
  return (
    <div className="mx-auto w-full max-w-lg py-10">
      <Cartao variante="destaque" preenchimento="lg" className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 font-mono text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
          Erro 404
        </p>
        <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#f6f1e9]">
          Página não encontrada
        </h1>
        <p className="mt-2 text-sm text-[#b5aa9c]">
          {SITE_INDISPONIVEL
            ? 'O conteúdo solicitado não está disponível no momento.'
            : 'O endereço acessado não existe ou foi movido dentro do Salão.'}
        </p>
        {!SITE_INDISPONIVEL && (
          <div className="mt-6 flex justify-center">
            <Link
              href="/"
              className={classesBotao({ variante: 'primario', tamanho: 'md' })}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Voltar ao Salão
            </Link>
          </div>
        )}
      </Cartao>
    </div>
  );
}
