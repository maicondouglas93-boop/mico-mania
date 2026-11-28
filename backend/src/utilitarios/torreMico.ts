import { createHash, randomBytes, randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import type { OpcoesMatematicaDinamica } from './tigreDaSorte';

export const TOTAL_ANDARES_TORRE = 8;
export const APOSTA_MINIMA_TORRE_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_TORRE_CENTAVOS = 50_000; // R$ 500,00
export const RTP_PADRAO_TORRE_PERCENTUAL = 90;

export type DificuldadeTorreSistema = 'FACIL' | 'MEDIO' | 'DIFICIL' | 'EXTREMO';

export interface ConfiguracaoDificuldadeTorre {
  dificuldade: DificuldadeTorreSistema;
  portas: number;
  armadilhas: number;
  seguras: number;
}

export const DIFICULDADES_TORRE_ORDENADAS: readonly DificuldadeTorreSistema[] = [
  'FACIL',
  'MEDIO',
  'DIFICIL',
  'EXTREMO',
];

export const CONFIG_DIFICULDADES_TORRE: Record<
  DificuldadeTorreSistema,
  Omit<ConfiguracaoDificuldadeTorre, 'dificuldade'>
> = {
  FACIL: { portas: 4, armadilhas: 1, seguras: 3 },
  MEDIO: { portas: 3, armadilhas: 1, seguras: 2 },
  DIFICIL: { portas: 2, armadilhas: 1, seguras: 1 },
  EXTREMO: { portas: 3, armadilhas: 2, seguras: 1 },
};

export interface TabelaDificuldadeTorre {
  dificuldade: DificuldadeTorreSistema;
  portas: number;
  armadilhas: number;
  seguras: number;
  multiplicadores: number[];
}

export interface RegrasTorreMico {
  jogo: 'TORRE_MICO';
  nomeExibicao: string;
  descricaoRegras: string;
  totalAndares: number;
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  dificuldades: TabelaDificuldadeTorre[];
}

export function validarDificuldadeTorre(
  dificuldade: string,
): DificuldadeTorreSistema {
  if (
    dificuldade !== 'FACIL' &&
    dificuldade !== 'MEDIO' &&
    dificuldade !== 'DIFICIL' &&
    dificuldade !== 'EXTREMO'
  ) {
    throw new ErroAplicacao(
      'Dificuldade inválida. Escolha FACIL, MEDIO, DIFICIL ou EXTREMO.',
      400,
      'DIFICULDADE_INVALIDA',
    );
  }
  return dificuldade;
}

export function validarPortaTorre(
  dificuldade: DificuldadeTorreSistema,
  porta: number,
): void {
  const { portas } = CONFIG_DIFICULDADES_TORRE[dificuldade];
  if (!Number.isInteger(porta) || porta < 0 || porta >= portas) {
    throw new ErroAplicacao(
      `A porta escolhida deve ser um inteiro entre 0 e ${portas - 1} para a dificuldade ${dificuldade}.`,
      400,
      'PORTA_INVALIDA',
    );
  }
}

/**
 * Calcula o multiplicador acumulado após superar `andares` andares,
 * truncado em 4 casas decimais conforme o RTP ativo.
 */
export function calcularMultiplicadorTorre(
  dificuldade: DificuldadeTorreSistema,
  andares: number,
  rtpAlvoPercentual = RTP_PADRAO_TORRE_PERCENTUAL,
): number {
  validarDificuldadeTorre(dificuldade);
  if (!Number.isInteger(andares) || andares < 0 || andares > TOTAL_ANDARES_TORRE) {
    throw new ErroAplicacao(
      `A quantidade de andares deve ser um inteiro entre 0 e ${TOTAL_ANDARES_TORRE}.`,
      400,
      'ANDAR_INVALIDO',
    );
  }

  if (andares === 0) {
    return 1;
  }

  const { portas, seguras } = CONFIG_DIFICULDADES_TORRE[dificuldade];
  const rtpFracao = Math.max(0.01, Math.min(1, rtpAlvoPercentual / 100));
  const bruto = Number((rtpFracao * Math.pow(portas / seguras, andares)).toFixed(10));

  return Math.max(0.0001, Math.floor(bruto * 10_000) / 10_000);
}

/**
 * Converte aposta em centavos + multiplicador no prêmio bruto em centavos.
 */
export function calcularValorPremioTorreCentavos(
  valorApostadoCentavos: number,
  multiplicador: number,
): number {
  return Math.floor(
    (valorApostadoCentavos * Math.round(multiplicador * 10_000)) / 10_000,
  );
}

/**
 * Sorteia via Fisher-Yates parcial com `node:crypto.randomInt` as armadilhas de cada um dos 8 andares.
 */
export function sortearArmadilhasTorre(
  dificuldade: DificuldadeTorreSistema,
): number[][] {
  const { portas, armadilhas } = CONFIG_DIFICULDADES_TORRE[dificuldade];
  const torre: number[][] = [];

  for (let andar = 0; andar < TOTAL_ANDARES_TORRE; andar += 1) {
    const indices = Array.from({ length: portas }, (_, i) => i);
    for (let i = 0; i < armadilhas; i += 1) {
      const j = randomInt(i, portas);
      const temp = indices[i]!;
      indices[i] = indices[j]!;
      indices[j] = temp;
    }
    torre.push(indices.slice(0, armadilhas).sort((a, b) => a - b));
  }

  return torre;
}

/**
 * Gera compromisso SHA-256 pré-rodada com a dificuldade, armadilhas dos 8 andares e semente aleatória.
 */
export function gerarCompromissoTorre(
  dificuldade: DificuldadeTorreSistema,
  armadilhas: readonly (readonly number[])[],
  sementeCustomizada?: string,
): { sementeVerificacao: string; hashTorre: string } {
  const sementeVerificacao =
    sementeCustomizada?.trim() || randomBytes(16).toString('hex');
  const serializado = armadilhas.map((andar) => andar.join('-')).join('|');
  const hashTorre = createHash('sha256')
    .update(`${dificuldade}:${serializado}:${sementeVerificacao}`)
    .digest('hex');

  return {
    sementeVerificacao,
    hashTorre,
  };
}

/**
 * Retorna as regras transparentes, limites e multiplicadores por andar do Mico Tower.
 */
export function obterRegrasTorre(
  opcoes: OpcoesMatematicaDinamica = {},
): RegrasTorreMico {
  const rtpTeoricoPercentual = arredondarDecimal(
    opcoes.rtpAlvoPercentual ?? RTP_PADRAO_TORRE_PERCENTUAL,
    4,
  );
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_TORRE_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_TORRE_CENTAVOS;

  const dificuldades: TabelaDificuldadeTorre[] =
    DIFICULDADES_TORRE_ORDENADAS.map((dificuldade) => {
      const { portas, armadilhas, seguras } =
        CONFIG_DIFICULDADES_TORRE[dificuldade];
      const multiplicadores = Array.from(
        { length: TOTAL_ANDARES_TORRE },
        (_, idx) =>
          calcularMultiplicadorTorre(dificuldade, idx + 1, rtpTeoricoPercentual),
      );
      return {
        dificuldade,
        portas,
        armadilhas,
        seguras,
        multiplicadores,
      };
    });

  return {
    jogo: 'TORRE_MICO',
    nomeExibicao: opcoes.nomeExibicao ?? 'Mico Tower',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Torre de 8 andares com 4 níveis de dificuldade. Escolha uma porta segura por andar para escalar o multiplicador e saque a qualquer momento, com compromisso SHA-256 pré-rodada.',
    totalAndares: TOTAL_ANDARES_TORRE,
    moeda: 'BRL',
    limitesAposta: {
      minima: apostaMinimaCentavos / 100,
      maxima: apostaMaximaCentavos / 100,
    },
    rtpTeoricoPercentual,
    margemCasaPercentual,
    rng: 'Gerador criptográfico auditado (SHA-256 pré-rodada)',
    dificuldades,
  };
}
