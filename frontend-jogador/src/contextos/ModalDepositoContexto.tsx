'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { ModalDeposito } from '@/componentes/ModalDeposito';

export interface OpcoesAbrirDeposito {
  valorInicial?: number;
}

export interface ContextoModalDeposito {
  aberto: boolean;
  valorInicial: number | null;
  abrirModalDeposito: (opcoes?: OpcoesAbrirDeposito) => void;
  fecharModalDeposito: () => void;
}

const ModalDepositoCtx = createContext<ContextoModalDeposito | null>(null);

export function ProvedorModalDeposito({
  children,
}: {
  children: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const [valorInicial, setValorInicial] = useState<number | null>(null);

  const abrirModalDeposito = useCallback((opcoes?: OpcoesAbrirDeposito) => {
    setValorInicial(
      typeof opcoes?.valorInicial === 'number' &&
        Number.isFinite(opcoes.valorInicial)
        ? opcoes.valorInicial
        : null,
    );
    setAberto(true);
  }, []);

  const fecharModalDeposito = useCallback(() => {
    setAberto(false);
  }, []);

  return (
    <ModalDepositoCtx.Provider
      value={{
        aberto,
        valorInicial,
        abrirModalDeposito,
        fecharModalDeposito,
      }}
    >
      {children}
      <ModalDeposito />
    </ModalDepositoCtx.Provider>
  );
}

export function useModalDeposito(): ContextoModalDeposito {
  const contexto = useContext(ModalDepositoCtx);
  if (!contexto) {
    throw new Error(
      'useModalDeposito deve ser usado dentro de ProvedorModalDeposito.',
    );
  }
  return contexto;
}
