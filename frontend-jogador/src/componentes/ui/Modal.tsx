'use client';

import React, { useEffect, useId } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/utilitarios/cn';

export interface PropsModal {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  larguraMaxClass?: string;
  rodape?: React.ReactNode;
  children: React.ReactNode;
}

export function Modal({
  aberto,
  aoFechar,
  titulo,
  descricao,
  larguraMaxClass = 'max-w-lg',
  rodape,
  children,
}: PropsModal) {
  const idTitulo = useId();

  useEffect(() => {
    if (!aberto) return;

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const aoPressionar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        aoFechar();
      }
    };

    window.addEventListener('keydown', aoPressionar);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', aoPressionar);
    };
  }, [aberto, aoFechar]);

  return (
    <AnimatePresence>
      {aberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={idTitulo}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={aoFechar}
            aria-hidden="true"
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'superficie-ouro relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border border-amber-400/25',
              larguraMaxClass,
            )}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#2b231d] px-4 py-3.5 sm:gap-4 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h2
                  id={idTitulo}
                  className="font-[family-name:var(--font-display)] text-base font-bold text-[#f6f1e9] sm:text-lg"
                >
                  {titulo}
                </h2>
                {descricao && (
                  <p className="mt-0.5 text-xs text-[#b5aa9c]">{descricao}</p>
                )}
              </div>

              <button
                type="button"
                onClick={aoFechar}
                aria-label="Fechar modal"
                className="rounded-lg border border-[#322a24] bg-[#16120f] p-1.5 text-stone-300 transition hover:border-amber-400/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-3.5 sm:px-6 sm:py-5">{children}</div>

            {rodape && (
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#2b231d] bg-[#0e0c0a]/90 px-4 py-3 sm:px-6 sm:py-4">
                {rodape}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
