import { randomInt } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { arredondarDecimal, calcularMargemTeoricaCasa } from './calculos';
import { paraCentavos } from './moeda';

export interface OpcoesMatematicaDinamica {
  rtpAlvoPercentual?: number;
  apostaMinimaCentavos?: number;
  apostaMaximaCentavos?: number;
  nomeExibicao?: string;
  descricaoRegras?: string;
}

export type SimboloTigre =
  | 'WILD'
  | 'LINGOTE'
  | 'AMULETO'
  | 'SACO_MOEDAS'
  | 'ENVELOPE'
  | 'FOGOS'
  | 'LARANJA';

export type NomeLinhaTigre =
  | 'LINHA_TOPO'
  | 'LINHA_MEIO'
  | 'LINHA_BASE'
  | 'DIAGONAL_PRINCIPAL'
  | 'DIAGONAL_SECUNDARIA';

export type GradeTigre = [
  SimboloTigre,
  SimboloTigre,
  SimboloTigre,
  SimboloTigre,
  SimboloTigre,
  SimboloTigre,
  SimboloTigre,
  SimboloTigre,
  SimboloTigre,
];

export const APOSTA_MINIMA_TIGRE_CENTAVOS = 50; // R$ 0,50
export const APOSTA_MAXIMA_TIGRE_CENTAVOS = 50_000; // R$ 500,00

interface EspecificacaoSimboloTigre {
  simbolo: SimboloTigre;
  nomeExibicao: string;
  pesoEm100: number;
  multiplicadorLinha: number;
}

export const TABELA_SIMBOLOS_TIGRE: readonly EspecificacaoSimboloTigre[] = [
  {
    simbolo: 'WILD',
    nomeExibicao: 'Tigre Dourado (Coringa)',
    pesoEm100: 5,
    multiplicadorLinha: 50,
  },
  {
    simbolo: 'LINGOTE',
    nomeExibicao: 'Lingote de Ouro',
    pesoEm100: 7,
    multiplicadorLinha: 25,
  },
  {
    simbolo: 'AMULETO',
    nomeExibicao: 'Amuleto Jade',
    pesoEm100: 10,
    multiplicadorLinha: 10,
  },
  {
    simbolo: 'SACO_MOEDAS',
    nomeExibicao: 'Saco de Moedas',
    pesoEm100: 14,
    multiplicadorLinha: 5,
  },
  {
    simbolo: 'ENVELOPE',
    nomeExibicao: 'Envelope Vermelho',
    pesoEm100: 18,
    multiplicadorLinha: 2.5,
  },
  {
    simbolo: 'FOGOS',
    nomeExibicao: 'Fogos da Sorte',
    pesoEm100: 21,
    multiplicadorLinha: 1.6,
  },
  {
    simbolo: 'LARANJA',
    nomeExibicao: 'Laranja Imperial',
    pesoEm100: 25,
    multiplicadorLinha: 0.85,
  },
];

const MAPA_SIMBOLOS_TIGRE = new Map<SimboloTigre, EspecificacaoSimboloTigre>(
  TABELA_SIMBOLOS_TIGRE.map((item) => [item.simbolo, item]),
);

/**
 * Fita de 100 posições equiprováveis por célula da grade 3x3.
 */
export const FITA_TIGRE_DA_SORTE: readonly SimboloTigre[] =
  TABELA_SIMBOLOS_TIGRE.flatMap((item) =>
    Array.from({ length: item.pesoEm100 }, () => item.simbolo),
  );

export const LINHAS_PAGAMENTO_TIGRE: readonly {
  nome: NomeLinhaTigre;
  indices: readonly [number, number, number];
}[] = [
  { nome: 'LINHA_TOPO', indices: [0, 1, 2] },
  { nome: 'LINHA_MEIO', indices: [3, 4, 5] },
  { nome: 'LINHA_BASE', indices: [6, 7, 8] },
  { nome: 'DIAGONAL_PRINCIPAL', indices: [0, 4, 8] },
  { nome: 'DIAGONAL_SECUNDARIA', indices: [2, 4, 6] },
];

/**
 * Calcula exatamente por fórmula analítica fechada o RTP teórico (96,8609%) e a margem (3,1391%).
 */
