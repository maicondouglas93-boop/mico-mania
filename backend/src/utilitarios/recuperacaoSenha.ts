import { randomInt } from 'node:crypto';

/**
 * Alfabeto sem caracteres ambíguos (sem 0/O e sem 1/I) para leitura e digitação sem erros.
 */
const ALFABETO_RECUPERACAO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function sortearBloco(tamanho: number): string {
  let resultado = '';
  for (let i = 0; i < tamanho; i += 1) {
    resultado += ALFABETO_RECUPERACAO[randomInt(0, ALFABETO_RECUPERACAO.length)];
  }
  return resultado;
}

/**
 * Gera uma Chave de Recuperação Pessoal de 12 caracteres (~60 bits de entropia):
 * Formato canônico: `MICO-XXXX-XXXX-XXXX`.
 */
export function gerarChaveRecuperacaoPessoal(): string {
  return `MICO-${sortearBloco(4)}-${sortearBloco(4)}-${sortearBloco(4)}`;
}

/**
 * Gera um Código Temporário Administrativo de uso único (~40 bits de entropia + expiração curta):
 * Formato canônico: `TEMP-XXXX-XXXX`.
 */
export function gerarCodigoTemporarioAdmin(): string {
  return `TEMP-${sortearBloco(4)}-${sortearBloco(4)}`;
}

export interface CodigoRecuperacaoNormalizado {
  tipo: 'PESSOAL' | 'TEMPORARIO' | 'INVALIDO';
  canonico: string;
}

/**
 * Normaliza entradas com ou sem hífens/espaços/prefixos para o formato canônico usado no hash.
 */
export function normalizarCodigoRecuperacao(
  bruto: string,
): CodigoRecuperacaoNormalizado {
  const limpo = bruto.trim().toUpperCase().replace(/[\s\-_]+/g, '');

  if (limpo.startsWith('TEMP') && limpo.length === 12) {
    const corpo = limpo.slice(4);
    if (/^[A-Z0-9]{8}$/.test(corpo)) {
      return {
        tipo: 'TEMPORARIO',
        canonico: `TEMP-${corpo.slice(0, 4)}-${corpo.slice(4, 8)}`,
      };
    }
  }

  if (limpo.startsWith('MICO') && limpo.length === 16) {
    const corpo = limpo.slice(4);
    if (/^[A-Z0-9]{12}$/.test(corpo)) {
      return {
        tipo: 'PESSOAL',
        canonico: `MICO-${corpo.slice(0, 4)}-${corpo.slice(4, 8)}-${corpo.slice(8, 12)}`,
      };
    }
  }

  if (/^[A-Z0-9]{12}$/.test(limpo)) {
    return {
      tipo: 'PESSOAL',
      canonico: `MICO-${limpo.slice(0, 4)}-${limpo.slice(4, 8)}-${limpo.slice(8, 12)}`,
    };
  }

  if (/^[A-Z0-9]{8}$/.test(limpo)) {
    return {
      tipo: 'TEMPORARIO',
      canonico: `TEMP-${limpo.slice(0, 4)}-${limpo.slice(4, 8)}`,
    };
  }

  return { tipo: 'INVALIDO', canonico: '' };
}
