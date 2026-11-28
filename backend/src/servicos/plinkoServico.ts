import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  EntradaApostaPlinko,
  RepositorioPlinko,
  ResultadoRodadaPlinko,
  RodadaPlinkoRegistro,
} from '../modelos/plinkoModelo';
import { paraCentavos } from '../utilitarios/moeda';
import {
  APOSTA_MAXIMA_PLINKO_CENTAVOS,
  APOSTA_MINIMA_PLINKO_CENTAVOS,
  avaliarApostaPlinko,
  LinhasPlinko,
  obterRegrasPlinko,
  OpcoesMatematicaDinamica,
  PassoPlinko,
  sortearCaminhoPlinko,
  validarLinhasPlinko,
  validarRiscoPlinko,
} from '../utilitarios/plinko';

export interface DependenciasPlinkoServico {
  repositorioPlinko: RepositorioPlinko;
  repositorioAuditoria?: RepositorioAuditoria;
  sortearCaminho?: (linhas: LinhasPlinko) => PassoPlinko[];
}

export interface PlinkoServico {
  obterRegras(): Promise<ReturnType<typeof obterRegrasPlinko>>;
  apostar(
    usuarioId: string,
    entrada: EntradaApostaPlinko,
  ): Promise<ResultadoRodadaPlinko>;
  listarHistorico(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaPlinkoRegistro>>;
}

/**
 * Cria o serviço do Plinko Mico com sorteio binomial criptográfico no servidor e ledger atômico.
 */
export function criarPlinkoServico(
  dependencias: DependenciasPlinkoServico,
): PlinkoServico {
  const {
    repositorioPlinko,
    repositorioAuditoria,
    sortearCaminho = sortearCaminhoPlinko,
  } = dependencias;

  async function obterOpcoesConfigAtiva(): Promise<OpcoesMatematicaDinamica> {
    if (!repositorioAuditoria) return {};
    const ativas = await repositorioAuditoria.listarConfiguracoesJogos({
      tipoJogo: 'PLINKO',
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
      return obterRegrasPlinko(opcoes);
    },

    async apostar(usuarioId, entrada) {
      const linhas = validarLinhasPlinko(entrada.linhas);
      const risco = validarRiscoPlinko(entrada.risco);
      const opcoes = await obterOpcoesConfigAtiva();
      const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
      const apostaMinimaCentavos =
        opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_PLINKO_CENTAVOS;
      const apostaMaximaCentavos =
        opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_PLINKO_CENTAVOS;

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
        entrada.chaveIdempotencia?.trim() || `plinko:${randomUUID()}`;

      return repositorioPlinko.executarRodada({
        usuarioId,
        valorApostadoCentavos,
        entradaAposta: {
          linhas,
          risco,
          valorApostado: entrada.valorApostado,
        },
        chaveIdempotencia,
        avaliarRodada: () =>
          avaliarApostaPlinko(
            {
              linhas,
              risco,
              valorApostado: entrada.valorApostado,
            },
            sortearCaminho(linhas),
            opcoes,
          ),
      });
    },

    listarHistorico(usuarioId, paginacao) {
      return repositorioPlinko.listarHistoricoUsuario(usuarioId, paginacao);
    },
  };
}
