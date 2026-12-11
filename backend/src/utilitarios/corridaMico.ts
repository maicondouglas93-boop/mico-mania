import { randomInt } from 'node:crypto';

export const COMPETIDORES_CORRIDA = [
  { id: 'brasa', nome: 'Brasa' },
  { id: 'raio', nome: 'Raio' },
  { id: 'nevoa', nome: 'Névoa' },
  { id: 'folha', nome: 'Folha' },
] as const;

export type CompetidorCorrida = (typeof COMPETIDORES_CORRIDA)[number]['id'];

export function sortearOrdemCorrida(sortearIndice: (limite: number) => number = randomInt): CompetidorCorrida[] {
  const ordem = COMPETIDORES_CORRIDA.map(({ id }) => id);
  for (let indice = ordem.length - 1; indice > 0; indice -= 1) {
    const sorteado = sortearIndice(indice + 1);
    [ordem[indice], ordem[sorteado]] = [ordem[sorteado]!, ordem[indice]!];
  }
  return ordem;
}

export function obterRegrasCorrida(rtpTeoricoPercentual = 95) {
  return {
    jogo: 'CORRIDA_MICO' as const,
    nomeExibicao: 'Corrida do Mico',
    descricaoRegras: 'Escolha um competidor. Se ele chegar em primeiro, você recebe a aposta multiplicada pelo retorno indicado.',
    competidores: COMPETIDORES_CORRIDA,
    chanceVitoriaPercentual: 100 / COMPETIDORES_CORRIDA.length,
    multiplicadorVitoria: Number((rtpTeoricoPercentual * COMPETIDORES_CORRIDA.length / 100).toFixed(4)),
    rtpTeoricoPercentual,
    margemCasaPercentual: Number((100 - rtpTeoricoPercentual).toFixed(4)),
    limitesAposta: { minima: 1, maxima: 500 },
  };
}

export function calcularPremioCorrida(apostaCentavos: number, multiplicador: number): number {
  return Number(BigInt(apostaCentavos) * BigInt(Math.round(multiplicador * 10_000)) / 10_000n);
}
