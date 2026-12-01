import { randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import { paraCentavos } from './moeda';

export interface OpcoesMatematicaKeno {
  rtpAlvoPercentual?: number;
  apostaMinimaCentavos?: number;
  apostaMaximaCentavos?: number;
  nomeExibicao?: string;
  descricaoRegras?: string;
}

export type RiscoKeno = 'BAIXO' | 'MEDIO' | 'ALTO';
export type QuantidadeEscolhasKeno = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export const TOTAL_NUMEROS_KENO = 36;
export const QUANTIDADE_SORTEADA_KENO = 10;
export const MAXIMO_ESCOLHAS_KENO = 10;
export const RTP_ALVO_KENO_PERCENTUAL = 90;
export const APOSTA_MINIMA_KENO_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_KENO_CENTAVOS = 100_000; // R$ 1.000,00

export const RISCOS_KENO_PERMITIDOS: readonly RiscoKeno[] = [
  'BAIXO',
  'MEDIO',
  'ALTO',
];

export const QUANTIDADES_ESCOLHAS_KENO: readonly QuantidadeEscolhasKeno[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
];

/**
 * Tabelas exatas de multiplicadores (para 0..k acertos) calibradas em ~90,00% RTP
 * sobre a distribuição hipergeométrica H(N=36, K=10, k=1..10).
 */
export const TABELAS_MULTIPLICADORES_BASE_KENO: Record<
  QuantidadeEscolhasKeno,
  Record<RiscoKeno, readonly number[]>
> = {
  1: {
    BAIXO: [0.45, 2.07],
    MEDIO: [0, 3.24],
    ALTO: [0, 3.24],
  },
  2: {
    BAIXO: [0, 1.37, 4.71],
    MEDIO: [0, 0.58, 9.26],
    ALTO: [0, 0, 12.6],
  },
  3: {
    BAIXO: [0, 0.84, 2.3, 8.38],
    MEDIO: [0, 0, 3.31, 21.28],
    ALTO: [0, 0, 0, 53.55],
  },
  4: {
    BAIXO: [0, 0.48, 1.52, 4.75, 17.11],
    MEDIO: [0, 0, 1.52, 7.16, 40.25],
    ALTO: [0, 0, 0, 8.96, 119.4],
  },
  5: {
    BAIXO: [0, 0.27, 1.09, 2.91, 9.08, 31.8],
    MEDIO: [0, 0, 0.98, 3.25, 14.63, 73.17],
    ALTO: [0, 0, 0, 3.65, 25.55, 228.09],
  },
  6: {
    BAIXO: [0, 0, 0.97, 1.93, 5.27, 19.33, 61.52],
    MEDIO: [0, 0, 0.63, 1.97, 7.08, 31.47, 125.88],
    ALTO: [0, 0, 0, 1.86, 10.16, 63.51, 296.36],
  },
  7: {
    BAIXO: [0, 0, 0.74, 1.4, 3.3, 9.89, 32.97, 98.92],
    MEDIO: [0, 0, 0.38, 1.38, 4.21, 15.31, 61.22, 191.32],
    ALTO: [0, 0, 0, 1.16, 5.05, 24.84, 108.67, 349.29],
  },
  8: {
    BAIXO: [0, 0, 0.55, 1.09, 2.34, 6.25, 18.76, 58.62, 156.32],
    MEDIO: [0, 0, 0, 1.16, 2.94, 9.3, 34.86, 108.45, 271.13],
    ALTO: [0, 0, 0, 0, 3.85, 15.39, 64.14, 213.79, 513.09],
  },
  9: {
    BAIXO: [0, 0, 0.38, 0.92, 1.76, 4.22, 11.5, 34.49, 91.98, 214.63],
    MEDIO: [0, 0, 0, 0.8, 2.03, 5.79, 18.83, 61.57, 159.35, 325.93],
    ALTO: [0, 0, 0, 0, 2.28, 8.14, 32.56, 113.94, 309.27, 651.1],
  },
  10: {
    BAIXO: [0, 0, 0.37, 0.76, 1.34, 2.94, 7.01, 20.03, 56.74, 133.51, 267.02],
    MEDIO: [0, 0, 0, 0.67, 1.46, 3.65, 10.63, 33.21, 92.99, 212.54, 431.72],
    ALTO: [0, 0, 0, 0, 1.42, 4.98, 17.79, 60.48, 177.87, 391.31, 711.48],
  },
};

export interface EntradaAvaliacaoKeno {
  numerosEscolhidos: number[];
  risco: RiscoKeno;
  valorApostado: number;
}

export interface ResultadoAvaliacaoKeno {
  risco: RiscoKeno;
  numerosEscolhidos: number[];
  numerosSorteados: number[];
  numerosAcertados: number[];
  quantidadeAcertos: number;
  multiplicadoresTabela: number[];
  multiplicadorAplicado: number;
  ganhou: boolean;
  valorApostadoCentavos: number;
  valorPremioCentavos: number;
  lucroLiquidoCentavos: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

function calcularCoeficienteBinomial(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  const efetivo = Math.min(k, n - k);
  let resultado = 1;
  for (let i = 1; i <= efetivo; i += 1) {
    resultado = (resultado * (n - efetivo + i)) / i;
  }
  return Math.round(resultado);
}

export function validarNumerosEscolhidosKeno(numeros: number[]): number[] {
  if (
    !Array.isArray(numeros) ||
    numeros.length < 1 ||
    numeros.length > MAXIMO_ESCOLHAS_KENO
  ) {
    throw new ErroAplicacao(
      `Selecione entre 1 e ${MAXIMO_ESCOLHAS_KENO} números distintos de 1 a ${TOTAL_NUMEROS_KENO}.`,
      400,
      'APOSTA_INVALIDA',
    );
  }

  const unicos = new Set<number>();
  for (const n of numeros) {
    if (!Number.isInteger(n) || n < 1 || n > TOTAL_NUMEROS_KENO) {
      throw new ErroAplicacao(
        `Cada número escolhido no Keno deve ser um inteiro entre 1 e ${TOTAL_NUMEROS_KENO}.`,
        400,
        'APOSTA_INVALIDA',
      );
    }
    if (unicos.has(n)) {
      throw new ErroAplicacao(
        'Não é permitido repetir números na cartela do Keno.',
        400,
        'APOSTA_INVALIDA',
      );
    }
    unicos.add(n);
  }

  return Array.from(unicos).sort((a, b) => a - b);
}

export function validarRiscoKeno(risco: string): RiscoKeno {
  if (risco !== 'BAIXO' && risco !== 'MEDIO' && risco !== 'ALTO') {
    throw new ErroAplicacao(
      'Nível de risco do Keno deve ser BAIXO, MEDIO ou ALTO.',
      400,
      'APOSTA_INVALIDA',
    );
  }
  return risco;
}

/**
 * Calcula as probabilidades hipergeométricas exatas P(acertos = h) para k números escolhidos,
 * sorteando 10 pedras sem reposição dentre 36 possíveis.
 */
export function calcularProbabilidadesAcertosKeno(
  quantidadeEscolhas: QuantidadeEscolhasKeno,
): number[] {
  const totalCombinacoes = calcularCoeficienteBinomial(
    TOTAL_NUMEROS_KENO,
    QUANTIDADE_SORTEADA_KENO,
  );
  const probabilidades: number[] = [];

  for (let acertos = 0; acertos <= quantidadeEscolhas; acertos += 1) {
    const combinacoesFavoraveis =
      calcularCoeficienteBinomial(quantidadeEscolhas, acertos) *
      calcularCoeficienteBinomial(
        TOTAL_NUMEROS_KENO - quantidadeEscolhas,
        QUANTIDADE_SORTEADA_KENO - acertos,
      );
    probabilidades.push(combinacoesFavoraveis / totalCombinacoes);
  }

  return probabilidades;
}

export function calcularRtpTabelaKeno(
  quantidadeEscolhas: QuantidadeEscolhasKeno,
  multiplicadores: readonly number[],
): number {
  const probabilidades = calcularProbabilidadesAcertosKeno(quantidadeEscolhas);
  let retornoEsperado = 0;

  for (let acertos = 0; acertos < probabilidades.length; acertos += 1) {
    retornoEsperado +=
      (probabilidades[acertos] ?? 0) * (multiplicadores[acertos] ?? 0);
  }

  return arredondarDecimal(retornoEsperado * 100, 4);
}

export function calcularMultiplicadoresKeno(
  quantidadeEscolhas: QuantidadeEscolhasKeno,
  risco: RiscoKeno,
  rtpAlvoPercentual = RTP_ALVO_KENO_PERCENTUAL,
): number[] {
  validarRiscoKeno(risco);
  const base = [...TABELAS_MULTIPLICADORES_BASE_KENO[quantidadeEscolhas][risco]];

  if (Math.abs(rtpAlvoPercentual - RTP_ALVO_KENO_PERCENTUAL) < 1e-6) {
    return base;
  }

  const rtpBase = calcularRtpTabelaKeno(quantidadeEscolhas, base);
  const fatorEscala = rtpAlvoPercentual / rtpBase;

  return base.map((mult) =>
    mult <= 0 ? 0 : Math.max(0.01, Math.round(mult * fatorEscala * 100) / 100),
  );
}

/**
 * Sorteia 10 números únicos entre 1 e 36 utilizando embaralhamento criptográfico parcial,
 * preservando a ordem exata da extração para revelação sequencial.
 */
export function sortearNumerosKeno(): number[] {
  const urna = Array.from({ length: TOTAL_NUMEROS_KENO }, (_, i) => i + 1);

  for (let i = 0; i < QUANTIDADE_SORTEADA_KENO; i += 1) {
    const j = randomInt(i, TOTAL_NUMEROS_KENO);
    const temp = urna[i]!;
    urna[i] = urna[j]!;
    urna[j] = temp;
  }

  return urna.slice(0, QUANTIDADE_SORTEADA_KENO);
}

export function avaliarApostaKeno(
  entrada: EntradaAvaliacaoKeno,
  numerosSorteados: number[],
  opcoes: OpcoesMatematicaKeno = {},
): ResultadoAvaliacaoKeno {
  const numerosEscolhidos = validarNumerosEscolhidosKeno(
    entrada.numerosEscolhidos,
  );
  const risco = validarRiscoKeno(entrada.risco);

  if (
    !Array.isArray(numerosSorteados) ||
    numerosSorteados.length !== QUANTIDADE_SORTEADA_KENO
  ) {
    throw new ErroAplicacao(
      'Quantidade inválida de números sorteados no Keno.',
      500,
      'ERRO_INTERNO_KENO',
    );
  }

  const conjuntoSorteado = new Set<number>();
  for (const n of numerosSorteados) {
    if (!Number.isInteger(n) || n < 1 || n > TOTAL_NUMEROS_KENO) {
      throw new ErroAplicacao(
        'Número sorteado fora do intervalo permitido no Keno.',
        500,
        'ERRO_INTERNO_KENO',
      );
    }
    if (conjuntoSorteado.has(n)) {
      throw new ErroAplicacao(
        'Números sorteados duplicados no Keno.',
        500,
        'ERRO_INTERNO_KENO',
      );
    }
    conjuntoSorteado.add(n);
  }

  const quantidadeEscolhas = numerosEscolhidos.length as QuantidadeEscolhasKeno;
  const rtpAlvo = opcoes.rtpAlvoPercentual ?? RTP_ALVO_KENO_PERCENTUAL;
  const multiplicadoresTabela = calcularMultiplicadoresKeno(
    quantidadeEscolhas,
    risco,
    rtpAlvo,
  );
  const rtpTeoricoPercentual = calcularRtpTabelaKeno(
    quantidadeEscolhas,
    multiplicadoresTabela,
  );
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);

  const numerosAcertados = numerosEscolhidos.filter((n) =>
    conjuntoSorteado.has(n),
  );
  const quantidadeAcertos = numerosAcertados.length;
  const multiplicadorAplicado =
    multiplicadoresTabela[quantidadeAcertos] ?? 0;

  const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
  const valorPremioCentavos = Math.floor(
    valorApostadoCentavos * multiplicadorAplicado,
  );
  const lucroLiquidoCentavos = valorPremioCentavos - valorApostadoCentavos;

  return {
    risco,
    numerosEscolhidos,
    numerosSorteados: [...numerosSorteados],
    numerosAcertados,
    quantidadeAcertos,
    multiplicadoresTabela,
    multiplicadorAplicado,
    ganhou: valorPremioCentavos > 0,
    valorApostadoCentavos,
    valorPremioCentavos,
    lucroLiquidoCentavos,
    rtpTeoricoPercentual,
    margemCasaPercentual,
  };
}

export function obterRegrasKeno(opcoes: OpcoesMatematicaKeno = {}) {
  const rtpAlvoPercentual =
    opcoes.rtpAlvoPercentual ?? RTP_ALVO_KENO_PERCENTUAL;
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_KENO_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_KENO_CENTAVOS;

  const tabelas = {} as Record<
    QuantidadeEscolhasKeno,
    Record<
      RiscoKeno,
      {
        multiplicadores: number[];
        probabilidadesPercentuais: number[];
        rtpTeoricoPercentual: number;
      }
    >
  >;

  for (const qtd of QUANTIDADES_ESCOLHAS_KENO) {
    const probs = calcularProbabilidadesAcertosKeno(qtd).map((p) =>
      arredondarDecimal(p * 100, 4),
    );
    tabelas[qtd] = {} as Record<
      RiscoKeno,
      {
        multiplicadores: number[];
        probabilidadesPercentuais: number[];
        rtpTeoricoPercentual: number;
      }
    >;

    for (const risco of RISCOS_KENO_PERMITIDOS) {
      const multiplicadores = calcularMultiplicadoresKeno(
        qtd,
        risco,
        rtpAlvoPercentual,
      );
      tabelas[qtd][risco] = {
        multiplicadores,
        probabilidadesPercentuais: probs,
        rtpTeoricoPercentual: calcularRtpTabelaKeno(qtd, multiplicadores),
      };
    }
  }

  return {
    jogo: 'KENO_MICO' as const,
    nomeExibicao: opcoes.nomeExibicao ?? 'Keno do Mico',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Escolha de 1 a 10 números entre 1 e 36 e defina o nível de risco. Em cada rodada são sorteadas 10 pedras douradas sem reposição; o multiplicador cresce conforme a quantidade de acertos.',
    totalNumeros: TOTAL_NUMEROS_KENO,
    quantidadeSorteada: QUANTIDADE_SORTEADA_KENO,
    maximoEscolhas: MAXIMO_ESCOLHAS_KENO,
    rtpTeoricoAlvoPercentual: arredondarDecimal(rtpAlvoPercentual, 4),
    margemCasaAlvoPercentual: calcularMargemTeoricaCasa(rtpAlvoPercentual),
    limitesAposta: {
      minima: Number((apostaMinimaCentavos / 100).toFixed(2)),
      maxima: Number((apostaMaximaCentavos / 100).toFixed(2)),
      moeda: 'BRL' as const,
    },
    riscosPermitidos: [...RISCOS_KENO_PERMITIDOS],
    tabelas,
  };
}
