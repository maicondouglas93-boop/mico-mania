import { Prisma, PrismaClient, RodadaJogo as RodadaPrisma } from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import type { ResultadoAvaliacaoRoleta } from '../utilitarios/roletaEuropeia';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';

export type TipoApostaRoleta =
  | 'PLENO'
  | 'VERMELHO'
  | 'PRETO'
  | 'PAR'
  | 'IMPAR'
  | 'BAIXO'
  | 'ALTO'
  | 'DUZIA'
  | 'COLUNA';

export type CorRoleta = 'VERDE' | 'VERMELHO' | 'PRETO';

export interface EntradaApostaRoleta {
  tipoAposta: TipoApostaRoleta;
  valorApostado: number;
  numero?: number;
  duzia?: 1 | 2 | 3;
  coluna?: 1 | 2 | 3;
  chaveIdempotencia?: string;
}

export interface RodadaRoletaRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'ROLETA_EUROPEIA';
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  entradaAposta: unknown;
  resultadoSorteio: unknown;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ComandoExecutarRodadaRoleta {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: Record<string, unknown>;
  chaveIdempotencia: string;
  avaliarRodada: () => ResultadoAvaliacaoRoleta;
}

export interface ResultadoRodadaRoleta {
  rodada: RodadaRoletaRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface RepositorioRoleta {
  executarRodada(
    comando: ComandoExecutarRodadaRoleta,
  ): Promise<ResultadoRodadaRoleta>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaRoletaRegistro>>;
}

function mapearRodadaPrisma(registro: RodadaPrisma): RodadaRoletaRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'ROLETA_EUROPEIA',
    valorApostado: deCentavos(paraCentavos(registro.valorApostado)),
    multiplicadorAplicado: Number(registro.multiplicadorAplicado.toString()),
    valorPremio: deCentavos(paraCentavos(registro.valorPremio)),
    lucroLiquido: deCentavos(paraCentavos(registro.lucroLiquido)),
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    entradaAposta: registro.entradaApostaJson,
    resultadoSorteio: registro.resultadoSorteioJson,
    chaveIdempotencia: registro.chaveIdempotencia,
    criadoEm: registro.criadoEm.toISOString(),
  };
}

/**
 * Implementação transacional do repositório de rodadas da Roleta Europeia em Prisma v6.
 */
export function criarRepositorioRoletaPrisma(
  prisma: PrismaClient,
): RepositorioRoleta {
  return {
    async executarRodada(comando) {
      return prisma.$transaction(async (tx) => {
        const rodadaExistente = await tx.rodadaJogo.findUnique({
          where: { chaveIdempotencia: comando.chaveIdempotencia },
        });

        if (rodadaExistente) {
          if (rodadaExistente.usuarioId !== comando.usuarioId) {
            throw new ErroAplicacao(
              'Chave de idempotência já utilizada por outro usuário.',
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
            rodada: mapearRodadaPrisma(rodadaExistente),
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
          select: { ativo: true, saldoDisponivel: true, saldoBloqueado: true },
        });

        if (!usuario) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }

        if (!usuario.ativo) {
          throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
        }

        const saldoInicialCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);

        if (saldoInicialCentavos < comando.valorApostadoCentavos) {
          throw new ErroAplicacao(
            'Saldo disponível insuficiente para realizar esta aposta.',
            422,
            'SALDO_INSUFICIENTE',
          );
        }

        const avaliacao = comando.avaliarRodada();
        const saldoAposDebito = saldoInicialCentavos - comando.valorApostadoCentavos;
        const saldoFinalCentavos = saldoAposDebito + avaliacao.valorPremioCentavos;

        await tx.usuario.update({
          where: { id: comando.usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
          },
        });

        const rodada = await tx.rodadaJogo.create({
          data: {
            usuarioId: comando.usuarioId,
            tipoJogo: 'ROLETA_EUROPEIA',
            valorApostado: formatarDecimalBrl(avaliacao.valorApostadoCentavos),
            multiplicadorAplicado: avaliacao.multiplicadorAplicado.toFixed(4),
            valorPremio: formatarDecimalBrl(avaliacao.valorPremioCentavos),
            lucroLiquido: formatarDecimalBrl(avaliacao.lucroLiquidoCentavos),
            rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual.toFixed(4),
            margemCasaPercentual: avaliacao.margemCasaPercentual.toFixed(4),
            entradaApostaJson: comando.entradaAposta as Prisma.InputJsonValue,
            resultadoSorteioJson: {
              ganhou: avaliacao.ganhou,
              numeroSorteado: avaliacao.numeroSorteado,
              corSorteada: avaliacao.corSorteada,
            } as Prisma.InputJsonValue,
            chaveIdempotencia: comando.chaveIdempotencia,
          },
        });

        await tx.lancamentoLedger.create({
          data: {
            usuarioId: comando.usuarioId,
            tipo: 'APOSTA_DEBITADA',
            valor: formatarDecimalBrl(-avaliacao.valorApostadoCentavos),
            saldoAnterior: formatarDecimalBrl(saldoInicialCentavos),
            saldoPosterior: formatarDecimalBrl(saldoAposDebito),
            referenciaId: rodada.id,
            chaveIdempotencia: `rodada:aposta:${rodada.id}`,
            descricao: 'Débito de aposta na Roleta Europeia',
            metadados: {
              rodadaId: rodada.id,
              tipoJogo: 'ROLETA_EUROPEIA',
            },
          },
        });

        if (avaliacao.valorPremioCentavos > 0) {
          await tx.lancamentoLedger.create({
            data: {
              usuarioId: comando.usuarioId,
              tipo: 'PREMIO_CREDITADO',
              valor: formatarDecimalBrl(avaliacao.valorPremioCentavos),
              saldoAnterior: formatarDecimalBrl(saldoAposDebito),
              saldoPosterior: formatarDecimalBrl(saldoFinalCentavos),
              referenciaId: rodada.id,
              chaveIdempotencia: `rodada:premio:${rodada.id}`,
              descricao: `Prêmio da Roleta Europeia (número ${avaliacao.numeroSorteado} - ${avaliacao.corSorteada})`,
              metadados: {
                rodadaId: rodada.id,
                numeroSorteado: avaliacao.numeroSorteado,
                corSorteada: avaliacao.corSorteada,
                multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              },
            },
          });
        }

        return {
          rodada: mapearRodadaPrisma(rodada),
          saldo: {
            saldoDisponivel: deCentavos(saldoFinalCentavos),
            saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: false,
        };
      });
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;
      const onde = {
        usuarioId,
        tipoJogo: 'ROLETA_EUROPEIA' as const,
      };

      const [registros, total] = await Promise.all([
        prisma.rodadaJogo.findMany({
          where: onde,
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: paginacao.limite,
        }),
        prisma.rodadaJogo.count({ where: onde }),
      ]);

      return {
        itens: registros.map(mapearRodadaPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
