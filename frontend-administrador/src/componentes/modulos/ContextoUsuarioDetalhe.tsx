'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  DetalhesUsuarioAdmin,
  ErroApiAdmin,
  obterDetalhesUsuarioAdmin,
  obterSessoesAtivasUsuarioAdmin,
} from '@/servicos/apiAdmin';

interface ContextoUsuarioDetalheValor {
  usuarioId: string;
  detalhes: DetalhesUsuarioAdmin | null;
  sessoesAtivas: number | null;
  carregando: boolean;
  erro: string | null;
  recarregar: () => Promise<void>;
}

const ContextoUsuarioDetalhe =
  createContext<ContextoUsuarioDetalheValor | null>(null);

export function ProvedorUsuarioDetalhe({
  usuarioId,
  children,
}: {
  usuarioId: string;
  children: React.ReactNode;
}) {
  const { token } = useAutenticacaoAdmin();
  const [detalhes, setDetalhes] = useState<DetalhesUsuarioAdmin | null>(null);
  const [sessoesAtivas, setSessoesAtivas] = useState<number | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    if (!token || !usuarioId) return;
    setCarregando(true);
    setErro(null);
    try {
      const [det, sess] = await Promise.all([
        obterDetalhesUsuarioAdmin(token, usuarioId),
        obterSessoesAtivasUsuarioAdmin(token, usuarioId).catch(() => ({
          sessoesAtivas: 0,
        })),
      ]);
      setDetalhes(det);
      setSessoesAtivas(sess.sessoesAtivas);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Não foi possível carregar o perfil do usuário.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, usuarioId]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  return (
    <ContextoUsuarioDetalhe.Provider
      value={{
        usuarioId,
        detalhes,
        sessoesAtivas,
        carregando,
        erro,
        recarregar,
      }}
    >
      {children}
    </ContextoUsuarioDetalhe.Provider>
  );
}

export function useUsuarioDetalhe(): ContextoUsuarioDetalheValor {
  const ctx = useContext(ContextoUsuarioDetalhe);
  if (!ctx) {
    throw new Error(
      'useUsuarioDetalhe deve ser usado dentro de ProvedorUsuarioDetalhe.',
    );
  }
  return ctx;
}
