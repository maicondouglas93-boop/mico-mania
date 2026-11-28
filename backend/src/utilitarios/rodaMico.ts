import { randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import { paraCentavos } from './moeda';

export interface OpcoesMatematicaRoda {
  rtpAlvoPercentual?: number;
  apostaMinimaCentavos?: number;
  apostaMaximaCentavos?: number;
  nomeExibicao?: string;
  descricaoRegras?: string;
}

export type SegmentosRoda = 10 | 20 | 30;
export type RiscoRoda = 'BAIXO' | 'MEDIO' | 'ALTO';
export type CorSegmentoRoda =
  | 'CINZA'
  | 'AZUL'
  | 'VERDE'
  | 'ROXO'
  | 'OURO';

export const SEGMENTOS_RODA_PERMITIDOS: readonly SegmentosRoda[] = [10, 20, 30];
export const RISCOS_RODA_PERMITIDOS: readonly RiscoRoda[] = [
  'BAIXO',
  'MEDIO',
  'ALTO',
];

export const RTP_ALVO_RODA_PERCENTUAL = 90;
export const APOSTA_MINIMA_RODA_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_RODA_CENTAVOS = 100_000; // R$ 1.000,00

interface FaixaBaseRoda {
  quantidade: number;
  multiplicadorBase: number;
  cor: CorSegmentoRoda;
}

/**
 * Distribuições discretas exatas calibradas em 90,0000% de RTP teórico:
 * - Para N=10, soma(quantidade * multiplicadorBase) = 9.00
 * - Para N=20, soma(quantidade * multiplicadorBase) = 18.00
 * - Para N=30, soma(quantidade * multiplicadorBase) = 27.00
 */
const DISTRIBUICOES_BASE_RODA: Record<
  SegmentosRoda,
  Record<RiscoRoda, readonly FaixaBaseRoda[]>
> = {
  10: {
    BAIXO: [
      { quantidade: 2, multiplicadorBase: 0, cor: 'CINZA' },
      { quantidade: 6, multiplicadorBase: 1.05, cor: 'AZUL' },
      { quantidade: 1, multiplicadorBase: 1.2, cor: 'VERDE' },
      { quantidade: 1, multiplicadorBase: 1.5, cor: 'OURO' },
    ],
    MEDIO: [
      { quantidade: 5, multiplicadorBase: 0, cor: 'CINZA' },
      { quantidade: 2, multiplicadorBase: 1.35, cor: 'AZUL' },
      { quantidade: 2, multiplicadorBase: 1.8, cor: 'VERDE' },
      { quantidade: 1, multiplicadorBase: 2.7, cor: 'OURO' },
    ],
    ALTO: [
      { quantidade: 9, multiplicadorBase: 0, cor: 'CINZA' },
      { quantidade: 1, multiplicadorBase: 9.0, cor: 'OURO' },
    ],
  },
  20: {
    BAIXO: [
      { quantidade: 4, multiplicadorBase: 0, cor: 'CINZA' },
      { quantidade: 12, multiplicadorBase: 1.05, cor: 'AZUL' },
      { quantidade: 3, multiplicadorBase: 1.2, cor: 'VERDE' },
      { quantidade: 1, multiplicadorBase: 1.8, cor: 'OURO' },
    ],
    MEDIO: [
      { quantidade: 10, multiplicadorBase: 0, cor: 'CINZA' },
      { quantidade: 5, multiplicadorBase: 1.3, cor: 'AZUL' },
      { quantidade: 3, multiplicadorBase: 1.8, cor: 'VERDE' },
      { quantidade: 1, multiplicadorBase: 2.5, cor: 'ROXO' },
      { quantidade: 1, multiplicadorBase: 3.6, cor: 'OURO' },
    ],
    ALTO: [
      { quantidade: 18, multiplicadorBase: 0, cor: 'CINZA' },
      { quantidade: 1, multiplicadorBase: 3.0, cor: 'ROXO' },
      { quantidade: 1, multiplicadorBase: 15.0, cor: 'OURO' },
    ],
  },
  30: {
    BAIXO: [
      { quantidade: 6, multiplicadorBase: 0, cor: 'CINZA' },
      { quantidade: 18, multiplicadorBase: 1.05, cor: 'AZUL' },
      { quantidade: 5, multiplicadorBase: 1.2, cor: 'VERDE' },
      { quantidade: 1, multiplicadorBase: 2.1, cor: 'OURO' },
    ],
    MEDIO: [
      { quantidade: 15, multiplicadorBase: 0, cor: 'CINZA' },
      { quantidade: 8, multiplicadorBase: 1.35, cor: 'AZUL' },
      { quantidade: 4, multiplicadorBase: 1.8, cor: 'VERDE' },
      { quantidade: 2, multiplicadorBase: 2.5, cor: 'ROXO' },
      { quantidade: 1, multiplicadorBase: 4.0, cor: 'OURO' },
    ],
    ALTO: [
      { quantidade: 28, multiplicadorBase: 0, cor: 'CINZA' },
      { quantidade: 1, multiplicadorBase: 2.0, cor: 'ROXO' },
      { quantidade: 1, multiplicadorBase: 25.0, cor: 'OURO' },
    ],
  },
};

export interface FatiaRoda {
  indice: number;
  multiplicador: number;
  cor: CorSegmentoRoda;
}

export interface FaixaMultiplicadorRoda {
  multiplicador: number;
  cor: CorSegmentoRoda;
  quantidadeFatias: number;
}

export interface EntradaAvaliacaoRoda {
  segmentos: SegmentosRoda;
  risco: RiscoRoda;
  valorApostado: number;
}

export interface ResultadoAvaliacaoRoda {
  segmentos: SegmentosRoda;
  risco: RiscoRoda;
  indiceSegmento: number;
  corSegmento: CorSegmentoRoda;
  multiplicadorAplicado: number;
  fatias: FatiaRoda[];
  ganhou: boolean;
  valorApostadoCentavos: number;
  valorPremioCentavos: number;
  lucroLiquidoCentavos: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export function validarSegmentosRoda(segmentos: number): SegmentosRoda {
  if (segmentos !== 10 && segmentos !== 20 && segmentos !== 30) {
    throw new ErroAplicacao(
      'Quantidade de segmentos da Roda deve ser 10, 20 ou 30.',
      400,
      'APOSTA_INVALIDA',
    );
  }
  return segmentos;
}

export function validarRiscoRoda(risco: string): RiscoRoda {
  if (risco !== 'BAIXO' && risco !== 'MEDIO' && risco !== 'ALTO') {
    throw new ErroAplicacao(
      'Nível de risco da Roda deve ser BAIXO, MEDIO ou ALTO.',
      400,
      'APOSTA_INVALIDA',
    );
  }
  return risco;
}

function intercalarExtremos<T>(listaOrdenadaDesc: T[]): T[] {
  const resultado: T[] = [];
  let esq = 0;
  let dir = listaOrdenadaDesc.length - 1;
  let pegarMaior = true;

  while (esq <= dir) {
    if (pegarMaior) {
      resultado.push(listaOrdenadaDesc[esq]!);
      esq += 1;
    } else {
      resultado.push(listaOrdenadaDesc[dir]!);
      dir -= 1;
    }
    pegarMaior = !pegarMaior;
  }

  return resultado;
}

/**
 * Monta a roda completa de N fatias (0 .. N-1) distribuindo simetricamente zeros e prêmios,
 * mantendo sempre o maior prêmio no índice 0 (topo 12h da roda).
 */
export function construirFatiasRoda(
  segmentos: SegmentosRoda,
  risco: RiscoRoda,
  rtpAlvoPercentual = RTP_ALVO_RODA_PERCENTUAL,
): FatiaRoda[] {
  validarSegmentosRoda(segmentos);
  validarRiscoRoda(risco);

  const faixas = DISTRIBUICOES_BASE_RODA[segmentos][risco];
  const escala =
    Math.abs(rtpAlvoPercentual - RTP_ALVO_RODA_PERCENTUAL) < 1e-6
      ? 1
      : rtpAlvoPercentual / RTP_ALVO_RODA_PERCENTUAL;

  const zeros: { multiplicador: number; cor: CorSegmentoRoda }[] = [];
  const premiosDesc: { multiplicador: number; cor: CorSegmentoRoda }[] = [];

  const faixasPremiadas = [...faixas]
    .filter((f) => f.multiplicadorBase > 0)
    .sort((a, b) => b.multiplicadorBase - a.multiplicadorBase);

  for (const f of faixas) {
    if (f.multiplicadorBase === 0) {
      for (let i = 0; i < f.quantidade; i += 1) {
        zeros.push({ multiplicador: 0, cor: 'CINZA' });
      }
    }
  }

  for (const f of faixasPremiadas) {
    const mult =
      escala === 1
        ? f.multiplicadorBase
        : Math.max(0.01, Math.round(f.multiplicadorBase * escala * 100) / 100);
    for (let i = 0; i < f.quantidade; i += 1) {
      premiosDesc.push({ multiplicador: mult, cor: f.cor });
    }
  }

  const premiosIntercalados = intercalarExtremos(premiosDesc);
  const posicoes: ({ multiplicador: number; cor: CorSegmentoRoda } | null)[] =
    Array.from({ length: segmentos }, () => null);

  if (premiosIntercalados.length <= zeros.length) {
    const w = premiosIntercalados.length;
    for (let j = 0; j < w; j += 1) {
      const idx = Math.floor((j * segmentos) / w);
      posicoes[idx] = premiosIntercalados[j]!;
    }
    let zIdx = 0;
    for (let i = 0; i < segmentos; i += 1) {
      if (!posicoes[i]) {
        posicoes[i] = zeros[zIdx++] ?? { multiplicador: 0, cor: 'CINZA' };
      }
    }
  } else {
    const q = zeros.length;
    for (let j = 0; j < q; j += 1) {
      const idx = Math.floor(((j + 0.5) * segmentos) / q);
      posicoes[idx] = zeros[j]!;
    }
    let pIdx = 0;
    for (let i = 0; i < segmentos; i += 1) {
      if (!posicoes[i]) {
        posicoes[i] = premiosIntercalados[pIdx++]!;
      }
    }
  }

  return posicoes.map((item, indice) => ({
    indice,
    multiplicador: item?.multiplicador ?? 0,
    cor: item?.cor ?? 'CINZA',
  }));
}

export function resumirFaixasRoda(fatias: readonly FatiaRoda[]): FaixaMultiplicadorRoda[] {
  const mapa = new Map<string, FaixaMultiplicadorRoda>();
  for (const fatia of fatias) {
    const chave = `${fatia.cor}:${fatia.multiplicador}`;
    const atual = mapa.get(chave);
    if (atual) {
      atual.quantidadeFatias += 1;
    } else {
      mapa.set(chave, {
        multiplicador: fatia.multiplicador,
        cor: fatia.cor,
        quantidadeFatias: 1,
      });
    }
  }
  return Array.from(mapa.values()).sort(
    (a, b) => a.multiplicador - b.multiplicador,
  );
}

export function calcularRtpFatiasRoda(fatias: readonly FatiaRoda[]): number {
  if (fatias.length === 0) return 0;
  const soma = fatias.reduce((acc, f) => acc + f.multiplicador, 0);
  return arredondarDecimal((soma / fatias.length) * 100, 4);
}

export function sortearSegmentoRoda(segmentos: SegmentosRoda): number {
  validarSegmentosRoda(segmentos);
  return randomInt(0, segmentos);
}

export function avaliarApostaRoda(
  entrada: EntradaAvaliacaoRoda,
  indiceSegmento: number,
  opcoes: OpcoesMatematicaRoda = {},
): ResultadoAvaliacaoRoda {
  const segmentos = validarSegmentosRoda(entrada.segmentos);
  const risco = validarRiscoRoda(entrada.risco);

  if (
    !Number.isInteger(indiceSegmento) ||
    indiceSegmento < 0 ||
    indiceSegmento >= segmentos
  ) {
    throw new ErroAplicacao(
      'Segmento sorteado inválido para a Roda do Mico.',
      500,
      'ERRO_INTERNO_RODA',
    );
  }

  const rtpAlvo = opcoes.rtpAlvoPercentual ?? RTP_ALVO_RODA_PERCENTUAL;
  const fatias = construirFatiasRoda(segmentos, risco, rtpAlvo);
  const rtpTeoricoPercentual = calcularRtpFatiasRoda(fatias);
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);

  const fatiaSorteada = fatias[indiceSegmento]!;
  const multiplicadorAplicado = fatiaSorteada.multiplicador;
  const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
  const valorPremioCentavos = Math.floor(
    valorApostadoCentavos * multiplicadorAplicado,
  );
  const lucroLiquidoCentavos = valorPremioCentavos - valorApostadoCentavos;

  return {
    segmentos,
    risco,
    indiceSegmento,
    corSegmento: fatiaSorteada.cor,
    multiplicadorAplicado,
    fatias,
    ganhou: valorPremioCentavos > 0,
    valorApostadoCentavos,
    valorPremioCentavos,
    lucroLiquidoCentavos,
    rtpTeoricoPercentual,
    margemCasaPercentual,
  };
}

export function obterRegrasRoda(opcoes: OpcoesMatematicaRoda = {}) {
  const rtpAlvoPercentual =
    opcoes.rtpAlvoPercentual ?? RTP_ALVO_RODA_PERCENTUAL;
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_RODA_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_RODA_CENTAVOS;

  const tabelas = {} as Record<
    SegmentosRoda,
    Record<
      RiscoRoda,
      {
        fatias: FatiaRoda[];
        faixas: FaixaMultiplicadorRoda[];
        rtpTeoricoPercentual: number;
      }
    >
  >;

  for (const seg of SEGMENTOS_RODA_PERMITIDOS) {
    tabelas[seg] = {} as Record<
      RiscoRoda,
      {
        fatias: FatiaRoda[];
        faixas: FaixaMultiplicadorRoda[];
        rtpTeoricoPercentual: number;
      }
    >;

    for (const risco of RISCOS_RODA_PERMITIDOS) {
      const fatias = construirFatiasRoda(seg, risco, rtpAlvoPercentual);
      tabelas[seg][risco] = {
        fatias,
        faixas: resumirFaixasRoda(fatias),
        rtpTeoricoPercentual: calcularRtpFatiasRoda(fatias),
      };
    }
  }

  return {
    jogo: 'RODA_MICO' as const,
    nomeExibicao: opcoes.nomeExibicao ?? 'Roda do Mico',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Escolha o número de fatias (10, 20 ou 30) e o nível de risco. Gire a roda dourada para parar em um multiplicador instantâneo.',
    rtpTeoricoAlvoPercentual: arredondarDecimal(rtpAlvoPercentual, 4),
    margemCasaAlvoPercentual: calcularMargemTeoricaCasa(rtpAlvoPercentual),
    limitesAposta: {
      minima: Number((apostaMinimaCentavos / 100).toFixed(2)),
      maxima: Number((apostaMaximaCentavos / 100).toFixed(2)),
      moeda: 'BRL' as const,
    },
    segmentosPermitidos: [...SEGMENTOS_RODA_PERMITIDOS],
    riscosPermitidos: [...RISCOS_RODA_PERMITIDOS],
    tabelas,
  };
}
