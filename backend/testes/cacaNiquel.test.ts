import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import {
  avaliarGiroCacaNiquel,
  ROLO_CACA_NIQUEL,
  SimboloCacaNiquel,
  sortearRolosCacaNiquel,
} from '../src/utilitarios/cacaNiquel';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_caca_niquel_minimo_32_caracteres_1';

describe('Caça-Níquel Mico Mania 777: Matemática Exata, RNG e Giros HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let proximosRolos: [SimboloCacaNiquel, SimboloCacaNiquel, SimboloCacaNiquel] = [
    'SETE',
    'SETE',
    'SETE',
  ];

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Marina Jogadora',
      email: 'marina@exemplo.com',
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
      sortearRolosCacaNiquel: () => proximosRolos,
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

  it('deve comprovar exaustivamente nas 8.000 combinações que o RTP é exatamente 97,05% e margem 2,95%', () => {
    let somaRetornosEmCentavos = 0;

    for (const s1 of ROLO_CACA_NIQUEL) {
      for (const s2 of ROLO_CACA_NIQUEL) {
        for (const s3 of ROLO_CACA_NIQUEL) {
          const avaliacao = avaliarGiroCacaNiquel(1, [s1, s2, s3]);
          somaRetornosEmCentavos += avaliacao.valorPremioCentavos;
        }
      }
    }

    // Para aposta de R$ 1,00 (100 centavos) x 8000 giros = 800.000 centavos apostados
    const rtpExatoPercentual = (somaRetornosEmCentavos / (8000 * 100)) * 100;
    assert.equal(rtpExatoPercentual, 97.05);
  });

  it('deve sortear 3 símbolos válidos do rolo usando node:crypto', () => {
    const validos = new Set<SimboloCacaNiquel>(ROLO_CACA_NIQUEL);
    for (let i = 0; i < 100; i += 1) {
      const rolos = sortearRolosCacaNiquel();
      assert.equal(rolos.length, 3);
      assert.equal(validos.has(rolos[0]), true);
      assert.equal(validos.has(rolos[1]), true);
      assert.equal(validos.has(rolos[2]), true);
    }
  });

  it('deve expor regras e tabela de pagamentos em GET /api/jogos/caca-niquel/regras', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/caca-niquel/regras`);
    const corpo = (await resp.json()) as {
      jogo: string;
      rtpTeoricoPercentual: number;
      margemCasaPercentual: number;
      tabelaPagamentos: unknown[];
    };

    assert.equal(resp.status, 200);
    assert.equal(corpo.jogo, 'CACA_NIQUEL');
    assert.equal(corpo.rtpTeoricoPercentual, 97.05);
    assert.equal(corpo.margemCasaPercentual, 2.95);
    assert.equal(corpo.tabelaPagamentos.length, 8);
  });

  it('deve processar jackpot 777 (500x), dupla de coroa (2.5x), derrota, idempotência e validações', async () => {
    // 1) Jackpot 777 com R$ 2,00 -> prêmio R$ 1.000,00 (saldo 100 - 2 + 1000 = 1098)
    proximosRolos = ['SETE', 'SETE', 'SETE'];
    const respJackpot = await fetch(`${urlBase}/api/jogos/caca-niquel/girar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 2,
        chaveIdempotencia: 'giro-jackpot-001',
      }),
    });
    const corpoJackpot = (await respJackpot.json()) as {
      rodada: { valorPremio: number; multiplicadorAplicado: number };
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };
    assert.equal(respJackpot.status, 201);
    assert.equal(corpoJackpot.rodada.multiplicadorAplicado, 500);
    assert.equal(corpoJackpot.rodada.valorPremio, 1000);
    assert.equal(corpoJackpot.saldo.saldoDisponivel, 1098);
    assert.equal(corpoJackpot.idempotente, false);

    // Replay idempotente
    const respReplay = await fetch(`${urlBase}/api/jogos/caca-niquel/girar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 2,
        chaveIdempotencia: 'giro-jackpot-001',
      }),
    });
    assert.equal(respReplay.status, 200);
    assert.equal(
      ((await respReplay.json()) as { saldo: { saldoDisponivel: number } }).saldo
        .saldoDisponivel,
      1098,
    );

    // 2) 2x COROA com R$ 10,00 -> 2.5x = R$ 25,00 (saldo 1098 - 10 + 25 = 1113)
    proximosRolos = ['COROA', 'FOLHA', 'COROA'];
    const respCoroa = await fetch(`${urlBase}/api/jogos/caca-niquel/girar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 10 }),
    });
    const corpoCoroa = (await respCoroa.json()) as {
      rodada: { valorPremio: number; multiplicadorAplicado: number };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(respCoroa.status, 201);
    assert.equal(corpoCoroa.rodada.multiplicadorAplicado, 2.5);
    assert.equal(corpoCoroa.rodada.valorPremio, 25);
    assert.equal(corpoCoroa.saldo.saldoDisponivel, 1113);

    // 3) Sem prêmio -> R$ 13,00 perdidos (saldo vai para 1100)
    proximosRolos = ['FOLHA', 'BANANA', 'MOEDA'];
    const respPerda = await fetch(`${urlBase}/api/jogos/caca-niquel/girar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 13 }),
    });
    assert.equal(respPerda.status, 201);
    assert.equal(
      ((await respPerda.json()) as { saldo: { saldoDisponivel: number } }).saldo
        .saldoDisponivel,
      1100,
    );

    // 4) Aposta acima do limite (R$ 600 > R$ 500) -> 400
    const respLimite = await fetch(`${urlBase}/api/jogos/caca-niquel/girar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 600 }),
    });
    assert.equal(respLimite.status, 400);

    // 5) Histórico tem 3 giros
    const respHistorico = await fetch(
      `${urlBase}/api/jogos/caca-niquel/historico`,
      {
        headers: { Authorization: `Bearer ${tokenJogador}` },
      },
    );
    const corpoHistorico = (await respHistorico.json()) as { total: number };
    assert.equal(respHistorico.status, 200);
    assert.equal(corpoHistorico.total, 3);
  });
});
