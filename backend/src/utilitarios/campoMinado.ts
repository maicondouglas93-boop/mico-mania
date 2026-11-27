import { createHash, randomBytes, randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import type { OpcoesMatematicaDinamica } from './tigreDaSorte';

export const TOTAL_CELULAS_CAMPO_MINADO = 25;
export const MINIMO_MINAS_CAMPO_MINADO = 1;
export const MAXIMO_MINAS_CAMPO_MINADO = 24;
export const MINAS_PADRAO_CAMPO_MINADO = 3;
export const APOSTA_MINIMA_CAMPO_MINADO_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_CAMPO_MINADO_CENTAVOS = 50_000; // R$ 500,00
export const RTP_PADRAO_CAMPO_MINADO_PERCENTUAL = 95;
export const MULTIPLICADOR_MAXIMO_CAMPO_MINADO = 100_000;

export interface ExemploMultiplicadorCampoMinado {
  quantidadeMinas: number;
  primeiraGema: number;
  terceiraGema: number | null;
  quintaGema: number | null;
  maximoGemas: number;
  multiplicadorMaximo: number;
}

export interface RegrasCampoMinado {
  jogo: 'CAMPO_MINADO';
  nomeExibicao: string;
  descricaoRegras: string;
  grade: '5x5';
  totalCelulas: number;
  minasMinimas: number;
  minasMaximas: number;
  minasPadrao: number;
  multiplicadorMaximoTeto: number;
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  tabelaExemplos: ExemploMultiplicadorCampoMinado[];
}

export function validarQuantidadeMinasCampoMinado(quantidadeMinas: number): void {
  if (
    !Number.isInteger(quantidadeMinas) ||
    quantidadeMinas < MINIMO_MINAS_CAMPO_MINADO ||
    quantidadeMinas > MAXIMO_MINAS_CAMPO_MINADO
  ) {
    throw new ErroAplicacao(
      `A quantidade de minas deve ser um inteiro entre ${MINIMO_MINAS_CAMPO_MINADO} e ${MAXIMO_MINAS_CAMPO_MINADO}.`,
      400,
      'QUANTIDADE_MINAS_INVALIDA',
    );
  }
}

export function validarPosicaoCelulaCampoMinado(posicao: number): void {
  if (
    !Number.isInteger(posicao) ||
    posicao < 0 ||
    posicao >= TOTAL_CELULAS_CAMPO_MINADO
  ) {
    throw new ErroAplicacao(
      `A posição da célula deve ser um inteiro entre 0 e ${TOTAL_CELULAS_CAMPO_MINADO - 1}.`,
      400,
      'POSICAO_CELULA_INVALIDA',
    );
  }
}

/**
 * Calcula a probabilidade exata de revelar `gemasReveladas` casas seguras em sequência
 * num tabuleiro de 25 células com `quantidadeMinas` minas ocultas.
 */
export function calcularProbabilidadeSobrevivencia(
  quantidadeMinas: number,
  gemasReveladas: number,
): number {
  validarQuantidadeMinasCampoMinado(quantidadeMinas);
  const maximoGemas = TOTAL_CELULAS_CAMPO_MINADO - quantidadeMinas;

  if (!Number.isInteger(gemasReveladas) || gemasReveladas < 0 || gemasReveladas > maximoGemas) {
    throw new ErroAplicacao(
      `A quantidade de gemas reveladas deve estar entre 0 e ${maximoGemas}.`,
      400,
      'GEMAS_INVALIDAS',
    );
  }

  if (gemasReveladas === 0) {
    return 1;
  }

  let probabilidade = 1;
  for (let i = 0; i < gemasReveladas; i += 1) {
    probabilidade *=
      (TOTAL_CELULAS_CAMPO_MINADO - quantidadeMinas - i) /
      (TOTAL_CELULAS_CAMPO_MINADO - i);
  }

  return probabilidade;
}

/**
 * Calcula o multiplicador justo ajustado pelo RTP ativo (truncado em 4 casas decimais e
 * limitado ao teto de segurança da casa).
 */
export function calcularMultiplicadorCampoMinado(
  quantidadeMinas: number,
  gemasReveladas: number,
  rtpAlvoPercentual = RTP_PADRAO_CAMPO_MINADO_PERCENTUAL,
): number {
  if (gemasReveladas <= 0) {
    return 1;
  }

  const probabilidade = calcularProbabilidadeSobrevivencia(
    quantidadeMinas,
    gemasReveladas,
  );
  const rtpFracao = Math.max(0.01, Math.min(1, rtpAlvoPercentual / 100));
  const bruto = Math.floor((rtpFracao / probabilidade) * 10_000) / 10_000;

  return Math.min(
    MULTIPLICADOR_MAXIMO_CAMPO_MINADO,
    Math.max(0.0001, bruto),
  );
}

/**
 * Converte aposta em centavos + multiplicador no prêmio bruto em centavos.
 */
export function calcularValorPremioCampoMinadoCentavos(
  valorApostadoCentavos: number,
  multiplicador: number,
): number {
  return Math.floor(
    (valorApostadoCentavos * Math.round(multiplicador * 10_000)) / 10_000,
  );
}

/**
 * Sorteia `quantidadeMinas` posições únicas em [0..24] via Fisher-Yates parcial com `node:crypto.randomInt`.
 */
export function sortearPosicoesMinas(quantidadeMinas: number): number[] {
  validarQuantidadeMinasCampoMinado(quantidadeMinas);

  const indices = Array.from({ length: TOTAL_CELULAS_CAMPO_MINADO }, (_, i) => i);
  for (let i = 0; i < quantidadeMinas; i += 1) {
    const j = randomInt(i, TOTAL_CELULAS_CAMPO_MINADO);
    const temp = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = temp;
  }

  return indices.slice(0, quantidadeMinas).sort((a, b) => a - b);
}

/**
 * Gera compromisso SHA-256 pré-rodada com as posições ordenadas das minas e uma semente aleatória.
 */
export function gerarCompromissoTabuleiro(
  posicoesMinas: readonly number[],
  sementeCustomizada?: string,
): { sementeVerificacao: string; hashTabuleiro: string } {
  const sementeVerificacao =
    sementeCustomizada?.trim() || randomBytes(16).toString('hex');
  const posicoesOrdenadas = [...posicoesMinas].sort((a, b) => a - b).join(',');
  const hashTabuleiro = createHash('sha256')
    .update(`${posicoesOrdenadas}:${sementeVerificacao}`)
    .digest('hex');

  return {
    sementeVerificacao,
    hashTabuleiro,
  };
}

/**
 * Retorna as regras transparentes, limites, RTP e tabela progressiva de multiplicadores do Campo Minado 5x5.
 */
export function obterRegrasCampoMinado(
  opcoes: OpcoesMatematicaDinamica = {},
): RegrasCampoMinado {
  const rtpTeoricoPercentual = arredondarDecimal(
    opcoes.rtpAlvoPercentual ?? RTP_PADRAO_CAMPO_MINADO_PERCENTUAL,
    4,
  );
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_CAMPO_MINADO_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_CAMPO_MINADO_CENTAVOS;

  const configuracoesExemplo = [1, 3, 5, 10, 15, 20];
  const tabelaExemplos: ExemploMultiplicadorCampoMinado[] =
    configuracoesExemplo.map((quantidadeMinas) => {
      const maximoGemas = TOTAL_CELULAS_CAMPO_MINADO - quantidadeMinas;
      return {
        quantidadeMinas,
        primeiraGema: calcularMultiplicadorCampoMinado(
          quantidadeMinas,
          1,
          rtpTeoricoPercentual,
        ),
        terceiraGema:
          maximoGemas >= 3
            ? calcularMultiplicadorCampoMinado(
                quantidadeMinas,
                3,
                rtpTeoricoPercentual,
              )
            : null,
        quintaGema:
          maximoGemas >= 5
            ? calcularMultiplicadorCampoMinado(
                quantidadeMinas,
                5,
                rtpTeoricoPercentual,
              )
            : null,
        maximoGemas,
        multiplicadorMaximo: calcularMultiplicadorCampoMinado(
          quantidadeMinas,
          maximoGemas,
          rtpTeoricoPercentual,
        ),
      };
    });

  return {
    jogo: 'CAMPO_MINADO',
    nomeExibicao: opcoes.nomeExibicao ?? 'Campo Minado 5×5',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Tabuleiro 5×5 com 1 a 24 minas configuráveis, revelação progressiva, cashout a qualquer momento e compromisso SHA-256 pré-rodada.',
    grade: '5x5',
    totalCelulas: TOTAL_CELULAS_CAMPO_MINADO,
    minasMinimas: MINIMO_MINAS_CAMPO_MINADO,
    minasMaximas: MAXIMO_MINAS_CAMPO_MINADO,
    minasPadrao: MINAS_PADRAO_CAMPO_MINADO,
    multiplicadorMaximoTeto: MULTIPLICADOR_MAXIMO_CAMPO_MINADO,
    moeda: 'BRL',
    limitesAposta: {
      minima: apostaMinimaCentavos / 100,
      maxima: apostaMaximaCentavos / 100,
    },
    rtpTeoricoPercentual,
    margemCasaPercentual,
    rng: 'Gerador criptográfico auditado (SHA-256 pré-rodada)',
    tabelaExemplos,
  };
}
