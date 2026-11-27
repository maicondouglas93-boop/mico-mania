import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  PartidaCampoMinadoPublica,
  RepositorioCampoMinado,
  ResultadoAcaoCampoMinado,
  RodadaCampoMinadoRegistro,
} from '../modelos/campoMinadoModelo';
import { calcularMargemTeoricaCasa } from '../utilitarios/calculos';
import {
  APOSTA_MAXIMA_CAMPO_MINADO_CENTAVOS,
  APOSTA_MINIMA_CAMPO_MINADO_CENTAVOS,
  gerarCompromissoTabuleiro,
  obterRegrasCampoMinado,
  RegrasCampoMinado,
  RTP_PADRAO_CAMPO_MINADO_PERCENTUAL,
  sortearPosicoesMinas,
  validarPosicaoCelulaCampoMinado,
  validarQuantidadeMinasCampoMinado,
} from '../utilitarios/campoMinado';
import { paraCentavos } from '../utilitarios/moeda';
import type { OpcoesMatematicaDinamica } from '../utilitarios/tigreDaSorte';

export interface DependenciasCampoMinadoServico {
  repositorioCampoMinado: RepositorioCampoMinado;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearMinas?: (quantidadeMinas: number) => number[];
}

export interface EntradaIniciarCampoMinado {
  valorApostado: number;
  quantidadeMinas: number;
  chaveIdempotencia?: string;
}

export interface EntradaRevelarCampoMinado {
  partidaId?: string;
  posicao: number;
}

export interface EntradaCashoutCampoMinado {
  partidaId?: string;
}

export interface CampoMinadoServico {
  obterRegras(): Promise<RegrasCampoMinado>;
  obterPartidaAtiva(usuarioId: string): Promise<{ partida: PartidaCampoMinadoPublica | null }>;
  iniciarPartida(
    usuarioId: string,
    entrada: EntradaIniciarCampoMinado,
  ): Promise<ResultadoAcaoCampoMinado>;
  revelarCelula(
    usuarioId: string,
    entrada: EntradaRevelarCampoMinado,
  ): Promise<ResultadoAcaoCampoMinado>;
  sacar(
    usuarioId: string,
    entrada: EntradaCashoutCampoMinado,
  ): Promise<ResultadoAcaoCampoMinado>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaCampoMinadoRegistro>>;
}

/**
 * Cria o serviço do Campo Minado 5x5 com revelação progressiva, cashout a qualquer momento
 * e compromisso criptográfico SHA-256 pré-rodada.
 */
export function criarCampoMinadoServico(
  dependencias: DependenciasCampoMinadoServico,
): CampoMinadoServico {
  const {
    repositorioCampoMinado,
    repositorioAuditoria,
    sortearMinas = sortearPosicoesMinas,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'CAMPO_MINADO',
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
      return obterRegrasCampoMinado(opcoes);
    },

    async obterPartidaAtiva(usuarioId) {
      const partida = await repositorioCampoMinado.obterPartidaAtiva(usuarioId);
      return { partida };
    },

    async iniciarPartida(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      validarQuantidadeMinasCampoMinado(entrada.quantidadeMinas);

      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_CAMPO_MINADO_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_CAMPO_MINADO_CENTAVOS;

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
        opcoes.rtpAlvoPercentual ?? RTP_PADRAO_CAMPO_MINADO_PERCENTUAL;
      const margemCasaPercentual =
        calcularMargemTeoricaCasa(rtpTeoricoPercentual);

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `campo-minado:${randomUUID()}`;

      return repositorioCampoMinado.iniciarPartida({
        usuarioId,
        valorApostadoCentavos,
        quantidadeMinas: entrada.quantidadeMinas,
        chaveIdempotencia,
        gerarTabuleiro: () => {
          const posicoesMinas = [...sortearMinas(entrada.quantidadeMinas)].sort(
            (a, b) => a - b,
          );
          const { sementeVerificacao, hashTabuleiro } =
            gerarCompromissoTabuleiro(posicoesMinas);

          return {
            posicoesMinas,
            sementeVerificacao,
            hashTabuleiro,
            rtpTeoricoPercentual,
            margemCasaPercentual,
          };
        },
      });
    },

    async revelarCelula(usuarioId, entrada) {
      validarPosicaoCelulaCampoMinado(entrada.posicao);
      return repositorioCampoMinado.revelarCelula({
        usuarioId,
        partidaId: entrada.partidaId,
        posicao: entrada.posicao,
      });
    },

    async sacar(usuarioId, entrada) {
      return repositorioCampoMinado.realizarCashout({
        usuarioId,
        partidaId: entrada.partidaId,
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioCampoMinado.listarHistoricoUsuario(
        usuarioId,
        paginacao,
      );
    },
  };
}
