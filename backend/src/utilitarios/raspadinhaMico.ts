import { randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import { paraCentavos } from './moeda';

export interface OpcoesMatematicaRaspadinha {
  rtpAlvoPercentual?: number;
  apostaMinimaCentavos?: number;
  apostaMaximaCentavos?: number;
  nomeExibicao?: string;
  descricaoRegras?: string;
}

export type RiscoRaspadinha = 'BAIXO' | 'MEDIO' | 'ALTO';
export type SimboloRaspadinha =
  | 'BANANA'
  | 'MOEDA'
  | 'TREVO'
  | 'RUBI'
  | 'DIAMANTE'
  | 'COROA'
  | 'MICO_OURO';

export const TOTAL_CASAS_RASPADINHA = 9;
export const TOTAL_PESO_RASPADINHA = 10_000;
export const RTP_ALVO_RASPADINHA_PERCENTUAL = 90;
export const APOSTA_MINIMA_RASPADINHA_CENTAVOS = 100; // R$ 1,00
export const APOSTA_MAXIMA_RASPADINHA_CENTAVOS = 100_000; // R$ 1.000,00

export const RISCOS_RASPADINHA_PERMITIDOS: readonly RiscoRaspadinha[] = [
  'BAIXO',
  'MEDIO',
  'ALTO',
];

export const SIMBOLOS_RASPADINHA: readonly SimboloRaspadinha[] = [
  'BANANA',
  'MOEDA',
  'TREVO',
  'RUBI',
  'DIAMANTE',
  'COROA',
  'MICO_OURO',
];

const CONJUNTO_SIMBOLOS = new Set<SimboloRaspadinha>(SIMBOLOS_RASPADINHA);

interface FaixaBaseRaspadinha {
  simbolo: SimboloRaspadinha;
  multiplicadorBase: number;
  peso: number;
}

/**
 * Faixas discretas calibradas sobre 10.000 bilhetes, todas somando exatamente
 * 9.000,00 unidades de retorno esperado = 90,0000% RTP teórico exato.
 */
export const FAIXAS_BASE_RASPADINHA: Record<
  RiscoRaspadinha,
  readonly FaixaBaseRaspadinha[]
> = {
  BAIXO: [
    { simbolo: 'MICO_OURO', multiplicadorBase: 25, peso: 20 },
    { simbolo: 'COROA', multiplicadorBase: 10, peso: 60 },
    { simbolo: 'DIAMANTE', multiplicadorBase: 5, peso: 220 },
    { simbolo: 'RUBI', multiplicadorBase: 3, peso: 500 },
    { simbolo: 'TREVO', multiplicadorBase: 2, peso: 1100 },
    { simbolo: 'MOEDA', multiplicadorBase: 1.25, peso: 1600 },
    { simbolo: 'BANANA', multiplicadorBase: 0.5, peso: 2200 },
  ],
  MEDIO: [
    { simbolo: 'MICO_OURO', multiplicadorBase: 75, peso: 12 },
    { simbolo: 'COROA', multiplicadorBase: 25, peso: 40 },
    { simbolo: 'DIAMANTE', multiplicadorBase: 10, peso: 130 },
    { simbolo: 'RUBI', multiplicadorBase: 5, peso: 320 },
    { simbolo: 'TREVO', multiplicadorBase: 2.5, peso: 800 },
    { simbolo: 'MOEDA', multiplicadorBase: 1.5, peso: 1000 },
    { simbolo: 'BANANA', multiplicadorBase: 0.7, peso: 1000 },
  ],
  ALTO: [
    { simbolo: 'MICO_OURO', multiplicadorBase: 250, peso: 6 },
    { simbolo: 'COROA', multiplicadorBase: 80, peso: 15 },
    { simbolo: 'DIAMANTE', multiplicadorBase: 25, peso: 60 },
    { simbolo: 'RUBI', multiplicadorBase: 10, peso: 160 },
    { simbolo: 'TREVO', multiplicadorBase: 4, peso: 450 },
    { simbolo: 'MOEDA', multiplicadorBase: 2, peso: 700 },
  ],
};

export interface FaixaRaspadinha {
  simbolo: SimboloRaspadinha;
  multiplicador: number;
  peso: number;
  probabilidadePercentual: number;
}

export interface SorteioRaspadinha {
  bilhete: number;
  simboloVencedor: SimboloRaspadinha | null;
  grade: SimboloRaspadinha[];
  posicoesVencedoras: number[];
}

export interface EntradaAvaliacaoRaspadinha {
  risco: RiscoRaspadinha;
  valorApostado: number;
}

export interface ResultadoAvaliacaoRaspadinha {
  risco: RiscoRaspadinha;
  simboloVencedor: SimboloRaspadinha | null;
  grade: SimboloRaspadinha[];
  posicoesVencedoras: number[];
  multiplicadorAplicado: number;
  ganhou: boolean;
  valorApostadoCentavos: number;
  valorPremioCentavos: number;
  lucroLiquidoCentavos: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export function validarRiscoRaspadinha(risco: string): RiscoRaspadinha {
  if (risco !== 'BAIXO' && risco !== 'MEDIO' && risco !== 'ALTO') {
    throw new ErroAplicacao(
      'Modalidade da cartela de Raspadinha deve ser BAIXO, MEDIO ou ALTO.',
      400,
      'APOSTA_INVALIDA',
    );
  }
  return risco;
}

export function obterFaixasRaspadinha(
  risco: RiscoRaspadinha,
  rtpAlvoPercentual = RTP_ALVO_RASPADINHA_PERCENTUAL,
): FaixaRaspadinha[] {
  validarRiscoRaspadinha(risco);
  const base = FAIXAS_BASE_RASPADINHA[risco];
  const escala =
    Math.abs(rtpAlvoPercentual - RTP_ALVO_RASPADINHA_PERCENTUAL) < 1e-6
      ? 1
      : rtpAlvoPercentual / RTP_ALVO_RASPADINHA_PERCENTUAL;

  return base.map((item) => {
    const multiplicador =
      escala === 1
        ? item.multiplicadorBase
        : Math.max(
            0.01,
            Math.round(item.multiplicadorBase * escala * 100) / 100,
          );
    return {
      simbolo: item.simbolo,
      multiplicador,
      peso: item.peso,
      probabilidadePercentual: arredondarDecimal(
        (item.peso / TOTAL_PESO_RASPADINHA) * 100,
        2,
      ),
    };
  });
}

export function calcularRtpRaspadinha(
  faixas: readonly FaixaRaspadinha[],
): number {
  const somaPonderada = faixas.reduce(
    (acc, faixa) => acc + faixa.peso * faixa.multiplicador,
    0,
  );
  return arredondarDecimal((somaPonderada / TOTAL_PESO_RASPADINHA) * 100, 4);
}

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const tmp = copia[i]!;
    copia[i] = copia[j]!;
    copia[j] = tmp;
  }
  return copia;
}

