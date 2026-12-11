import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
  calcularPremioCodigo,
  contarAcertosCodigo,
  obterRegrasCodigo,
  SIMBOLOS_CODIGO,
  type CombinacaoCodigo,
} from '../src/utilitarios/codigoMico';

it('Código do Mico conta os acertos pela posição, inclusive com símbolos repetidos', () => {
  assert.equal(contarAcertosCodigo(['sol', 'lua', 'gema'], ['lua', 'gema', 'sol']), 0);
  assert.equal(contarAcertosCodigo(['sol', 'sol', 'gema'], ['sol', 'lua', 'gema']), 2);
  assert.equal(contarAcertosCodigo(['folha', 'folha', 'folha'], ['folha', 'folha', 'folha']), 3);
});

it('Código do Mico tem as mesmas chances e o mesmo RTP para todos os palpites', () => {
  const combinacoes = SIMBOLOS_CODIGO.flatMap((a) =>
    SIMBOLOS_CODIGO.flatMap((b) => SIMBOLOS_CODIGO.map((c): CombinacaoCodigo => [a, b, c])),
  );
  const regras = obterRegrasCodigo();
  assert.deepEqual(regras.multiplicadores, [0, 0.4, 2.5, 27.5]);
  for (const palpite of combinacoes) {
    const quantidades = [0, 0, 0, 0];
    for (const codigo of combinacoes) {
      const acertos = contarAcertosCodigo(palpite, codigo);
      quantidades[acertos] = quantidades[acertos]! + 1;
    }
    assert.deepEqual(quantidades.map((quantidade) => quantidade / combinacoes.length), regras.probabilidades);
    const retorno = quantidades.reduce((total, quantidade, acertos) =>
      total + quantidade * calcularPremioCodigo(100, regras.multiplicadores[acertos]!), 0);
    assert.equal(retorno / combinacoes.length, 95);
  }
});
