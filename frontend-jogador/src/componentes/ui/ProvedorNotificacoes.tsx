'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { cn } from '@/utilitarios/cn';

export type TipoNotificacao = 'sucesso' | 'erro' | 'aviso' | 'info';

export interface EntradaNotificacao {
  tipo?: TipoNotificacao;
  titulo: string;
  descricao?: string;
  duracaoMs?: number;
}

interface ItemNotificacao extends Required<Pick<EntradaNotificacao, 'tipo' | 'titulo'>> {
  id: string;
  descricao?: string;
}

interface ContextoNotificacoesValor {
  notificar: (entrada: EntradaNotificacao) => void;
}

const ContextoNotificacoes = createContext<ContextoNotificacoesValor | null>(
  null,
);

const ESTILOS_TOAST: Record<
  TipoNotificacao,
  { borda: string; iconeClasse: string; Icone: typeof Info }
> = {
  sucesso: {
    borda: 'border-emerald-500/40 bg-[#101814]/95',
    iconeClasse: 'text-emerald-400',
    Icone: CheckCircle2,
  },
  erro: {
    borda: 'border-rose-500/45 bg-[#1b1012]/95',
    iconeClasse: 'text-rose-400',
    Icone: AlertCircle,
  },
  aviso: {
    borda: 'border-amber-500/45 bg-[#1a140d]/95',
    iconeClasse: 'text-amber-400',
    Icone: AlertTriangle,
  },
  info: {
    borda: 'border-[#3a3028] bg-[#16120f]/95',
    iconeClasse: 'text-amber-300',
    Icone: Info,
  },
};

export function ProvedorNotificacoes({
  children,
}: {
  children: React.ReactNode;
}) {
  const [itens, setItens] = useState<ItemNotificacao[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const remover = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItens((atual) => atual.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const mapaTimers = timersRef.current;
    return () => {
      mapaTimers.forEach((timer) => clearTimeout(timer));
      mapaTimers.clear();
    };
  }, []);

  const notificar = useCallback(
    ({
      tipo = 'info',
      titulo,
      descricao,
      duracaoMs = 4200,
    }: EntradaNotificacao) => {
      const id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;

      setItens((atual) => [...atual.slice(-3), { id, tipo, titulo, descricao }]);

      if (duracaoMs > 0) {
        const timer = setTimeout(() => remover(id), duracaoMs);
        timersRef.current.set(id, timer);
      }
    },
    [remover],
  );

  return (
    <ContextoNotificacoes.Provider value={{ notificar }}>
      {children}

      <div
        aria-live="polite"
        aria-label="Notificações"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:bottom-6 sm:right-6"
      >
        <AnimatePresence initial={false}>
          {itens.map((item) => {
            const { borda, iconeClasse, Icone } = ESTILOS_TOAST[item.tipo];
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.96 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  'pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-2xl backdrop-blur-md',
                  borda,
                )}
              >
                <Icone
                  className={cn('mt-0.5 h-4 w-4 shrink-0', iconeClasse)}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#f6f1e9]">
                    {item.titulo}
                  </p>
                  {item.descricao && (
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#b5aa9c]">
                      {item.descricao}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => remover(item.id)}
                  aria-label="Fechar notificação"
                  className="rounded-md p-1 text-stone-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ContextoNotificacoes.Provider>
  );
}

export function useNotificacoes(): ContextoNotificacoesValor {
  const contexto = useContext(ContextoNotificacoes);
  if (!contexto) {
    throw new Error(
      'useNotificacoes deve ser utilizado dentro de ProvedorNotificacoes.',
    );
  }
  return contexto;
}
