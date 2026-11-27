'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  definirTokenAdminEmMemoria,
  entrarAdmin,
  ErroApiAdmin,
  registrarManipuladoresSessaoAdmin,
  renovarSessaoAdmin,
  sairAdmin,
  UsuarioPublico,
} from '@/servicos/apiAdmin';

const CHAVE_LEGADA_TOKEN_ADMIN = 'mico_mania_admin_sessao';
const CANAL_SESSAO_ADMIN = 'mico_mania_sessao_admin';
const MARGEM_RENOVACAO_MS = 90_000;
const FALLBACK_RENOVACAO_MS = 12 * 60_000;

function extrairExpiracaoJwtMs(token: string): number | null {
  try {
    const partes = token.split('.');
    if (partes.length < 2) return null;
    const base64 = partes[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(window.atob(base64)) as { exp?: unknown };
    return typeof json.exp === 'number' ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

interface ContextoAdminValor {
  usuario: UsuarioPublico | null;
  token: string | null;
  carregando: boolean;
  entrar: (email: string, senha: string) => Promise<void>;
  sair: () => Promise<void>;
}

const ContextoAutenticacaoAdmin = createContext<ContextoAdminValor | null>(null);

export function ProvedorAutenticacaoAdmin({
  children,
}: {
  children: React.ReactNode;
}) {
  const [usuario, setUsuario] = useState<UsuarioPublico | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const canalRef = useRef<BroadcastChannel | null>(null);

  const limparEstadoLocal = useCallback(() => {
    window.localStorage.removeItem(CHAVE_LEGADA_TOKEN_ADMIN);
    definirTokenAdminEmMemoria(null);
    setToken(null);
    setUsuario(null);
  }, []);

  useEffect(() => {
    window.localStorage.removeItem(CHAVE_LEGADA_TOKEN_ADMIN);

    registrarManipuladoresSessaoAdmin({
      aoAtualizar: (dados) => {
        if (dados.usuario.papel !== 'ADMINISTRADOR') {
          void sairAdmin().catch(() => undefined);
          limparEstadoLocal();
          return;
        }
        definirTokenAdminEmMemoria(dados.token);
        setToken(dados.token);
        setUsuario(dados.usuario);
      },
      aoEncerrar: () => {
        limparEstadoLocal();
      },
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const canal = new BroadcastChannel(CANAL_SESSAO_ADMIN);
      canal.onmessage = (evento) => {
        if (evento.data?.tipo === 'SAIR') {
          limparEstadoLocal();
        }
      };
      canalRef.current = canal;
    }

    let cancelado = false;
    void (async () => {
      try {
        const renovada = await renovarSessaoAdmin();
        if (cancelado) return;
        if (!renovada) return;
        if (renovada.usuario.papel !== 'ADMINISTRADOR') {
          await sairAdmin().catch(() => undefined);
          limparEstadoLocal();
          return;
        }
        definirTokenAdminEmMemoria(renovada.token);
        setToken(renovada.token);
        setUsuario(renovada.usuario);
      } finally {
        if (!cancelado) {
          setCarregando(false);
        }
      }
    })();

    return () => {
      cancelado = true;
      canalRef.current?.close();
      canalRef.current = null;
    };
  }, [limparEstadoLocal]);

  // Renovação proativa antes de o JWT expirar e ao retornar à aba.
  useEffect(() => {
    if (!token) return;

    const expiraMs = extrairExpiracaoJwtMs(token);
    const atraso = expiraMs
      ? Math.max(5_000, expiraMs - Date.now() - MARGEM_RENOVACAO_MS)
      : FALLBACK_RENOVACAO_MS;

    const temporizador = window.setTimeout(() => {
      void renovarSessaoAdmin();
    }, atraso);

    const aoMudarVisibilidade = () => {
      if (document.visibilityState !== 'visible') return;
      const limite = extrairExpiracaoJwtMs(token);
      if (!limite || limite - Date.now() < 120_000) {
        void renovarSessaoAdmin();
      }
    };

    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    return () => {
      window.clearTimeout(temporizador);
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    };
  }, [token]);

  const entrar = useCallback(async (email: string, senha: string) => {
    const resposta = await entrarAdmin({ email, senha });

    if (resposta.usuario.papel !== 'ADMINISTRADOR') {
      await sairAdmin().catch(() => undefined);
      throw new ErroApiAdmin(
        'Acesso restrito a administradores autorizados.',
        403,
        'ACESSO_NEGADO',
      );
    }

    definirTokenAdminEmMemoria(resposta.token);
    setToken(resposta.token);
    setUsuario(resposta.usuario);
  }, []);

  const sair = useCallback(async () => {
    try {
      await sairAdmin();
    } catch {
      // Mesmo em falha de rede, encerra localmente.
    } finally {
      limparEstadoLocal();
      canalRef.current?.postMessage({ tipo: 'SAIR' });
    }
  }, [limparEstadoLocal]);

  return (
    <ContextoAutenticacaoAdmin.Provider
      value={{
        usuario,
        token,
        carregando,
        entrar,
        sair,
      }}
    >
      {children}
    </ContextoAutenticacaoAdmin.Provider>
  );
}

export function useAutenticacaoAdmin(): ContextoAdminValor {
  const contexto = useContext(ContextoAutenticacaoAdmin);
  if (!contexto) {
    throw new Error(
      'useAutenticacaoAdmin deve ser utilizado dentro de ProvedorAutenticacaoAdmin.',
    );
  }
  return contexto;
}