export function calcularResumoMatematicoTigreDaSorte(
  rtpAlvoPercentual?: number,
): {
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
} {
  const wildSpec = MAPA_SIMBOLOS_TIGRE.get('WILD')!;
  const pWild = wildSpec.pesoEm100 / 100;
  const mWildBase = wildSpec.multiplicadorLinha;

  const simbolosComuns = TABELA_SIMBOLOS_TIGRE.filter(
    (s) => s.simbolo !== 'WILD',
  );

  // Calcula o RTP base exato primeiro para determinar o fator de escala se houver ajuste dinâmico.
  const evLinhaBase =
    pWild ** 3 * mWildBase +
    simbolosComuns.reduce((acum, s) => {
      const p = s.pesoEm100 / 100;
      return acum + ((p + pWild) ** 3 - pWild ** 3) * s.multiplicadorLinha;
    }, 0);

  const evBase5Linhas = 5 * evLinhaBase;

  const evBonusTelaCheia =
    5 * (pWild ** 9) * 9 * mWildBase +
    5 *
      simbolosComuns.reduce((acum, s) => {
        const p = s.pesoEm100 / 100;
        const termoWildNaLinha = pWild ** 3 * ((p + pWild) ** 6 - pWild ** 6) * 9 * mWildBase;
        const termoSimboloNaLinha =
          ((p + pWild) ** 3 - pWild ** 3) * (p + pWild) ** 6 * 9 * s.multiplicadorLinha;
        return acum + termoWildNaLinha + termoSimboloNaLinha;
      }, 0);

  const rtpBasePercentual = Number(
    ((evBase5Linhas + evBonusTelaCheia) * 100).toFixed(4),
  );

  if (
    rtpAlvoPercentual === undefined ||
    Math.abs(rtpAlvoPercentual - rtpBasePercentual) < 0.001
  ) {
    return {
      rtpTeoricoPercentual: rtpBasePercentual,
      margemCasaPercentual: calcularMargemTeoricaCasa(rtpBasePercentual),
    };
  }

  const fatorEscala = rtpAlvoPercentual / rtpBasePercentual;
  const mWildAjustado = arredondarDecimal(mWildBase * fatorEscala, 4);

  const evLinhaAjustado =
    pWild ** 3 * mWildAjustado +
    simbolosComuns.reduce((acum, s) => {
      const p = s.pesoEm100 / 100;
      const mAjustado = arredondarDecimal(s.multiplicadorLinha * fatorEscala, 4);
      return acum + ((p + pWild) ** 3 - pWild ** 3) * mAjustado;
    }, 0);

  const evBonusAjustado =
    5 * (pWild ** 9) * 9 * mWildAjustado +
    5 *
      simbolosComuns.reduce((acum, s) => {
        const p = s.pesoEm100 / 100;
        const mAjustado = arredondarDecimal(s.multiplicadorLinha * fatorEscala, 4);
        const termoWildNaLinha = pWild ** 3 * ((p + pWild) ** 6 - pWild ** 6) * 9 * mWildAjustado;
        const termoSimboloNaLinha =
          ((p + pWild) ** 3 - pWild ** 3) * (p + pWild) ** 6 * 9 * mAjustado;
        return acum + termoWildNaLinha + termoSimboloNaLinha;
      }, 0);

  const rtpTeoricoPercentual = Number(
    ((5 * evLinhaAjustado + evBonusAjustado) * 100).toFixed(4),
  );
  return {
    rtpTeoricoPercentual,
    margemCasaPercentual: calcularMargemTeoricaCasa(rtpTeoricoPercentual),
  };
}

const RTP_BASE_TIGRE_PERCENTUAL = 96.8609;

function obterMultiplicadorAjustadoTigre(
  multiplicadorBase: number,
  rtpAlvoPercentual?: number,
): number {
  if (
    rtpAlvoPercentual === undefined ||
    Math.abs(rtpAlvoPercentual - RTP_BASE_TIGRE_PERCENTUAL) < 0.001
  ) {
    return multiplicadorBase;
  }

  return arredondarDecimal(
    multiplicadorBase * (rtpAlvoPercentual / RTP_BASE_TIGRE_PERCENTUAL),
    4,
  );
}

/**
 * Sorteia independentemente as 9 posições da grade 3x3 usando `node:crypto.randomInt(0, 100)`.
 */
export function sortearGradeTigreDaSorte(): GradeTigre {
  const celulas = Array.from(
    { length: 9 },
    () => FITA_TIGRE_DA_SORTE[randomInt(0, FITA_TIGRE_DA_SORTE.length)]!,
  );
  return celulas as GradeTigre;
}

/**
 * Retorna as regras transparentes, tabela de símbolos, linhas de pagamento e bônus Tela Cheia 10x.
 */
export function obterRegrasTigreDaSorte(opcoes: OpcoesMatematicaDinamica = {}) {
  const { rtpTeoricoPercentual, margemCasaPercentual } =
    calcularResumoMatematicoTigreDaSorte(opcoes.rtpAlvoPercentual);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_TIGRE_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_TIGRE_CENTAVOS;
  const multMaxLinha = obterMultiplicadorAjustadoTigre(
    50,
    opcoes.rtpAlvoPercentual,
  );

  return {
    jogo: 'TIGRE_DA_SORTE',
    nomeExibicao: opcoes.nomeExibicao ?? 'Tigre da Sorte 3x3',
    descricaoRegras:
      opcoes.descricaoRegras ??
      'Grade 3×3 com 5 linhas, símbolo WILD coringa e multiplicador Bônus Tela Cheia 10×.',
    grade: '3x3',
    totalLinhasPagamento: LINHAS_PAGAMENTO_TIGRE.length,
    bonusTelaCheiaMultiplicador: 10,
    multiplicadorMaximoTotal: arredondarDecimal(5 * multMaxLinha * 10, 4),
    moeda: 'BRL',
    limitesAposta: {
      minima: apostaMinimaCentavos / 100,
      maxima: apostaMaximaCentavos / 100,
    },
    rtpTeoricoPercentual,
    margemCasaPercentual,
    rng: 'Gerador criptográfico auditado',
    linhasPagamento: LINHAS_PAGAMENTO_TIGRE,
    simbolos: TABELA_SIMBOLOS_TIGRE.map((s) => {
      const multiplicadorLinha = obterMultiplicadorAjustadoTigre(
        s.multiplicadorLinha,
        opcoes.rtpAlvoPercentual,
      );
      return {
        simbolo: s.simbolo,
        nomeExibicao: s.nomeExibicao,
        pesoPercentual: s.pesoEm100,
        multiplicadorLinha,
        multiplicadorTelaCheia: arredondarDecimal(multiplicadorLinha * 5 * 10, 4),
      };
    }),
  };
}

