import { verificarConexaoBancoDados } from '../configuracoes/bancoDados';
import { ModoOperacao, RespostaSaude } from '../modelos/saudeModelo';

/**
 * Dependências injetáveis do serviço de saúde para facilitar testes isolados e observabilidade.
 */
export interface DependenciasSaudeServico {
  ambienteExecucao?: string;
  modoOperacao?: ModoOperacao;
  verificarBancoDados?: () => Promise<boolean>;
}

export interface SaudeServico {
  obterSaude(verificarBanco: boolean): Promise<RespostaSaude>;
}

/**
 * Cria o serviço responsável por reportar a disponibilidade mínima da API
 * sem expor detalhes internos de ambiente, tempo de atividade ou infraestrutura.
 */
export function criarSaudeServico(
  dependencias: DependenciasSaudeServico = {},
): SaudeServico {
  const verificarBancoFn =
    dependencias.verificarBancoDados ?? verificarConexaoBancoDados;

  return {
    async obterSaude(verificarBanco: boolean): Promise<RespostaSaude> {
      let statusGeral: 'ok' | 'degradado' = 'ok';

      if (verificarBanco) {
        const conectado = await verificarBancoFn();
        statusGeral = conectado ? 'ok' : 'degradado';
      }

      return {
        status: statusGeral,
        timestamp: new Date().toISOString(),
      };
    },
  };
}