/**
 * Monta uma cartela 3x3 (9 casas) garantindo:
 * - Na vitória: exatamente 1 trinca do símbolo vencedor e no máximo 2 ocorrências dos demais.
 * - Na derrota: nenhum símbolo repete 3 ou mais vezes.
 */
export function montarCartelaRaspadinha(
  simboloVencedor: SimboloRaspadinha | null,
): { grade: SimboloRaspadinha[]; posicoesVencedoras: number[] } {
  const simbolosBrutos: SimboloRaspadinha[] = [];

  if (simboloVencedor !== null) {
    simbolosBrutos.push(simboloVencedor, simboloVencedor, simboloVencedor);
    const restantes = embaralhar(
      SIMBOLOS_RASPADINHA.filter((s) => s !== simboloVencedor),
    );
    for (let i = 0; i < 3; i += 1) {
      const s = restantes[i]!;
      simbolosBrutos.push(s, s);
    }
  } else {
    const embaralhados = embaralhar([...SIMBOLOS_RASPADINHA]);
    for (let i = 0; i < 4; i += 1) {
      const s = embaralhados[i]!;
      simbolosBrutos.push(s, s);
    }
    simbolosBrutos.push(embaralhados[4]!);
  }

  const grade = embaralhar(simbolosBrutos);
  const posicoesVencedoras: number[] = [];

  if (simboloVencedor !== null) {
    grade.forEach((s, idx) => {
      if (s === simboloVencedor) posicoesVencedoras.push(idx);
    });
  }

  return { grade, posicoesVencedoras };
}