export interface LinhaVencedoraTigre {
  linha: NomeLinhaTigre;
  indices: readonly [number, number, number];
  simboloPremiado: SimboloTigre;
  multiplicadorLinha: number;
}

export interface ResultadoAvaliacaoTigre {
  ganhou: boolean;
  grade: GradeTigre;
  linhasVencedoras: LinhaVencedoraTigre[];
  bonusTelaCheia10x: boolean;
  multiplicadorBaseLinhas: number;
  multiplicadorTotal: number;
  valorApostadoCentavos: number;
  valorPremioCentavos: number;
  lucroLiquidoCentavos: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

function identificarSimboloVencedor(
  simbolos: readonly SimboloTigre[],
): SimboloTigre | null {
  const naoWilds = simbolos.filter((s) => s !== 'WILD');
  if (naoWilds.length === 0) {
    return 'WILD';
  }

  const unicos = new Set(naoWilds);
  if (unicos.size === 1) {
    return naoWilds[0] ?? null;
  }

  return null;
}

/**
 * Avalia uma grade 3x3 contra as 5 linhas de pagamento e a regra de Tela Cheia 10x.
 */
export function avaliarGiroTigreDaSorte(
  valorApostado: number,
  grade: GradeTigre,
  opcoes: OpcoesMatematicaDinamica = {},
): ResultadoAvaliacaoTigre {
  const valorApostadoCentavos = paraCentavos(valorApostado);
  const apostaMinimaCentavos =
    opcoes.apostaMinimaCentavos ?? APOSTA_MINIMA_TIGRE_CENTAVOS;
  const apostaMaximaCentavos =
    opcoes.apostaMaximaCentavos ?? APOSTA_MAXIMA_TIGRE_CENTAVOS;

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

  if (grade.length !== 9) {
    throw new ErroAplicacao('A grade do Tigre da Sorte deve conter 9 posições.', 500, 'SORTEIO_INVALIDO');
  }

  const linhasVencedoras: LinhaVencedoraTigre[] = [];
  let somaLinhasDezMilesimos = 0;

  for (const linha of LINHAS_PAGAMENTO_TIGRE) {
    const [i1, i2, i3] = linha.indices;
    const simboloVencedor = identificarSimboloVencedor([
      grade[i1]!,
      grade[i2]!,
      grade[i3]!,
    ]);

    if (simboloVencedor) {
      const spec = MAPA_SIMBOLOS_TIGRE.get(simboloVencedor)!;
      const multiplicadorLinhaAjustado = obterMultiplicadorAjustadoTigre(
        spec.multiplicadorLinha,
        opcoes.rtpAlvoPercentual,
      );
      somaLinhasDezMilesimos += Math.round(multiplicadorLinhaAjustado * 10_000);
      linhasVencedoras.push({
        linha: linha.nome,
        indices: linha.indices,
        simboloPremiado: simboloVencedor,
        multiplicadorLinha: multiplicadorLinhaAjustado,
      });
    }
  }

  const bonusTelaCheia10x = identificarSimboloVencedor(grade) !== null;
  const multiplicadorTotalDezMilesimos = bonusTelaCheia10x
    ? somaLinhasDezMilesimos * 10
    : somaLinhasDezMilesimos;

  const valorPremioCentavos = Math.floor(
    (valorApostadoCentavos * multiplicadorTotalDezMilesimos) / 10_000,
  );

  const { rtpTeoricoPercentual, margemCasaPercentual } =
    calcularResumoMatematicoTigreDaSorte(opcoes.rtpAlvoPercentual);

  return {
    ganhou: valorPremioCentavos > 0,
    grade,
    linhasVencedoras,
    bonusTelaCheia10x,
    multiplicadorBaseLinhas: somaLinhasDezMilesimos / 10_000,
    multiplicadorTotal: multiplicadorTotalDezMilesimos / 10_000,
    valorApostadoCentavos,
    valorPremioCentavos,
    lucroLiquidoCentavos: valorPremioCentavos - valorApostadoCentavos,
    rtpTeoricoPercentual,
    margemCasaPercentual,
  };
}
