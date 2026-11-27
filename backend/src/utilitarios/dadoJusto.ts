import { randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import type {
  DirecaoDado,
  EntradaApostaDadoJusto,
} from '../modelos/dadoJustoModelo';
import { calcularMargemTeoricaCasa, calcularResumoApostaSimples } from './calculos';
import { paraCentavos } from './moeda';

export interface OpcoesMatematicaDinamica {
  rtpAlvoPercentual?: number;
  apostaMinimaCentavos?: number;
  apostaMaximaCentavos?: number;
  nomeExibicao?: string;
  descricaoRegras?: string;
}

export const RTP_ALVO_DADO_JUSTO = 0.98;
export const ALVO_MINIMO_DADO = 2;
export const ALVO_MAXIMO_DADO = 98;
export const APOSTA_MINIMA_DADO_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_DADO_CENTAVOS = 100_000; // R$ 1.000,00

const TOTAL_ESTADOS_DADO = 10_000;

function validarAlvoDado(alvo: number): void {
  if (!Number.isInteger(alvo) || alvo < ALVO_MINIMO_DADO || alvo > ALVO_MAXIMO_DADO) {
    throw new ErroAplicacao(
      `O alvo do Dado Justo deve ser um número inteiro entre ${ALVO_MINIMO_DADO} e ${ALVO_MAXIMO_DADO}.`,
      400,
      'APOSTA_INVALIDA',
    );
  }
}

/**
 * Calcula a probabilidade de vitória (entre 0 e 1) para a direção e alvo informados.
 */
export function calcularProbabilidadeDadoJusto(
  alvo: number,
  direcao: DirecaoDado,
): number {
  validarAlvoDado(alvo);
  return direcao === 'ABAIXO' ? alvo / 100 : (100 - alvo) / 100;
}

/**
 * Calcula o multiplicador de retorno total mantendo o RTP alvo configurado.
 * Trunca na 4ª casa decimal para garantir que o RTP nunca exceda o alvo configurado.
 */
export function calcularMultiplicadorDadoJusto(
  alvo: number,
  direcao: DirecaoDado,
  rtpAlvoFracao = RTP_ALVO_DADO_JUSTO,
): number {
  const probabilidade = calcularProbabilidadeDadoJusto(alvo, direcao);
  return Math.floor((rtpAlvoFracao / probabilidade) * 10_000) / 10_000;
}

/**
 * Sorteia uniformemente um número de 0.00 a 99.99 usando `node:crypto.randomInt`.
 */
export function sortearNumeroDadoJusto(): number {
  return randomInt(0, TOTAL_ESTADOS_DADO) / 100;
}

/**
 * Retorna as regras transparentes, limites, faixa de probabilidade e exemplos do Dado Justo.
 */
export function obterRegrasDadoJusto(opcoes: OpcoesMatematicaDinamica = {}) {
  const rtpTeoricoAlvoPercentual = opcoes.rtpAlvoPercentual ?? 98;
  const rtpAlvoFracao = rtpTeoricoAlvoPercentual / 100;
  const margemCasaAlvoPercentual = calcularMargemTeoricaCasa(
    rtpTeoricoAlvoPercentual,
  );
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_DADO_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_DADO_CENTAVOS;

  const exemplos = [
    { direcao: 'ABAIXO' as const, alvo: 50 },
    { direcao: 'ACIMA' as const, alvo: 75 },
    { direcao: 'ABAIXO' as const, alvo: 25 },
  ].map(({ direcao, alvo }) => {
    const probabilidade = calcularProbabilidadeDadoJusto(alvo, direcao);
    const multiplicadorRetornoTotal = calcularMultiplicadorDadoJusto(
      alvo,
      direcao,
      rtpAlvoFracao,
    );
    const resumo = calcularResumoApostaSimples(
      probabilidade,
      multiplicadorRetornoTotal,
    );

    return {
      direcao,
      alvo,
      probabilidadeVitoriaPercentual: Number((probabilidade * 100).toFixed(2)),
      multiplicadorRetornoTotal,
      rtpTeoricoPercentual: resumo.rtpTeoricoPercentual,
      margemCasaPercentual: resumo.margemCasaPercentual,
    };
  });

  return {
    jogo: 'DADO_JUSTO',
    nomeExibicao: opcoes.nomeExibicao ?? 'Dado Justo',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Escolha o alvo de 2 a 98, ajuste sua probabilidade em tempo real e lance entre 0.00 e 99.99.',
    intervaloSorteio: { minimo: 0, maximo: 99.99, precisaoCasas: 2 },
    intervaloAlvo: { minimo: ALVO_MINIMO_DADO, maximo: ALVO_MAXIMO_DADO },
    regrasDirecao: {
      ABAIXO: 'Vence se numeroSorteado < alvo',
      ACIMA: 'Vence se numeroSorteado >= alvo',
    },
    moeda: 'BRL',
    limitesAposta: {
      minima: apostaMinimaCentavos / 100,
      maxima: apostaMaximaCentavos / 100,
    },
    rtpTeoricoAlvoPercentual,
    margemCasaAlvoPercentual,
    rng: 'Gerador criptográfico auditado',
    exemplos,
  };
}

export interface ResultadoAvaliacaoDadoJusto {
  ganhou: boolean;
  numeroSorteado: number;
  direcao: DirecaoDado;
  alvo: number;
  probabilidadeVitoria: number;
  multiplicadorAplicado: number;
  valorApostadoCentavos: number;
  valorPremioCentavos: number;
  lucroLiquidoCentavos: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

/**
 * Valida e avalia uma aposta no Dado Justo contra o número sorteado (0.00 a 99.99).
 */
export function avaliarApostaDadoJusto(
  entrada: EntradaApostaDadoJusto,
  numeroSorteado: number,
  opcoes: OpcoesMatematicaDinamica = {},
): ResultadoAvaliacaoDadoJusto {
  const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_DADO_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_DADO_CENTAVOS;
  const rtpAlvoFracao =
    opcoes.rtpAlvoPercentual !== undefined
      ? opcoes.rtpAlvoPercentual / 100
      : RTP_ALVO_DADO_JUSTO;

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

  validarAlvoDado(entrada.alvo);

  if (!Number.isFinite(numeroSorteado) || numeroSorteado < 0 || numeroSorteado >= 100) {
    throw new ErroAplicacao(
      'Número sorteado fora do intervalo do Dado Justo (0.00 a 99.99).',
      500,
      'SORTEIO_INVALIDO',
    );
  }

  const numeroNormalizado = Number(numeroSorteado.toFixed(2));
  const ganhou =
    entrada.direcao === 'ABAIXO'
      ? numeroNormalizado < entrada.alvo
      : numeroNormalizado >= entrada.alvo;

  const probabilidadeVitoria = calcularProbabilidadeDadoJusto(
    entrada.alvo,
    entrada.direcao,
  );
  const multiplicadorBase = calcularMultiplicadorDadoJusto(
    entrada.alvo,
    entrada.direcao,
    rtpAlvoFracao,
  );
  const resumo = calcularResumoApostaSimples(
    probabilidadeVitoria,
    multiplicadorBase,
  );

  const multiplicadorAplicado = ganhou ? multiplicadorBase : 0;
  const multiplicadorDezMilesimos = Math.round(multiplicadorBase * 10_000);
  const valorPremioCentavos = ganhou
    ? Math.floor((valorApostadoCentavos * multiplicadorDezMilesimos) / 10_000)
    : 0;

  return {
    ganhou,
    numeroSorteado: numeroNormalizado,
    direcao: entrada.direcao,
    alvo: entrada.alvo,
    probabilidadeVitoria,
    multiplicadorAplicado,
    valorApostadoCentavos,
    valorPremioCentavos,
    lucroLiquidoCentavos: valorPremioCentavos - valorApostadoCentavos,
    rtpTeoricoPercentual: resumo.rtpTeoricoPercentual,
    margemCasaPercentual: resumo.margemCasaPercentual,
  };
}
