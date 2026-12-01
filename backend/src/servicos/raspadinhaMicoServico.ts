import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  EntradaApostaRaspadinha,
  RepositorioRaspadinha,
  ResultadoRodadaRaspadinha,
  RodadaRaspadinhaRegistro,
} from '../modelos/raspadinhaMicoModelo';
import { paraCentavos } from '../utilitarios/moeda';
import {
  APOSTA_MAXIMA_RASPADINHA_CENTAVOS,
  APOSTA_MINIMA_RASPADINHA_CENTAVOS,
  avaliarApostaRaspadinha,
  obterRegrasRaspadinha,
  OpcoesMatematicaRaspadinha,
  RiscoRaspadinha,
  sortearBilheteRaspadinha,
  SorteioRaspadinha,
  validarRiscoRaspadinha,
} from '../utilitarios/raspadinhaMico';

export interface DependenciasRaspadinhaMicoServico {
  repositorioRaspadinha: RepositorioRaspadinha;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearBilhete?: (risco: RiscoRaspadinha) => SorteioRaspadinha;
}

export interface RaspadinhaMicoServico {
  obterRegras(): Promise<ReturnType<typeof obterRegrasRaspadinha>>;
  apostar(
    usuarioId: string,
    entrada: EntradaApostaRaspadinha,
  ): Promise<ResultadoRodadaRaspadinha>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaRaspadinhaRegistro>>;
}

/**
 * Cria o serviço da Raspadinha do Mico com sorteio criptográfico no servidor e ledger atômico.
 */
export function criarRaspadinhaMicoServico(
  dependencias: DependenciasRaspadinhaMicoServico,
): RaspadinhaMicoServico {
  const {
    repositorioRaspadinha,
    repositorioAuditoria,
    sortearBilhete = sortearBilheteRaspadinha,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaRaspadinha> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'RASPADINHA_MICO',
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
      return obterRegrasRaspadinha(opcoes);
    },

    async apostar(usuarioId, entrada) {
      const risco = validarRiscoRaspadinha(entrada.risco);
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_RASPADINHA_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_RASPADINHA_CENTAVOS;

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
        entrada.chaveIdempotencia?.trim() || `raspadinha:${randomUUID()}`;

      return repositorioRaspadinha.executarRodada({
        usuarioId,
        valorApostadoCentavos,
        entradaAposta: {
          risco,
          valorApostado: entrada.valorApostado,
        },
        chaveIdempotencia,
        avaliarRodada: () =>
          avaliarApostaRaspadinha(
            {
              risco,
              valorApostado: entrada.valorApostado,
            },
            sortearBilhete(risco),
            opcoes,
          ),
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioRaspadinha.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
