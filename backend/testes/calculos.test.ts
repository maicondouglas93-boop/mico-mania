import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularLucroLiquidoAposta,
  calcularMargemTeoricaCasa,
  calcularPagamentoAposta,
  calcularResumoApostaSimples,
  calcularResumoMatematicoJogo,
  calcularRtpTeorico,
  calcularRtpTeoricoPorDesfechos,
} from '../src/utilitarios/calculos';

describe('Utilitários Matemáticos de RTP e Margem da Casa', () => {
  it('deve calcular corretamente RTP e margem da Roleta Europeia em aposta externa (18/37, retorno 2x)', () => {
    const resumo = calcularResumoApostaSimples(18 / 37, 2);

    assert.equal(resumo.rtpTeoricoPercentual, 97.2973);
    assert.equal(resumo.margemCasaPercentual, 2.7027);
    assert.equal(resumo.retornoEsperadoPorCredito, 0.972973);
  });

  it('deve manter o mesmo RTP teórico (97.2973%) para aposta plena (1/37, retorno 36x) na Roleta Europeia', () => {
    const rtp = calcularRtpTeorico(1 / 37, 36);
    const margem = calcularMargemTeoricaCasa(rtp);

    assert.equal(rtp, 97.2973);
    assert.equal(margem, 2.7027);
  });

  it('deve calcular RTP de 100% e margem de 0% para um lançamento de moeda perfeitamente justo', () => {
    const resumo = calcularResumoApostaSimples(0.5, 2);

    assert.equal(resumo.rtpTeoricoPercentual, 100);
    assert.equal(resumo.margemCasaPercentual, 0);
    assert.equal(resumo.retornoEsperadoPorCredito, 1);
  });

  it('deve calcular RTP e margem a partir de múltiplos desfechos mutuamente exclusivos', () => {
    const desfechos = [
      { rotulo: 'premio_maior', probabilidade: 0.05, multiplicadorRetornoTotal: 10 },
      { rotulo: 'premio_medio', probabilidade: 0.2, multiplicadorRetornoTotal: 2 },
      { rotulo: 'devolucao_parcial', probabilidade: 0.15, multiplicadorRetornoTotal: 0.5 },
      { rotulo: 'sem_premio', probabilidade: 0.6, multiplicadorRetornoTotal: 0 },
    ];

    // Valor esperado = 0.05*10 + 0.20*2 + 0.15*0.5 = 0.5 + 0.4 + 0.075 = 0.975 (97.5%)
    const rtp = calcularRtpTeoricoPorDesfechos(desfechos);
    const resumo = calcularResumoMatematicoJogo(desfechos);

    assert.equal(rtp, 97.5);
    assert.equal(resumo.rtpTeoricoPercentual, 97.5);
    assert.equal(resumo.margemCasaPercentual, 2.5);
    assert.equal(resumo.retornoEsperadoPorCredito, 0.975);
  });

  it('deve calcular pagamento bruto e lucro líquido com precisão decimal de 2 casas', () => {
    assert.equal(calcularPagamentoAposta(50, 2.5), 125);
    assert.equal(calcularLucroLiquidoAposta(50, 2.5), 75);
    assert.equal(calcularPagamentoAposta(25, 0), 0);
    assert.equal(calcularLucroLiquidoAposta(25, 0), -25);
  });

  it('deve rejeitar distribuições cuja soma de probabilidades não seja igual a 1', () => {
    assert.throws(
      () =>
        calcularResumoMatematicoJogo([
          { rotulo: 'a', probabilidade: 0.4, multiplicadorRetornoTotal: 2 },
          { rotulo: 'b', probabilidade: 0.4, multiplicadorRetornoTotal: 0 },
        ]),
      /soma das probabilidades/i,
    );
  });

  it('deve rejeitar parâmetros inválidos (probabilidade fora do intervalo, multiplicador negativo ou aposta nula)', () => {
    assert.throws(() => calcularRtpTeorico(1.2, 2), /entre 0 e 1/i);
    assert.throws(() => calcularRtpTeorico(-0.1, 2), /entre 0 e 1/i);
    assert.throws(() => calcularRtpTeorico(0.5, -1), /não pode ser negativo/i);
    assert.throws(() => calcularPagamentoAposta(0, 2), /maior que zero/i);
    assert.throws(() => calcularMargemTeoricaCasa(Number.NaN), /número finito/i);
  });
});
