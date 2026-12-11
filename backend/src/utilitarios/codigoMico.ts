import { randomInt } from 'node:crypto';

export const SIMBOLOS_CODIGO = ['sol', 'lua', 'folha', 'gema'] as const;
export type SimboloCodigo = (typeof SIMBOLOS_CODIGO)[number];
export type CombinacaoCodigo = [SimboloCodigo, SimboloCodigo, SimboloCodigo];
export type AcertosCodigo = 0 | 1 | 2 | 3;

const RETORNO_BASE_DECIMOS = [0, 4, 25, 275] as const;

export function obterRegrasCodigo(rtpTeoricoPercentual = 95) {
  const rtpEmUnidades = Math.round(rtpTeoricoPercentual * 10_000);
  const multiplicadores = RETORNO_BASE_DECIMOS.map((base) =>
    Math.floor(base * rtpEmUnidades / 950) / 10_000,
  );
  return {
    jogo: 'CODIGO_MICO' as const,
    nomeExibicao: 'Código do Mico',
    descricaoRegras: 'Escolha três símbolos. Cada acerto precisa ter o mesmo símbolo na mesma posição do código sorteado.',
    simbolos: SIMBOLOS_CODIGO,
    rtpTeoricoPercentual,
    margemCasaPercentual: Number((100 - rtpTeoricoPercentual).toFixed(4)),
    limitesAposta: { minima: 1, maxima: 500 },
    multiplicadores,
    probabilidades: [27 / 64, 27 / 64, 9 / 64, 1 / 64],
  };
}

export function sortearCodigoMico(): CombinacaoCodigo {
  const sortear = () => SIMBOLOS_CODIGO[randomInt(SIMBOLOS_CODIGO.length)]!;
  return [sortear(), sortear(), sortear()];
}

export function contarAcertosCodigo(palpite: CombinacaoCodigo, codigo: CombinacaoCodigo): AcertosCodigo {
  return palpite.filter((simbolo, indice) => simbolo === codigo[indice]).length as AcertosCodigo;
}

export function calcularPremioCodigo(apostaCentavos: number, multiplicador: number): number {
  return Number(BigInt(apostaCentavos) * BigInt(Math.round(multiplicador * 10_000)) / 10_000n);
}
