import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  EntradaApostaDadoJusto,
  RepositorioDadoJusto,
  ResultadoRodadaDado,
  RodadaDadoJustoRegistro,
} from '../modelos/dadoJustoModelo';
import {
  ALVO_MAXIMO_DADO,
  ALVO_MINIMO_DADO,
  APOSTA_MAXIMA_DADO_CENTAVOS,
  APOSTA_MINIMA_DADO_CENTAVOS,
  avaliarApostaDadoJusto,
  obterRegrasDadoJusto,
  OpcoesMatematicaDinamica,
  sortearNumeroDadoJusto,
} from '../utilitarios/dadoJusto';
import { paraCentavos } from '../utilitarios/moeda';

export interface DependenciasDadoJustoServico {
  repositorioDadoJusto: RepositorioDadoJusto;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearNumero?: () => number;
}

export interface DadoJustoServico {
  obterRegras(): Promise<ReturnType<typeof obterRegrasDadoJusto>>;
  apostar(
    usuarioId: string,
    entrada: EntradaApostaDadoJusto,
  ): Promise<ResultadoRodadaDado>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaDadoJustoRegistro>>;
}

/**
 * Cria o serviço do Dado Justo com sorteio criptográfico no servidor e registro atômico.
 */
export function criarDadoJustoServico(
  dependencias: DependenciasDadoJustoServico,
): DadoJustoServico {
  const {
    repositorioDadoJusto,
    repositorioAuditoria,
    sortearNumero = sortearNumeroDadoJusto,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'DADO_JUSTO',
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
      return obterRegrasDadoJusto(opcoes);
    },

    async apostar(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_DADO_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_DADO_CENTAVOS;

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

      if (
        !Number.isInteger(entrada.alvo) ||
        entrada.alvo < ALVO_MINIMO_DADO ||
        entrada.alvo > ALVO_MAXIMO_DADO
      ) {
        throw new ErroAplicacao(
          `O alvo deve ser um inteiro entre ${ALVO_MINIMO_DADO} e ${ALVO_MAXIMO_DADO}.`,
          400,
          'APOSTA_INVALIDA',
        );
      }

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `dado-justo:${randomUUID()}`;

      return repositorioDadoJusto.executarRodada({
        usuarioId,
        valorApostadoCentavos,
        entradaAposta: {
          direcao: entrada.direcao,
          alvo: entrada.alvo,
          valorApostado: entrada.valorApostado,
        },
        chaveIdempotencia,
        avaliarRodada: () =>
          avaliarApostaDadoJusto(entrada, sortearNumero(), opcoes),
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioDadoJusto.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
