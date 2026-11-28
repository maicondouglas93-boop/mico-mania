import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  EntradaApostaRoda,
  RepositorioRoda,
  ResultadoRodadaRoda,
  RodadaRodaRegistro,
} from '../modelos/rodaMicoModelo';
import { paraCentavos } from '../utilitarios/moeda';
import {
  APOSTA_MAXIMA_RODA_CENTAVOS,
  APOSTA_MINIMA_RODA_CENTAVOS,
  avaliarApostaRoda,
  obterRegrasRoda,
  OpcoesMatematicaRoda,
  SegmentosRoda,
  sortearSegmentoRoda,
  validarRiscoRoda,
  validarSegmentosRoda,
} from '../utilitarios/rodaMico';

export interface DependenciasRodaMicoServico {
  repositorioRoda: RepositorioRoda;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearSegmento?: (segmentos: SegmentosRoda) => number;
}

export interface RodaMicoServico {
  obterRegras(): Promise<ReturnType<typeof obterRegrasRoda>>;
  apostar(
    usuarioId: string,
    entrada: EntradaApostaRoda,
  ): Promise<ResultadoRodadaRoda>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaRodaRegistro>>;
}

/**
 * Cria o serviço da Roda do Mico com sorteio criptográfico no servidor e ledger atômico.
 */
export function criarRodaMicoServico(
  dependencias: DependenciasRodaMicoServico,
): RodaMicoServico {
  const {
    repositorioRoda,
    repositorioAuditoria,
    sortearSegmento = sortearSegmentoRoda,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaRoda> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'RODA_MICO',
      apenasAtivas: true,
    });
    const config = ativas[0];
    if (!config) return {};
    return {
      rtpAlvoPercentual: config.rtpTeoricoPercentual,
      apostaMinimaCentavos: paraCentavos(config.apostaMinima),
      apostaMaximaCentavos: paraCentavos(config.apostaMaxima),
      nomeExibicao: config.nomeExibicao,
      descricaoRegras: config.descricaoRegras,
    };
  }

  return {
    async obterRegras() {
      const opcoes = await obterOpcoesConfigAtiva();
      return obterRegrasRoda(opcoes);
    },

    async apostar(usuarioId, entrada) {
      const segmentos = validarSegmentosRoda(entrada.segmentos);
      const risco = validarRiscoRoda(entrada.risco);
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_RODA_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_RODA_CENTAVOS;

      if (
        valorApostadoCentavos < apostaMinimaCentavos ||
        valorApostadoCentavos > apostaMaximaCentavos
      ) {
        throw new ErroAplicacao(
          `O valor da aposta deve estar entre R$ ${(apostaMinimaCentavos / 100).toFixed(2)} e R$ ${(apostaMaximaCentavos / 100).toFixed(2)}.`,
          400,
          'APOSTA_FORA_DO_LIMITE',
        );
      }

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `roda:${randomUUID()}`;

      return repositorioRoda.executarRodada({
        usuarioId,
        valorApostadoCentavos,
        entradaAposta: {
          segmentos,
          risco,
          valorApostado: entrada.valorApostado,
        },
        chaveIdempotencia,
        avaliarRodada: () =>
          avaliarApostaRoda(
            {
              segmentos,
              risco,
              valorApostado: entrada.valorApostado,
            },
            sortearSegmento(segmentos),
            opcoes,
          ),
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioRoda.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
