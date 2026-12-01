import { createHash, randomBytes, randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import type { OpcoesMatematicaDinamica } from './tigreDaSorte';

export const APOSTA_MINIMA_HILO_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_HILO_CENTAVOS = 50_000; // R$ 500,00
export const RTP_PADRAO_HILO_PERCENTUAL = 90;
export const MAX_ACERTOS_HILO = 10;
export const MAX_PULOS_HILO = 3;
export const TOTAL_CARTAS_SEQUENCIA_HILO = 1 + MAX_ACERTOS_HILO + MAX_PULOS_HILO; // 14
export const MULTIPLICADOR_MAXIMO_HILO = 1000;

export type NaipeCartaHiLo = 'ESPADAS' | 'COPAS' | 'OUROS' | 'PAUS';
export type PalpiteHiLo = 'MAIOR' | 'MENOR';

export interface CartaHiLo {
  codigo: number;
  valor: number;
  rotulo: string;
  naipe: NaipeCartaHiLo;
  cor: 'VERMELHA' | 'PRETA';
}

export interface JogadaHiLoRegistro {
  indicePasso: number;
  tipo: PalpiteHiLo | 'PULAR';
  cartaAnterior: number;
  cartaNova: number;
  acertou: boolean;
  probabilidadePasso: number;
  multiplicadorApos: number;
}

export interface OpcaoPalpiteHiLo {
  palpite: PalpiteHiLo;
  rotulo: string;
  casosFavoraveis: number;
  probabilidadePercentual: number;
  proximoMultiplicador: number;
}

export interface ReferenciaCartaHiLo {
  valor: number;
  rotulo: string;
  maior: Omit<OpcaoPalpiteHiLo, 'palpite'>;
  menor: Omit<OpcaoPalpiteHiLo, 'palpite'>;
}

export interface RegrasHiLoMico {
  jogo: 'HILO_MICO';
  nomeExibicao: string;
  descricaoRegras: string;
  maxAcertos: number;
  maxPulos: number;
  multiplicadorMaximo: number;
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  tabelaCartas: ReferenciaCartaHiLo[];
}

const ROTULOS_CARTAS = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
] as const;

const NAIPES_CARTAS: readonly NaipeCartaHiLo[] = [
  'ESPADAS',
  'COPAS',
  'OUROS',
  'PAUS',
];

export function validarPalpiteHiLo(palpite: string): PalpiteHiLo {
  if (palpite !== 'MAIOR' && palpite !== 'MENOR') {
    throw new ErroAplicacao(
      'Palpite inválido. Escolha MAIOR ou MENOR.',
      400,
      'PALPITE_INVALIDO',
    );
  }
  return palpite;
}

/**
 * Converte um código de carta (0..51) em valor (1..13), rótulo, naipe e cor.
 */
export function decodificarCartaHiLo(codigo: number): CartaHiLo {
  if (!Number.isInteger(codigo) || codigo < 0 || codigo > 51) {
    throw new ErroAplicacao(
      'Código de carta inválido no baralho padrão de 52 cartas.',
      400,
      'CARTA_INVALIDA',
    );
  }

  const valor = (codigo % 13) + 1;
  const rotulo = ROTULOS_CARTAS[valor - 1]!;
  const naipe = NAIPES_CARTAS[Math.floor(codigo / 13)]!;
  const cor: 'VERMELHA' | 'PRETA' =
    naipe === 'COPAS' || naipe === 'OUROS' ? 'VERMELHA' : 'PRETA';

  return {
    codigo,
    valor,
    rotulo,
    naipe,
    cor,
  };
}

/**
 * Avalia um palpite entre a carta atual (1..13) e a próxima carta (1..13).
 * Nos extremos (Ás=1 e Rei=13), o sentido impossível vira aposta exata de empate (1/13).
 * Para cartas intermediárias (2..12), empates contam como vitória em ambos os sentidos.
 */
