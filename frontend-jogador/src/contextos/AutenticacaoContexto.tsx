'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { SITE_INDISPONIVEL } from '@/configuracoes/modoSite';
import {
  cadastrarUsuario,
  definirTokenEmMemoria,
  entrarUsuario,
  obterPerfil,
  registrarManipuladoresSessao,
  renovarSessao,
  ResumoSaldo,
  sairSessao,
  UsuarioPublico,
} from '@/servicos/api';

const CHAVE_LEGADA_TOKEN_JOGADOR = 'mico_mania_sessao';
const CANAL_SESSAO_JOGADOR = 'mico_mania_sessao_jogador';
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

interface DadosCadastro {
  nomeCompleto: string;
  email: string;
  cpf: string;
  dataNascimento: string;
  senha: string;
  codigoIndicacao?: string;
}

interface ContextoAutenticacaoValor {
  usuario: UsuarioPublico | null;
  token: string | null;
  carregando: boolean;
  entrar: (email: string, senha: string) => Promise<void>;
  cadastrar: (dados: DadosCadastro) => Promise<{ chaveRecuperacao?: string }>;
  sair: () => Promise<void>;
  atualizarSaldoLocal: (saldo: ResumoSaldo) => void;
  atualizarSessaoLocal: (dados: { token: string; usuario: UsuarioPublico }) => void;
  recarregarPerfil: () => Promise<void>;
}

const ContextoAutenticacao = createContext<ContextoAutenticacaoValor | null>(
  null,
);

export function ProvedorAutenticacao({
  children,
}: {
  children: React.ReactNode;
}) {
  const [usuario, setUsuario] = useState<UsuarioPublico | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const canalRef = useRef<BroadcastChannel | null>(null);

  const limparEstadoLocal = useCallback(() => {
    window.localStorage.removeItem(CHAVE_LEGADA_TOKEN_JOGADOR);
    definirTokenEmMemoria(null);
    setToken(null);
    setUsuario(null);
  }, []);

  const recarregarPerfil = useCallback(async () => {
    if (!token) {
      const renovada = await renovarSessao();
      if (renovada) {
        definirTokenEmMemoria(renovada.token);
        setToken(renovada.token);
        setUsuario(renovada.usuario);
      } else {
        limparEstadoLocal();
      }
      return;
    }

    try {
      const resposta = await obterPerfil(token);
      setUsuario(resposta.usuario);
    } catch {
      limparEstadoLocal();
    }
  }, [token, limparEstadoLocal]);

  useEffect(() => {
    if (SITE_INDISPONIVEL) {
      setCarregando(false);
      return;
    }

    window.localStorage.removeItem(CHAVE_LEGADA_TOKEN_JOGADOR);

    registrarManipuladoresSessao({
      aoAtualizar: (dados) => {
        definirTokenEmMemoria(dados.token);
        setToken(dados.token);
        setUsuario(dados.usuario);
      },
      aoEncerrar: () => {
        limparEstadoLocal();
      },
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const canal = new BroadcastChannel(CANAL_SESSAO_JOGADOR);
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
        const renovada = await renovarSessao();
        if (cancelado) return;
        if (renovada) {
          definirTokenEmMemoria(renovada.token);
          setToken(renovada.token);
          setUsuario(renovada.usuario);
        }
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
      void renovarSessao();
    }, atraso);

    const aoMudarVisibilidade = () => {
      if (document.visibilityState !== 'visible') return;
      const limite = extrairExpiracaoJwtMs(token);
      if (!limite || limite - Date.now() < 120_000) {
        void renovarSessao();
      }
    };

    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    return () => {
      window.clearTimeout(temporizador);
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    };
  }, [token]);

  const entrar = useCallback(async (email: string, senha: string) => {
    const resposta = await entrarUsuario({ email, senha });
    definirTokenEmMemoria(resposta.token);
    setToken(resposta.token);
    setUsuario(resposta.usuario);
  }, []);

  const cadastrar = useCallback(async (dados: DadosCadastro) => {
    const resposta = await cadastrarUsuario(dados);
    definirTokenEmMemoria(resposta.token);
    setToken(resposta.token);
    setUsuario(resposta.usuario);
    return { chaveRecuperacao: resposta.chaveRecuperacao };
  }, []);

  const atualizarSessaoLocal = useCallback(
    (dados: { token: string; usuario: UsuarioPublico }) => {
      definirTokenEmMemoria(dados.token);
      setToken(dados.token);
      setUsuario(dados.usuario);
    },
    [],
  );

  const sair = useCallback(async () => {
    try {
      await sairSessao();
    } catch {
      // Mesmo em falha de rede, encerra localmente.
    } finally {
      limparEstadoLocal();
      canalRef.current?.postMessage({ tipo: 'SAIR' });
    }
  }, [limparEstadoLocal]);

  const atualizarSaldoLocal = useCallback((saldo: ResumoSaldo) => {
    setUsuario((atual) =>
      atual
        ? {
            ...atual,
            saldoDisponivel: saldo.saldoDisponivel,
            saldoBloqueado: saldo.saldoBloqueado,
          }
        : null,
    );
  }, []);

  return (
    <ContextoAutenticacao.Provider
      value={{
        usuario,
        token,
        carregando,
        entrar,
        cadastrar,
        sair,
        atualizarSaldoLocal,
        atualizarSessaoLocal,
        recarregarPerfil,
      }}
    >
      {children}
    </ContextoAutenticacao.Provider>
  );
}

export function useAutenticacao(): ContextoAutenticacaoValor {
  const contexto = useContext(ContextoAutenticacao);
  if (!contexto) {
    throw new Error(
      'useAutenticacao deve ser utilizado dentro de ProvedorAutenticacao.',
    );
  }
  return contexto;
}