export function sortearBilheteRaspadinha(
  risco: RiscoRaspadinha,
): SorteioRaspadinha {
  validarRiscoRaspadinha(risco);
  const bilhete = randomInt(0, TOTAL_PESO_RASPADINHA);
  const faixas = FAIXAS_BASE_RASPADINHA[risco];

  let acumulado = 0;
  let simboloVencedor: SimboloRaspadinha | null = null;
  for (const faixa of faixas) {
    acumulado += faixa.peso;
    if (bilhete < acumulado) {
      simboloVencedor = faixa.simbolo;
      break;
    }
  }

  const { grade, posicoesVencedoras } =
    montarCartelaRaspadinha(simboloVencedor);

  return {
    bilhete,
    simboloVencedor,
    grade,
    posicoesVencedoras,
  };
}

export function avaliarApostaRaspadinha(
  entrada: EntradaAvaliacaoRaspadinha,
  sorteio: SorteioRaspadinha,
  opcoes: OpcoesMatematicaRaspadinha = {},
): ResultadoAvaliacaoRaspadinha {
  const risco = validarRiscoRaspadinha(entrada.risco);

  if (
    !Array.isArray(sorteio.grade) ||
    sorteio.grade.length !== TOTAL_CASAS_RASPADINHA
  ) {
    throw new ErroAplicacao(
      'Cartela sorteada inválida na Raspadinha do Mico.',
      500,
      'ERRO_INTERNO_RASPADINHA',
    );
  }

  const contagem = new Map<SimboloRaspadinha, number>();
  for (const s of sorteio.grade) {
    if (!CONJUNTO_SIMBOLOS.has(s)) {
      throw new ErroAplicacao(
        'Símbolo inválido encontrado na cartela da Raspadinha.',
        500,
        'ERRO_INTERNO_RASPADINHA',
      );
    }
    contagem.set(s, (contagem.get(s) ?? 0) + 1);
  }

  if (sorteio.simboloVencedor !== null) {
    if (contagem.get(sorteio.simboloVencedor) !== 3) {
      throw new ErroAplicacao(
        'Trinca vencedora inconsistente na cartela da Raspadinha.',
        500,
        'ERRO_INTERNO_RASPADINHA',
      );
    }
    for (const [simbolo, qtd] of contagem.entries()) {
      if (simbolo !== sorteio.simboloVencedor && qtd >= 3) {
        throw new ErroAplicacao(
          'Múltiplas trincas detectadas na cartela da Raspadinha.',
          500,
          'ERRO_INTERNO_RASPADINHA',
        );
      }
    }
    if (
      sorteio.posicoesVencedoras.length !== 3 ||
      sorteio.posicoesVencedoras.some(
        (pos) => sorteio.grade[pos] !== sorteio.simboloVencedor,
      )
    ) {
      throw new ErroAplicacao(
        'Posições vencedoras inconsistentes na cartela da Raspadinha.',
        500,
        'ERRO_INTERNO_RASPADINHA',
      );
    }
  } else {
    for (const qtd of contagem.values()) {
      if (qtd >= 3) {
        throw new ErroAplicacao(
          'Trinca indevida em bilhete sem premiação na Raspadinha.',
          500,
          'ERRO_INTERNO_RASPADINHA',
        );
      }
    }
    if (sorteio.posicoesVencedoras.length !== 0) {
      throw new ErroAplicacao(
        'Posições vencedoras inválidas em bilhete sem premiação.',
        500,
        'ERRO_INTERNO_RASPADINHA',
      );
    }
  }

  const rtpAlvo = opcoes.rtpAlvoPercentual ?? RTP_ALVO_RASPADINHA_PERCENTUAL;
  const faixas = obterFaixasRaspadinha(risco, rtpAlvo);
  const rtpTeoricoPercentual = calcularRtpRaspadinha(faixas);
  const margemCasaPercentual = calcularMargemTeoricaCasa(rtpTeoricoPercentual);

  const faixaPremiada =
    sorteio.simboloVencedor !== null
      ? faixas.find((f) => f.simbolo === sorteio.simboloVencedor)
      : undefined;

  if (sorteio.simboloVencedor !== null && !faixaPremiada) {
    throw new ErroAplicacao(
      'Símbolo sorteado não possui faixa configurada nesta cartela.',
      500,
      'ERRO_INTERNO_RASPADINHA',
    );
  }

  const multiplicadorAplicado = faixaPremiada ? faixaPremiada.multiplicador : 0;
  const valorApostadoCentavos = paraCentavos(entrada.valorApostado);
  const valorPremioCentavos = Math.floor(
    valorApostadoCentavos * multiplicadorAplicado,
  );
  const lucroLiquidoCentavos = valorPremioCentavos - valorApostadoCentavos;

  return {
    risco,
    simboloVencedor: sorteio.simboloVencedor,
    grade: [...sorteio.grade],
    posicoesVencedoras: [...sorteio.posicoesVencedoras],
    multiplicadorAplicado,
    ganhou: valorPremioCentavos > 0,
    valorApostadoCentavos,
    valorPremioCentavos,
    lucroLiquidoCentavos,
    rtpTeoricoPercentual,
    margemCasaPercentual,
  };
}

