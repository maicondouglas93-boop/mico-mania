import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  PartidaPenaltiPublica,
  RepositorioPenalti,
  ResultadoAcaoPenalti,
  RodadaPenaltiRegistro,
} from '../modelos/penaltiMicoModelo';
import { calcularMargemTeoricaCasa } from '../utilitarios/calculos';
import { paraCentavos } from '../utilitarios/moeda';
import type { OpcoesMatematicaDinamica } from '../utilitarios/tigreDaSorte';
import {
  APOSTA_MAXIMA_PENALTI_CENTAVOS,
  APOSTA_MINIMA_PENALTI_CENTAVOS,
  DificuldadePenaltiSistema,
  gerarCompromissoPenalti,
  obterRegrasPenalti,
  RegrasPenaltiMico,
  RTP_PADRAO_PENALTI_PERCENTUAL,
  sortearDefesasPenalti,
  validarDificuldadePenalti,
} from '../utilitarios/penaltiMico';

export interface DependenciasPenaltiMicoServico {
  repositorioPenalti: RepositorioPenalti;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearDefesas?: (dificuldade: DificuldadePenaltiSistema) => number[][];
}

export interface EntradaIniciarPenalti {
  valorApostado: number;
  dificuldade: DificuldadePenaltiSistema;
  chaveIdempotencia?: string;
}

export interface EntradaChutarPenalti {
  partidaId?: string;
  alvo: number;
}

export interface EntradaCashoutPenalti {
  partidaId?: string;
}

export interface PenaltiMicoServico {
  obterRegras(): Promise<RegrasPenaltiMico>;
  obterPartidaAtiva(
    usuarioId: string,
  ): Promise<{ partida: PartidaPenaltiPublica | null }>;
  iniciarPartida(
    usuarioId: string,
    entrada: EntradaIniciarPenalti,
  ): Promise<ResultadoAcaoPenalti>;
  chutar(
    usuarioId: string,
    entrada: EntradaChutarPenalti,
  ): Promise<ResultadoAcaoPenalti>;
  sacar(
    usuarioId: string,
    entrada: EntradaCashoutPenalti,
  ): Promise<ResultadoAcaoPenalti>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaPenaltiRegistro>>;
}

/**
 * Cria o serviço do Pênalti do Mico com 5 cobranças progressivas,
 * 3 níveis de dificuldade, cashout a qualquer gol e compromisso SHA-256 pré-rodada.
 */
export function criarPenaltiMicoServico(
  dependencias: DependenciasPenaltiMicoServico,
): PenaltiMicoServico {
  const {
    repositorioPenalti,
    repositorioAuditoria,
    sortearDefesas = sortearDefesasPenalti,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'PENALTI_MICO',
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
      return obterRegrasPenalti(opcoes);
    },

    async obterPartidaAtiva(usuarioId) {
      const partida = await repositorioPenalti.obterPartidaAtiva(usuarioId);
      return { partida };
    },

    async iniciarPartida(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      const dificuldade = validarDificuldadePenalti(entrada.dificuldade);

      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_PENALTI_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_PENALTI_CENTAVOS;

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

      const rtpTeoricoPercentual =
        opcoes.rtpAlvoPercentual ?? RTP_PADRAO_PENALTI_PERCENTUAL;
      const margemCasaPercentual =
        calcularMargemTeoricaCasa(rtpTeoricoPercentual);

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `penalti-mico:${randomUUID()}`;

      return repositorioPenalti.iniciarPartida({
        usuarioId,
        valorApostadoCentavos,
        dificuldade,
        chaveIdempotencia,
        gerarPartida: () => {
          const defesas = sortearDefesas(dificuldade).map((cobranca) =>
            [...cobranca].sort((a, b) => a - b),
          );
          const { sementeVerificacao, hashPartida } = gerarCompromissoPenalti(
            dificuldade,
            defesas,
          );

          return {
            defesas,
            sementeVerificacao,
            hashPartida,
            rtpTeoricoPercentual,
            margemCasaPercentual,
          };
        },
      });
    },

    async chutar(usuarioId, entrada) {
      return repositorioPenalti.chutar({
        usuarioId,
        partidaId: entrada.partidaId,
        alvo: entrada.alvo,
      });
    },

    async sacar(usuarioId, entrada) {
      return repositorioPenalti.realizarCashout({
        usuarioId,
        partidaId: entrada.partidaId,
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioPenalti.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
