import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  FiltroHistoricoMicoOlimpo,
  RepositorioMicoOlimpo,
  ResultadoGiroMicoOlimpo,
  RodadaMicoOlimpoRegistro,
  SessaoBonusMicoOlimpoPublica,
} from '../modelos/micoOlimpoModelo';
import { paraCentavos } from '../utilitarios/moeda';
import type { OpcoesMatematicaDinamica } from '../utilitarios/tigreDaSorte';
import {
  APOSTA_MAXIMA_OLIMPO_CENTAVOS,
  APOSTA_MINIMA_OLIMPO_CENTAVOS,
  executarGiroMicoOlimpo,
  ModoGiroMicoOlimpo,
  obterRegrasMicoOlimpo,
  RegrasMicoOlimpo,
  ResultadoGiroMotorOlimpo,
  RTP_PADRAO_OLIMPO_PERCENTUAL,
} from '../utilitarios/micoOlimpo';

export type AvaliadorGiroOlimpoFn = (entrada: {
  modo: ModoGiroMicoOlimpo;
  valorApostaBaseCentavos: number;
  multiplicadorBonusAtual?: number;
  rtpAlvoPercentual?: number;
}) => ResultadoGiroMotorOlimpo;

export interface DependenciasMicoOlimpoServico {
  repositorioMicoOlimpo: RepositorioMicoOlimpo;
  repositorioAuditoria?: RepositorioAuditoria;
  avaliarGiro?: AvaliadorGiroOlimpoFn;
}

export interface EntradaGirarMicoOlimpo {
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface EntradaGirarBonusMicoOlimpo {
  sessaoBonusId?: string;
  chaveIdempotencia?: string;
}

export interface MicoOlimpoServico {
  obterRegras(): Promise<RegrasMicoOlimpo>;
  obterEstado(usuarioId: string): Promise<{
    sessaoBonusAtiva: SessaoBonusMicoOlimpoPublica | null;
  }>;
  girar(
    usuarioId: string,
    entrada: EntradaGirarMicoOlimpo,
  ): Promise<ResultadoGiroMicoOlimpo>;
  girarBonus(
    usuarioId: string,
    entrada: EntradaGirarBonusMicoOlimpo,
  ): Promise<ResultadoGiroMicoOlimpo>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
    filtro?: FiltroHistoricoMicoOlimpo,
  ): Promise<ResultadoPaginado<RodadaMicoOlimpoRegistro>>;
}

/**
 * Cria o serviço do slot 6x5 Mico Olimpo com cascatas, multiplicadores,
 * Rodadas Grátis persistidas, idempotência e configuração dinâmica via Admin.
 */
export function criarMicoOlimpoServico(
  dependencias: DependenciasMicoOlimpoServico,
): MicoOlimpoServico {
  const {
    repositorioMicoOlimpo,
    repositorioAuditoria,
    avaliarGiro = executarGiroMicoOlimpo,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'MICO_OLIMPO',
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
      return obterRegrasMicoOlimpo(opcoes);
    },

    async obterEstado(usuarioId) {
      const sessaoBonusAtiva =
        await repositorioMicoOlimpo.obterBonusAtivo(usuarioId);
      return { sessaoBonusAtiva };
    },

    async girar(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_OLIMPO_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_OLIMPO_CENTAVOS;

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

      const rtpAlvoPercentual =
        opcoes.rtpAlvoPercentual ?? RTP_PADRAO_OLIMPO_PERCENTUAL;
      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `mico-olimpo:${randomUUID()}`;

      return repositorioMicoOlimpo.executarGiroBase({
        usuarioId,
        valorApostadoCentavos,
        chaveIdempotencia,
        avaliarGiro: () =>
          avaliarGiro({
            modo: 'BASE',
            valorApostaBaseCentavos: valorApostadoCentavos,
            multiplicadorBonusAtual: 0,
            rtpAlvoPercentual,
          }),
      });
    },

    async girarBonus(usuarioId, entrada) {
      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() ||
        `mico-olimpo-bonus:${randomUUID()}`;

      return repositorioMicoOlimpo.executarGiroBonus({
        usuarioId,
        sessaoBonusId: entrada.sessaoBonusId,
        chaveIdempotencia,
        avaliarGiro: ({
          valorApostaBaseCentavos,
          multiplicadorBonusAtual,
          rtpTeoricoPercentual,
        }) =>
          avaliarGiro({
            modo: 'BONUS',
            valorApostaBaseCentavos,
            multiplicadorBonusAtual,
            rtpAlvoPercentual: rtpTeoricoPercentual,
          }),
      });
    },

    listarHistorico(usuarioId, paginacao, filtro) {
      return repositorioMicoOlimpo.listarHistoricoUsuario(
        usuarioId,
        paginacao,
        filtro,
      );
    },
  };
}
