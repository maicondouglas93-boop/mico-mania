import { randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import { paraCentavos } from './moeda';

export interface OpcoesMatematicaDinamica {
  rtpAlvoPercentual?: number;
  apostaMinimaCentavos?: number;
  apostaMaximaCentavos?: number;
  nomeExibicao?: string;
  descricaoRegras?: string;
}

export type LinhasPlinko = 8 | 12 | 16;
export type RiscoPlinko = 'BAIXO' | 'MEDIO' | 'ALTO';
export type PassoPlinko = 'E' | 'D';

export const LINHAS_PLINKO_PERMITIDAS: readonly LinhasPlinko[] = [8, 12, 16];
export const RISCOS_PLINKO_PERMITIDOS: readonly RiscoPlinko[] = [
  'BAIXO',
  'MEDIO',
  'ALTO',
];

export const RTP_ALVO_PLINKO_PERCENTUAL = 90;
export const APOSTA_MINIMA_PLINKO_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_PLINKO_CENTAVOS = 100_000; // R$ 1.000,00

/**
 * Metades simétricas dos multiplicadores base calibradas próximo a 90% de RTP teórico.
 * A tabela completa de N+1 slots é formada espelhando os valores do centro para as bordas.
 */
const METADES_MULTIPLICADORES_BASE: Record<
  LinhasPlinko,
  Record<RiscoPlinko, readonly number[]>
> = {
  8: {
    BAIXO: [5.6, 1.92, 1.05, 0.86, 0.48],
    MEDIO: [13, 2.83, 1.23, 0.61, 0.31],
    ALTO: [29, 3.61, 1.35, 0.23, 0.19],
  },
  12: {
    BAIXO: [9.5, 3.29, 1.64, 1.21, 1.04, 0.82, 0.55],
    MEDIO: [33, 10.64, 3.68, 1.74, 1.02, 0.53, 0.29],
    ALTO: [170, 22.56, 7.05, 1.69, 0.6, 0.23, 0.19],
  },
  16: {
    BAIXO: [15, 9.78, 2.3, 1.61, 1.5, 1.27, 1.04, 0.69, 0.57],
    MEDIO: [110, 40.1, 9.78, 4.69, 2.74, 1.37, 0.88, 0.44, 0.29],
    ALTO: [888, 117.5, 23.5, 8.32, 3.53, 1.76, 0.24, 0.2, 0.15],
  },
};

export interface EntradaAvaliacaoPlinko {
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
  valorApostado: number;
}

export interface ResultadoAvaliacaoPlinko {
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
  caminho: PassoPlinko[];
  indiceSlot: number;
  multiplicadoresTabela: number[];
  multiplicadorAplicado: number;
  ganhou: boolean;
  valorApostadoCentavos: number;
  valorPremioCentavos: number;
  lucroLiquidoCentavos: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export function validarLinhasPlinko(linhas: number): LinhasPlinko {
  if (linhas !== 8 && linhas !== 12 && linhas !== 16) {
    throw new ErroAplicacao(
      'Quantidade de linhas do Plinko deve ser 8, 12 ou 16.',
      400,
      'APOSTA_INVALIDA',
    );
  }
  return linhas;
}

export function validarRiscoPlinko(risco: string): RiscoPlinko {
  if (risco !== 'BAIXO' && risco !== 'MEDIO' && risco !== 'ALTO') {
    throw new ErroAplicacao(
      'Nível de risco do Plinko deve ser BAIXO, MEDIO ou ALTO.',
      400,
      'APOSTA_INVALIDA',
    );
  }
  return risco;
}

function calcularCoeficienteBinomial(n: number, k: number): number {
  let resultado = 1;
  for (let i = 1; i <= k; i += 1) {
    resultado = (resultado * (n - i + 1)) / i;
  }
  return resultado;
}

/**
 * Calcula a distribuição binomial exata de probabilidades P(X = k) = C(N, k) / 2^N.
 */
export function calcularProbabilidadesSlotsPlinko(linhas: LinhasPlinko): number[] {
  validarLinhasPlinko(linhas);
  const denominador = Math.pow(2, linhas);
  const probabilidades: number[] = [];

  for (let k = 0; k <= linhas; k += 1) {
    probabilidades.push(calcularCoeficienteBinomial(linhas, k) / denominador);
  }

  return probabilidades;
}

function montarTabelaCompletaBase(
  linhas: LinhasPlinko,
  risco: RiscoPlinko,
): number[] {
  const metade = METADES_MULTIPLICADORES_BASE[linhas][risco];
  return [...metade, ...metade.slice(0, -1).reverse()];
}

/**
 * Calcula o RTP teórico percentual exato para uma tabela de multiplicadores de Plinko.
 */
export function calcularRtpPlinkoTabela(
  linhas: LinhasPlinko,
  multiplicadores: readonly number[],
): number {
  const probabilidades = calcularProbabilidadesSlotsPlinko(linhas);
  let retornoEsperado = 0;

  for (let k = 0; k < probabilidades.length; k += 1) {
    retornoEsperado += (probabilidades[k] ?? 0) * (multiplicadores[k] ?? 0);
  }

  return arredondarDecimal(retornoEsperado * 100, 4);
}

/**
 * Retorna a tabela completa de multiplicadores escalonada exatamente para o RTP alvo configurado.
 */
export function calcularMultiplicadoresPlinko(
  linhas: LinhasPlinko,
  risco: RiscoPlinko,
  rtpAlvoPercentual = RTP_ALVO_PLINKO_PERCENTUAL,
): number[] {
  validarLinhasPlinko(linhas);
  validarRiscoPlinko(risco);

  const tabelaBase = montarTabelaCompletaBase(linhas, risco);
  if (Math.abs(rtpAlvoPercentual - RTP_ALVO_PLINKO_PERCENTUAL) < 1e-6) {
    return tabelaBase;
  }
  const rtpBase = calcularRtpPlinkoTabela(linhas, tabelaBase);
  const fatorEscala = rtpAlvoPercentual / rtpBase;

  return tabelaBase.map((mult) =>
    Math.max(0.01, Math.round(mult * fatorEscala * 100) / 100),
  );
}

/**
 * Sorteia criptograficamente N decisões binárias independentes ('E' ou 'D').
 */
export function sortearCaminhoPlinko(linhas: LinhasPlinko): PassoPlinko[] {
  validarLinhasPlinko(linhas);
  const caminho: PassoPlinko[] = [];
  for (let i = 0; i < linhas; i += 1) {
    caminho.push(randomInt(0, 2) === 1 ? 'D' : 'E');
  }
  return caminho;
}

/**
 * Avalia uma jogada completa de Plinko dado um caminho sorteado no servidor.
 */
export function avaliarApostaPlinko(
  entrada: EntradaAvaliacaoPlinko,
  caminho: PassoPlinko[],
  opcoes: OpcoesMatematicaDinamica = {},
): ResultadoAvaliacaoPlinko {
  const linhas = validarLinhasPlinko(entrada.linhas);
  const risco = validarRiscoPlinko(entrada.risco);

  if (caminho.length !== linhas) {
    throw new ErroAplicacao(
      'Caminho sorteado incompatível com o número de linhas do Plinko.',
      500,
      'ERRO_INTERNO_PLINKO',
    );
  }

  for (const passo of caminho) {
    if (passo !== 'E' && passo !== 'D') {
      throw new ErroAplicacao(
        'Passo inválido no caminho sorteado do Plinko.',
        500,
        'ERRO_INTERNO_PLINKO',
      );
    }
  }

  const rtpConfiguradoPercentual =
    opcoes.rtpAlvoPercentual ?? RTP_ALVO_PLINKO_PERCENTUAL;
  const multiplicadoresTabela = calcularMultiplicadoresPlinko(
    linhas,
    risco,
    rtpConfiguradoPercentual,
  );
  const rtpTeoricoPercentual = calcularRtpPlinkoTabela(
    linhas,
    multiplicadoresTabela,
  );
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);

  const indiceSlot = caminho.reduce(
    (acumulado, passo) => acumulado + (passo === 'D' ? 1 : 0),
    0,
  );
  const multiplicadorAplicado = multiplicadoresTabela[indiceSlot] ?? 0;

  const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
  const valorPremioCentavos = Math.floor(
    valorApostadoCentavos * multiplicadorAplicado,
  );
  const lucroLiquidoCentavos = valorPremioCentavos - valorApostadoCentavos;

  return {
    linhas,
    risco,
    caminho: [...caminho],
    indiceSlot,
    multiplicadoresTabela,
    multiplicadorAplicado,
    ganhou: valorPremioCentavos >= valorApostadoCentavos,
    valorApostadoCentavos,
    valorPremioCentavos,
    lucroLiquidoCentavos,
    rtpTeoricoPercentual,
    margemCasaPercentual,
  };
}

/**
 * Retorna as regras transparentes, limites e tabelas completas de multiplicadores por risco/linhas.
 */
export function obterRegrasPlinko(opcoes: OpcoesMatematicaDinamica = {}) {
  const rtpAlvoPercentual =
    opcoes.rtpAlvoPercentual ?? RTP_ALVO_PLINKO_PERCENTUAL;
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_PLINKO_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_PLINKO_CENTAVOS;

  const tabelas = {} as Record<
    LinhasPlinko,
    Record<
      RiscoPlinko,
      {
        multiplicadores: number[];
        rtpTeoricoPercentual: number;
      }
    >
  >;

  for (const linhas of LINHAS_PLINKO_PERMITIDAS) {
    tabelas[linhas] = {} as Record<
      RiscoPlinko,
      { multiplicadores: number[]; rtpTeoricoPercentual: number }
    >;

    for (const risco of RISCOS_PLINKO_PERMITIDOS) {
      const multiplicadores = calcularMultiplicadoresPlinko(
        linhas,
        risco,
        rtpAlvoPercentual,
      );
      tabelas[linhas][risco] = {
        multiplicadores,
        rtpTeoricoPercentual: calcularRtpPlinkoTabela(linhas, multiplicadores),
      };
    }
  }

  return {
    jogo: 'PLINKO' as const,
    nomeExibicao: opcoes.nomeExibicao ?? 'Plinko Mico',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Solte a bola do topo da pirâmide de pinos. Cada pino desvia aleatoriamente para a esquerda ou direita até cair em um multiplicador na base.',
    rtpTeoricoAlvoPercentual: arredondarDecimal(rtpAlvoPercentual, 4),
    margemCasaAlvoPercentual: calcularMargemTeoricaCasa(rtpAlvoPercentual),
    limitesAposta: {
      minima: Number((apostaMinimaCentavos / 100).toFixed(2)),
      maxima: Number((apostaMaximaCentavos / 100).toFixed(2)),
      moeda: 'BRL' as const,
    },
    linhasPermitidas: [...LINHAS_PLINKO_PERMITIDAS],
    riscosPermitidos: [...RISCOS_PLINKO_PERMITIDOS],
    tabelas,
  };
}
