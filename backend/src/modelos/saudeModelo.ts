/**
 * Estado possível da verificação de conectividade com o banco de dados PostgreSQL.
 */
export type EstadoBancoDados = 'conectado' | 'desconectado' | 'nao_verificado';

/**
 * Modo operacional configurado para a plataforma.
 */
export type ModoOperacao = 'sandbox' | 'producao';

/**
 * Estrutura mínima e segura devolvida pelo endpoint público de saúde da API.
 */
export interface RespostaSaude {
  status: 'ok' | 'degradado';
  timestamp: string;
}
