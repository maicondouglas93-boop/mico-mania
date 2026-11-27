import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import {
  RepositorioCacaNiquel,
  ResultadoGiroCacaNiquel,
  RodadaCacaNiquelRegistro,
} from '../modelos/cacaNiquelModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  APOSTA_MAXIMA_CACA_NIQUEL_CENTAVOS,
  APOSTA_MINIMA_CACA_NIQUEL_CENTAVOS,
  avaliarGiroCacaNiquel,
  obterRegrasCacaNiquel,
  OpcoesMatematicaDinamica,
  SimboloCacaNiquel,
  sortearRolosCacaNiquel,
} from '../utilitarios/cacaNiquel';
import { paraCentavos } from '../utilitarios/moeda';

export interface DependenciasCacaNiquelServico {
  repositorioCacaNiquel: RepositorioCacaNiquel;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearRolos?: () => [SimboloCacaNiquel, SimboloCacaNiquel, SimboloCacaNiquel];
}

export interface EntradaGiroCacaNiquel {
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface CacaNiquelServico {
  obterRegras(): Promise<ReturnType<typeof obterRegrasCacaNiquel>>;
  girar(
    usuarioId: string,
    entrada: EntradaGiroCacaNiquel,
  ): Promise<ResultadoGiroCacaNiquel>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaCacaNiquelRegistro>>;
}

/**
 * Cria o serviço do Caça-Níquel Mico Mania 777 com sorteio criptográfico no servidor.
 */
export function criarCacaNiquelServico(
  dependencias: DependenciasCacaNiquelServico,
): CacaNiquelServico {
  const {
    repositorioCacaNiquel,
    repositorioAuditoria,
    sortearRolos = sortearRolosCacaNiquel,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'CACA_NIQUEL',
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
      return obterRegrasCacaNiquel(opcoes);
    },

    async girar(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_CACA_NIQUEL_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_CACA_NIQUEL_CENTAVOS;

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
        entrada.chaveIdempotencia?.trim() || `caca-niquel:${randomUUID()}`;

      return repositorioCacaNiquel.executarGiro({
        usuarioId,
        valorApostadoCentavos,
        entradaAposta: { valorApostado: entrada.valorApostado },
        chaveIdempotencia,
        avaliarGiro: () =>
          avaliarGiroCacaNiquel(entrada.valorApostado, sortearRolos(), opcoes),
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioCacaNiquel.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
