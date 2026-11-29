'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function VisualizadorJsonAuditoria({
  titulo,
  dados,
}: {
  titulo: string;
  dados: unknown;
}) {
  const [copiado, setCopiado] = useState(false);

  const texto =
    dados === null || dados === undefined
      ? 'null'
      : JSON.stringify(dados, null, 2);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1800);
    } catch {
      // ignora bloqueio do clipboard
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-stone-800/90 bg-[#0e0c11]">
      <div className="flex items-center justify-between border-b border-stone-800/80 px-3.5 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
          {titulo}
        </span>
        <button
          type="button"
          onClick={() => void copiar()}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-400 hover:text-amber-300"
        >
          {copiado ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              Copiado
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copiar JSON
            </>
          )}
        </button>
      </div>
      <pre className="max-h-72 overflow-auto p-3.5 font-mono text-[11px] leading-relaxed text-stone-200">
        {texto}
      </pre>
    </div>
  );
}
