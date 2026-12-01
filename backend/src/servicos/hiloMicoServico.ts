import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  PartidaHiLoPublica,
  RepositorioHiLo,
  ResultadoAcaoHiLo,
  RodadaHiLoRegistro,
} from '../modelos/hiloMicoModelo';
import { calcularMargemTeoricaCasa } from '../utilitarios/calculos';
import { paraCentavos } from '../utilitarios/moeda';
import type { OpcoesMatematicaDinamica } from '../utilitarios/tigreDaSorte';
import {
  APOSTA_MAXIMA_HILO_CENTAVOS,
  APOSTA_MINIMA_HILO_CENTAVOS,
  gerarCompromissoHiLo,
  obterRegrasHiLo,
  PalpiteHiLo,
  RegrasHiLoMico,
  RTP_PADRAO_HILO_PERCENTUAL,
  sortearSequenciaCartasHiLo,
} from '../utilitarios/hiloMico';

export interface DependenciasHiLoMicoServico {
  repositorioHiLo: RepositorioHiLo;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearCartas?: () => number[];
}

export interface EntradaIniciarHiLo {
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface EntradaPalpiteHiLo {
  partidaId?: string;
  palpite: PalpiteHiLo;
}

export interface EntradaPularHiLo {
  partidaId?: string;
}

export interface EntradaCashoutHiLo {
  partidaId?: string;
}

export interface HiLoMicoServico {
  obterRegras(): Promise<RegrasHiLoMico>;
  obterPartidaAtiva(
    usuarioId: string,
  ): Promise<{ partida: PartidaHiLoPublica | null }>;
  iniciarPartida(
    usuarioId: string,
    entrada: EntradaIniciarHiLo,
  ): Promise<ResultadoAcaoHiLo>;
  palpitar(
    usuarioId: string,
    entrada: EntradaPalpiteHiLo,
  ): Promise<ResultadoAcaoHiLo>;
  pular(
    usuarioId: string,
    entrada: EntradaPularHiLo,
  ): Promise<ResultadoAcaoHiLo>;
  sacar(
    usuarioId: string,
    entrada: EntradaCashoutHiLo,
  ): Promise<ResultadoAcaoHiLo>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaHiLoRegistro>>;
}

/**
 * Cria o serviço do Hi-Lo do Mico com até 10 acertos seguidos,
 * até 3 pulos por partida, cashout a qualquer acerto e compromisso SHA-256 pré-rodada.
 */
export function criarHiLoMicoServico(
  dependencias: DependenciasHiLoMicoServico,
): HiLoMicoServico {
  const {
    repositorioHiLo,
    repositorioAuditoria,
    sortearCartas = sortearSequenciaCartasHiLo,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'HILO_MICO',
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
      return obterRegrasHiLo(opcoes);
    },

    async obterPartidaAtiva(usuarioId) {
      const partida = await repositorioHiLo.obterPartidaAtiva(usuarioId);
      return { partida };
    },

    async iniciarPartida(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_HILO_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_HILO_CENTAVOS;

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
        opcoes.rtpAlvoPercentual ?? RTP_PADRAO_HILO_PERCENTUAL;
      const margemCasaPercentual =
        calcularMargemTeoricaCasa(rtpTeoricoPercentual);

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `hilo-mico:${randomUUID()}`;

      return repositorioHiLo.iniciarPartida({
        usuarioId,
        valorApostadoCentavos,
        chaveIdempotencia,
        gerarPartida: () => {
          const cartas = sortearCartas();
          const { sementeVerificacao, hashPartida } =
            gerarCompromissoHiLo(cartas);

          return {
            cartas,
            sementeVerificacao,
            hashPartida,
            rtpTeoricoPercentual,
            margemCasaPercentual,
          };
        },
      });
    },

    async palpitar(usuarioId, entrada) {
      return repositorioHiLo.palpitar({
        usuarioId,
        partidaId: entrada.partidaId,
        palpite: entrada.palpite,
      });
    },

    async pular(usuarioId, entrada) {
      return repositorioHiLo.pular({
        usuarioId,
        partidaId: entrada.partidaId,
      });
    },

    async sacar(usuarioId, entrada) {
      return repositorioHiLo.realizarCashout({
        usuarioId,
        partidaId: entrada.partidaId,
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioHiLo.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
