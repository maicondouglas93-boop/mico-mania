import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { PaginacaoEntrada, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  ConfiguracaoIndicacaoRegistro,
  GatilhoBonusIndicacaoSistema,
  IndicacaoRegistro,
  RepositorioIndicacao,
  ResumoIndicacoesAdmin,
  ResumoIndicacoesUsuario,
  StatusIndicacaoSistema,
} from '../modelos/indicacaoModelo';
import {
  DEPOSITO_MINIMO_MAXIMO_CENTAVOS,
  VALOR_MAXIMO_BONUS_INDICACAO_CENTAVOS,
} from '../utilitarios/indicacao';
import { paraCentavos } from '../utilitarios/moeda';

export interface ConfiguracaoIndicacaoPublica {
  ativa: boolean;
  valorBonusIndicador: number;
  valorBonusIndicado: number;
  depositoMinimo: number;
  gatilho: GatilhoBonusIndicacaoSistema;
}

export interface EntradaAtualizarConfiguracaoIndicacao {
  ativa: boolean;
  valorBonusIndicador: number;
  valorBonusIndicado: number;
  depositoMinimo: number;
  gatilho: GatilhoBonusIndicacaoSistema;
}

export interface IndicacaoServico {
  obterConfiguracaoPublica(): Promise<ConfiguracaoIndicacaoPublica>;
  obterConfiguracaoAdmin(): Promise<ConfiguracaoIndicacaoRegistro>;
  atualizarConfiguracaoAdmin(
    adminId: string,
    entrada: EntradaAtualizarConfiguracaoIndicacao,
  ): Promise<ConfiguracaoIndicacaoRegistro>;
  obterResumoJogador(usuarioId: string): Promise<ResumoIndicacoesUsuario>;
  listarIndicacoesAdmin(
    filtro: PaginacaoEntrada & { status?: StatusIndicacaoSistema },
  ): Promise<{
    resumo: ResumoIndicacoesAdmin;
    indicacoes: ResultadoPaginado<IndicacaoRegistro>;
  }>;
}

/**
 * Cria o serviço de gestão e consulta de indicações e bônus configuráveis.
 */
export function criarIndicacaoServico(
  repositorioIndicacao: RepositorioIndicacao,
): IndicacaoServico {
  return {
    async obterConfiguracaoPublica() {
      const config = await repositorioIndicacao.obterConfiguracao();
      return {
        ativa: config.ativa,
        valorBonusIndicador: config.valorBonusIndicador,
        valorBonusIndicado: config.valorBonusIndicado,
        depositoMinimo: config.depositoMinimo,
        gatilho: config.gatilho,
      };
    },

    obterConfiguracaoAdmin() {
      return repositorioIndicacao.obterConfiguracao();
    },

    async atualizarConfiguracaoAdmin(adminId, entrada) {
      const valorBonusIndicadorCentavos = paraCentavos(entrada.valorBonusIndicador);
      const valorBonusIndicadoCentavos = paraCentavos(entrada.valorBonusIndicado);
      const depositoMinimoCentavos = paraCentavos(entrada.depositoMinimo);

      if (
        valorBonusIndicadorCentavos < 0 ||
        valorBonusIndicadorCentavos > VALOR_MAXIMO_BONUS_INDICACAO_CENTAVOS ||
        valorBonusIndicadoCentavos < 0 ||
        valorBonusIndicadoCentavos > VALOR_MAXIMO_BONUS_INDICACAO_CENTAVOS
      ) {
        throw new ErroAplicacao(
          'Os valores de bônus devem estar entre R$ 0,00 e R$ 1.000,00.',
          400,
          'VALOR_BONUS_INDICACAO_INVALIDO',
        );
      }

      if (
        depositoMinimoCentavos < 0 ||
        depositoMinimoCentavos > DEPOSITO_MINIMO_MAXIMO_CENTAVOS
      ) {
        throw new ErroAplicacao(
          'O depósito mínimo deve estar entre R$ 0,00 e R$ 5.000,00.',
          400,
          'DEPOSITO_MINIMO_INDICACAO_INVALIDO',
        );
      }

      if (
        entrada.ativa &&
        valorBonusIndicadorCentavos === 0 &&
        valorBonusIndicadoCentavos === 0
      ) {
        throw new ErroAplicacao(
          'Informe um valor de bônus maior que R$ 0,00 enquanto o programa estiver ativo.',
          400,
          'BONUS_INDICACAO_ZERADO',
        );
      }

      return repositorioIndicacao.atualizarConfiguracao({
        ativa: entrada.ativa,
        valorBonusIndicadorCentavos,
        valorBonusIndicadoCentavos,
        depositoMinimoCentavos,
        gatilho: entrada.gatilho,
        atualizadoPorId: adminId,
      });
    },

    obterResumoJogador(usuarioId) {
      return repositorioIndicacao.obterResumoUsuario(usuarioId);
    },

    listarIndicacoesAdmin(filtro) {
      return repositorioIndicacao.listarTodasAdmin(filtro);
    },
  };
}