export function avaliarPalpiteHiLo(
  valorAtual: number,
  valorProximo: number,
  palpite: PalpiteHiLo,
): {
  acertou: boolean;
  casosFavoraveis: number;
  probabilidadePasso: number;
  rotulo: string;
} {
  validarPalpiteHiLo(palpite);

  if (valorAtual === 1) {
    if (palpite === 'MAIOR') {
      return {
        acertou: valorProximo > 1,
        casosFavoraveis: 12,
        probabilidadePasso: 12 / 13,
        rotulo: 'Maior que A',
      };
    }
    return {
      acertou: valorProximo === 1,
      casosFavoraveis: 1,
      probabilidadePasso: 1 / 13,
      rotulo: 'Igual a A',
    };
  }

  if (valorAtual === 13) {
    if (palpite === 'MAIOR') {
      return {
        acertou: valorProximo === 13,
        casosFavoraveis: 1,
        probabilidadePasso: 1 / 13,
        rotulo: 'Igual a K',
      };
    }
    return {
      acertou: valorProximo < 13,
      casosFavoraveis: 12,
      probabilidadePasso: 12 / 13,
      rotulo: 'Menor que K',
    };
  }

  if (palpite === 'MAIOR') {
    const casosFavoraveis = 14 - valorAtual;
    return {
      acertou: valorProximo >= valorAtual,
      casosFavoraveis,
      probabilidadePasso: casosFavoraveis / 13,
      rotulo: 'Maior ou Igual',
    };
  }

  const casosFavoraveis = valorAtual;
  return {
    acertou: valorProximo <= valorAtual,
    casosFavoraveis,
    probabilidadePasso: casosFavoraveis / 13,
    rotulo: 'Menor ou Igual',
  };
}

/**
 * Calcula o multiplicador acumulado a partir da probabilidade conjunta da sequência,
 * escalado pelo RTP ativo, limitado ao teto e truncado em 4 casas decimais.
 */
export function calcularMultiplicadorHiLo(
  probabilidadeAcumulada: number,
  acertos: number,
  rtpAlvoPercentual = RTP_PADRAO_HILO_PERCENTUAL,
): number {
  if (acertos <= 0) {
    return 1;
  }

  const rtpFracao = Math.max(0.01, Math.min(1, rtpAlvoPercentual / 100));
  const probSegura = Math.max(1e-12, Math.min(1, probabilidadeAcumulada));
  const bruto = Math.min(
    MULTIPLICADOR_MAXIMO_HILO,
    Number((rtpFracao / probSegura).toFixed(10)),
  );

  return Math.max(0.0001, Math.floor(bruto * 10_000) / 10_000);
}

/**
 * Converte aposta em centavos e multiplicador no prêmio bruto em centavos.
 */
export function calcularValorPremioHiLoCentavos(
  valorApostadoCentavos: number,
  multiplicador: number,
): number {
  return Math.floor(
    (valorApostadoCentavos * Math.round(multiplicador * 10_000)) / 10_000,
  );
}

/**
 * Calcula os rótulos, chances e multiplicadores projetados para MAIOR e MENOR
 * a partir da carta atual e da probabilidade acumulada até o momento.
 */
export function calcularOpcoesPalpiteHiLo(
  cartaAtualCodigo: number,
  probabilidadeAcumuladaAtual: number,
  rtpAlvoPercentual = RTP_PADRAO_HILO_PERCENTUAL,
  acertosAtuais = 0,
): { maior: OpcaoPalpiteHiLo; menor: OpcaoPalpiteHiLo } {
  const carta = decodificarCartaHiLo(cartaAtualCodigo);

  const construirOpcao = (palpite: PalpiteHiLo): OpcaoPalpiteHiLo => {
    const info = avaliarPalpiteHiLo(carta.valor, carta.valor, palpite);
    const novaProb = probabilidadeAcumuladaAtual * info.probabilidadePasso;
    const proximoMultiplicador = calcularMultiplicadorHiLo(
      novaProb,
      acertosAtuais + 1,
      rtpAlvoPercentual,
    );

    return {
      palpite,
      rotulo: info.rotulo,
      casosFavoraveis: info.casosFavoraveis,
      probabilidadePercentual: arredondarDecimal(
        info.probabilidadePasso * 100,
        2,
      ),
      proximoMultiplicador,
    };
  };

  return {
    maior: construirOpcao('MAIOR'),
    menor: construirOpcao('MENOR'),
  };
}

