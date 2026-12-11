import assert from 'node:assert/strict';
import { it } from 'node:test';
import { avaliarCofre, obterRegrasCofre, type SimboloCofre } from '../src/utilitarios/cofreMico';

it('Cofre do Mico distingue pares, trios, tesouros e mãos sem retorno', () => {
  assert.equal(avaliarCofre(['moeda', 'moeda', 'chave']), 'par');
  assert.equal(avaliarCofre(['coroa', 'coroa', 'coroa']), 'trio');
  assert.equal(avaliarCofre(['esmeralda', 'moeda', 'chave']), 'tesouro');
  assert.equal(avaliarCofre(['estrela', 'moeda', 'chave']), null);
});

it('Cofre do Mico inclui todas as escolhas de retenção no cálculo do RTP', () => {
  const simbolos: SimboloCofre[] = ['moeda', 'chave', 'esmeralda', 'coroa', 'estrela'];
  const maos = simbolos.flatMap((a) => simbolos.flatMap((b) => simbolos.map((c) => [a, b, c])));
  const { multiplicadores, rtpTeoricoPercentual } = obterRegrasCofre();
  let total = 0;
  for (const inicial of maos) {
    let melhorRetorno = 0;
    for (let mascara = 0; mascara < 8; mascara += 1) {
      let retorno = 0;
      for (const sorteio of maos) {
        const final = inicial.map((simbolo, posicao) =>
          mascara & (1 << posicao) ? simbolo : sorteio[posicao]!,
        );
        const combinacao = avaliarCofre(final);
        retorno += combinacao ? Math.round(multiplicadores[combinacao] * 10_000) : 0;
      }
      melhorRetorno = Math.max(melhorRetorno, retorno);
    }
    total += melhorRetorno;
  }
  const rtpCalculado = total / (maos.length ** 2 * 100);
  assert.ok(rtpCalculado <= rtpTeoricoPercentual);
  assert.ok(rtpCalculado > rtpTeoricoPercentual - 0.01);
});
