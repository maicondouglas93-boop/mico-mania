import { PrismaClient } from '@prisma/client';

const globalComPrisma = globalThis as typeof globalThis & {
  __instanciaPrisma?: PrismaClient;
};

/**
 * Cria ou reaproveita uma instância singleton do PrismaClient.
 * Evita múltiplas conexões abertas durante recarregamentos em desenvolvimento.
 */
export function obterPrisma(): PrismaClient {
  if (!globalComPrisma.__instanciaPrisma) {
    globalComPrisma.__instanciaPrisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }

  return globalComPrisma.__instanciaPrisma;
}

/**
 * Testa a conectividade real com o banco PostgreSQL executando uma consulta mínima.
 */
export async function verificarConexaoBancoDados(): Promise<boolean> {
  try {
    const prisma = obterPrisma();
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

/**
 * Encerra graciosamente o pool de conexões do PrismaClient.
 */
export async function desconectarBancoDados(): Promise<void> {
  if (globalComPrisma.__instanciaPrisma) {
    await globalComPrisma.__instanciaPrisma.$disconnect();
    globalComPrisma.__instanciaPrisma = undefined;
  }
}
