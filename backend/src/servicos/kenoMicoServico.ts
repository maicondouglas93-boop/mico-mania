import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  EntradaApostaKeno,
  RepositorioKeno,
  ResultadoRodadaKeno,
  RodadaKenoRegistro,
} from '../modelos/kenoMicoModelo';
import {
  APOSTA_MAXIMA_KENO_CENTAVOS,
  APOSTA_MINIMA_KENO_CENTAVOS,
  avaliarApostaKeno,
  obterRegrasKeno,
  OpcoesMatematicaKeno,
  sortearNumerosKeno,
  validarNumerosEscolhidosKeno,
  validarRiscoKeno,
} from '../utilitarios/kenoMico';
import { paraCentavos } from '../utilitarios/moeda';

export interface DependenciasKenoMicoServico {
  repositorioKeno: RepositorioKeno;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearNumeros?: () => number[];
}

export interface KenoMicoServico {
  obterRegras(): Promise<ReturnType<typeof obterRegrasKeno>>;
  apostar(
    usuarioId: string,
    entrada: EntradaApostaKeno,
  ): Promise<ResultadoRodadaKeno>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaKenoRegistro>>;
}

/**
 * Cria o serviço do Keno do Mico com sorteio criptográfico no servidor e ledger atômico.
 */
export function criarKenoMicoServico(
  dependencias: DependenciasKenoMicoServico,
): KenoMicoServico {
  const {
    repositorioKeno,
    repositorioAuditoria,
    sortearNumeros = sortearNumerosKeno,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaKeno> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'KENO_MICO',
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
      return obterRegrasKeno(opcoes);
    },

    async apostar(usuarioId, entrada) {
      const numerosEscolhidos = validarNumerosEscolhidosKeno(
        entrada.numerosEscolhidos,
      );
      const risco = validarRiscoKeno(entrada.risco);
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_KENO_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_KENO_CENTAVOS;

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
        entrada.chaveIdempotencia?.trim() || `keno:${randomUUID()}`;

      return repositorioKeno.executarRodada({
        usuarioId,
        valorApostadoCentavos,
        entradaAposta: {
          numerosEscolhidos,
          risco,
          valorApostado: entrada.valorApostado,
        },
        chaveIdempotencia,
        avaliarRodada: () =>
          avaliarApostaKeno(
            {
              numerosEscolhidos,
              risco,
              valorApostado: entrada.valorApostado,
            },
            sortearNumeros(),
            opcoes,
          ),
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioKeno.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
