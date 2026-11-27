import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  EntradaApostaRoleta,
  RepositorioRoleta,
  ResultadoRodadaRoleta,
  RodadaRoletaRegistro,
} from '../modelos/roletaModelo';
import { paraCentavos } from '../utilitarios/moeda';
import {
  APOSTA_MAXIMA_ROLETA_CENTAVOS,
  APOSTA_MINIMA_ROLETA_CENTAVOS,
  avaliarApostaRoleta,
  obterRegrasRoletaEuropeia,
  OpcoesMatematicaDinamica,
  sortearNumeroRoletaEuropeia,
} from '../utilitarios/roletaEuropeia';

export interface DependenciasRoletaEuropeiaServico {
  repositorioRoleta: RepositorioRoleta;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearNumero?: () => number;
}

export interface RoletaEuropeiaServico {
  obterRegras(): Promise<ReturnType<typeof obterRegrasRoletaEuropeia>>;
  apostar(
    usuarioId: string,
    entrada: EntradaApostaRoleta,
  ): Promise<ResultadoRodadaRoleta>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaRoletaRegistro>>;
}

/**
 * Cria o serviço da Roleta Europeia com sorteio criptográfico no servidor e registro atômico.
 */
export function criarRoletaEuropeiaServico(
  dependencias: DependenciasRoletaEuropeiaServico,
): RoletaEuropeiaServico {
  const {
    repositorioRoleta,
    repositorioAuditoria,
    sortearNumero = sortearNumeroRoletaEuropeia,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'ROLETA_EUROPEIA',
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
      return obterRegrasRoletaEuropeia(opcoes);
    },

    async apostar(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_ROLETA_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_ROLETA_CENTAVOS;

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

      const entradaNormalizada: Record<string, unknown> = {
        tipoAposta: entrada.tipoAposta,
        valorApostado: entrada.valorApostado,
        ...(entrada.numero !== undefined ? { numero: entrada.numero } : {}),
        ...(entrada.duzia !== undefined ? { duzia: entrada.duzia } : {}),
        ...(entrada.coluna !== undefined ? { coluna: entrada.coluna } : {}),
      };

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `roleta:${randomUUID()}`;

      return repositorioRoleta.executarRodada({
        usuarioId,
        valorApostadoCentavos,
        entradaAposta: entradaNormalizada,
        chaveIdempotencia,
        avaliarRodada: () =>
          avaliarApostaRoleta(entrada, sortearNumero(), opcoes),
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioRoleta.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
