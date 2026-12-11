import { randomInt } from 'node:crypto';

const SIMBOLOS = ['moeda', 'chave', 'esmeralda', 'coroa', 'estrela'] as const;
export type SimboloCofre = (typeof SIMBOLOS)[number];
export type CombinacaoCofre = 'trio' | 'tesouro' | 'par';
export type MultiplicadoresCofre = Record<CombinacaoCofre, number>;
export const POSICOES_COFRE = [0, 1, 2] as const;
export const RTP_PADRAO_COFRE = 95;

export function sortearSimboloCofre(): SimboloCofre {
  return SIMBOLOS[randomInt(SIMBOLOS.length)]!;
}

export function avaliarCofre(simbolos: readonly SimboloCofre[]): CombinacaoCofre | null {
  const distintos = new Set(simbolos);
  if (distintos.size === 1) return 'trio';
  if (distintos.size === 2) return 'par';
  if (distintos.has('moeda') && distintos.has('chave') && distintos.has('esmeralda')) {
    return 'tesouro';
  }
  return null;
}

export function calcularMultiplicadoresCofre(rtpPercentual: number): MultiplicadoresCofre {
  // Peso esperado ótimo: para cada mão inicial, escolhe-se a melhor das 8
  // máscaras de retenção. A soma dos pesos máximos é 85.215 em 125 × 125 mãos.
  const escala = (rtpPercentual / 100) / (85_215 / 15_625);
  const multiplicador = (peso: number) => Math.floor(peso * escala * 10_000) / 10_000;
  return { trio: multiplicador(15), tesouro: multiplicador(9), par: multiplicador(4) };
}

export function obterRegrasCofre(rtpTeoricoPercentual = RTP_PADRAO_COFRE) {
  return {
    jogo: 'COFRE_MICO' as const,
    nomeExibicao: 'Cofre do Mico',
    descricaoRegras: 'Guarde símbolos e sorteie os demais uma vez, ou aceite a combinação inicial.',
    rtpTeoricoPercentual,
    margemCasaPercentual: Number((100 - rtpTeoricoPercentual).toFixed(4)),
    limitesAposta: { minima: 1, maxima: 500 },
    multiplicadores: calcularMultiplicadoresCofre(rtpTeoricoPercentual),
  };
}
