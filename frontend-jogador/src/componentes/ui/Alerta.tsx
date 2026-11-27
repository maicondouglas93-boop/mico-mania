import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { cn } from '@/utilitarios/cn';

export type VarianteAlerta = 'erro' | 'sucesso' | 'aviso' | 'info';

const CONFIG_ALERTA: Record<
  VarianteAlerta,
  { classe: string; Icone: typeof Info }
> = {
  erro: {
    classe: 'border-rose-500/40 bg-rose-950/35 text-rose-200',
    Icone: AlertCircle,
  },
  sucesso: {
    classe: 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200',
    Icone: CheckCircle2,
  },
  aviso: {
    classe: 'border-amber-500/40 bg-amber-950/30 text-amber-200',
    Icone: AlertTriangle,
  },
  info: {
    classe: 'border-[#332b24] bg-[#0d0b09]/90 text-[#c9beb0]',
    Icone: Info,
  },
};

export interface PropsAlerta extends React.HTMLAttributes<HTMLDivElement> {
  variante?: VarianteAlerta;
  titulo?: string;
}

export function Alerta({
  variante = 'info',
  titulo,
  className,
  children,
  ...resto
}: PropsAlerta) {
  const { classe, Icone } = CONFIG_ALERTA[variante];
  const papel = variante === 'erro' || variante === 'aviso' ? 'alert' : 'status';

  return (
    <div
      role={papel}
      aria-live="polite"
      className={cn(
        'flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed sm:text-sm',
        classe,
        className,
      )}
      {...resto}
    >
      <Icone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {titulo && <p className="font-semibold text-white">{titulo}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
