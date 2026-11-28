'use client';

import Image from 'next/image';
import Link from 'next/link';
import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { Botao, classesBotao } from '@/componentes/ui/indice';

export default function PaginaOffline() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-2 py-8">
      <section className="w-full max-w-md rounded-3xl border border-[#34414D] bg-[#162229] p-6 text-center shadow-2xl shadow-black/60 sm:p-8">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-[#01DA7F]/40 bg-[#090F1F] p-1 shadow-[0_0_24px_rgba(1,218,127,0.18)]">
          <Image
            src="/icones/icon-192x192.png"
            alt="Mico Mania"
            width={72}
            height={72}
            unoptimized
            className="h-full w-full rounded-xl object-cover"
          />
        </div>

        <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#D5F108]/35 bg-[#D5F108]/10 px-3 py-1 text-xs font-bold text-[#D5F108]">
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          Modo Offline
        </div>

        <h1 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white">
          Sem conexão no momento
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[#A2B6AC]">
          Saldos, apostas e pagamentos Pix são validados em tempo real no
          servidor. Restabeleça a conexão com a internet para continuar jogando
          na Mico Mania.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Botao
            variante="primario"
            larguraTotal
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Tentar reconectar
          </Botao>

          <Link
            href="/"
            className={classesBotao({
              variante: 'secundario',
              larguraTotal: true,
            })}
          >
            Voltar ao Salão
          </Link>
        </div>
      </section>
    </div>
  );
}