/**
 * Sorteia 14 cartas independentes de um baralho padrão de 52 cartas (reposição contínua).
 */
export function sortearSequenciaCartasHiLo(): number[] {
  return Array.from({ length: TOTAL_CARTAS_SEQUENCIA_HILO }, () =>
    randomInt(0, 52),
  );
}

/**
 * Gera compromisso SHA-256 pré-rodada sobre a sequência de cartas e semente aleatória.
 */
export function gerarCompromissoHiLo(
  cartas: readonly number[],
  sementeCustomizada?: string,
): { sementeVerificacao: string; hashPartida: string } {
  const sementeVerificacao =
    sementeCustomizada?.trim() || randomBytes(16).toString('hex');
  const hashPartida = createHash('sha256')
    .update(JSON.stringify({ cartas, sementeVerificacao }))
    .digest('hex');

  return {
    sementeVerificacao,
    hashPartida,
  };
}

/**
 * Retorna regras públicas, limites e tabela de referência das 13 cartas do Hi-Lo do Mico.
 */
export function obterRegrasHiLo(
  opcoes: OpcoesMatematicaDinamica = {},
): RegrasHiLoMico {
  const rtpTeoricoPercentual = arredondarDecimal(
    opcoes.rtpAlvoPercentual ?? RTP_PADRAO_HILO_PERCENTUAL,
    4,
  );
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_HILO_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_HILO_CENTAVOS;

  const tabelaCartas: ReferenciaCartaHiLo[] = ROTULOS_CARTAS.map(
    (rotulo, idx) => {
      const codigoExemplo = idx; // Naipe ESPADAS
      const opcoesCarta = calcularOpcoesPalpiteHiLo(
        codigoExemplo,
        1,
        rtpTeoricoPercentual,
        0,
      );
      return {
        valor: idx + 1,
        rotulo,
        maior: {
          rotulo: opcoesCarta.maior.rotulo,
          casosFavoraveis: opcoesCarta.maior.casosFavoraveis,
          probabilidadePercentual: opcoesCarta.maior.probabilidadePercentual,
          proximoMultiplicador: opcoesCarta.maior.proximoMultiplicador,
        },
        menor: {
          rotulo: opcoesCarta.menor.rotulo,
          casosFavoraveis: opcoesCarta.menor.casosFavoraveis,
          probabilidadePercentual: opcoesCarta.menor.probabilidadePercentual,
          proximoMultiplicador: opcoesCarta.menor.proximoMultiplicador,
        },
      };
    },
  );

  return {
    jogo: 'HILO_MICO',
    nomeExibicao: opcoes.nomeExibicao ?? 'Hi-Lo do Mico',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Preveja se a próxima carta do baralho será maior ou menor do que a carta na mesa. Acumule até 10 acertos seguidos, use até 3 pulos estratégicos e saque seu prêmio a qualquer acerto, com compromisso SHA-256 pré-rodada.',
    maxAcertos: MAX_ACERTOS_HILO,
    maxPulos: MAX_PULOS_HILO,
    multiplicadorMaximo: MULTIPLICADOR_MAXIMO_HILO,
    moeda: 'BRL',
    limitesAposta: {
      minima: apostaMinimaCentavos / 100,
      maxima: apostaMaximaCentavos / 100,
    },
    rtpTeoricoPercentual,
    margemCasaPercentual,
    rng: 'Gerador criptográfico auditado (baralho de 52 cartas com compromisso SHA-256)',
    tabelaCartas,
  };
}
