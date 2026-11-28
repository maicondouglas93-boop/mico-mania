import { randomInt } from 'node:crypto';

export const VALOR_BONUS_INDICADOR_PADRAO_CENTAVOS = 1_000; // R$ 10,00
export const VALOR_BONUS_INDICADO_PADRAO_CENTAVOS = 0; // R$ 0,00
export const DEPOSITO_MINIMO_INDICACAO_PADRAO_CENTAVOS = 2_000; // R$ 20,00
export const VALOR_MAXIMO_BONUS_INDICACAO_CENTAVOS = 100_000; // R$ 1.000,00
export const DEPOSITO_MINIMO_MAXIMO_CENTAVOS = 500_000; // R$ 5.000,00

const ALFABETO_CODIGO_INDICACAO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TAMANHO_CODIGO_INDICACAO = 8;

/**
 * Gera código alfanumérico único de indicação (8 caracteres sem ambiguidade visual).
 */
export function gerarCodigoIndicacao(): string {
  let codigo = '';
  for (let i = 0; i < TAMANHO_CODIGO_INDICACAO; i += 1) {
    codigo += ALFABETO_CODIGO_INDICACAO[randomInt(0, ALFABETO_CODIGO_INDICACAO.length)]!;
  }
  return codigo;
}

/**
 * Normaliza código de indicação informado pelo usuário.
 */
export function normalizarCodigoIndicacao(codigo: string): string {
  return codigo.trim().toUpperCase();
}
