import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  PartidaTorrePublica,
  RepositorioTorre,
  ResultadoAcaoTorre,
  RodadaTorreRegistro,
} from '../modelos/torreMicoModelo';
import { calcularMargemTeoricaCasa } from '../utilitarios/calculos';
import { paraCentavos } from '../utilitarios/moeda';
import type { OpcoesMatematicaDinamica } from '../utilitarios/tigreDaSorte';
import {
  APOSTA_MAXIMA_TORRE_CENTAVOS,
  APOSTA_MINIMA_TORRE_CENTAVOS,
  DificuldadeTorreSistema,
  gerarCompromissoTorre,
  obterRegrasTorre,
  RegrasTorreMico,
  RTP_PADRAO_TORRE_PERCENTUAL,
  sortearArmadilhasTorre,
  validarDificuldadeTorre,
} from '../utilitarios/torreMico';

export interface DependenciasTorreMicoServico {
  repositorioTorre: RepositorioTorre;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearArmadilhas?: (dificuldade: DificuldadeTorreSistema) => number[][];
}

export interface EntradaIniciarTorre {
  valorApostado: number;
  dificuldade: DificuldadeTorreSistema;
  chaveIdempotencia?: string;
}

export interface EntradaEscolherPortaTorre {
  partidaId?: string;
  porta: number;
}

export interface EntradaCashoutTorre {
  partidaId?: string;
}

export interface TorreMicoServico {
  obterRegras(): Promise<RegrasTorreMico>;
  obterPartidaAtiva(usuarioId: string): Promise<{ partida: PartidaTorrePublica | null }>;
  iniciarPartida(
    usuarioId: string,
    entrada: EntradaIniciarTorre,
  ): Promise<ResultadoAcaoTorre>;
  escolherPorta(
    usuarioId: string,
    entrada: EntradaEscolherPortaTorre,
  ): Promise<ResultadoAcaoTorre>;
  sacar(
    usuarioId: string,
    entrada: EntradaCashoutTorre,
  ): Promise<ResultadoAcaoTorre>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaTorreRegistro>>;
}

/**
 * Cria o serviço do Mico Tower com escalada de 8 andares, cashout progressivo
 * e compromisso criptográfico SHA-256 pré-rodada.
 */
export function criarTorreMicoServico(
  dependencias: DependenciasTorreMicoServico,
): TorreMicoServico {
  const {
    repositorioTorre,
    repositorioAuditoria,
    sortearArmadilhas = sortearArmadilhasTorre,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'TORRE_MICO',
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
      return obterRegrasTorre(opcoes);
    },

    async obterPartidaAtiva(usuarioId) {
      const partida = await repositorioTorre.obterPartidaAtiva(usuarioId);
      return { partida };
    },

    async iniciarPartida(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      const dificuldade = validarDificuldadeTorre(entrada.dificuldade);

      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_TORRE_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_TORRE_CENTAVOS;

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
        opcoes.rtpAlvoPercentual ?? RTP_PADRAO_TORRE_PERCENTUAL;
      const margemCasaPercentual =
        calcularMargemTeoricaCasa(rtpTeoricoPercentual);

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `torre-mico:${randomUUID()}`;

      return repositorioTorre.iniciarPartida({
        usuarioId,
        valorApostadoCentavos,
        dificuldade,
        chaveIdempotencia,
        gerarTorre: () => {
          const armadilhas = sortearArmadilhas(dificuldade).map((andar) =>
            [...andar].sort((a, b) => a - b),
          );
          const { sementeVerificacao, hashTorre } = gerarCompromissoTorre(
            dificuldade,
            armadilhas,
          );

          return {
            armadilhas,
            sementeVerificacao,
            hashTorre,
            rtpTeoricoPercentual,
            margemCasaPercentual,
          };
        },
      });
    },

    async escolherPorta(usuarioId, entrada) {
      return repositorioTorre.escolherPorta({
        usuarioId,
        partidaId: entrada.partidaId,
        porta: entrada.porta,
      });
    },

    async sacar(usuarioId, entrada) {
      return repositorioTorre.realizarCashout({
        usuarioId,
        partidaId: entrada.partidaId,
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioTorre.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
