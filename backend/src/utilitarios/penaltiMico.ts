import { createHash, randomBytes, randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import type { OpcoesMatematicaDinamica } from './tigreDaSorte';

export const TOTAL_CHUTES_PENALTI = 5;
export const TOTAL_ALVOS_PENALTI = 5;
export const APOSTA_MINIMA_PENALTI_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_PENALTI_CENTAVOS = 50_000; // R$ 500,00
export const RTP_PADRAO_PENALTI_PERCENTUAL = 90;

export type DificuldadePenaltiSistema = 'FACIL' | 'MEDIO' | 'DIFICIL';

export interface ConfiguracaoDificuldadePenalti {
  dificuldade: DificuldadePenaltiSistema;
  alvos: number;
  defesas: number;
  gols: number;
}

export const DIFICULDADES_PENALTI_ORDENADAS: readonly DificuldadePenaltiSistema[] =
  ['FACIL', 'MEDIO', 'DIFICIL'];

export const ALVOS_PENALTI_ROTULOS: readonly string[] = [
  'Sup. Esq.',
  'Sup. Dir.',
  'Centro',
  'Inf. Esq.',
  'Inf. Dir.',
];

export const CONFIG_DIFICULDADES_PENALTI: Record<
  DificuldadePenaltiSistema,
  Omit<ConfiguracaoDificuldadePenalti, 'dificuldade'>
> = {
  FACIL: { alvos: TOTAL_ALVOS_PENALTI, defesas: 1, gols: 4 },
  MEDIO: { alvos: TOTAL_ALVOS_PENALTI, defesas: 2, gols: 3 },
  DIFICIL: { alvos: TOTAL_ALVOS_PENALTI, defesas: 3, gols: 2 },
};

export interface TabelaDificuldadePenalti {
  dificuldade: DificuldadePenaltiSistema;
  alvos: number;
  defesas: number;
  gols: number;
  multiplicadores: number[];
}

export interface RegrasPenaltiMico {
  jogo: 'PENALTI_MICO';
  nomeExibicao: string;
  descricaoRegras: string;
  totalChutes: number;
  totalAlvos: number;
  alvosRotulos: string[];
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  dificuldades: TabelaDificuldadePenalti[];
}

export function validarDificuldadePenalti(
  dificuldade: string,
): DificuldadePenaltiSistema {
  if (
    dificuldade !== 'FACIL' &&
    dificuldade !== 'MEDIO' &&
    dificuldade !== 'DIFICIL'
  ) {
    throw new ErroAplicacao(
      'Dificuldade inválida. Escolha FACIL, MEDIO ou DIFICIL.',
      400,
      'DIFICULDADE_INVALIDA',
    );
  }
  return dificuldade;
}

export function validarAlvoPenalti(alvo: number): void {
  if (!Number.isInteger(alvo) || alvo < 0 || alvo >= TOTAL_ALVOS_PENALTI) {
    throw new ErroAplicacao(
      `O alvo escolhido deve ser um inteiro entre 0 e ${TOTAL_ALVOS_PENALTI - 1}.`,
      400,
      'ALVO_INVALIDO',
    );
  }
}

/**
 * Calcula o multiplicador acumulado após marcar `golsMarcados` pênaltis seguidos,
 * truncado em 4 casas decimais conforme o RTP ativo.
 */
export function calcularMultiplicadorPenalti(
  dificuldade: DificuldadePenaltiSistema,
  golsMarcados: number,
  rtpAlvoPercentual = RTP_PADRAO_PENALTI_PERCENTUAL,
): number {
  validarDificuldadePenalti(dificuldade);
  if (
    !Number.isInteger(golsMarcados) ||
    golsMarcados < 0 ||
    golsMarcados > TOTAL_CHUTES_PENALTI
  ) {
    throw new ErroAplicacao(
      `A quantidade de gols deve ser um inteiro entre 0 e ${TOTAL_CHUTES_PENALTI}.`,
      400,
      'CHUTE_INVALIDO',
    );
  }

  if (golsMarcados === 0) {
    return 1;
  }

  const { alvos, gols } = CONFIG_DIFICULDADES_PENALTI[dificuldade];
  const rtpFracao = Math.max(0.01, Math.min(1, rtpAlvoPercentual / 100));
  const bruto = Number(
    (rtpFracao * Math.pow(alvos / gols, golsMarcados)).toFixed(10),
  );

  return Math.max(0.0001, Math.floor(bruto * 10_000) / 10_000);
}

/**
 * Converte aposta em centavos + multiplicador no prêmio bruto em centavos.
 */
export function calcularValorPremioPenaltiCentavos(
  valorApostadoCentavos: number,
  multiplicador: number,
): number {
  return Math.floor(
    (valorApostadoCentavos * Math.round(multiplicador * 10_000)) / 10_000,
  );
}

/**
 * Sorteia via Fisher-Yates parcial com `node:crypto.randomInt` os cantos defendidos
 * pelo goleiro em cada uma das 5 cobranças da disputa.
 */
export function sortearDefesasPenalti(
  dificuldade: DificuldadePenaltiSistema,
): number[][] {
  const { alvos, defesas } = CONFIG_DIFICULDADES_PENALTI[dificuldade];
  const partida: number[][] = [];

  for (let chute = 0; chute < TOTAL_CHUTES_PENALTI; chute += 1) {
    const indices = Array.from({ length: alvos }, (_, i) => i);
    for (let i = 0; i < defesas; i += 1) {
      const j = randomInt(i, alvos);
      const temp = indices[i]!;
      indices[i] = indices[j]!;
      indices[j] = temp;
    }
    partida.push(indices.slice(0, defesas).sort((a, b) => a - b));
  }

  return partida;
}

/**
 * Gera compromisso SHA-256 pré-rodada com a dificuldade, as defesas das 5 cobranças
 * e semente aleatória.
 */
export function gerarCompromissoPenalti(
  dificuldade: DificuldadePenaltiSistema,
  defesas: readonly (readonly number[])[],
  sementeCustomizada?: string,
): { sementeVerificacao: string; hashPartida: string } {
  const sementeVerificacao =
    sementeCustomizada?.trim() || randomBytes(16).toString('hex');
  const serializado = defesas.map((cobranca) => cobranca.join('-')).join('|');
  const hashPartida = createHash('sha256')
    .update(`${dificuldade}:${serializado}:${sementeVerificacao}`)
    .digest('hex');

  return {
    sementeVerificacao,
    hashPartida,
  };
}

/**
 * Retorna as regras transparentes, limites e multiplicadores do Pênalti do Mico.
 */
export function obterRegrasPenalti(
  opcoes: OpcoesMatematicaDinamica = {},
): RegrasPenaltiMico {
  const rtpTeoricoPercentual = arredondarDecimal(
    opcoes.rtpAlvoPercentual ?? RTP_PADRAO_PENALTI_PERCENTUAL,
    4,
  );
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_PENALTI_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_PENALTI_CENTAVOS;

  const dificuldades: TabelaDificuldadePenalti[] =
    DIFICULDADES_PENALTI_ORDENADAS.map((dificuldade) => {
      const { alvos, defesas, gols } = CONFIG_DIFICULDADES_PENALTI[dificuldade];
      const multiplicadores = Array.from(
        { length: TOTAL_CHUTES_PENALTI },
        (_, idx) =>
          calcularMultiplicadorPenalti(
            dificuldade,
            idx + 1,
            rtpTeoricoPercentual,
          ),
      );
      return {
        dificuldade,
        alvos,
        defesas,
        gols,
        multiplicadores,
      };
    });

  return {
    jogo: 'PENALTI_MICO',
    nomeExibicao: opcoes.nomeExibicao ?? 'Pênalti do Mico',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Disputa de 5 cobranças com 5 cantos no gol e 3 níveis de dificuldade. Marque o gol para multiplicar seu prêmio e saque a qualquer momento, com compromisso SHA-256 pré-rodada.',
    totalChutes: TOTAL_CHUTES_PENALTI,
    totalAlvos: TOTAL_ALVOS_PENALTI,
    alvosRotulos: [...ALVOS_PENALTI_ROTULOS],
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
