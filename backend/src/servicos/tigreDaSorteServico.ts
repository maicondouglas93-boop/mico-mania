import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  RepositorioTigreDaSorte,
  ResultadoGiroTigre,
  RodadaTigreRegistro,
} from '../modelos/tigreDaSorteModelo';
import { paraCentavos } from '../utilitarios/moeda';
import {
  APOSTA_MAXIMA_TIGRE_CENTAVOS,
  APOSTA_MINIMA_TIGRE_CENTAVOS,
  avaliarGiroTigreDaSorte,
  GradeTigre,
  obterRegrasTigreDaSorte,
  OpcoesMatematicaDinamica,
  sortearGradeTigreDaSorte,
} from '../utilitarios/tigreDaSorte';

export interface DependenciasTigreDaSorteServico {
  repositorioTigreDaSorte: RepositorioTigreDaSorte;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearGrade?: () => GradeTigre;
}

export interface EntradaGiroTigre {
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface TigreDaSorteServico {
  obterRegras(): Promise<ReturnType<typeof obterRegrasTigreDaSorte>>;
  girar(
    usuarioId: string,
    entrada: EntradaGiroTigre,
  ): Promise<ResultadoGiroTigre>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaTigreRegistro>>;
}

/**
 * Cria o serviço do Tigre da Sorte 3x3 com sorteio criptográfico e bônus Tela Cheia 10x.
 */
export function criarTigreDaSorteServico(
  dependencias: DependenciasTigreDaSorteServico,
): TigreDaSorteServico {
  const {
    repositorioTigreDaSorte,
    repositorioAuditoria,
    sortearGrade = sortearGradeTigreDaSorte,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'TIGRE_DA_SORTE',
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
      return obterRegrasTigreDaSorte(opcoes);
    },

    async girar(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_TIGRE_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_TIGRE_CENTAVOS;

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
        entrada.chaveIdempotencia?.trim() || `tigre:${randomUUID()}`;

      return repositorioTigreDaSorte.executarGiro({
        usuarioId,
        valorApostadoCentavos,
        entradaAposta: { valorApostado: entrada.valorApostado },
        chaveIdempotencia,
        avaliarGiro: () =>
          avaliarGiroTigreDaSorte(entrada.valorApostado, sortearGrade(), opcoes),
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioTigreDaSorte.listarHistoricoUsuario(
        usuarioId,
        paginacao,
      );
    },
  };
}
