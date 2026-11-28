import {
  Prisma,
  PrismaClient,
  RodadaJogo as RodadaJogoPrisma,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import {
  CorSegmentoRoda,
  ResultadoAvaliacaoRoda,
  RiscoRoda,
  SegmentosRoda,
} from '../utilitarios/rodaMico';
import {
  PaginacaoEntrada,
  ResultadoPaginado,
  ResumoSaldo,
} from './carteiraModelo';

export interface EntradaApostaRoda {
  segmentos: SegmentosRoda;
  risco: RiscoRoda;
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface RodadaRodaRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'RODA_MICO';
  segmentos: SegmentosRoda;
  risco: RiscoRoda;
  indiceSegmento: number;
  corSegmento: CorSegmentoRoda;
  multiplicadorAplicado: number;
  valorApostado: number;
  valorPremio: number;
  lucroLiquido: number;
  ganhou: boolean;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoRodadaRoda {
  rodada: RodadaRodaRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface ComandoExecutarRodadaRoda {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: {
    segmentos: SegmentosRoda;
    risco: RiscoRoda;
    valorApostado: number;
  };
  chaveIdempotencia: string;
  avaliarRodada: () => ResultadoAvaliacaoRoda;
}

export interface RepositorioRoda {
  executarRodada(
    comando: ComandoExecutarRodadaRoda,
  ): Promise<ResultadoRodadaRoda>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaRodaRegistro>>;
}

interface EntradaJsonRoda {
  segmentos: SegmentosRoda;
  risco: RiscoRoda;
}

interface ResultadoJsonRoda {
  ganhou: boolean;
  segmentos: SegmentosRoda;
  risco: RiscoRoda;
  indiceSegmento: number;
  corSegmento: CorSegmentoRoda;
}

export function mapearRodadaRodaPrisma(
  registro: RodadaJogoPrisma,
): RodadaRodaRegistro {
  const entrada = registro.entradaApostaJson as unknown as EntradaJsonRoda;
  const resultado =
    registro.resultadoSorteioJson as unknown as ResultadoJsonRoda;

  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'RODA_MICO',
    segmentos: resultado.segmentos ?? entrada.segmentos,
    risco: resultado.risco ?? entrada.risco,
    indiceSegmento: resultado.indiceSegmento,
    corSegmento: resultado.corSegmento ?? 'CINZA',
    multiplicadorAplicado: Number(registro.multiplicadorAplicado.toString()),
    valorApostado: deCentavos(paraCentavos(registro.valorApostado)),
    valorPremio: deCentavos(paraCentavos(registro.valorPremio)),
    lucroLiquido: deCentavos(paraCentavos(registro.lucroLiquido)),
    ganhou: Boolean(resultado.ganhou),
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    chaveIdempotencia: registro.chaveIdempotencia,
    criadoEm: registro.criadoEm.toISOString(),
  };
}

/**
 * Cria o repositório Prisma da Roda do Mico com execução atômica de saldo e ledger.
 */
export function criarRepositorioRodaPrisma(
  prisma: PrismaClient,
): RepositorioRoda {
  return {
    async executarRodada(comando) {
      return prisma.$transaction(
        async (tx) => {
          const rodadaExistente = await tx.rodadaJogo.findUnique({
            where: { chaveIdempotencia: comando.chaveIdempotencia },
          });

          if (rodadaExistente) {
            if (
              rodadaExistente.usuarioId !== comando.usuarioId ||
              rodadaExistente.tipoJogo !== 'RODA_MICO'
            ) {
              throw new ErroAplicacao(
                'Chave de idempotência já utilizada por outra operação.',
                409,
                'CONFLITO_IDEMPOTENCIA',
              );
            }

            const usuarioExistente = await tx.usuario.findUnique({
              where: { id: comando.usuarioId },
            });

            if (!usuarioExistente) {
              throw new ErroAplicacao(
                'Usuário não encontrado.',
                404,
                'USUARIO_NAO_ENCONTRADO',
              );
            }

            return {
              rodada: mapearRodadaRodaPrisma(rodadaExistente),
              saldo: {
                saldoDisponivel: deCentavos(
                  paraCentavos(usuarioExistente.saldoDisponivel),
                ),
                saldoBloqueado: deCentavos(
                  paraCentavos(usuarioExistente.saldoBloqueado),
                ),
                moeda: 'BRL',
              },
              idempotente: true,
            };
          }

          const usuario = await tx.usuario.findUnique({
            where: { id: comando.usuarioId },
          });

          if (!usuario) {
            throw new ErroAplicacao(
              'Usuário não encontrado.',
              404,
              'USUARIO_NAO_ENCONTRADO',
            );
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
          const saldoAposDebito =
            saldoInicialCentavos - comando.valorApostadoCentavos;
          const saldoFinalCentavos =
            saldoAposDebito + avaliacao.valorPremioCentavos;

          await tx.usuario.update({
            where: { id: comando.usuarioId },
            data: {
              saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
            },
          });

          const rodada = await tx.rodadaJogo.create({
            data: {
              usuarioId: comando.usuarioId,
              tipoJogo: 'RODA_MICO',
              valorApostado: formatarDecimalBrl(avaliacao.valorApostadoCentavos),
              multiplicadorAplicado: avaliacao.multiplicadorAplicado.toFixed(4),
              valorPremio: formatarDecimalBrl(avaliacao.valorPremioCentavos),
              lucroLiquido: formatarDecimalBrl(avaliacao.lucroLiquidoCentavos),
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual.toFixed(4),
              margemCasaPercentual: avaliacao.margemCasaPercentual.toFixed(4),
              entradaApostaJson: comando.entradaAposta as Prisma.InputJsonValue,
              resultadoSorteioJson: {
                ganhou: avaliacao.ganhou,
                segmentos: avaliacao.segmentos,
                risco: avaliacao.risco,
                indiceSegmento: avaliacao.indiceSegmento,
                corSegmento: avaliacao.corSegmento,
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
              descricao: `Débito de aposta na Roda do Mico (${avaliacao.segmentos} fatias, ${avaliacao.risco})`,
              metadados: {
                rodadaId: rodada.id,
                tipoJogo: 'RODA_MICO',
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
                descricao: `Prêmio da Roda do Mico (${avaliacao.multiplicadorAplicado.toFixed(2)}x na fatia ${avaliacao.indiceSegmento + 1})`,
                metadados: {
                  rodadaId: rodada.id,
                  indiceSegmento: avaliacao.indiceSegmento,
                  multiplicadorAplicado: avaliacao.multiplicadorAplicado,
                },
              },
            });
          }

          return {
            rodada: mapearRodadaRodaPrisma(rodada),
            saldo: {
              saldoDisponivel: deCentavos(saldoFinalCentavos),
              saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
              moeda: 'BRL',
            },
            idempotente: false,
          };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;
      const onde = {
        usuarioId,
        tipoJogo: 'RODA_MICO' as const,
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
        itens: registros.map(mapearRodadaRodaPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
