import {
  LancamentoLedger as LancamentoPrisma,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';

export type TipoLancamentoSistema =
  | 'DEPOSITO_PIX'
  | 'SAQUE_BLOQUEIO'
  | 'SAQUE_CONCLUIDO'
  | 'SAQUE_ESTORNADO'
  | 'APOSTA_DEBITADA'
  | 'PREMIO_CREDITADO'
  | 'ESTORNO_RODADA'
  | 'BONUS_CREDITO'
  | 'AJUSTE_ADMINISTRATIVO';

export interface ResumoSaldo {
  saldoDisponivel: number;
  saldoBloqueado: number;
  moeda: 'BRL';
}

export interface LancamentoLedgerRegistro {
  id: string;
  usuarioId: string;
  tipo: TipoLancamentoSistema;
  valor: number;
  saldoAnterior: number;
  saldoPosterior: number;
  referenciaId: string | null;
  chaveIdempotencia: string;
  descricao: string;
  metadados: unknown;
  criadoEm: string;
}

export interface PaginacaoEntrada {
  pagina: number;
  limite: number;
}

export interface ResultadoPaginado<T> {
  itens: T[];
  pagina: number;
  limite: number;
  total: number;
}

export interface ComandoCreditoManual {
  usuarioId: string;
  valorCentavos: number;
  tipo: 'BONUS_CREDITO' | 'AJUSTE_ADMINISTRATIVO';
  descricao: string;
  chaveIdempotencia: string;
  metadados?: Record<string, unknown>;
}

export interface ResultadoCreditoManual {
  lancamento: LancamentoLedgerRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface RepositorioCarteira {
  obterSaldo(usuarioId: string): Promise<ResumoSaldo>;
  listarExtrato(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<LancamentoLedgerRegistro>>;
  creditarManualmente(
    comando: ComandoCreditoManual,
  ): Promise<ResultadoCreditoManual>;
}

export function mapearLancamentoLedger(
  registro: LancamentoPrisma,
): LancamentoLedgerRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipo: registro.tipo,
    valor: deCentavos(paraCentavos(registro.valor)),
    saldoAnterior: deCentavos(paraCentavos(registro.saldoAnterior)),
    saldoPosterior: deCentavos(paraCentavos(registro.saldoPosterior)),
    referenciaId: registro.referenciaId,
    chaveIdempotencia: registro.chaveIdempotencia,
    descricao: registro.descricao,
    metadados: registro.metadados,
    criadoEm: registro.criadoEm.toISOString(),
  };
}

/**
 * Implementação transacional do repositório da carteira BRL e ledger imutável em Prisma v6.
 */
export function criarRepositorioCarteiraPrisma(
  prisma: PrismaClient,
): RepositorioCarteira {
  return {
    async obterSaldo(usuarioId) {
      const usuario = await prisma.usuario.findUnique({
        where: { id: usuarioId },
        select: { saldoDisponivel: true, saldoBloqueado: true },
      });

      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }

      return {
        saldoDisponivel: deCentavos(paraCentavos(usuario.saldoDisponivel)),
        saldoBloqueado: deCentavos(paraCentavos(usuario.saldoBloqueado)),
        moeda: 'BRL',
      };
    },

    async listarExtrato(usuarioId, paginacao) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;

      const [registros, total] = await Promise.all([
        prisma.lancamentoLedger.findMany({
          where: { usuarioId },
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: paginacao.limite,
        }),
        prisma.lancamentoLedger.count({ where: { usuarioId } }),
      ]);

      return {
        itens: registros.map(mapearLancamentoLedger),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },

    async creditarManualmente(comando) {
      return prisma.$transaction(async (tx) => {
        const existente = await tx.lancamentoLedger.findUnique({
          where: { chaveIdempotencia: comando.chaveIdempotencia },
        });

        if (existente) {
          if (existente.usuarioId !== comando.usuarioId) {
            throw new ErroAplicacao(
              'Chave de idempotência já utilizada para outro usuário.',
              409,
              'IDEMPOTENCIA_CONFLITO',
            );
          }

          const usuarioAtual = await tx.usuario.findUnique({
            where: { id: comando.usuarioId },
            select: { saldoDisponivel: true, saldoBloqueado: true },
          });

          if (!usuarioAtual) {
            throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
          }

          return {
            lancamento: mapearLancamentoLedger(existente),
            saldo: {
              saldoDisponivel: deCentavos(paraCentavos(usuarioAtual.saldoDisponivel)),
              saldoBloqueado: deCentavos(paraCentavos(usuarioAtual.saldoBloqueado)),
              moeda: 'BRL',
            },
            idempotente: true,
          };
        }

        await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${comando.usuarioId} FOR UPDATE`;

        const usuario = await tx.usuario.findUnique({
          where: { id: comando.usuarioId },
          select: { saldoDisponivel: true, saldoBloqueado: true },
        });

        if (!usuario) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }

        const saldoAnteriorCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoPosteriorCentavos = saldoAnteriorCentavos + comando.valorCentavos;
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);

        await tx.usuario.update({
          where: { id: comando.usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoPosteriorCentavos),
          },
        });

        const lancamento = await tx.lancamentoLedger.create({
          data: {
            usuarioId: comando.usuarioId,
            tipo: comando.tipo,
            valor: formatarDecimalBrl(comando.valorCentavos),
            saldoAnterior: formatarDecimalBrl(saldoAnteriorCentavos),
            saldoPosterior: formatarDecimalBrl(saldoPosteriorCentavos),
            chaveIdempotencia: comando.chaveIdempotencia,
            descricao: comando.descricao,
            metadados: comando.metadados as Prisma.InputJsonValue | undefined,
          },
        });

        return {
          lancamento: mapearLancamentoLedger(lancamento),
          saldo: {
            saldoDisponivel: deCentavos(saldoPosteriorCentavos),
            saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: false,
        };
      });
    },
  };
}
