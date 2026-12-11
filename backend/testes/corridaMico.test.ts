import assert from 'node:assert/strict';
import { it } from 'node:test';
import { calcularPremioCorrida, COMPETIDORES_CORRIDA, obterRegrasCorrida, sortearOrdemCorrida } from '../src/utilitarios/corridaMico';

it('gera as 24 classificações com a mesma probabilidade e distribui as vitórias igualmente', () => {
  const ordens = new Set<string>();
  const vitorias = new Map(COMPETIDORES_CORRIDA.map(({ id }) => [id, 0]));
  for (let quarto = 0; quarto < 4; quarto += 1) {
    for (let terceiro = 0; terceiro < 3; terceiro += 1) {
      for (let segundo = 0; segundo < 2; segundo += 1) {
        const indices = [quarto, terceiro, segundo];
        const ordem = sortearOrdemCorrida(() => indices.shift()!);
        assert.equal(new Set(ordem).size, 4);
        ordens.add(ordem.join(','));
        const vencedor = ordem[0]!;
        vitorias.set(vencedor, vitorias.get(vencedor)! + 1);
      }
    }
  }
  assert.equal(ordens.size, 24);
  assert.deepEqual([...vitorias.values()], [6, 6, 6, 6]);
});

it('calibra o retorno a partir da chance de vitória e paga sem frações de centavo', () => {
  for (const rtp of [80, 95, 100]) {
    const regras = obterRegrasCorrida(rtp);
    assert.equal(regras.multiplicadorVitoria * regras.chanceVitoriaPercentual, rtp);
  }
  assert.equal(calcularPremioCorrida(100, 3.8), 380);
  assert.equal(calcularPremioCorrida(101, 3.8), 383);
  assert.equal(calcularPremioCorrida(500, 0), 0);
});
