import { PrismaClient, RodadaJogo as RodadaPrisma } from '@prisma/client';
import type { ResultadoAvaliacaoDadoJusto } from '../utilitarios/dadoJusto';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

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
    executarRodada(comando) {
      return executarRodadaInstantaneaAtomicaPrisma<RodadaDadoJustoRegistro>(
        prisma,
        {
          usuarioId: comando.usuarioId,
          tipoJogo: 'DADO_JUSTO',
          valorApostadoCentavos: comando.valorApostadoCentavos,
          chaveIdempotencia: comando.chaveIdempotencia,
          mensagemSaldoInsuficiente:
            'Saldo disponível insuficiente para realizar esta aposta.',
          avaliar() {
            const avaliacao = comando.avaliarRodada();
            return {
              valorApostadoCentavos: avaliacao.valorApostadoCentavos,
              multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              valorPremioCentavos: avaliacao.valorPremioCentavos,
              lucroLiquidoCentavos: avaliacao.lucroLiquidoCentavos,
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
              margemCasaPercentual: avaliacao.margemCasaPercentual,
              entradaApostaJson: comando.entradaAposta,
              resultadoSorteioJson: {
                ganhou: avaliacao.ganhou,
                numeroSorteado: avaliacao.numeroSorteado,
                direcao: avaliacao.direcao,
                alvo: avaliacao.alvo,
                probabilidadeVitoria: avaliacao.probabilidadeVitoria,
              },
              descricaoAposta: 'Débito de aposta no Dado Justo',
              metadadosApostaExtras: { tipoJogo: 'DADO_JUSTO' },
              descricaoPremio: `Prêmio do Dado Justo (sorteio ${avaliacao.numeroSorteado.toFixed(2)})`,
              metadadosPremioExtras: {
                numeroSorteado: avaliacao.numeroSorteado,
                multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              },
            };
          },
          mapearExistente: mapearRodadaDadoPrisma,
          construirNova({ id, criadoEmIso, avaliacao }) {
            return {
              id,
              usuarioId: comando.usuarioId,
              tipoJogo: 'DADO_JUSTO',
              valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
              multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              valorPremio: deCentavos(avaliacao.valorPremioCentavos),
              lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
              margemCasaPercentual: avaliacao.margemCasaPercentual,
              entradaAposta: avaliacao.entradaApostaJson,
              resultadoSorteio: avaliacao.resultadoSorteioJson,
              chaveIdempotencia: comando.chaveIdempotencia,
              criadoEm: criadoEmIso,
            };
          },
        },
      );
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
