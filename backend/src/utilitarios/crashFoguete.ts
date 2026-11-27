import { createHash, randomBytes, randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import type { OpcoesMatematicaDinamica } from './tigreDaSorte';

export const APOSTA_MINIMA_CRASH_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_CRASH_CENTAVOS = 50_000; // R$ 500,00
export const RTP_PADRAO_CRASH_PERCENTUAL = 90;
export const MULTIPLICADOR_MINIMO_SAQUE_CRASH = 1.01;
export const MULTIPLICADOR_MAXIMO_CRASH = 10_000;
export const TAXA_CRESCIMENTO_CRASH_POR_SEG = 0.14;

export interface ProbabilidadeAlvoCrash {
  alvo: number;
  probabilidadePercentual: number;
}

export interface RegrasCrashFoguete {
  jogo: 'CRASH_FOGUETE';
  nomeExibicao: string;
  descricaoRegras: string;
  taxaCrescimentoPorSeg: number;
  multiplicadorMinimoSaque: number;
  multiplicadorMaximo: number;
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  tabelaProbabilidades: ProbabilidadeAlvoCrash[];
}

export function validarAutoCashoutCrash(autoCashout: number): void {
  if (
    !Number.isFinite(autoCashout) ||
    autoCashout < MULTIPLICADOR_MINIMO_SAQUE_CRASH ||
    autoCashout > MULTIPLICADOR_MAXIMO_CRASH
  ) {
    throw new ErroAplicacao(
      `O auto-cashout deve estar entre ${MULTIPLICADOR_MINIMO_SAQUE_CRASH.toFixed(2)}x e ${MULTIPLICADOR_MAXIMO_CRASH}x.`,
      400,
      'AUTO_CASHOUT_INVALIDO',
    );
  }
}

const ESCALA_SORTEIO_CRASH = 2 ** 47;

/**
 * Sorteia o ponto de crash via distribuição Pareto inversa com `node:crypto.randomInt`,
 * garantindo retorno teórico igual a `rtpAlvoPercentual`. Valores abaixo de 1.01x resultam em 1.00x (crash na decolagem).
 */
export function sortearPontoCrash(
  rtpAlvoPercentual = RTP_PADRAO_CRASH_PERCENTUAL,
): number {
  const rtpClamped = Math.max(1, Math.min(100, rtpAlvoPercentual));
  const u = randomInt(0, ESCALA_SORTEIO_CRASH) / ESCALA_SORTEIO_CRASH;
  const bruto = rtpClamped / 100 / (1 - u);

  if (bruto < MULTIPLICADOR_MINIMO_SAQUE_CRASH) {
    return 1;
  }

  return Math.min(MULTIPLICADOR_MAXIMO_CRASH, Math.floor(bruto * 100) / 100);
}

/**
 * Calcula o multiplicador instantâneo segundo a curva exponencial `e^(0.14 * t_seg)`.
 */
export function calcularMultiplicadorNoInstante(decorridoMs: number): number {
  if (!Number.isFinite(decorridoMs) || decorridoMs <= 0) {
    return 1;
  }

  const mult = Math.exp(TAXA_CRESCIMENTO_CRASH_POR_SEG * (decorridoMs / 1000));
  return Math.min(
    MULTIPLICADOR_MAXIMO_CRASH,
    Math.max(1, Math.floor(mult * 100) / 100),
  );
}

/**
 * Calcula quantos milissegundos após a decolagem a curva atinge o multiplicador especificado.
 */
export function calcularDuracaoParaMultiplicadorMs(
  multiplicador: number,
): number {
  if (!Number.isFinite(multiplicador) || multiplicador <= 1) {
    return 0;
  }

  return Math.ceil(
    (Math.log(multiplicador) / TAXA_CRESCIMENTO_CRASH_POR_SEG) * 1000,
  );
}

/**
 * Converte aposta em centavos e multiplicador no valor bruto em centavos.
 */
export function calcularValorPremioCrashCentavos(
  valorApostadoCentavos: number,
  multiplicador: number,
): number {
  return Math.floor(
    (valorApostadoCentavos * Math.round(multiplicador * 10_000)) / 10_000,
  );
}

/**
 * Gera o compromisso SHA-256 pré-voo com o ponto de crash formatado com 2 casas e uma semente secreta.
 */
export function gerarCompromissoCrash(
  pontoCrash: number,
  sementeCustomizada?: string,
): { sementeVerificacao: string; hashRodada: string } {
  const sementeVerificacao =
    sementeCustomizada?.trim() || randomBytes(16).toString('hex');
  const hashRodada = createHash('sha256')
    .update(`${pontoCrash.toFixed(2)}:${sementeVerificacao}`)
    .digest('hex');

  return {
    sementeVerificacao,
    hashRodada,
  };
}

/**
 * Retorna regras, curva exponencial, limites e tabela transparente de probabilidades do Crash Foguete.
 */
export function obterRegrasCrashFoguete(
  opcoes: OpcoesMatematicaDinamica = {},
): RegrasCrashFoguete {
  const rtpTeoricoPercentual = arredondarDecimal(
    opcoes.rtpAlvoPercentual ?? RTP_PADRAO_CRASH_PERCENTUAL,
    4,
  );
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_CRASH_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_CRASH_CENTAVOS;

  const alvos = [1.5, 2, 3, 5, 10, 50, 100];
  const tabelaProbabilidades: ProbabilidadeAlvoCrash[] = alvos.map((alvo) => ({
    alvo,
    probabilidadePercentual: Math.min(
      100,
      arredondarDecimal(rtpTeoricoPercentual / alvo, 2),
    ),
  }));

  return {
    jogo: 'CRASH_FOGUETE',
    nomeExibicao: opcoes.nomeExibicao ?? 'Crash Foguete',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Multiplicador exponencial em tempo real com cashout manual ou automático antes da explosão e compromisso SHA-256 pré-voo.',
    taxaCrescimentoPorSeg: TAXA_CRESCIMENTO_CRASH_POR_SEG,
    multiplicadorMinimoSaque: MULTIPLICADOR_MINIMO_SAQUE_CRASH,
    multiplicadorMaximo: MULTIPLICADOR_MAXIMO_CRASH,
    moeda: 'BRL',
    limitesAposta: {
      minima: apostaMinimaCentavos / 100,
      maxima: apostaMaximaCentavos / 100,
    },
    rtpTeoricoPercentual,
    margemCasaPercentual,
    rng: 'Gerador criptográfico auditado (SHA-256 pré-voo)',
    tabelaProbabilidades,
  };
}
