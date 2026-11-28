import {
  Prisma,
  PrismaClient,
  RodadaJogo as RodadaJogoPrisma,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  LinhasPlinko,
  PassoPlinko,
  ResultadoAvaliacaoPlinko,
  RiscoPlinko,
} from '../utilitarios/plinko';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import {
  PaginacaoEntrada,
  ResultadoPaginado,
  ResumoSaldo,
} from './carteiraModelo';

export interface EntradaApostaPlinko {
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface RodadaPlinkoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'PLINKO';
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
  caminho: PassoPlinko[];
  indiceSlot: number;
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

export interface ResultadoRodadaPlinko {
  rodada: RodadaPlinkoRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface ComandoExecutarRodadaPlinko {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: {
    linhas: LinhasPlinko;
    risco: RiscoPlinko;
    valorApostado: number;
  };
  chaveIdempotencia: string;
  avaliarRodada: () => ResultadoAvaliacaoPlinko;
}

export interface RepositorioPlinko {
  executarRodada(
    comando: ComandoExecutarRodadaPlinko,
  ): Promise<ResultadoRodadaPlinko>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaPlinkoRegistro>>;
}

interface EntradaJsonPlinko {
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
}

interface ResultadoJsonPlinko {
  ganhou: boolean;
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
  caminho: PassoPlinko[];
  indiceSlot: number;
}

export function mapearRodadaPlinkoPrisma(
  registro: RodadaJogoPrisma,
): RodadaPlinkoRegistro {
  const entrada = registro.entradaApostaJson as unknown as EntradaJsonPlinko;
  const resultado =
    registro.resultadoSorteioJson as unknown as ResultadoJsonPlinko;

  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'PLINKO',
    linhas: resultado.linhas ?? entrada.linhas,
    risco: resultado.risco ?? entrada.risco,
    caminho: resultado.caminho ?? [],
    indiceSlot: resultado.indiceSlot,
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
 * Cria o repositório Prisma do Plinko Mico com execução atômica de saldo e ledger.
 */
export function criarRepositorioPlinkoPrisma(
  prisma: PrismaClient,
): RepositorioPlinko {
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
              rodadaExistente.tipoJogo !== 'PLINKO'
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
              rodada: mapearRodadaPlinkoPrisma(rodadaExistente),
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
              tipoJogo: 'PLINKO',
              valorApostado: formatarDecimalBrl(avaliacao.valorApostadoCentavos),
              multiplicadorAplicado: avaliacao.multiplicadorAplicado.toFixed(4),
              valorPremio: formatarDecimalBrl(avaliacao.valorPremioCentavos),
              lucroLiquido: formatarDecimalBrl(avaliacao.lucroLiquidoCentavos),
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual.toFixed(4),
              margemCasaPercentual: avaliacao.margemCasaPercentual.toFixed(4),
              entradaApostaJson: comando.entradaAposta as Prisma.InputJsonValue,
              resultadoSorteioJson: {
                ganhou: avaliacao.ganhou,
                linhas: avaliacao.linhas,
                risco: avaliacao.risco,
                caminho: avaliacao.caminho,
                indiceSlot: avaliacao.indiceSlot,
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
              descricao: `Débito de aposta no Plinko Mico (${avaliacao.linhas} linhas, ${avaliacao.risco})`,
              metadados: {
                rodadaId: rodada.id,
                tipoJogo: 'PLINKO',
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
                descricao: `Prêmio do Plinko Mico (${avaliacao.multiplicadorAplicado.toFixed(2)}x no slot ${avaliacao.indiceSlot + 1})`,
                metadados: {
                  rodadaId: rodada.id,
                  indiceSlot: avaliacao.indiceSlot,
                  multiplicadorAplicado: avaliacao.multiplicadorAplicado,
                },
              },
            });
          }

          return {
            rodada: mapearRodadaPlinkoPrisma(rodada),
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
        tipoJogo: 'PLINKO' as const,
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
        itens: registros.map(mapearRodadaPlinkoPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
