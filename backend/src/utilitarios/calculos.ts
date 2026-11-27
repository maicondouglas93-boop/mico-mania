import { DesfechoMatematico, ResumoMatematicoJogo } from '../modelos/matematicaModelo';

const TOLERANCIA_SOMA_PROBABILIDADES = 1e-9;

function validarNumeroFinito(valor: number, nomeCampo: string): void {
  if (!Number.isFinite(valor)) {
    throw new Error(`O campo "${nomeCampo}" deve ser um número finito válido.`);
  }
}

function validarCasasDecimais(casasDecimais: number): void {
  if (!Number.isInteger(casasDecimais) || casasDecimais < 0 || casasDecimais > 10) {
    throw new Error('O parâmetro "casasDecimais" deve ser um inteiro entre 0 e 10.');
  }
}

function montarDesfechosApostaSimples(
  probabilidadeVitoria: number,
  multiplicadorRetornoTotal: number,
): DesfechoMatematico[] {
  validarNumeroFinito(probabilidadeVitoria, 'probabilidadeVitoria');
  validarNumeroFinito(multiplicadorRetornoTotal, 'multiplicadorRetornoTotal');

  if (probabilidadeVitoria < 0 || probabilidadeVitoria > 1) {
    throw new Error('A probabilidade de vitória deve estar entre 0 e 1.');
  }

  if (multiplicadorRetornoTotal < 0) {
    throw new Error('O multiplicador de retorno total não pode ser negativo.');
  }

  return [
    {
      rotulo: 'vitoria',
      probabilidade: probabilidadeVitoria,
      multiplicadorRetornoTotal,
    },
    {
      rotulo: 'derrota',
      probabilidade: 1 - probabilidadeVitoria,
      multiplicadorRetornoTotal: 0,
    },
  ];
}

/**
 * Arredonda um valor decimal para a quantidade de casas desejada, evitando ruídos de ponto flutuante.
 */
export function arredondarDecimal(valor: number, casasDecimais = 4): number {
  validarNumeroFinito(valor, 'valor');
  validarCasasDecimais(casasDecimais);
  return Number(valor.toFixed(casasDecimais));
}

/**
 * Valida se uma tabela de desfechos forma uma distribuição de probabilidades completa e válida.
 */
export function validarListaDesfechos(desfechos: readonly DesfechoMatematico[]): void {
  if (desfechos.length === 0) {
    throw new Error('A lista de desfechos matemáticos não pode estar vazia.');
  }

  let somaProbabilidades = 0;

  for (const desfecho of desfechos) {
    validarNumeroFinito(desfecho.probabilidade, `probabilidade (${desfecho.rotulo})`);
    validarNumeroFinito(
      desfecho.multiplicadorRetornoTotal,
      `multiplicadorRetornoTotal (${desfecho.rotulo})`,
    );

    if (desfecho.probabilidade < 0 || desfecho.probabilidade > 1) {
      throw new Error(
        `A probabilidade do desfecho "${desfecho.rotulo}" deve estar entre 0 e 1.`,
      );
    }

    if (desfecho.multiplicadorRetornoTotal < 0) {
      throw new Error(
        `O multiplicador de retorno total do desfecho "${desfecho.rotulo}" não pode ser negativo.`,
      );
    }

    somaProbabilidades += desfecho.probabilidade;
  }

  if (Math.abs(somaProbabilidades - 1) > TOLERANCIA_SOMA_PROBABILIDADES) {
    throw new Error(
      `A soma das probabilidades dos desfechos deve ser igual a 1 (recebido: ${somaProbabilidades}).`,
    );
  }
}

/**
 * Calcula o valor esperado de retorno para cada 1 unidade apostada.
 */
export function calcularRetornoEsperadoPorCredito(
  desfechos: readonly DesfechoMatematico[],
): number {
  validarListaDesfechos(desfechos);

  return desfechos.reduce(
    (acumulado, desfecho) =>
      acumulado + desfecho.probabilidade * desfecho.multiplicadorRetornoTotal,
    0,
  );
}

