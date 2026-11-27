import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  RepositorioCrashFoguete,
  ResultadoAcaoCrash,
  RodadaCrashRegistro,
} from '../modelos/crashFogueteModelo';
import { calcularMargemTeoricaCasa } from '../utilitarios/calculos';
import {
  APOSTA_MAXIMA_CRASH_CENTAVOS,
  APOSTA_MINIMA_CRASH_CENTAVOS,
  gerarCompromissoCrash,
  obterRegrasCrashFoguete,
  RegrasCrashFoguete,
  RTP_PADRAO_CRASH_PERCENTUAL,
  sortearPontoCrash,
  validarAutoCashoutCrash,
} from '../utilitarios/crashFoguete';
import { paraCentavos } from '../utilitarios/moeda';
import type { OpcoesMatematicaDinamica } from '../utilitarios/tigreDaSorte';

export interface DependenciasCrashFogueteServico {
  repositorioCrashFoguete: RepositorioCrashFoguete;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearPontoCrash?: (rtpPercentual: number) => number;
}

export interface EntradaIniciarCrash {
  valorApostado: number;
  autoCashout?: number | null;
  chaveIdempotencia?: string;
}

export interface EntradaSacarCrash {
  partidaId?: string;
}

export interface CrashFogueteServico {
  obterRegras(): Promise<RegrasCrashFoguete>;
  obterEstadoAtivo(usuarioId: string): Promise<ResultadoAcaoCrash>;
  iniciarPartida(
    usuarioId: string,
    entrada: EntradaIniciarCrash,
  ): Promise<ResultadoAcaoCrash>;
  sacar(
    usuarioId: string,
    entrada: EntradaSacarCrash,
  ): Promise<ResultadoAcaoCrash>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaCrashRegistro>>;
}

/**
 * Cria o serviço do Crash Foguete com curva exponencial, auto-cashout e compromisso SHA-256 pré-voo.
 */
export function criarCrashFogueteServico(
  dependencias: DependenciasCrashFogueteServico,
): CrashFogueteServico {
  const {
    repositorioCrashFoguete,
    repositorioAuditoria,
    sortearPontoCrash: sortearCustomizado = sortearPontoCrash,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'CRASH_FOGUETE',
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
      return obterRegrasCrashFoguete(opcoes);
    },

    obterEstadoAtivo(usuarioId) {
      return repositorioCrashFoguete.obterEstadoAtivo(usuarioId);
    },

    async iniciarPartida(usuarioId, entrada) {
      const opcoes = await obterOpcoesConfigAtiva();
      const autoCashout =
        entrada.autoCashout !== undefined && entrada.autoCashout !== null
          ? Number(entrada.autoCashout.toFixed(2))
          : null;

      if (autoCashout !== null) {
        validarAutoCashoutCrash(autoCashout);
      }

      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_CRASH_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_CRASH_CENTAVOS;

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
        opcoes.rtpAlvoPercentual ?? RTP_PADRAO_CRASH_PERCENTUAL;
      const margemCasaPercentual =
        calcularMargemTeoricaCasa(rtpTeoricoPercentual);

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `crash:${randomUUID()}`;

      return repositorioCrashFoguete.iniciarPartida({
        usuarioId,
        valorApostadoCentavos,
        autoCashout,
        chaveIdempotencia,
        gerarVoo: () => {
          const pontoCrash = sortearCustomizado(rtpTeoricoPercentual);
          const { sementeVerificacao, hashRodada } =
            gerarCompromissoCrash(pontoCrash);
          return {
            pontoCrash,
            sementeVerificacao,
            hashRodada,
            rtpTeoricoPercentual,
            margemCasaPercentual,
          };
        },
      });
    },

    sacar(usuarioId, entrada) {
      return repositorioCrashFoguete.realizarCashout({
        usuarioId,
        partidaId: entrada.partidaId,
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioCrashFoguete.listarHistoricoUsuario(
        usuarioId,
        paginacao,
      );
    },
  };
}
