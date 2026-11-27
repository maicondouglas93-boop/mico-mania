import { Prisma, PrismaClient, RodadaJogo as RodadaPrisma } from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import type { ResultadoAvaliacaoDadoJusto } from '../utilitarios/dadoJusto';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';

export type DirecaoDado = 'ABAIXO' | 'ACIMA';

export interface EntradaApostaDadoJusto {
  direcao: DirecaoDado;
  alvo: number;
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface RodadaDadoJustoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'DADO_JUSTO';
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

export interface ComandoExecutarRodadaDado {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: Record<string, unknown>;
  chaveIdempotencia: string;
  avaliarRodada: () => ResultadoAvaliacaoDadoJusto;
}

export interface ResultadoRodadaDado {
  rodada: RodadaDadoJustoRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface RepositorioDadoJusto {
  executarRodada(
    comando: ComandoExecutarRodadaDado,
  ): Promise<ResultadoRodadaDado>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaDadoJustoRegistro>>;
}

function mapearRodadaDadoPrisma(registro: RodadaPrisma): RodadaDadoJustoRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'DADO_JUSTO',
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
 * Implementação transacional do repositório de rodadas do Dado Justo em Prisma v6.
 */
export function criarRepositorioDadoJustoPrisma(
  prisma: PrismaClient,
): RepositorioDadoJusto {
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
            rodada: mapearRodadaDadoPrisma(rodadaExistente),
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
            tipoJogo: 'DADO_JUSTO',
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
              direcao: avaliacao.direcao,
              alvo: avaliacao.alvo,
              probabilidadeVitoria: avaliacao.probabilidadeVitoria,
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
            descricao: 'Débito de aposta no Dado Justo',
            metadados: {
              rodadaId: rodada.id,
              tipoJogo: 'DADO_JUSTO',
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
              descricao: `Prêmio do Dado Justo (sorteio ${avaliacao.numeroSorteado.toFixed(2)})`,
              metadados: {
                rodadaId: rodada.id,
                numeroSorteado: avaliacao.numeroSorteado,
                multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              },
            },
          });
        }

        return {
          rodada: mapearRodadaDadoPrisma(rodada),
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
        tipoJogo: 'DADO_JUSTO' as const,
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
        itens: registros.map(mapearRodadaDadoPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
