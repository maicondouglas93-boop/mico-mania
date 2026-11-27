import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import {
  avaliarApostaRoleta,
  obterCorNumeroRoleta,
  sortearNumeroRoletaEuropeia,
} from '../src/utilitarios/roletaEuropeia';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_roleta_minimo_32_caracteres_1234';

describe('Roleta Europeia: Matemática, RNG Criptográfico e Apostas HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let proximoNumeroSorteado = 17; // 17 é PRETO, ÍMPAR, BAIXO, 2ª dúzia, 2ª coluna

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Beatriz Jogadora',
      email: 'beatriz@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 10_000, // R$ 100,00
    });

    tokenJogador = assinarTokenAcesso(
      { sub: jogador.id, email: jogador.email, papel: 'JOGADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );

    const app = criarAplicativo({
      ambienteExecucao: 'test',
      jwtSecret: JWT_SEGREDO_TESTE,
      jwtExpiracao: '1h',
      repositorios: banco.repositorios,
      sortearNumeroRoleta: () => proximoNumeroSorteado,
    });

    servidor = await new Promise<Server>((resolver) => {
      const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    const endereco = servidor.address() as AddressInfo;
    urlBase = `http://127.0.0.1:${endereco.port}`;
  });

  after(async () => {
    await new Promise<void>((resolver, rejeitar) => {
      servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
    });
  });

  it('deve gerar números válidos de 0 a 36 usando node:crypto.randomInt', () => {
    for (let i = 0; i < 100; i += 1) {
      const n = sortearNumeroRoletaEuropeia();
      assert.equal(Number.isInteger(n), true);
      assert.equal(n >= 0 && n <= 36, true);
    }
    assert.equal(obterCorNumeroRoleta(0), 'VERDE');
    assert.equal(obterCorNumeroRoleta(1), 'VERMELHO');
    assert.equal(obterCorNumeroRoleta(17), 'PRETO');
  });

  it('deve avaliar corretamente todas as modalidades de aposta e garantir derrota das apostas externas no zero (0)', () => {
    const plenoWin = avaliarApostaRoleta({ tipoAposta: 'PLENO', valorApostado: 10, numero: 0 }, 0);
    assert.equal(plenoWin.ganhou, true);
    assert.equal(plenoWin.valorPremioCentavos, 36_000);

    const parNoZero = avaliarApostaRoleta({ tipoAposta: 'PAR', valorApostado: 10 }, 0);
    assert.equal(parNoZero.ganhou, false);
    assert.equal(parNoZero.valorPremioCentavos, 0);

    const duziaWin = avaliarApostaRoleta({ tipoAposta: 'DUZIA', valorApostado: 10, duzia: 2 }, 17);
    assert.equal(duziaWin.ganhou, true);
    assert.equal(duziaWin.valorPremioCentavos, 3_000);

    const colunaWin = avaliarApostaRoleta({ tipoAposta: 'COLUNA', valorApostado: 10, coluna: 3 }, 36);
    assert.equal(colunaWin.ganhou, true);
    assert.equal(colunaWin.valorPremioCentavos, 3_000);
  });

  it('deve expor regras transparentes em GET /api/jogos/roleta-europeia/regras', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/roleta-europeia/regras`);
    const corpo = (await resp.json()) as {
      jogo: string;
      rtpTeoricoPercentual: number;
      margemCasaPercentual: number;
      tiposAposta: unknown[];
    };

    assert.equal(resp.status, 200);
    assert.equal(corpo.jogo, 'ROLETA_EUROPEIA');
    assert.equal(corpo.rtpTeoricoPercentual, 97.2973);
    assert.equal(corpo.margemCasaPercentual, 2.7027);
    assert.equal(corpo.tiposAposta.length, 9);
  });

  it('deve processar aposta vencedora e perdedora com idempotência, ledger e histórico', async () => {
    proximoNumeroSorteado = 17; // PRETO

    // Aposta de R$ 20,00 em PRETO -> ganha R$ 40,00 (lucro +20, saldo vai de 100 para 120)
    const respGanho = await fetch(`${urlBase}/api/jogos/roleta-europeia/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        tipoAposta: 'PRETO',
        valorApostado: 20,
        chaveIdempotencia: 'aposta-roleta-001',
      }),
    });
    const corpoGanho = (await respGanho.json()) as {
      rodada: { valorPremio: number; lucroLiquido: number };
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };
    assert.equal(respGanho.status, 201);
    assert.equal(corpoGanho.rodada.valorPremio, 40);
    assert.equal(corpoGanho.rodada.lucroLiquido, 20);
    assert.equal(corpoGanho.saldo.saldoDisponivel, 120);
    assert.equal(corpoGanho.idempotente, false);

    // Repetição idempotente não cobra nem premia duas vezes
    const respReplay = await fetch(`${urlBase}/api/jogos/roleta-europeia/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        tipoAposta: 'PRETO',
        valorApostado: 20,
        chaveIdempotencia: 'aposta-roleta-001',
      }),
    });
    const corpoReplay = (await respReplay.json()) as {
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };
    assert.equal(respReplay.status, 200);
    assert.equal(corpoReplay.saldo.saldoDisponivel, 120);
    assert.equal(corpoReplay.idempotente, true);

    // Aposta perdedora de R$ 50,00 em VERMELHO (sorteio 17 é PRETO -> saldo vai para 70)
    const respPerda = await fetch(`${urlBase}/api/jogos/roleta-europeia/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        tipoAposta: 'VERMELHO',
        valorApostado: 50,
      }),
    });
    const corpoPerda = (await respPerda.json()) as {
      rodada: { valorPremio: number; lucroLiquido: number };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(respPerda.status, 201);
    assert.equal(corpoPerda.rodada.valorPremio, 0);
    assert.equal(corpoPerda.rodada.lucroLiquido, -50);
    assert.equal(corpoPerda.saldo.saldoDisponivel, 70);

    // Aposta acima do saldo disponível (R$ 100 > R$ 70) -> 422
    const respSemSaldo = await fetch(`${urlBase}/api/jogos/roleta-europeia/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        tipoAposta: 'ALTO',
        valorApostado: 100,
      }),
    });
    assert.equal(respSemSaldo.status, 422);

    const respHistorico = await fetch(`${urlBase}/api/jogos/roleta-europeia/historico`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const corpoHistorico = (await respHistorico.json()) as { total: number };
    assert.equal(respHistorico.status, 200);
    assert.equal(corpoHistorico.total, 2);
  });
});
