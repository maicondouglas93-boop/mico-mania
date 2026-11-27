import { randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { DesfechoMatematico } from '../modelos/matematicaModelo';
import { arredondarDecimal, calcularResumoMatematicoJogo } from './calculos';
import { paraCentavos } from './moeda';

export interface OpcoesMatematicaDinamica {
  rtpAlvoPercentual?: number;
  apostaMinimaCentavos?: number;
  apostaMaximaCentavos?: number;
  nomeExibicao?: string;
  descricaoRegras?: string;
}

export type SimboloCacaNiquel =
  | 'SETE'
  | 'COROA'
  | 'MOEDA'
  | 'BANANA'
  | 'FOLHA';

export type CombinacaoPremioCacaNiquel =
  | 'TRIO_SETE'
  | 'TRIO_COROA'
  | 'TRIO_MOEDA'
  | 'TRIO_BANANA'
  | 'TRIO_FOLHA'
  | 'DUPLA_SETE'
  | 'DUPLA_COROA'
  | 'DUPLA_MOEDA'
  | 'SEM_PREMIO';

export const APOSTA_MINIMA_CACA_NIQUEL_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_CACA_NIQUEL_CENTAVOS = 50_000; // R$ 500,00

/**
 * Fita oficial de 20 posições de cada um dos 3 rolos independentes (8.000 combinações).
 */
export const ROLO_CACA_NIQUEL: readonly SimboloCacaNiquel[] = [
  'SETE',
  'COROA',
  'COROA',
  'MOEDA',
  'MOEDA',
  'MOEDA',
  'MOEDA',
  'BANANA',
  'BANANA',
  'BANANA',
  'BANANA',
  'BANANA',
  'BANANA',
  'FOLHA',
  'FOLHA',
  'FOLHA',
  'FOLHA',
  'FOLHA',
  'FOLHA',
  'FOLHA',
];

const TOTAL_COMBINACOES = 20 * 20 * 20; // 8.000

interface EspecificacaoPremioCacaNiquel {
  combinacao: CombinacaoPremioCacaNiquel;
  descricao: string;
  ocorrenciasEm8000: number;
  multiplicadorRetornoTotal: number;
}

const TABELA_PREMIOS_CACA_NIQUEL: readonly EspecificacaoPremioCacaNiquel[] = [
  {
    combinacao: 'TRIO_SETE',
    descricao: '3x Sete (777 Jackpot)',
    ocorrenciasEm8000: 1,
    multiplicadorRetornoTotal: 500,
  },
  {
    combinacao: 'TRIO_COROA',
    descricao: '3x Coroa Real',
    ocorrenciasEm8000: 8,
    multiplicadorRetornoTotal: 100,
  },
  {
    combinacao: 'TRIO_MOEDA',
    descricao: '3x Moeda Mico',
    ocorrenciasEm8000: 64,
    multiplicadorRetornoTotal: 25,
  },
  {
    combinacao: 'TRIO_BANANA',
    descricao: '3x Banana Dourada',
    ocorrenciasEm8000: 216,
    multiplicadorRetornoTotal: 8,
  },
  {
    combinacao: 'TRIO_FOLHA',
    descricao: '3x Folha Tropical',
    ocorrenciasEm8000: 343,
    multiplicadorRetornoTotal: 4,
  },
  {
    combinacao: 'DUPLA_SETE',
    descricao: '2x Sete (7)',
    ocorrenciasEm8000: 57,
    multiplicadorRetornoTotal: 8,
  },
  {
    combinacao: 'DUPLA_COROA',
    descricao: '2x Coroa Real',
    ocorrenciasEm8000: 216,
    multiplicadorRetornoTotal: 2.5,
  },
  {
    combinacao: 'DUPLA_MOEDA',
    descricao: '2x Moeda Mico (Empate / Devolução)',
    ocorrenciasEm8000: 768,
    multiplicadorRetornoTotal: 1,
  },
  {
    combinacao: 'SEM_PREMIO',
    descricao: 'Sem combinação premiada',
    ocorrenciasEm8000: 6327,
    multiplicadorRetornoTotal: 0,
  },
];

const MAPA_PREMIOS = new Map<
  CombinacaoPremioCacaNiquel,
  EspecificacaoPremioCacaNiquel
>(TABELA_PREMIOS_CACA_NIQUEL.map((item) => [item.combinacao, item]));

const DESFECHOS_MATEMATICOS: readonly DesfechoMatematico[] =
  TABELA_PREMIOS_CACA_NIQUEL.map((item) => ({
    rotulo: item.combinacao,
    probabilidade: item.ocorrenciasEm8000 / TOTAL_COMBINACOES,
    multiplicadorRetornoTotal: item.multiplicadorRetornoTotal,
  }));

const RTP_BASE_CACA_NIQUEL = 97.05;

function obterMultiplicadorAjustadoSlot(
  multiplicadorBase: number,
  rtpAlvoPercentual?: number,
): number {
  if (
    multiplicadorBase <= 0 ||
    rtpAlvoPercentual === undefined ||
    Math.abs(rtpAlvoPercentual - RTP_BASE_CACA_NIQUEL) < 0.001
  ) {
    return multiplicadorBase;
  }

  return arredondarDecimal(
    multiplicadorBase * (rtpAlvoPercentual / RTP_BASE_CACA_NIQUEL),
    4,
  );
}

function obterResumoCacaNiquelDinamico(rtpAlvoPercentual?: number) {
  const desfechos: DesfechoMatematico[] = TABELA_PREMIOS_CACA_NIQUEL.map(
    (item) => ({
      rotulo: item.combinacao,
      probabilidade: item.ocorrenciasEm8000 / TOTAL_COMBINACOES,
      multiplicadorRetornoTotal: obterMultiplicadorAjustadoSlot(
        item.multiplicadorRetornoTotal,
        rtpAlvoPercentual,
      ),
    }),
  );
  return calcularResumoMatematicoJogo(desfechos);
}

/**
 * Sorteia independentemente 3 símbolos usando `node:crypto.randomInt(0, 20)`.
 */
export function sortearRolosCacaNiquel(): [
  SimboloCacaNiquel,
  SimboloCacaNiquel,
  SimboloCacaNiquel,
] {
  const s1 = ROLO_CACA_NIQUEL[randomInt(0, ROLO_CACA_NIQUEL.length)]!;
  const s2 = ROLO_CACA_NIQUEL[randomInt(0, ROLO_CACA_NIQUEL.length)]!;
  const s3 = ROLO_CACA_NIQUEL[randomInt(0, ROLO_CACA_NIQUEL.length)]!;
  return [s1, s2, s3];
}

/**
 * Retorna as regras transparentes, distribuição dos rolos, tabela de pagamentos e RTP exato (97,05%).
 */
export function obterRegrasCacaNiquel(opcoes: OpcoesMatematicaDinamica = {}) {
  const resumo = obterResumoCacaNiquelDinamico(opcoes.rtpAlvoPercentual);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_CACA_NIQUEL_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_CACA_NIQUEL_CENTAVOS;

  return {
    jogo: 'CACA_NIQUEL',
    nomeExibicao: opcoes.nomeExibicao ?? 'Caça-Níquel Mico Mania 777',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Máquina oficial do Mico Mania com 3 rolos clássicos e combinação máxima no trio 777.',
    posicoesPorRolo: ROLO_CACA_NIQUEL.length,
    totalCombinacoes: TOTAL_COMBINACOES,
    moeda: 'BRL',
    limitesAposta: {
      minima: apostaMinimaCentavos / 100,
      maxima: apostaMaximaCentavos / 100,
    },
    rtpTeoricoPercentual: resumo.rtpTeoricoPercentual,
    margemCasaPercentual: resumo.margemCasaPercentual,
    rng: 'Gerador criptográfico auditado',
    distribuicaoRolo: {
      SETE: 1,
      COROA: 2,
      MOEDA: 4,
      BANANA: 6,
      FOLHA: 7,
    },
    tabelaPagamentos: TABELA_PREMIOS_CACA_NIQUEL.filter(
      (item) => item.multiplicadorRetornoTotal > 0,
    ).map((item) => ({
      combinacao: item.combinacao,
      descricao: item.descricao,
      probabilidadePercentual: Number(
        ((item.ocorrenciasEm8000 / TOTAL_COMBINACOES) * 100).toFixed(4),
      ),
      multiplicadorRetornoTotal: obterMultiplicadorAjustadoSlot(
        item.multiplicadorRetornoTotal,
        opcoes.rtpAlvoPercentual,
      ),
    })),
  };
}

function classificarCombinacao(
  rolos: readonly [SimboloCacaNiquel, SimboloCacaNiquel, SimboloCacaNiquel],
): CombinacaoPremioCacaNiquel {
  const contagens: Record<SimboloCacaNiquel, number> = {
    SETE: 0,
    COROA: 0,
    MOEDA: 0,
    BANANA: 0,
    FOLHA: 0,
  };

  for (const simbolo of rolos) {
    contagens[simbolo] += 1;
  }

  if (contagens.SETE === 3) return 'TRIO_SETE';
  if (contagens.COROA === 3) return 'TRIO_COROA';
  if (contagens.MOEDA === 3) return 'TRIO_MOEDA';
  if (contagens.BANANA === 3) return 'TRIO_BANANA';
  if (contagens.FOLHA === 3) return 'TRIO_FOLHA';
  if (contagens.SETE === 2) return 'DUPLA_SETE';
  if (contagens.COROA === 2) return 'DUPLA_COROA';
  if (contagens.MOEDA === 2) return 'DUPLA_MOEDA';

  return 'SEM_PREMIO';
}

export interface ResultadoAvaliacaoCacaNiquel {
  ganhou: boolean;
  rolos: [SimboloCacaNiquel, SimboloCacaNiquel, SimboloCacaNiquel];
  combinacao: CombinacaoPremioCacaNiquel;
  descricaoCombinacao: string;
  multiplicadorAplicado: number;
  valorApostadoCentavos: number;
  valorPremioCentavos: number;
  lucroLiquidoCentavos: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

/**
 * Valida a aposta e avalia o resultado dos 3 rolos sorteados contra a tabela fechada.
 */
export function avaliarGiroCacaNiquel(
  valorApostado: number,
  rolos: [SimboloCacaNiquel, SimboloCacaNiquel, SimboloCacaNiquel],
  opcoes: OpcoesMatematicaDinamica = {},
): ResultadoAvaliacaoCacaNiquel {
  const valorApostadoCentavos = paraCentavos(valorApostado);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_CACA_NIQUEL_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_CACA_NIQUEL_CENTAVOS;

  if (
    valorApostadoCentavos < apostaMinimaCentavos ||
    valorApostadoCentavos > apostaMaximaCentavos
  ) {
    throw new ErroAplicacao(
      `O valor da aposta deve estar entre R$ ${(apostaMinimaCentavos / 100).toFixed(2)} e R$ ${(apostaMaximaCentavos / 100).toFixed(2)}.`,
      400,
      'APOSTA_FORA_DO_LIMITE',
    );
  }

  const combinacao = classificarCombinacao(rolos);
  const spec = MAPA_PREMIOS.get(combinacao)!;
  const resumo = obterResumoCacaNiquelDinamico(opcoes.rtpAlvoPercentual);
  const multiplicadorAjustado = obterMultiplicadorAjustadoSlot(
    spec.multiplicadorRetornoTotal,
    opcoes.rtpAlvoPercentual,
  );

  const multiplicadorDezMilesimos = Math.round(multiplicadorAjustado * 10_000);
  const valorPremioCentavos = Math.floor(
    (valorApostadoCentavos * multiplicadorDezMilesimos) / 10_000,
  );

  return {
    ganhou: valorPremioCentavos > 0,
    rolos,
    combinacao,
    descricaoCombinacao: spec.descricao,
    multiplicadorAplicado: multiplicadorAjustado,
    valorApostadoCentavos,
    valorPremioCentavos,
    lucroLiquidoCentavos: valorPremioCentavos - valorApostadoCentavos,
    rtpTeoricoPercentual: resumo.rtpTeoricoPercentual,
    margemCasaPercentual: resumo.margemCasaPercentual,
  };
}
