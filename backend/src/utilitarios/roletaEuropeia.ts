import { randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import type {
  CorRoleta,
  EntradaApostaRoleta,
  TipoApostaRoleta,
} from '../modelos/roletaModelo';
import { arredondarDecimal, calcularResumoApostaSimples } from './calculos';
import { paraCentavos } from './moeda';

export interface OpcoesMatematicaDinamica {
  rtpAlvoPercentual?: number;
  apostaMinimaCentavos?: number;
  apostaMaximaCentavos?: number;
  nomeExibicao?: string;
  descricaoRegras?: string;
}

const TOTAL_CASAS_ROLETA_EUROPEIA = 37;
const RTP_BASE_ROLETA_PERCENTUAL = (36 / TOTAL_CASAS_ROLETA_EUROPEIA) * 100;

function obterMultiplicadorAjustadoRoleta(
  multiplicadorBase: number,
  rtpAlvoPercentual?: number,
): number {
  if (
    rtpAlvoPercentual === undefined ||
    Math.abs(rtpAlvoPercentual - 97.2973) < 0.001
  ) {
    return multiplicadorBase;
  }

  return arredondarDecimal(
    multiplicadorBase * (rtpAlvoPercentual / RTP_BASE_ROLETA_PERCENTUAL),
    4,
  );
}

const NUMEROS_VERMELHOS = new Set<number>([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export const APOSTA_MINIMA_ROLETA_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_ROLETA_CENTAVOS = 100_000; // R$ 1.000,00

interface EspecificacaoApostaRoleta {
  descricao: string;
  probabilidadeVitoria: number;
  multiplicadorRetornoTotal: number;
}

const ESPECIFICACOES_APOSTA_ROLETA: Record<
  TipoApostaRoleta,
  EspecificacaoApostaRoleta
> = {
  PLENO: {
    descricao: 'Número exato de 0 a 36',
    probabilidadeVitoria: 1 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multiplicadorRetornoTotal: 36,
  },
  VERMELHO: {
    descricao: 'Qualquer número vermelho (18 casas)',
    probabilidadeVitoria: 18 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multiplicadorRetornoTotal: 2,
  },
  PRETO: {
    descricao: 'Qualquer número preto (18 casas)',
    probabilidadeVitoria: 18 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multiplicadorRetornoTotal: 2,
  },
  PAR: {
    descricao: 'Número par entre 2 e 36 (zero não ganha)',
    probabilidadeVitoria: 18 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multiplicadorRetornoTotal: 2,
  },
  IMPAR: {
    descricao: 'Número ímpar entre 1 e 35',
    probabilidadeVitoria: 18 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multiplicadorRetornoTotal: 2,
  },
  BAIXO: {
    descricao: 'Números de 1 a 18',
    probabilidadeVitoria: 18 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multiplicadorRetornoTotal: 2,
  },
  ALTO: {
    descricao: 'Números de 19 a 36',
    probabilidadeVitoria: 18 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multiplicadorRetornoTotal: 2,
  },
  DUZIA: {
    descricao: '1ª dúzia (1-12), 2ª dúzia (13-24) ou 3ª dúzia (25-36)',
    probabilidadeVitoria: 12 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multiplicadorRetornoTotal: 3,
  },
  COLUNA: {
    descricao: '1ª, 2ª ou 3ª coluna do tabuleiro (12 números)',
    probabilidadeVitoria: 12 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multiplicadorRetornoTotal: 3,
  },
};

/**
 * Retorna a cor oficial do número na Roleta Europeia (0 = VERDE).
 */
export function obterCorNumeroRoleta(numero: number): CorRoleta {
  if (!Number.isInteger(numero) || numero < 0 || numero > 36) {
    throw new ErroAplicacao(
      'Número sorteado fora do intervalo da Roleta Europeia (0 a 36).',
      500,
      'SORTEIO_INVALIDO',
    );
  }

  if (numero === 0) {
    return 'VERDE';
  }

  return NUMEROS_VERMELHOS.has(numero) ? 'VERMELHO' : 'PRETO';
}

/**
 * Sorteia uniformemente um número inteiro de 0 a 36 usando `node:crypto.randomInt`.
 */
export function sortearNumeroRoletaEuropeia(): number {
  return randomInt(0, TOTAL_CASAS_ROLETA_EUROPEIA);
}

/**
 * Retorna as regras transparentes, probabilidades, RTP teórico e margem da casa da Roleta Europeia.
 */
export function obterRegrasRoletaEuropeia(
  opcoes: OpcoesMatematicaDinamica = {},
) {
  const multBaseExemplo = obterMultiplicadorAjustadoRoleta(
    2,
    opcoes.rtpAlvoPercentual,
  );
  const resumoBase = calcularResumoApostaSimples(
    18 / TOTAL_CASAS_ROLETA_EUROPEIA,
    multBaseExemplo,
  );
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_ROLETA_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_ROLETA_CENTAVOS;

  const tiposAposta = (
    Object.entries(ESPECIFICACOES_APOSTA_ROLETA) as [
      TipoApostaRoleta,
      EspecificacaoApostaRoleta,
    ][]
  ).map(([tipo, spec]) => {
    const multiplicadorAjustado = obterMultiplicadorAjustadoRoleta(
      spec.multiplicadorRetornoTotal,
      opcoes.rtpAlvoPercentual,
    );
    const resumo = calcularResumoApostaSimples(
      spec.probabilidadeVitoria,
      multiplicadorAjustado,
    );

    return {
      tipo,
      descricao: spec.descricao,
      probabilidadeVitoriaPercentual: Number(
        (spec.probabilidadeVitoria * 100).toFixed(4),
      ),
      multiplicadorRetornoTotal: multiplicadorAjustado,
      rtpTeoricoPercentual: resumo.rtpTeoricoPercentual,
      margemCasaPercentual: resumo.margemCasaPercentual,
    };
  });

  return {
    jogo: 'ROLETA_EUROPEIA',
    nomeExibicao: opcoes.nomeExibicao ?? 'Roleta Europeia',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Cilindro tradicional de 37 casas (0 a 36) com apostas em cor, paridade, dúzias, colunas e pleno.',
    totalCasas: TOTAL_CASAS_ROLETA_EUROPEIA,
    intervaloNumeros: { minimo: 0, maximo: 36 },
    moeda: 'BRL',
    limitesAposta: {
      minima: apostaMinimaCentavos / 100,
      maxima: apostaMaximaCentavos / 100,
    },
    rtpTeoricoPercentual: resumoBase.rtpTeoricoPercentual,
    margemCasaPercentual: resumoBase.margemCasaPercentual,
    rng: 'Gerador criptográfico auditado',
    tiposAposta,
  };
}

export interface ResultadoAvaliacaoRoleta {
  ganhou: boolean;
  numeroSorteado: number;
  corSorteada: CorRoleta;
  multiplicadorAplicado: number;
  valorApostadoCentavos: number;
  valorPremioCentavos: number;
  lucroLiquidoCentavos: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

function verificarApostaVencedora(
  entrada: EntradaApostaRoleta,
  numeroSorteado: number,
  corSorteada: CorRoleta,
): boolean {
  switch (entrada.tipoAposta) {
    case 'PLENO': {
      if (
        entrada.numero === undefined ||
        !Number.isInteger(entrada.numero) ||
        entrada.numero < 0 ||
        entrada.numero > 36
      ) {
        throw new ErroAplicacao(
          'Para aposta PLENO, informe um número inteiro entre 0 e 36.',
          400,
          'APOSTA_INVALIDA',
        );
      }
      return numeroSorteado === entrada.numero;
    }
    case 'VERMELHO':
      return corSorteada === 'VERMELHO';
    case 'PRETO':
      return corSorteada === 'PRETO';
    case 'PAR':
      return numeroSorteado !== 0 && numeroSorteado % 2 === 0;
    case 'IMPAR':
      return numeroSorteado % 2 === 1;
    case 'BAIXO':
      return numeroSorteado >= 1 && numeroSorteado <= 18;
    case 'ALTO':
      return numeroSorteado >= 19 && numeroSorteado <= 36;
    case 'DUZIA': {
      if (entrada.duzia !== 1 && entrada.duzia !== 2 && entrada.duzia !== 3) {
        throw new ErroAplicacao(
          'Para aposta DUZIA, informe duzia igual a 1, 2 ou 3.',
          400,
          'APOSTA_INVALIDA',
        );
      }
      if (numeroSorteado === 0) {
        return false;
      }
      const inicio = (entrada.duzia - 1) * 12 + 1;
      const fim = entrada.duzia * 12;
      return numeroSorteado >= inicio && numeroSorteado <= fim;
    }
    case 'COLUNA': {
      if (entrada.coluna !== 1 && entrada.coluna !== 2 && entrada.coluna !== 3) {
        throw new ErroAplicacao(
          'Para aposta COLUNA, informe coluna igual a 1, 2 ou 3.',
          400,
          'APOSTA_INVALIDA',
        );
      }
      if (numeroSorteado === 0) {
        return false;
      }
      const restoEsperado = entrada.coluna === 3 ? 0 : entrada.coluna;
      return numeroSorteado % 3 === restoEsperado;
    }
  }
}

/**
 * Valida e avalia uma aposta na Roleta Europeia contra o número sorteado.
 */
export function avaliarApostaRoleta(
  entrada: EntradaApostaRoleta,
  numeroSorteado: number,
  opcoes: OpcoesMatematicaDinamica = {},
): ResultadoAvaliacaoRoleta {
  const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_ROLETA_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_ROLETA_CENTAVOS;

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

  const corSorteada = obterCorNumeroRoleta(numeroSorteado);
  const ganhou = verificarApostaVencedora(entrada, numeroSorteado, corSorteada);
  const especificacao = ESPECIFICACOES_APOSTA_ROLETA[entrada.tipoAposta];
  const multiplicadorAjustado = obterMultiplicadorAjustadoRoleta(
    especificacao.multiplicadorRetornoTotal,
    opcoes.rtpAlvoPercentual,
  );
  const resumo = calcularResumoApostaSimples(
    especificacao.probabilidadeVitoria,
    multiplicadorAjustado,
  );

  const multiplicadorAplicado = ganhou ? multiplicadorAjustado : 0;
  const valorPremioCentavos = ganhou
    ? Math.floor(
        (valorApostadoCentavos * Math.round(multiplicadorAjustado * 10_000)) /
          10_000,
      )
    : 0;

  return {
    ganhou,
    numeroSorteado,
    corSorteada,
    multiplicadorAplicado,
    valorApostadoCentavos,
    valorPremioCentavos,
    lucroLiquidoCentavos: valorPremioCentavos - valorApostadoCentavos,
    rtpTeoricoPercentual: resumo.rtpTeoricoPercentual,
    margemCasaPercentual: resumo.margemCasaPercentual,
  };
}