export function obterRegrasRaspadinha(
  opcoes: OpcoesMatematicaRaspadinha = {},
) {
  const rtpAlvoPercentual =
    opcoes.rtpAlvoPercentual ?? RTP_ALVO_RASPADINHA_PERCENTUAL;
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_RASPADINHA_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_RASPADINHA_CENTAVOS;

  const tabelas = {} as Record<
    RiscoRaspadinha,
    {
      faixas: FaixaRaspadinha[];
      chanceVitoriaPercentual: number;
      multiplicadorMaximo: number;
      rtpTeoricoPercentual: number;
    }
  >;

  for (const risco of RISCOS_RASPADINHA_PERMITIDOS) {
    const faixas = obterFaixasRaspadinha(risco, rtpAlvoPercentual);
    const pesoTotalPremiado = faixas.reduce((acc, f) => acc + f.peso, 0);
    tabelas[risco] = {
      faixas,
      chanceVitoriaPercentual: arredondarDecimal(
        (pesoTotalPremiado / TOTAL_PESO_RASPADINHA) * 100,
        2,
      ),
      multiplicadorMaximo: faixas[0]?.multiplicador ?? 0,
      rtpTeoricoPercentual: calcularRtpRaspadinha(faixas),
    };
  }

  return {
    jogo: 'RASPADINHA_MICO' as const,
    nomeExibicao: opcoes.nomeExibicao ?? 'Raspadinha do Mico',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Escolha a cartela (Clássica, Ouro ou Diamante), compre o bilhete e raspe as 9 casas. Encontre 3 símbolos iguais para ganhar o multiplicador instantâneo.',
    totalCasas: TOTAL_CASAS_RASPADINHA,
    rtpTeoricoAlvoPercentual: arredondarDecimal(rtpAlvoPercentual, 4),
    margemCasaAlvoPercentual: calcularMargemTeoricaCasa(rtpAlvoPercentual),
    limitesAposta: {
      minima: Number((apostaMinimaCentavos / 100).toFixed(2)),
      maxima: Number((apostaMaximaCentavos / 100).toFixed(2)),
      moeda: 'BRL' as const,
    },
    riscosPermitidos: [...RISCOS_RASPADINHA_PERMITIDOS],
    simbolos: [...SIMBOLOS_RASPADINHA],
    tabelas,
  };
}
