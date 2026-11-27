import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import {
  calcularDuracaoParaMultiplicadorMs,
  calcularMultiplicadorNoInstante,
  gerarCompromissoCrash,
  sortearPontoCrash,
} from '../src/utilitarios/crashFoguete';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_crash_foguete_minimo_32_caracteres';

describe('Crash Foguete: Matemática (90% RTP), Curva, Compromisso SHA-256 e Fluxos HTTP', () => {
  let agoraMs = 1_700_000_000_000;
  const banco = criarBancoMemoriaTeste({
    obterAgoraMsCrash: () => agoraMs,
  });
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let proximoPontoCrash = 2.5;

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Lucas Crash',
      email: 'lucas.crash@exemplo.com',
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
      sortearPontoCrash: () => proximoPontoCrash,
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

  it('deve respeitar distribuição de RTP 90%, curva exponencial e hash SHA-256', () => {
    assert.equal(calcularMultiplicadorNoInstante(0), 1);
    const msPara2x = calcularDuracaoParaMultiplicadorMs(2);
    assert.ok(msPara2x > 4900 && msPara2x < 5000);
    assert.ok(calcularMultiplicadorNoInstante(msPara2x) >= 2);

    // Amostra empírica de vitórias em 1.50x e 2.00x (para RTP 90%: ~60% em 1.5x e ~45% em 2x)
    let acimaDe2x = 0;
    const n = 4000;
    for (let i = 0; i < n; i += 1) {
      const p = sortearPontoCrash(90);
      assert.ok(p === 1 || (p >= 1.01 && p <= 10_000));
      if (p >= 2) acimaDe2x += 1;
    }
    const taxa2x = acimaDe2x / n;
    assert.ok(taxa2x > 0.41 && taxa2x < 0.49, `Taxa esperada ~0.45, obtido ${taxa2x}`);

    const { sementeVerificacao, hashRodada } = gerarCompromissoCrash(
      2.5,
      'semente_crash_teste',
    );
    const esperado = createHash('sha256')
      .update('2.50:semente_crash_teste')
      .digest('hex');
    assert.equal(sementeVerificacao, 'semente_crash_teste');
    assert.equal(hashRodada, esperado);
  });

  it('deve expor regras em GET /api/jogos/crash/regras com RTP 90% e margem 10%', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/crash/regras`);
    const regras = (await resp.json()) as {
      jogo: string;
      rtpTeoricoPercentual: number;
      margemCasaPercentual: number;
      multiplicadorMinimoSaque: number;
    };

    assert.equal(resp.status, 200);
    assert.equal(regras.jogo, 'CRASH_FOGUETE');
    assert.equal(regras.rtpTeoricoPercentual, 90);
    assert.equal(regras.margemCasaPercentual, 10);
    assert.equal(regras.multiplicadorMinimoSaque, 1.01);
  });

  it('deve processar crash instantâneo 1.00x direto na decolagem', async () => {
    proximoPontoCrash = 1;
    const resp = await fetch(`${urlBase}/api/jogos/crash/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 5,
        chaveIdempotencia: 'crash-inst-001',
      }),
    });
    const corpo = (await resp.json()) as {
      partida: { status: string; pontoCrash: number };
      rodada: { valorPremio: number; lucroLiquido: number };
      saldo: { saldoDisponivel: number };
    };

    assert.equal(resp.status, 201);
    assert.equal(corpo.partida.status, 'CRASH');
    assert.equal(corpo.partida.pontoCrash, 1);
    assert.equal(corpo.rodada.valorPremio, 0);
    assert.equal(corpo.rodada.lucroLiquido, -5);
    assert.equal(corpo.saldo.saldoDisponivel, 95);
  });

  it('deve ocultar pontoCrash durante voo, bloquear saque < 1.01x e concluir cashout manual + SHA-256', async () => {
    proximoPontoCrash = 3.0;
    const respIniciar = await fetch(`${urlBase}/api/jogos/crash/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 10,
        chaveIdempotencia: 'crash-voo-002',
      }),
    });
    const inicio = (await respIniciar.json()) as {
      partida: {
        id: string;
        status: string;
        pontoCrash: number | null;
        sementeVerificacao: string | null;
        hashRodada: string;
      };
      saldo: { saldoDisponivel: number };
    };

    assert.equal(respIniciar.status, 201);
    assert.equal(inicio.partida.status, 'EM_VOO');
    assert.equal(inicio.partida.pontoCrash, null);
    assert.equal(inicio.partida.sementeVerificacao, null);
    assert.equal(inicio.saldo.saldoDisponivel, 85);

    // Replay idempotente
    const respReplay = await fetch(`${urlBase}/api/jogos/crash/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 10,
        chaveIdempotencia: 'crash-voo-002',
      }),
    });
    assert.equal(respReplay.status, 200);

    // Impede segundo voo simultâneo
    const respSegundo = await fetch(`${urlBase}/api/jogos/crash/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 5 }),
    });
    assert.equal(respSegundo.status, 409);

    // Saque antes de 1.01x -> 422
    const respCedo = await fetch(`${urlBase}/api/jogos/crash/sacar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(respCedo.status, 422);

    // Avança o relógio para ~2.00x (< 3.00x)
    agoraMs += calcularDuracaoParaMultiplicadorMs(2.0);
    const multEsperado = calcularMultiplicadorNoInstante(
      calcularDuracaoParaMultiplicadorMs(2.0),
    );

    const respSacar = await fetch(`${urlBase}/api/jogos/crash/sacar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({}),
    });
    const dadosSaque = (await respSacar.json()) as {
      partida: {
        status: string;
        pontoCrash: number;
        multiplicadorSaque: number;
        sementeVerificacao: string;
        hashRodada: string;
      };
      rodada: { valorPremio: number };
      saldo: { saldoDisponivel: number };
    };

    assert.equal(respSacar.status, 200);
    assert.equal(dadosSaque.partida.status, 'CASHOUT');
    assert.equal(dadosSaque.partida.pontoCrash, 3);
    assert.equal(dadosSaque.partida.multiplicadorSaque, multEsperado);

    const hashRecalculado = createHash('sha256')
      .update(
        `${dadosSaque.partida.pontoCrash.toFixed(2)}:${dadosSaque.partida.sementeVerificacao}`,
      )
      .digest('hex');
    assert.equal(hashRecalculado, dadosSaque.partida.hashRodada);
    assert.equal(
      dadosSaque.saldo.saldoDisponivel,
      Number((85 + dadosSaque.rodada.valorPremio).toFixed(2)),
    );
  });

  it('deve executar auto-cashout via GET /ativa e liquidar CRASH quando estourar antes do saque', async () => {
    // 1) Auto-cashout em 1.50x quando pontoCrash = 4.00x
    proximoPontoCrash = 4.0;
    const respAuto = await fetch(`${urlBase}/api/jogos/crash/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 10, autoCashout: 1.5 }),
    });
    const saldoPosDebito = ((await respAuto.json()) as { saldo: { saldoDisponivel: number } })
      .saldo.saldoDisponivel;
    assert.equal(respAuto.status, 201);

    agoraMs += calcularDuracaoParaMultiplicadorMs(1.6);
    const respAtivaAuto = await fetch(`${urlBase}/api/jogos/crash/ativa`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const dadosAuto = (await respAtivaAuto.json()) as {
      partida: { status: string; multiplicadorSaque: number; valorPremio: number };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(respAtivaAuto.status, 200);
    assert.equal(dadosAuto.partida.status, 'CASHOUT');
    assert.equal(dadosAuto.partida.multiplicadorSaque, 1.5);
    assert.equal(dadosAuto.partida.valorPremio, 15);
    assert.equal(
      dadosAuto.saldo.saldoDisponivel,
      Number((saldoPosDebito + 15).toFixed(2)),
    );

    // 2) Saque tardio após crash em 1.80x
    proximoPontoCrash = 1.8;
    const respCrash = await fetch(`${urlBase}/api/jogos/crash/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 10 }),
    });
    assert.equal(respCrash.status, 201);

    agoraMs += calcularDuracaoParaMultiplicadorMs(2.2);
    const respSacarTarde = await fetch(`${urlBase}/api/jogos/crash/sacar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({}),
    });
    const dadosTarde = (await respSacarTarde.json()) as {
      partida: { status: string; pontoCrash: number };
      rodada: { valorPremio: number };
    };
    assert.equal(respSacarTarde.status, 200);
    assert.equal(dadosTarde.partida.status, 'CRASH');
    assert.equal(dadosTarde.partida.pontoCrash, 1.8);
    assert.equal(dadosTarde.rodada.valorPremio, 0);

    // 3) Histórico lista as 4 partidas encerradas
    const respHist = await fetch(`${urlBase}/api/jogos/crash/historico`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    assert.equal(respHist.status, 200);
    assert.equal(((await respHist.json()) as { total: number }).total, 4);
  });
});
