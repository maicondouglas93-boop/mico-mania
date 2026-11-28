import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

export const MAXIMO_TENTATIVAS_CODIGO_TEMPORARIO = 5;

export interface CodigoRecuperacaoSenhaRegistro {
  id: string;
  usuarioId: string;
  geradoPorAdminId: string | null;
  codigoHash: string;
  tentativasFalhas: number;
  expiraEm: Date;
  usadoEm: Date | null;
  revogadoEm: Date | null;
  ipUso: string | null;
  criadoEm: Date;
}

export interface DadosCriacaoCodigoRecuperacao {
  usuarioId: string;
  geradoPorAdminId: string | null;
  codigoHash: string;
  expiraEm: Date;
}

export interface RepositorioRecuperacaoSenha {
  /** Revoga códigos anteriores pendentes do usuário e cria um novo código temporário. */
  criarSubstituindoAtivos(
    dados: DadosCriacaoCodigoRecuperacao,
  ): Promise<CodigoRecuperacaoSenhaRegistro>;
  /** Busca o código temporário ativo (não usado, não revogado e dentro da validade) mais recente. */
  buscarAtivoDoUsuario(
    usuarioId: string,
    agora?: Date,
  ): Promise<CodigoRecuperacaoSenhaRegistro | null>;
  /** Consome atomicamente o código caso continue ativo. Retorna `true` se consumiu. */
  consumirSeAtivo(id: string, ipUso?: string | null): Promise<boolean>;
  /** Registra tentativa falha e revoga automaticamente ao atingir o limite máximo. */
  registrarTentativaFalha(id: string): Promise<void>;
  /** Revoga todos os códigos pendentes de um usuário (ex.: após redefinição via chave pessoal). */
  revogarAtivosDoUsuario(usuarioId: string): Promise<number>;
}

/**
 * Implementação Prisma (PostgreSQL) do repositório de códigos temporários de recuperação.
 */
export function criarRepositorioRecuperacaoSenhaPrisma(
  prisma: PrismaClient,
): RepositorioRecuperacaoSenha {
  return {
    async criarSubstituindoAtivos(dados) {
      return prisma.$transaction(async (tx) => {
        await tx.codigoRecuperacaoSenha.updateMany({
          where: {
            usuarioId: dados.usuarioId,
            usadoEm: null,
            revogadoEm: null,
          },
          data: { revogadoEm: new Date() },
        });

        return tx.codigoRecuperacaoSenha.create({
          data: {
            usuarioId: dados.usuarioId,
            geradoPorAdminId: dados.geradoPorAdminId,
            codigoHash: dados.codigoHash,
            expiraEm: dados.expiraEm,
          },
        });
      });
    },

    buscarAtivoDoUsuario(usuarioId, agora = new Date()) {
      return prisma.codigoRecuperacaoSenha.findFirst({
        where: {
          usuarioId,
          usadoEm: null,
          revogadoEm: null,
          expiraEm: { gt: agora },
          tentativasFalhas: { lt: MAXIMO_TENTATIVAS_CODIGO_TEMPORARIO },
        },
        orderBy: { criadoEm: 'desc' },
      });
    },

    async consumirSeAtivo(id, ipUso) {
      const agora = new Date();
      const resultado = await prisma.codigoRecuperacaoSenha.updateMany({
        where: {
          id,
          usadoEm: null,
          revogadoEm: null,
          expiraEm: { gt: agora },
          tentativasFalhas: { lt: MAXIMO_TENTATIVAS_CODIGO_TEMPORARIO },
        },
        data: {
          usadoEm: agora,
          ipUso: ipUso?.slice(0, 64) ?? null,
        },
      });
      return resultado.count === 1;
    },

    async registrarTentativaFalha(id) {
      const atual = await prisma.codigoRecuperacaoSenha.findUnique({
        where: { id },
      });
      if (!atual || atual.usadoEm || atual.revogadoEm) return;

      const proximasTentativas = atual.tentativasFalhas + 1;
      await prisma.codigoRecuperacaoSenha.update({
        where: { id },
        data: {
          tentativasFalhas: proximasTentativas,
          ...(proximasTentativas >= MAXIMO_TENTATIVAS_CODIGO_TEMPORARIO
            ? { revogadoEm: new Date() }
            : {}),
        },
      });
    },

    async revogarAtivosDoUsuario(usuarioId) {
      const resultado = await prisma.codigoRecuperacaoSenha.updateMany({
        where: {
          usuarioId,
          usadoEm: null,
          revogadoEm: null,
        },
        data: { revogadoEm: new Date() },
      });
      return resultado.count;
    },
  };
}

/**
 * Implementação em memória para a suíte de testes automatizados.
 */
export function criarRepositorioRecuperacaoSenhaMemoria(): RepositorioRecuperacaoSenha {
  const registros = new Map<string, CodigoRecuperacaoSenhaRegistro>();

  return {
    async criarSubstituindoAtivos(dados) {
      const agora = new Date();
      for (const reg of registros.values()) {
        if (reg.usuarioId === dados.usuarioId && !reg.usadoEm && !reg.revogadoEm) {
          reg.revogadoEm = agora;
        }
      }

      const novo: CodigoRecuperacaoSenhaRegistro = {
        id: randomUUID(),
        usuarioId: dados.usuarioId,
        geradoPorAdminId: dados.geradoPorAdminId,
        codigoHash: dados.codigoHash,
        tentativasFalhas: 0,
        expiraEm: dados.expiraEm,
        usadoEm: null,
        revogadoEm: null,
        ipUso: null,
        criadoEm: agora,
      };
      registros.set(novo.id, novo);
      return { ...novo };
    },

    async buscarAtivoDoUsuario(usuarioId, agora = new Date()) {
      const candidatos = Array.from(registros.values())
        .filter(
          (r) =>
            r.usuarioId === usuarioId &&
            !r.usadoEm &&
            !r.revogadoEm &&
            r.expiraEm.getTime() > agora.getTime() &&
            r.tentativasFalhas < MAXIMO_TENTATIVAS_CODIGO_TEMPORARIO,
        )
        .sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime());

      return candidatos[0] ? { ...candidatos[0] } : null;
    },

    async consumirSeAtivo(id, ipUso) {
      const reg = registros.get(id);
      const agora = new Date();
      if (
        !reg ||
        reg.usadoEm ||
        reg.revogadoEm ||
        reg.expiraEm.getTime() <= agora.getTime() ||
        reg.tentativasFalhas >= MAXIMO_TENTATIVAS_CODIGO_TEMPORARIO
      ) {
        return false;
      }

      reg.usadoEm = agora;
      reg.ipUso = ipUso?.slice(0, 64) ?? null;
      return true;
    },

    async registrarTentativaFalha(id) {
      const reg = registros.get(id);
      if (!reg || reg.usadoEm || reg.revogadoEm) return;

      reg.tentativasFalhas += 1;
      if (reg.tentativasFalhas >= MAXIMO_TENTATIVAS_CODIGO_TEMPORARIO) {
        reg.revogadoEm = new Date();
      }
    },

    async revogarAtivosDoUsuario(usuarioId) {
      const agora = new Date();
      let total = 0;
      for (const reg of registros.values()) {
        if (reg.usuarioId === usuarioId && !reg.usadoEm && !reg.revogadoEm) {
          reg.revogadoEm = agora;
          total += 1;
        }
      }
      return total;
    },
  };
}
