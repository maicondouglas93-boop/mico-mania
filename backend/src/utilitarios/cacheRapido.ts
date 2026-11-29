import type { ConfiguracaoJogoRegistro } from '../modelos/auditoriaModelo';

export interface SessaoEmCache {
  usuarioId: string;
  expiraEmMs: number;
}

export interface CacheValidacaoAuth {
  obterUsuarioAtivo(usuarioId: string): boolean | undefined;
  salvarUsuarioAtivo(usuarioId: string, ativo: boolean): void;
  invalidarUsuario(usuarioId: string): void;
  obterSessaoValida(sessaoId: string): SessaoEmCache | undefined;
  salvarSessaoValida(sessaoId: string, usuarioId: string, expiraEmMs: number): void;
  invalidarSessao(sessaoId: string): void;
  invalidarSessoesUsuario(usuarioId: string): void;
  limpar(): void;
}

export interface CacheConfiguracaoJogos {
  obter(chave: string): ConfiguracaoJogoRegistro[] | undefined;
  salvar(chave: string, valor: ConfiguracaoJogoRegistro[]): void;
  invalidarTudo(): void;
}

/**
 * Cache em memória com TTL curto para validação rápida de usuário ativo e sessão
 * nas rotas autenticadas, mantendo invalidação imediata ao bloquear ou revogar sessão.
 */
export function criarCacheValidacaoAuth(ttlMs = 15_000): CacheValidacaoAuth {
  const usuariosAtivos = new Map<string, { ativo: boolean; expiraEmMs: number }>();
  const sessoesValidas = new Map<
    string,
    { usuarioId: string; expiraSessaoMs: number; expiraCacheMs: number }
  >();
  const sessoesPorUsuario = new Map<string, Set<string>>();

  function registrarIndiceUsuario(usuarioId: string, sessaoId: string) {
    let conjunto = sessoesPorUsuario.get(usuarioId);
    if (!conjunto) {
      conjunto = new Set();
      sessoesPorUsuario.set(usuarioId, conjunto);
    }
    conjunto.add(sessaoId);
  }

  function removerIndiceUsuario(usuarioId: string, sessaoId: string) {
    const conjunto = sessoesPorUsuario.get(usuarioId);
    if (!conjunto) return;
    conjunto.delete(sessaoId);
    if (conjunto.size === 0) {
      sessoesPorUsuario.delete(usuarioId);
    }
  }

  function invalidarSessoesUsuario(usuarioId: string) {
    const conjunto = sessoesPorUsuario.get(usuarioId);
    if (!conjunto) return;
    for (const sessaoId of conjunto) {
      sessoesValidas.delete(sessaoId);
    }
    sessoesPorUsuario.delete(usuarioId);
  }

  return {
    obterUsuarioAtivo(usuarioId) {
      const entrada = usuariosAtivos.get(usuarioId);
      if (!entrada) return undefined;
      if (Date.now() >= entrada.expiraEmMs) {
        usuariosAtivos.delete(usuarioId);
        return undefined;
      }
      return entrada.ativo;
    },

    salvarUsuarioAtivo(usuarioId, ativo) {
      if (!ativo) {
        usuariosAtivos.delete(usuarioId);
        return;
      }
      if (usuariosAtivos.size > 5_000) {
        usuariosAtivos.clear();
      }
      usuariosAtivos.set(usuarioId, {
        ativo: true,
        expiraEmMs: Date.now() + ttlMs,
      });
    },

    invalidarUsuario(usuarioId) {
      usuariosAtivos.delete(usuarioId);
      invalidarSessoesUsuario(usuarioId);
    },

    obterSessaoValida(sessaoId) {
      const entrada = sessoesValidas.get(sessaoId);
      if (!entrada) return undefined;
      const agora = Date.now();
      if (agora >= entrada.expiraCacheMs || agora >= entrada.expiraSessaoMs) {
        sessoesValidas.delete(sessaoId);
        removerIndiceUsuario(entrada.usuarioId, sessaoId);
        return undefined;
      }
      return {
        usuarioId: entrada.usuarioId,
        expiraEmMs: entrada.expiraSessaoMs,
      };
    },

    salvarSessaoValida(sessaoId, usuarioId, expiraEmMs) {
      if (expiraEmMs <= Date.now()) {
        sessoesValidas.delete(sessaoId);
        return;
      }
      if (sessoesValidas.size > 5_000) {
        sessoesValidas.clear();
        sessoesPorUsuario.clear();
      }
      sessoesValidas.set(sessaoId, {
        usuarioId,
        expiraSessaoMs: expiraEmMs,
        expiraCacheMs: Math.min(expiraEmMs, Date.now() + ttlMs),
      });
      registrarIndiceUsuario(usuarioId, sessaoId);
    },

    invalidarSessao(sessaoId) {
      const entrada = sessoesValidas.get(sessaoId);
      if (entrada) {
        removerIndiceUsuario(entrada.usuarioId, sessaoId);
      }
      sessoesValidas.delete(sessaoId);
    },

    invalidarSessoesUsuario,

    limpar() {
      usuariosAtivos.clear();
      sessoesValidas.clear();
      sessoesPorUsuario.clear();
    },
  };
}

/**
 * Cache em memória com TTL curto para configurações matemáticas ativas dos jogos,
 * invalidado imediatamente sempre que o administrador publica ou ativa nova versão.
 */
export function criarCacheConfiguracaoJogos(ttlMs = 30_000): CacheConfiguracaoJogos {
  const entradas = new Map<
    string,
    { valor: ConfiguracaoJogoRegistro[]; expiraEmMs: number }
  >();

  return {
    obter(chave) {
      const entrada = entradas.get(chave);
      if (!entrada) return undefined;
      if (Date.now() >= entrada.expiraEmMs) {
        entradas.delete(chave);
        return undefined;
      }
      return entrada.valor;
    },

    salvar(chave, valor) {
      entradas.set(chave, {
        valor,
        expiraEmMs: Date.now() + ttlMs,
      });
    },

    invalidarTudo() {
      entradas.clear();
    },
  };
}
