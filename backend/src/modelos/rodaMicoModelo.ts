import {
  PrismaClient,
  RodadaJogo as RodadaJogoPrisma,
} from '@prisma/client';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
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
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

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
    executarRodada(comando) {
      return executarRodadaInstantaneaAtomicaPrisma<RodadaRodaRegistro>(
        prisma,
        {
          usuarioId: comando.usuarioId,
          tipoJogo: 'RODA_MICO',
          valorApostadoCentavos: comando.valorApostadoCentavos,
          chaveIdempotencia: comando.chaveIdempotencia,
          codigoConflitoIdempotencia: 'CONFLITO_IDEMPOTENCIA',
          mensagemConflitoIdempotencia:
            'Chave de idempotência já utilizada por outra operação.',
          verificarTipoJogoNaIdempotencia: true,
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
                segmentos: avaliacao.segmentos,
                risco: avaliacao.risco,
                indiceSegmento: avaliacao.indiceSegmento,
                corSegmento: avaliacao.corSegmento,
              },
              descricaoAposta: `Débito de aposta na Roda do Mico (${avaliacao.segmentos} fatias, ${avaliacao.risco})`,
              metadadosApostaExtras: { tipoJogo: 'RODA_MICO' },
              descricaoPremio: `Prêmio da Roda do Mico (${avaliacao.multiplicadorAplicado.toFixed(2)}x na fatia ${avaliacao.indiceSegmento + 1})`,
              metadadosPremioExtras: {
                indiceSegmento: avaliacao.indiceSegmento,
                multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              },
            };
          },
          mapearExistente: mapearRodadaRodaPrisma,
          construirNova({ id, criadoEmIso, avaliacao }) {
            const resultado = avaliacao.resultadoSorteioJson as {
              ganhou: boolean;
              segmentos: SegmentosRoda;
              risco: RiscoRoda;
              indiceSegmento: number;
              corSegmento: CorSegmentoRoda;
            };
            return {
              id,
              usuarioId: comando.usuarioId,
              tipoJogo: 'RODA_MICO',
              segmentos: resultado.segmentos,
              risco: resultado.risco,
              indiceSegmento: resultado.indiceSegmento,
              corSegmento: resultado.corSegmento,
              multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
              valorPremio: deCentavos(avaliacao.valorPremioCentavos),
              lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
              ganhou: resultado.ganhou,
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
              margemCasaPercentual: avaliacao.margemCasaPercentual,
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
