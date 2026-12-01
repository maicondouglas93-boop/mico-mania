import { randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import type { OpcoesMatematicaDinamica } from './tigreDaSorte';

export const COLUNAS_MICO_OLIMPO = 6;
export const LINHAS_MICO_OLIMPO = 5;
export const TOTAL_CELULAS_MICO_OLIMPO =
  COLUNAS_MICO_OLIMPO * LINHAS_MICO_OLIMPO; // 30
export const MINIMO_SIMBOLOS_COMBINACAO_OLIMPO = 8;
export const MAX_CASCATAS_GIRO_OLIMPO = 30;

export const APOSTA_MINIMA_OLIMPO_CENTAVOS = 50; // R$ 0,50
export const APOSTA_MAXIMA_OLIMPO_CENTAVOS = 50_000; // R$ 500,00
export const RTP_PADRAO_OLIMPO_PERCENTUAL = 96;
export const VOLATILIDADE_PADRAO_OLIMPO = 'ALTA';
export const MULTIPLICADOR_MAXIMO_OLIMPO = 5000;

export const SCATTERS_ATIVACAO_BONUS = 4;
export const RODADAS_GRATIS_INICIAIS = 15;
export const SCATTERS_RETRIGGER_BONUS = 3;
export const RODADAS_GRATIS_RETRIGGER = 5;

/**
 * Fator calibrado por simulação Monte Carlo (Base + Rodadas Grátis) para
 * alinhar o retorno efetivo do motor ao RTP teórico padrão de 96,00%.
 */
export const FATOR_ESCALA_RTP_OLIMPO = 0.812;

export type SimboloPagadorOlimpo =
  | 'COROA_SOLAR'
  | 'AMPULHETA_ASTRAL'
  | 'ANEL_TROVAO'
  | 'CALICE_ESMERALDA'
  | 'GEMA_RUBI'
  | 'GEMA_AMETISTA'
  | 'GEMA_SAFIRA'
  | 'GEMA_ESMERALDA'
  | 'GEMA_AMBAR';

export type SimboloMicoOlimpo =
  | SimboloPagadorOlimpo
  | 'SCATTER_MICO_REI'
  | 'MULTIPLICADOR';

export type ModoGiroMicoOlimpo = 'BASE' | 'BONUS';

export interface CelulaMicoOlimpo {
  simbolo: SimboloMicoOlimpo;
  multiplicador?: number;
}

export interface CombinacaoOlimpo {
  simbolo: SimboloPagadorOlimpo;
  quantidade: number;
  posicoes: number[];
  multiplicadorAposta: number;
  premioCentavos: number;
}

export interface EtapaCascataOlimpo {
  indiceEtapa: number;
  gradeAntes: CelulaMicoOlimpo[];
  combinacoes: CombinacaoOlimpo[];
  posicoesEliminadas: number[];
  ganhoEtapaCentavos: number;
  novasCelulasPorColuna: CelulaMicoOlimpo[][];
}

export interface OrbeMultiplicadorOlimpo {
  posicao: number;
  valor: number;
}

export interface ResultadoGiroMotorOlimpo {
  modo: ModoGiroMicoOlimpo;
  valorApostaBaseCentavos: number;
  gradeInicial: CelulaMicoOlimpo[];
  gradeFinal: CelulaMicoOlimpo[];
  etapas: EtapaCascataOlimpo[];
  totalCascatas: number;
  ganhoCascatasCentavos: number;
  orbesMultiplicadores: OrbeMultiplicadorOlimpo[];
  somaOrbesGiro: number;
  multiplicadorBonusAnterior: number;
  multiplicadorBonusAtual: number;
  multiplicadorAplicado: number;
  ganhoAposMultiplicadorCentavos: number;
  scattersPosicoes: number[];
  quantidadeScatters: number;
  premioScatterCentavos: number;
  ativouRodadasGratis: boolean;
  rodadasGratisConcedidas: number;
  ganhoTotalCentavos: number;
  multiplicadorEfetivo: number;
  limitadoAoTeto: boolean;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export interface LinhaTabelaPagamentoOlimpo {
  simbolo: SimboloPagadorOlimpo;
  rotulo: string;
  tier: 'PREMIUM' | 'GEMA';
  pesoBase: number;
  pesoBonus: number;
  multiplicador8a9: number;
  multiplicador10a11: number;
  multiplicador12Mais: number;
}

export interface RegrasMicoOlimpo {
  jogo: 'MICO_OLIMPO';
  nomeExibicao: string;
  descricaoRegras: string;
  colunas: number;
  linhas: number;
  minimoSimbolosCombinacao: number;
  multiplicadorMaximo: number;
  volatilidade: string;
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  rodadasGratis: {
    scattersAtivacao: number;
    rodadasIniciais: number;
    scattersRetrigger: number;
    rodadasRetrigger: number;
    pagamentosScatter: {
      quatro: number;
      cinco: number;
      seisOuMais: number;
    };
  };
  valoresOrbesMultiplicadores: number[];
  tabelaPagamentos: LinhaTabelaPagamentoOlimpo[];
}

export const SIMBOLOS_PAGADORES_ORDENADOS: readonly SimboloPagadorOlimpo[] = [
  'COROA_SOLAR',
  'AMPULHETA_ASTRAL',
  'ANEL_TROVAO',
  'CALICE_ESMERALDA',
  'GEMA_RUBI',
  'GEMA_AMETISTA',
  'GEMA_SAFIRA',
  'GEMA_ESMERALDA',
  'GEMA_AMBAR',
];

export const ROTULOS_SIMBOLOS_OLIMPO: Record<SimboloMicoOlimpo, string> = {
  COROA_SOLAR: 'Coroa Solar',
  AMPULHETA_ASTRAL: 'Ampulheta Astral',
  ANEL_TROVAO: 'Anel do Trovão',
  CALICE_ESMERALDA: 'Cálice Real',
  GEMA_RUBI: 'Gema Rubi',
  GEMA_AMETISTA: 'Gema Ametista',
  GEMA_SAFIRA: 'Gema Safira',
  GEMA_ESMERALDA: 'Gema Esmeralda',
  GEMA_AMBAR: 'Gema Âmbar',
  SCATTER_MICO_REI: 'Mico Rei (Scatter)',
  MULTIPLICADOR: 'Orbe Multiplicador',
};

export const PESOS_SIMBOLOS_BASE: Record<SimboloMicoOlimpo, number> = {
  COROA_SOLAR: 55,
  AMPULHETA_ASTRAL: 70,
  ANEL_TROVAO: 85,
  CALICE_ESMERALDA: 100,
  GEMA_RUBI: 135,
  GEMA_AMETISTA: 150,
  GEMA_SAFIRA: 165,
  GEMA_ESMERALDA: 175,
  GEMA_AMBAR: 185,
  SCATTER_MICO_REI: 25,
  MULTIPLICADOR: 15,
};

export const PESOS_SIMBOLOS_BONUS: Record<SimboloMicoOlimpo, number> = {
  COROA_SOLAR: 55,
  AMPULHETA_ASTRAL: 70,
  ANEL_TROVAO: 85,
  CALICE_ESMERALDA: 100,
  GEMA_RUBI: 135,
  GEMA_AMETISTA: 150,
  GEMA_SAFIRA: 165,
  GEMA_ESMERALDA: 175,
  GEMA_AMBAR: 185,
  SCATTER_MICO_REI: 25,
  MULTIPLICADOR: 35,
};

export const MULTIPLICADORES_ORBE_PONDERADOS: ReadonlyArray<{
  valor: number;
  peso: number;
}> = [
  { valor: 2, peso: 280 },
  { valor: 3, peso: 220 },
  { valor: 4, peso: 160 },
  { valor: 5, peso: 130 },
  { valor: 6, peso: 75 },
  { valor: 8, peso: 55 },
  { valor: 10, peso: 40 },
  { valor: 12, peso: 25 },
  { valor: 15, peso: 20 },
  { valor: 20, peso: 14 },
  { valor: 25, peso: 10 },
  { valor: 50, peso: 6 },
  { valor: 100, peso: 3 },
  { valor: 250, peso: 1 },
  { valor: 500, peso: 1 },
];

export const TABELA_PAGAMENTOS_OLIMPO: Record<
  SimboloPagadorOlimpo,
  { fa8a9: number; fa10a11: number; fa12Mais: number }
> = {
  COROA_SOLAR: { fa8a9: 10, fa10a11: 25, fa12Mais: 50 },
  AMPULHETA_ASTRAL: { fa8a9: 2.5, fa10a11: 10, fa12Mais: 25 },
  ANEL_TROVAO: { fa8a9: 2, fa10a11: 5, fa12Mais: 15 },
  CALICE_ESMERALDA: { fa8a9: 1.5, fa10a11: 2, fa12Mais: 12 },
  GEMA_RUBI: { fa8a9: 1, fa10a11: 1.5, fa12Mais: 10 },
  GEMA_AMETISTA: { fa8a9: 0.8, fa10a11: 1.2, fa12Mais: 8 },
  GEMA_SAFIRA: { fa8a9: 0.5, fa10a11: 1, fa12Mais: 5 },
  GEMA_ESMERALDA: { fa8a9: 0.4, fa10a11: 0.9, fa12Mais: 4 },
  GEMA_AMBAR: { fa8a9: 0.25, fa10a11: 0.75, fa12Mais: 2 },
};

export const PAGAMENTO_SCATTER_OLIMPO = {
  quatro: 3,
  cinco: 5,
  seisOuMais: 100,
} as const;

function buildRoleta<T>(itens: ReadonlyArray<{ valor: T; peso: number }>): {
  total: number;
  acumulado: Array<{ ate: number; valor: T }>;
} {
  let soma = 0;
  const acumulado = itens.map((item) => {
    soma += item.peso;
    return { ate: soma, valor: item.valor };
  });
  return { total: soma, acumulado };
}

const ROLETA_SIMBOLOS_BASE = buildRoleta(
  (Object.keys(PESOS_SIMBOLOS_BASE) as SimboloMicoOlimpo[]).map((simbolo) => ({
    valor: simbolo,
    peso: PESOS_SIMBOLOS_BASE[simbolo],
  })),
);

const ROLETA_SIMBOLOS_BONUS = buildRoleta(
  (Object.keys(PESOS_SIMBOLOS_BONUS) as SimboloMicoOlimpo[]).map((simbolo) => ({
    valor: simbolo,
    peso: PESOS_SIMBOLOS_BONUS[simbolo],
  })),
);

const ROLETA_ORBES = buildRoleta(MULTIPLICADORES_ORBE_PONDERADOS);

function sortearNaRoleta<T>(roleta: {
  total: number;
  acumulado: Array<{ ate: number; valor: T }>;
}): T {
  const ponto = randomInt(0, roleta.total);
  for (const faixa of roleta.acumulado) {
    if (ponto < faixa.ate) {
      return faixa.valor;
    }
  }
  return roleta.acumulado[roleta.acumulado.length - 1]!.valor;
}

export function sortearValorOrbeOlimpo(): number {
  return sortearNaRoleta(ROLETA_ORBES);
}

/**
 * Sorteia 1 célula aleatória para o Mico Olimpo usando gerador criptográfico.
 */
export function sortearCelulaMicoOlimpo(
  modo: ModoGiroMicoOlimpo,
): CelulaMicoOlimpo {
  const roleta =
    modo === 'BONUS' ? ROLETA_SIMBOLOS_BONUS : ROLETA_SIMBOLOS_BASE;
  const simbolo = sortearNaRoleta(roleta);

  if (simbolo === 'MULTIPLICADOR') {
    return {
      simbolo,
      multiplicador: sortearValorOrbeOlimpo(),
    };
  }

  return { simbolo };
}

/**
 * Sorteia a grade inicial de 30 células (6 colunas x 5 linhas).
 */
export function sortearGradeInicialMicoOlimpo(
  modo: ModoGiroMicoOlimpo,
): CelulaMicoOlimpo[] {
  return Array.from({ length: TOTAL_CELULAS_MICO_OLIMPO }, () =>
    sortearCelulaMicoOlimpo(modo),
  );
}

export function calcularFatorRtpOlimpo(
  rtpAlvoPercentual = RTP_PADRAO_OLIMPO_PERCENTUAL,
): number {
  const rtpSeguro = Math.max(50, Math.min(99.5, rtpAlvoPercentual));
  return (rtpSeguro / RTP_PADRAO_OLIMPO_PERCENTUAL) * FATOR_ESCALA_RTP_OLIMPO;
}

function obterMultiplicadorTabela(
  simbolo: SimboloPagadorOlimpo,
  quantidade: number,
  fatorRtp: number,
): number {
  const linha = TABELA_PAGAMENTOS_OLIMPO[simbolo];
  const base =
    quantidade >= 12
      ? linha.fa12Mais
      : quantidade >= 10
        ? linha.fa10a11
        : linha.fa8a9;

  return Math.max(0.01, Math.round(base * fatorRtp * 10_000) / 10_000);
}

function ehSimboloPagador(
  simbolo: SimboloMicoOlimpo,
): simbolo is SimboloPagadorOlimpo {
  return (
    simbolo !== 'SCATTER_MICO_REI' &&
    simbolo !== 'MULTIPLICADOR'
  );
}

/**
 * Identifica todas as combinações com 8 ou mais símbolos pagadores iguais na grade 6x5.
 */
export function identificarCombinacoesOlimpo(
  grade: readonly CelulaMicoOlimpo[],
  valorApostaCentavos: number,
  fatorRtp = FATOR_ESCALA_RTP_OLIMPO,
): CombinacaoOlimpo[] {
  if (grade.length !== TOTAL_CELULAS_MICO_OLIMPO) {
    throw new ErroAplicacao(
      `Grade do Mico Olimpo inválida: esperado ${TOTAL_CELULAS_MICO_OLIMPO} posições.`,
      500,
      'GRADE_INVALIDA',
    );
  }

  const posicoesPorSimbolo = new Map<SimboloPagadorOlimpo, number[]>();

  for (let i = 0; i < grade.length; i += 1) {
    const celula = grade[i]!;
    if (!ehSimboloPagador(celula.simbolo)) continue;
    const lista = posicoesPorSimbolo.get(celula.simbolo);
    if (lista) {
      lista.push(i);
    } else {
      posicoesPorSimbolo.set(celula.simbolo, [i]);
    }
  }

  const combinacoes: CombinacaoOlimpo[] = [];
  for (const simbolo of SIMBOLOS_PAGADORES_ORDENADOS) {
    const posicoes = posicoesPorSimbolo.get(simbolo);
    if (!posicoes || posicoes.length < MINIMO_SIMBOLOS_COMBINACAO_OLIMPO) {
      continue;
    }

    const multiplicadorAposta = obterMultiplicadorTabela(
      simbolo,
      posicoes.length,
      fatorRtp,
    );
    const premioCentavos = Math.floor(
      (valorApostaCentavos * Math.round(multiplicadorAposta * 10_000)) / 10_000,
    );

    combinacoes.push({
      simbolo,
      quantidade: posicoes.length,
      posicoes,
      multiplicadorAposta,
      premioCentavos,
    });
  }

  return combinacoes;
}

/**
 * Remove símbolos vencedores, aplica gravidade coluna por coluna (topo=0..base=4)
 * e gera novas células pelo topo de cada coluna afetada.
 */
export function aplicarGravidadeEPreencherOlimpo(
  grade: readonly CelulaMicoOlimpo[],
  posicoesEliminadas: ReadonlySet<number>,
  sortearCelula: () => CelulaMicoOlimpo,
): {
  novaGrade: CelulaMicoOlimpo[];
  novasCelulasPorColuna: CelulaMicoOlimpo[][];
} {
  const novaGrade: CelulaMicoOlimpo[] = new Array(TOTAL_CELULAS_MICO_OLIMPO);
  const novasCelulasPorColuna: CelulaMicoOlimpo[][] = [];

  for (let col = 0; col < COLUNAS_MICO_OLIMPO; col += 1) {
    const sobreviventes: CelulaMicoOlimpo[] = [];
    for (let row = 0; row < LINHAS_MICO_OLIMPO; row += 1) {
      const idx = row * COLUNAS_MICO_OLIMPO + col;
      if (!posicoesEliminadas.has(idx)) {
        sobreviventes.push({ ...grade[idx]! });
      }
    }

    const quantidadeNovas = LINHAS_MICO_OLIMPO - sobreviventes.length;
    const novasColuna = Array.from({ length: quantidadeNovas }, () =>
      sortearCelula(),
    );
    novasCelulasPorColuna.push(novasColuna);

    const colunaCompleta = [...novasColuna, ...sobreviventes];
    for (let row = 0; row < LINHAS_MICO_OLIMPO; row += 1) {
      novaGrade[row * COLUNAS_MICO_OLIMPO + col] = colunaCompleta[row]!;
    }
  }

  return { novaGrade, novasCelulasPorColuna };
}

/**
 * Executa um giro completo do Mico Olimpo com cascatas, multiplicadores e detecção de Scatters.
 */
export function executarGiroMicoOlimpo(entrada: {
  modo: ModoGiroMicoOlimpo;
  valorApostaBaseCentavos: number;
  multiplicadorBonusAtual?: number;
  rtpAlvoPercentual?: number;
  gerarCelula?: (modo: ModoGiroMicoOlimpo) => CelulaMicoOlimpo;
  gradeInicialForcada?: CelulaMicoOlimpo[];
}): ResultadoGiroMotorOlimpo {
  const {
    modo,
    valorApostaBaseCentavos,
    multiplicadorBonusAtual = 0,
    rtpAlvoPercentual = RTP_PADRAO_OLIMPO_PERCENTUAL,
    gerarCelula = sortearCelulaMicoOlimpo,
    gradeInicialForcada,
  } = entrada;

  const rtpSeguro = arredondarDecimal(rtpAlvoPercentual, 4);
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpSeguro);
  const fatorRtp = calcularFatorRtpOlimpo(rtpSeguro);

  const gradeInicial = gradeInicialForcada
    ? gradeInicialForcada.map((c) => ({ ...c }))
    : Array.from({ length: TOTAL_CELULAS_MICO_OLIMPO }, () =>
        gerarCelula(modo),
      );

  let gradeAtual = gradeInicial.map((c) => ({ ...c }));
  const etapas: EtapaCascataOlimpo[] = [];
  let ganhoCascatasCentavos = 0;

  for (let passo = 1; passo <= MAX_CASCATAS_GIRO_OLIMPO; passo += 1) {
    const combinacoes = identificarCombinacoesOlimpo(
      gradeAtual,
      valorApostaBaseCentavos,
      fatorRtp,
    );
    if (combinacoes.length === 0) {
      break;
    }

    const posicoesSet = new Set<number>();
    let ganhoEtapaCentavos = 0;
    for (const comb of combinacoes) {
      ganhoEtapaCentavos += comb.premioCentavos;
      for (const pos of comb.posicoes) {
        posicoesSet.add(pos);
      }
    }

    const { novaGrade, novasCelulasPorColuna } = aplicarGravidadeEPreencherOlimpo(
      gradeAtual,
      posicoesSet,
      () => gerarCelula(modo),
    );

    etapas.push({
      indiceEtapa: passo,
      gradeAntes: gradeAtual.map((c) => ({ ...c })),
      combinacoes,
      posicoesEliminadas: Array.from(posicoesSet).sort((a, b) => a - b),
      ganhoEtapaCentavos,
      novasCelulasPorColuna,
    });

    ganhoCascatasCentavos += ganhoEtapaCentavos;
    gradeAtual = novaGrade;
  }

  const orbesMultiplicadores: OrbeMultiplicadorOlimpo[] = [];
  const scattersPosicoes: number[] = [];

  for (let i = 0; i < gradeAtual.length; i += 1) {
    const celula = gradeAtual[i]!;
    if (celula.simbolo === 'MULTIPLICADOR' && (celula.multiplicador ?? 0) > 0) {
      orbesMultiplicadores.push({
        posicao: i,
        valor: celula.multiplicador!,
      });
    } else if (celula.simbolo === 'SCATTER_MICO_REI') {
      scattersPosicoes.push(i);
    }
  }

  const somaOrbesGiro = orbesMultiplicadores.reduce(
    (acc, orbe) => acc + orbe.valor,
    0,
  );
  const quantidadeScatters = scattersPosicoes.length;

  let novoMultiplicadorBonus = multiplicadorBonusAtual;
  let multiplicadorAplicado = ganhoCascatasCentavos > 0 ? 1 : 0;
  let ganhoAposMultiplicadorCentavos = ganhoCascatasCentavos;

  if (modo === 'BASE') {
    if (ganhoCascatasCentavos > 0 && somaOrbesGiro > 0) {
      multiplicadorAplicado = somaOrbesGiro;
      ganhoAposMultiplicadorCentavos = ganhoCascatasCentavos * somaOrbesGiro;
    }
  } else if (ganhoCascatasCentavos > 0 && somaOrbesGiro > 0) {
    novoMultiplicadorBonus = multiplicadorBonusAtual + somaOrbesGiro;
    multiplicadorAplicado = novoMultiplicadorBonus;
    ganhoAposMultiplicadorCentavos =
      ganhoCascatasCentavos * novoMultiplicadorBonus;
  }

  const ativouRodadasGratis =
    modo === 'BASE'
      ? quantidadeScatters >= SCATTERS_ATIVACAO_BONUS
      : quantidadeScatters >= SCATTERS_RETRIGGER_BONUS;

  const rodadasGratisConcedidas = ativouRodadasGratis
    ? modo === 'BASE'
      ? RODADAS_GRATIS_INICIAIS
      : RODADAS_GRATIS_RETRIGGER
    : 0;

  let premioScatterCentavos = 0;
  if (quantidadeScatters >= SCATTERS_ATIVACAO_BONUS) {
    const multScatterBase =
      quantidadeScatters >= 6
        ? PAGAMENTO_SCATTER_OLIMPO.seisOuMais
        : quantidadeScatters === 5
          ? PAGAMENTO_SCATTER_OLIMPO.cinco
          : PAGAMENTO_SCATTER_OLIMPO.quatro;
    const multScatterEscalado =
      Math.round(multScatterBase * fatorRtp * 10_000) / 10_000;
    premioScatterCentavos = Math.floor(
      (valorApostaBaseCentavos * Math.round(multScatterEscalado * 10_000)) /
        10_000,
    );
  }

  const ganhoBrutoTotalCentavos =
    ganhoAposMultiplicadorCentavos + premioScatterCentavos;
  const tetoPremioCentavos =
    valorApostaBaseCentavos * MULTIPLICADOR_MAXIMO_OLIMPO;
  const limitadoAoTeto = ganhoBrutoTotalCentavos > tetoPremioCentavos;
  const ganhoTotalCentavos = Math.min(
    tetoPremioCentavos,
    ganhoBrutoTotalCentavos,
  );
  const multiplicadorEfetivo =
    valorApostaBaseCentavos > 0
      ? Number((ganhoTotalCentavos / valorApostaBaseCentavos).toFixed(4))
      : 0;

  return {
    modo,
    valorApostaBaseCentavos,
    gradeInicial,
    gradeFinal: gradeAtual,
    etapas,
    totalCascatas: etapas.length,
    ganhoCascatasCentavos,
    orbesMultiplicadores,
    somaOrbesGiro,
    multiplicadorBonusAnterior: multiplicadorBonusAtual,
    multiplicadorBonusAtual: novoMultiplicadorBonus,
    multiplicadorAplicado,
    ganhoAposMultiplicadorCentavos,
    scattersPosicoes,
    quantidadeScatters,
    premioScatterCentavos,
    ativouRodadasGratis,
    rodadasGratisConcedidas,
    ganhoTotalCentavos,
    multiplicadorEfetivo,
    limitadoAoTeto,
    rtpTeoricoPercentual: rtpSeguro,
    margemCasaPercentual,
  };
}

/**
 * Retorna as regras públicas, tabela de pagamentos e limites do Mico Olimpo.
 */
export function obterRegrasMicoOlimpo(
  opcoes: OpcoesMatematicaDinamica = {},
): RegrasMicoOlimpo {
  const rtpTeoricoPercentual = arredondarDecimal(
    opcoes.rtpAlvoPercentual ?? RTP_PADRAO_OLIMPO_PERCENTUAL,
    4,
  );
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_OLIMPO_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_OLIMPO_CENTAVOS;
  const fatorRtp = calcularFatorRtpOlimpo(rtpTeoricoPercentual);

  const tabelaPagamentos: LinhaTabelaPagamentoOlimpo[] =
    SIMBOLOS_PAGADORES_ORDENADOS.map((simbolo, idx) => ({
      simbolo,
      rotulo: ROTULOS_SIMBOLOS_OLIMPO[simbolo],
      tier: idx < 4 ? 'PREMIUM' : 'GEMA',
      pesoBase: PESOS_SIMBOLOS_BASE[simbolo],
      pesoBonus: PESOS_SIMBOLOS_BONUS[simbolo],
      multiplicador8a9: obterMultiplicadorTabela(simbolo, 8, fatorRtp),
      multiplicador10a11: obterMultiplicadorTabela(simbolo, 10, fatorRtp),
      multiplicador12Mais: obterMultiplicadorTabela(simbolo, 12, fatorRtp),
    }));

  return {
    jogo: 'MICO_OLIMPO',
    nomeExibicao: opcoes.nomeExibicao ?? 'Mico Olimpo',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Grade 6×5 com pagamento em qualquer posição a partir de 8 símbolos iguais, sistema de cascata contínuo, orbes multiplicadores acumuláveis até 500× e 15 Rodadas Grátis ao obter 4 ou mais símbolos do Mico Rei.',
    colunas: COLUNAS_MICO_OLIMPO,
    linhas: LINHAS_MICO_OLIMPO,
    minimoSimbolosCombinacao: MINIMO_SIMBOLOS_COMBINACAO_OLIMPO,
    multiplicadorMaximo: MULTIPLICADOR_MAXIMO_OLIMPO,
    volatilidade: VOLATILIDADE_PADRAO_OLIMPO,
    moeda: 'BRL',
    limitesAposta: {
      minima: apostaMinimaCentavos / 100,
      maxima: apostaMaximaCentavos / 100,
    },
    rtpTeoricoPercentual,
    margemCasaPercentual,
    rng: 'Gerador criptográfico auditado para grade 6×5, cascatas e orbes multiplicadores',
    rodadasGratis: {
      scattersAtivacao: SCATTERS_ATIVACAO_BONUS,
      rodadasIniciais: RODADAS_GRATIS_INICIAIS,
      scattersRetrigger: SCATTERS_RETRIGGER_BONUS,
      rodadasRetrigger: RODADAS_GRATIS_RETRIGGER,
      pagamentosScatter: {
        quatro:
          Math.round(PAGAMENTO_SCATTER_OLIMPO.quatro * fatorRtp * 10_000) /
          10_000,
        cinco:
          Math.round(PAGAMENTO_SCATTER_OLIMPO.cinco * fatorRtp * 10_000) /
          10_000,
        seisOuMais:
          Math.round(PAGAMENTO_SCATTER_OLIMPO.seisOuMais * fatorRtp * 10_000) /
          10_000,
      },
    },
    valoresOrbesMultiplicadores: MULTIPLICADORES_ORBE_PONDERADOS.map(
      (item) => item.valor,
    ),
    tabelaPagamentos,
  };
}
