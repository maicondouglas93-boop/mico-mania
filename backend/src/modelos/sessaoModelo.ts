import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

/**
 * Sessão de autenticação persistente (token de renovação armazenado apenas como hash SHA-256).
 */
export interface SessaoAutenticacaoRegistro {
  id: string;
  usuarioId: string;
  tokenHash: string;
  criadaEm: Date;
  expiraEm: Date;
  revogadaEm: Date | null;
  substituidaPorId: string | null;
  ip: string | null;
  agenteUsuario: string | null;
}

export interface DadosCriacaoSessao {
  usuarioId: string;
  tokenHash: string;
  expiraEm: Date;
  ip?: string | null;
  agenteUsuario?: string | null;
}

export interface RepositorioSessao {
  criar(dados: DadosCriacaoSessao): Promise<SessaoAutenticacaoRegistro>;
  buscarPorHash(tokenHash: string): Promise<SessaoAutenticacaoRegistro | null>;
  buscarPorId(id: string): Promise<SessaoAutenticacaoRegistro | null>;
  /** Revoga atomicamente apenas se ainda estiver ativa. Retorna `true` se revogou. */
  revogarSeAtiva(id: string, substituidaPorId?: string | null): Promise<boolean>;
  revogarTodasDoUsuario(usuarioId: string): Promise<number>;
  contarAtivasDoUsuario(usuarioId: string): Promise<number>;
}

/**
 * Implementação Prisma (PostgreSQL) do repositório de sessões.
 */
export function criarRepositorioSessaoPrisma(prisma: PrismaClient): RepositorioSessao {
  return {
    criar(dados) {
      return prisma.sessaoAutenticacao.create({
        data: {
          usuarioId: dados.usuarioId,
          tokenHash: dados.tokenHash,
          expiraEm: dados.expiraEm,
          ip: dados.ip ?? null,
          agenteUsuario: dados.agenteUsuario ?? null,
        },
      });
    },

    buscarPorHash(tokenHash) {
      return prisma.sessaoAutenticacao.findUnique({ where: { tokenHash } });
    },

    buscarPorId(id) {
      return prisma.sessaoAutenticacao.findUnique({ where: { id } });
    },

    async revogarSeAtiva(id, substituidaPorId) {
      const resultado = await prisma.sessaoAutenticacao.updateMany({
        where: { id, revogadaEm: null },
        data: { revogadaEm: new Date(), substituidaPorId: substituidaPorId ?? null },
      });
      return resultado.count === 1;
    },

    async revogarTodasDoUsuario(usuarioId) {
      const resultado = await prisma.sessaoAutenticacao.updateMany({
        where: { usuarioId, revogadaEm: null },
        data: { revogadaEm: new Date() },
      });
      return resultado.count;
    },

    contarAtivasDoUsuario(usuarioId) {
      return prisma.sessaoAutenticacao.count({
        where: { usuarioId, revogadaEm: null, expiraEm: { gt: new Date() } },
      });
    },
  };
}

/**
 * Implementação em memória (servidor local de demonstração e testes automatizados).
 */
export function criarRepositorioSessaoMemoria(): RepositorioSessao {
  const sessoes = new Map<string, SessaoAutenticacaoRegistro>();

  return {
    async criar(dados) {
      const sessao: SessaoAutenticacaoRegistro = {
        id: randomUUID(),
        usuarioId: dados.usuarioId,
        tokenHash: dados.tokenHash,
        criadaEm: new Date(),
        expiraEm: dados.expiraEm,
        revogadaEm: null,
        substituidaPorId: null,
        ip: dados.ip ?? null,
        agenteUsuario: dados.agenteUsuario ?? null,
      };
      sessoes.set(sessao.id, sessao);
      return { ...sessao };
    },

    async buscarPorHash(tokenHash) {
      for (const sessao of sessoes.values()) {
        if (sessao.tokenHash === tokenHash) return { ...sessao };
      }
      return null;
    },

    async buscarPorId(id) {
      const sessao = sessoes.get(id);
      return sessao ? { ...sessao } : null;
    },

    async revogarSeAtiva(id, substituidaPorId) {
      const sessao = sessoes.get(id);
      if (!sessao || sessao.revogadaEm) return false;
      sessao.revogadaEm = new Date();
      sessao.substituidaPorId = substituidaPorId ?? null;
      return true;
    },

    async revogarTodasDoUsuario(usuarioId) {
      let total = 0;
      for (const sessao of sessoes.values()) {
        if (sessao.usuarioId === usuarioId && !sessao.revogadaEm) {
          sessao.revogadaEm = new Date();
          total += 1;
        }
      }
      return total;
    },

    async contarAtivasDoUsuario(usuarioId) {
      const agora = Date.now();
      let total = 0;
      for (const sessao of sessoes.values()) {
        if (
          sessao.usuarioId === usuarioId &&
          !sessao.revogadaEm &&
          sessao.expiraEm.getTime() > agora
        ) {
          total += 1;
        }
      }
      return total;
    },
  };
}