/**
 * Calcula o RTP (Return to Player) teórico em porcentagem a partir de uma distribuição completa de desfechos.
 */
export function calcularRtpTeoricoPorDesfechos(
  desfechos: readonly DesfechoMatematico[],
  casasDecimais = 4,
): number {
  const retornoEsperado = calcularRetornoEsperadoPorCredito(desfechos);
  return arredondarDecimal(retornoEsperado * 100, casasDecimais);
}

/**
 * Calcula o RTP (Return to Player) teórico em porcentagem para uma aposta binária simples.
 */
export function calcularRtpTeorico(
  probabilidadeVitoria: number,
  multiplicadorRetornoTotal: number,
  casasDecimais = 4,
): number {
  const desfechos = montarDesfechosApostaSimples(
    probabilidadeVitoria,
    multiplicadorRetornoTotal,
  );
  return calcularRtpTeoricoPorDesfechos(desfechos, casasDecimais);
}

/**
 * Calcula a margem teórica da casa (House Edge) em porcentagem a partir do RTP teórico.
 */
export function calcularMargemTeoricaCasa(
  rtpTeoricoPercentual: number,
  casasDecimais = 4,
): number {
  validarNumeroFinito(rtpTeoricoPercentual, 'rtpTeoricoPercentual');
  if (rtpTeoricoPercentual < 0) {
    throw new Error('O RTP teórico percentual não pode ser negativo.');
  }

  return arredondarDecimal(100 - rtpTeoricoPercentual, casasDecimais);
}

/**
 * Produz o resumo matemático transparente completo (RTP, margem da casa e retorno esperado)
 * a partir de uma tabela completa de desfechos.
 */
export function calcularResumoMatematicoJogo(
  desfechos: readonly DesfechoMatematico[],
  casasDecimais = 4,
): ResumoMatematicoJogo {
  const retornoEsperadoBruto = calcularRetornoEsperadoPorCredito(desfechos);
  const rtpTeoricoPercentual = arredondarDecimal(retornoEsperadoBruto * 100, casasDecimais);
  const margemCasaPercentual = calcularMargemTeoricaCasa(
    rtpTeoricoPercentual,
    casasDecimais,
  );

  return {
    rtpTeoricoPercentual,
    margemCasaPercentual,
    retornoEsperadoPorCredito: arredondarDecimal(retornoEsperadoBruto, 6),
  };
}

/**
 * Produz o resumo matemático transparente de uma aposta binária simples.
 */
export function calcularResumoApostaSimples(
  probabilidadeVitoria: number,
  multiplicadorRetornoTotal: number,
  casasDecimais = 4,
): ResumoMatematicoJogo {
  const desfechos = montarDesfechosApostaSimples(
    probabilidadeVitoria,
    multiplicadorRetornoTotal,
  );
  return calcularResumoMatematicoJogo(desfechos, casasDecimais);
}

/**
 * Calcula o valor bruto devolvido na aposta (com 2 casas decimais).
 */
export function calcularPagamentoAposta(
  valorApostado: number,
  multiplicadorRetornoTotal: number,
): number {
  validarNumeroFinito(valorApostado, 'valorApostado');
  validarNumeroFinito(multiplicadorRetornoTotal, 'multiplicadorRetornoTotal');

  if (valorApostado <= 0) {
    throw new Error('O valor apostado deve ser maior que zero.');
  }

  if (multiplicadorRetornoTotal < 0) {
    throw new Error('O multiplicador de retorno total não pode ser negativo.');
  }

  return arredondarDecimal(valorApostado * multiplicadorRetornoTotal, 2);
}

/**
 * Calcula o lucro líquido (ou prejuízo, se negativo) de uma rodada.
 */
export function calcularLucroLiquidoAposta(
  valorApostado: number,
  multiplicadorRetornoTotal: number,
): number {
  const pagamentoBruto = calcularPagamentoAposta(valorApostado, multiplicadorRetornoTotal);
  return arredondarDecimal(pagamentoBruto - valorApostado, 2);
}
