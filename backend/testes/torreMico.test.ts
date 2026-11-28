import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import {
  calcularMultiplicadorTorre,
  CONFIG_DIFICULDADES_TORRE,
  DIFICULDADES_TORRE_ORDENADAS,
  DificuldadeTorreSistema,
  gerarCompromissoTorre,
  sortearArmadilhasTorre,
  TOTAL_ANDARES_TORRE,
} from '../src/utilitarios/torreMico';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_torre_mico_minimo_32_caracteres_1';

describe('Mico Tower: Matemática, Compromisso SHA-256, Cashout e Fluxos HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let armadilhasFixas: number[][] = Array.from({ length: TOTAL_ANDARES_TORRE }, () => [0]);

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Lucas Torre',
      email: 'lucas.torre@exemplo.com',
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
      sortearArmadilhasTorre: () => armadilhasFixas.map((andar) => [...andar]),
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

  it('deve calcular multiplicadores exatos em 90% RTP, sortear armadilhas válidas e gerar compromisso SHA-256', () => {
    assert.equal(calcularMultiplicadorTorre('FACIL', 1, 90), 1.2);
    assert.equal(calcularMultiplicadorTorre('EXTREMO', 8, 90), 5904.9);
    assert.equal(calcularMultiplicadorTorre('DIFICIL', 8, 90), 230.4);

    for (const dif of DIFICULDADES_TORRE_ORDENADAS) {
      const { portas, armadilhas, seguras } = CONFIG_DIFICULDADES_TORRE[dif];
      for (let k = 1; k <= TOTAL_ANDARES_TORRE; k += 1) {
        const mult = calcularMultiplicadorTorre(dif, k, 90);
        const rtpEfetivo = mult * Math.pow(seguras / portas, k);
        assert.equal(
          rtpEfetivo >= 0.899 && rtpEfetivo <= 0.9001,
          true,
          `RTP efetivo fora da faixa para ${dif} k=${k}: ${rtpEfetivo}`,
        );
      }

      const sorteadas = sortearArmadilhasTorre(dif);
      assert.equal(sorteadas.length, TOTAL_ANDARES_TORRE);
      for (const andar of sorteadas) {
        assert.equal(andar.length, armadilhas);
        assert.equal(new Set(andar).size, armadilhas);
        assert.equal(
          andar.every((idx) => idx >= 0 && idx < portas),
          true,
        );
      }
    }

    const exemploArmadilhas = [[0], [2], [1], [0], [2], [1], [0], [1]];
    const { sementeVerificacao, hashTorre } = gerarCompromissoTorre(
      'MEDIO',
      exemploArmadilhas,
      'semente_torre_teste',
    );
    const esperado = createHash('sha256')
      .update('MEDIO:0|2|1|0|2|1|0|1:semente_torre_teste')
      .digest('hex');
    assert.equal(sementeVerificacao, 'semente_torre_teste');
    assert.equal(hashTorre, esperado);
  });

  it('deve expor regras em GET /api/jogos/torre/regras com 4 dificuldades e 8 multiplicadores', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/torre/regras`);
    const regras = (await resp.json()) as {
      jogo: string;
      rtpTeoricoPercentual: number;
      margemCasaPercentual: number;
      totalAndares: number;
      dificuldades: Array<{
        dificuldade: DificuldadeTorreSistema;
        portas: number;
        armadilhas: number;
        multiplicadores: number[];
      }>;
    };

    assert.equal(resp.status, 200);
    assert.equal(regras.jogo, 'TORRE_MICO');
    assert.equal(regras.rtpTeoricoPercentual, 90);
    assert.equal(regras.margemCasaPercentual, 10);
    assert.equal(regras.totalAndares, 8);
    assert.equal(regras.dificuldades.length, 4);
    for (const item of regras.dificuldades) {
      assert.equal(item.multiplicadores.length, 8);
    }
  });

  it('deve executar subida MEDIO com cashout, ocultar armadilhas e validar SHA-256 ao final', async () => {
    armadilhasFixas = [[0], [0], [0], [0], [0], [0], [0], [0]];

    const respIniciar = await fetch(`${urlBase}/api/jogos/torre/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 10,
        dificuldade: 'MEDIO',
        chaveIdempotencia: 'torre-partida-001',
      }),
    });
    const inicio = (await respIniciar.json()) as {
      partida: {
        id: string;
        status: string;
        armadilhas: number[][] | null;
        sementeVerificacao: string | null;
        hashTorre: string;
      };
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };

    assert.equal(respIniciar.status, 201);
    assert.equal(inicio.idempotente, false);
    assert.equal(inicio.partida.status, 'EM_ANDAMENTO');
    assert.equal(inicio.partida.armadilhas, null);
    assert.equal(inicio.partida.sementeVerificacao, null);
    assert.equal(inicio.saldo.saldoDisponivel, 90);

    // Cashout com 0 andares -> 409 CASHOUT_INDISPONIVEL
    const respSacarZero = await fetch(`${urlBase}/api/jogos/torre/sacar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(respSacarZero.status, 409);

    // Iniciar nova partida simultânea -> 409 PARTIDA_EM_ANDAMENTO
    const respSegunda = await fetch(`${urlBase}/api/jogos/torre/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 5,
        dificuldade: 'MEDIO',
      }),
    });
    assert.equal(respSegunda.status, 409);

    // Escolhe 2 portas seguras seguidas (porta 1 e porta 2)
    const r1 = await fetch(`${urlBase}/api/jogos/torre/escolher`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ porta: 1 }),
    });
    assert.equal(r1.status, 200);

    const r2 = await fetch(`${urlBase}/api/jogos/torre/escolher`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ porta: 2 }),
    });
    const dadosR2 = (await r2.json()) as {
      partida: { andarAtual: number; multiplicadorAtual: number };
    };
    assert.equal(r2.status, 200);
    assert.equal(dadosR2.partida.andarAtual, 2);
    assert.equal(
      dadosR2.partida.multiplicadorAtual,
      calcularMultiplicadorTorre('MEDIO', 2, 90),
    );

    // Cashout após 2 andares
    const respSacar = await fetch(`${urlBase}/api/jogos/torre/sacar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({}),
    });
    const dadosSacar = (await respSacar.json()) as {
      partida: {
        status: string;
        dificuldade: DificuldadeTorreSistema;
        armadilhas: number[][];
        sementeVerificacao: string;
        hashTorre: string;
        valorPremioAtual: number;
      };
      rodada: { valorPremio: number };
      saldo: { saldoDisponivel: number };
    };

    assert.equal(respSacar.status, 200);
    assert.equal(dadosSacar.partida.status, 'CASHOUT');
    assert.deepEqual(dadosSacar.partida.armadilhas, armadilhasFixas);
    const premioEsperado = Math.floor(
      (1000 * Math.round(calcularMultiplicadorTorre('MEDIO', 2, 90) * 10_000)) /
        10_000,
    ) / 100;
    assert.equal(dadosSacar.rodada.valorPremio, premioEsperado);
    assert.equal(dadosSacar.partida.valorPremioAtual, premioEsperado);

    const hashRecalculado = createHash('sha256')
      .update(
        `${dadosSacar.partida.dificuldade}:${dadosSacar.partida.armadilhas.map((a) => a.join('-')).join('|')}:${dadosSacar.partida.sementeVerificacao}`,
      )
      .digest('hex');
    assert.equal(hashRecalculado, dadosSacar.partida.hashTorre);
  });

  it('deve processar derrota em armadilha, porta inválida 400, saldo insuficiente 422 e histórico', async () => {
    // 1) Iniciar DIFICIL (2 portas: 0 e 1) e tentar porta 3 -> 400
    armadilhasFixas = Array.from({ length: TOTAL_ANDARES_TORRE }, () => [1]);
    const respInic = await fetch(`${urlBase}/api/jogos/torre/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 5, dificuldade: 'DIFICIL' }),
    });
    assert.equal(respInic.status, 201);

    const respPortaInvalida = await fetch(`${urlBase}/api/jogos/torre/escolher`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ porta: 3 }),
    });
    assert.equal(respPortaInvalida.status, 400);

    // 2) Escolher armadilha (porta 1) -> DERROTA_ARMADILHA prêmio 0
    const respArmadilha = await fetch(`${urlBase}/api/jogos/torre/escolher`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ porta: 1 }),
    });
    const dadosArmadilha = (await respArmadilha.json()) as {
      partida: { status: string; portaArmadilhaAtingida: number };
      rodada: { valorPremio: number };
    };
    assert.equal(respArmadilha.status, 200);
    assert.equal(dadosArmadilha.partida.status, 'DERROTA_ARMADILHA');
    assert.equal(dadosArmadilha.partida.portaArmadilhaAtingida, 1);
    assert.equal(dadosArmadilha.rodada.valorPremio, 0);

    // 3) Saldo insuficiente -> 422
    const respSemSaldo = await fetch(`${urlBase}/api/jogos/torre/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 500, dificuldade: 'FACIL' }),
    });
    assert.equal(respSemSaldo.status, 422);

    // 4) Histórico -> 2 rodadas
    const respHist = await fetch(`${urlBase}/api/jogos/torre/historico`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    assert.equal(respHist.status, 200);
    assert.equal(((await respHist.json()) as { total: number }).total, 2);
  });
});
