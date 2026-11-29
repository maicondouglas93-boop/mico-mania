import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import {
  calcularMultiplicadorPenalti,
  CONFIG_DIFICULDADES_PENALTI,
  DIFICULDADES_PENALTI_ORDENADAS,
  DificuldadePenaltiSistema,
  gerarCompromissoPenalti,
  sortearDefesasPenalti,
  TOTAL_ALVOS_PENALTI,
  TOTAL_CHUTES_PENALTI,
} from '../src/utilitarios/penaltiMico';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE =
  'segredo_jwt_teste_penalti_mico_minimo_32_caracteres_1';

describe('Pênalti do Mico: Matemática, Compromisso SHA-256, Cashout e Fluxos HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let defesasFixas: number[][] = Array.from(
    { length: TOTAL_CHUTES_PENALTI },
    () => [0, 1],
  );

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Gabriel Penalti',
      email: 'gabriel.penalti@exemplo.com',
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
      sortearDefesasPenalti: () => defesasFixas.map((c) => [...c]),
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

  it('deve calcular multiplicadores exatos em 90% RTP, sortear defesas válidas e gerar compromisso SHA-256', () => {
    assert.equal(calcularMultiplicadorPenalti('FACIL', 1, 90), 1.125);
    assert.equal(calcularMultiplicadorPenalti('MEDIO', 1, 90), 1.5);
    assert.equal(calcularMultiplicadorPenalti('MEDIO', 2, 90), 2.5);
    assert.equal(calcularMultiplicadorPenalti('DIFICIL', 1, 90), 2.25);
    assert.equal(calcularMultiplicadorPenalti('DIFICIL', 5, 90), 87.8906);

    for (const dif of DIFICULDADES_PENALTI_ORDENADAS) {
      const { alvos, defesas, gols } = CONFIG_DIFICULDADES_PENALTI[dif];
      for (let k = 1; k <= TOTAL_CHUTES_PENALTI; k += 1) {
        const mult = calcularMultiplicadorPenalti(dif, k, 90);
        const rtpEfetivo = mult * Math.pow(gols / alvos, k);
        assert.equal(
          rtpEfetivo >= 0.899 && rtpEfetivo <= 0.9001,
          true,
          `RTP efetivo fora da faixa para ${dif} k=${k}: ${rtpEfetivo}`,
        );
      }

      const sorteadas = sortearDefesasPenalti(dif);
      assert.equal(sorteadas.length, TOTAL_CHUTES_PENALTI);
      for (const cobranca of sorteadas) {
        assert.equal(cobranca.length, defesas);
        assert.equal(new Set(cobranca).size, defesas);
        assert.equal(
          cobranca.every((idx) => idx >= 0 && idx < TOTAL_ALVOS_PENALTI),
          true,
        );
      }
    }

    const exemploDefesas = [
      [0, 1],
      [2, 4],
      [1, 3],
      [0, 4],
      [2, 3],
    ];
    const { sementeVerificacao, hashPartida } = gerarCompromissoPenalti(
      'MEDIO',
      exemploDefesas,
      'semente_penalti_teste',
    );
    const esperado = createHash('sha256')
      .update('MEDIO:0-1|2-4|1-3|0-4|2-3:semente_penalti_teste')
      .digest('hex');
    assert.equal(sementeVerificacao, 'semente_penalti_teste');
    assert.equal(hashPartida, esperado);
  });

  it('deve expor regras em GET /api/jogos/penalti/regras com 3 dificuldades e 5 multiplicadores', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/penalti/regras`);
    assert.equal(resp.status, 200);
    const regras = (await resp.json()) as {
      jogo: string;
      rtpTeoricoPercentual: number;
      margemCasaPercentual: number;
      totalChutes: number;
      totalAlvos: number;
      dificuldades: Array<{
        dificuldade: DificuldadePenaltiSistema;
        alvos: number;
        defesas: number;
        multiplicadores: number[];
      }>;
    };

    assert.equal(regras.jogo, 'PENALTI_MICO');
    assert.equal(regras.totalChutes, 5);
    assert.equal(regras.totalAlvos, 5);
    assert.equal(regras.rtpTeoricoPercentual, 90);
    assert.equal(regras.margemCasaPercentual, 10);
    assert.equal(regras.dificuldades.length, 3);
    assert.equal(regras.dificuldades[1]?.multiplicadores.length, 5);
  });

  it('deve iniciar disputa, marcar 2 gols e permitir sacar no cashout revelando SHA-256', async () => {
    defesasFixas = [
      [0, 1],
      [0, 1],
      [0, 1],
      [0, 1],
      [0, 1],
    ];
    const chave = `penalti-teste-cashout-${Date.now()}`;

    const resIniciar = await fetch(`${urlBase}/api/jogos/penalti/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 10,
        dificuldade: 'MEDIO',
        chaveIdempotencia: chave,
      }),
    });
    assert.equal(resIniciar.status, 201);
    const dadosIniciar = (await resIniciar.json()) as {
      partida: {
        id: string;
        status: string;
        defesas: number[][] | null;
        defesasReveladas: number[][];
        sementeVerificacao: string | null;
        hashPartida: string;
        proximoMultiplicador: number | null;
      };
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };
    assert.equal(dadosIniciar.idempotente, false);
    assert.equal(dadosIniciar.partida.status, 'EM_ANDAMENTO');
    assert.equal(dadosIniciar.partida.defesas, null);
    assert.equal(dadosIniciar.partida.defesasReveladas.length, 0);
    assert.equal(dadosIniciar.partida.sementeVerificacao, null);
    assert.equal(dadosIniciar.partida.proximoMultiplicador, 1.5);
    assert.equal(dadosIniciar.saldo.saldoDisponivel, 90);

    // Chute 1 -> Gol (alvo 2)
    const resChute1 = await fetch(`${urlBase}/api/jogos/penalti/chutar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ partidaId: dadosIniciar.partida.id, alvo: 2 }),
    });
    assert.equal(resChute1.status, 200);
    const d1 = (await resChute1.json()) as {
      partida: {
        golsMarcados: number;
        multiplicadorAtual: number;
        proximoMultiplicador: number | null;
        defesasReveladas: number[][];
      };
      rodada: unknown;
    };
    assert.equal(d1.partida.golsMarcados, 1);
    assert.equal(d1.partida.multiplicadorAtual, 1.5);
    assert.equal(d1.partida.proximoMultiplicador, 2.5);
    assert.deepEqual(d1.partida.defesasReveladas, [[0, 1]]);
    assert.equal(d1.rodada, null);

    // Chute 2 -> Gol (alvo 4)
    const resChute2 = await fetch(`${urlBase}/api/jogos/penalti/chutar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ partidaId: dadosIniciar.partida.id, alvo: 4 }),
    });
    assert.equal(resChute2.status, 200);
    const d2 = (await resChute2.json()) as {
      partida: { golsMarcados: number; multiplicadorAtual: number };
    };
    assert.equal(d2.partida.golsMarcados, 2);
    assert.equal(d2.partida.multiplicadorAtual, 2.5);

    // Cashout -> R$ 25,00 (saldo volta para 90 + 25 = 115)
    const resSacar = await fetch(`${urlBase}/api/jogos/penalti/sacar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ partidaId: dadosIniciar.partida.id }),
    });
    assert.equal(resSacar.status, 200);
    const dSaque = (await resSacar.json()) as {
      partida: {
        status: string;
        valorPremioAtual: number;
        defesas: number[][];
        sementeVerificacao: string;
        hashPartida: string;
      };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(dSaque.partida.status, 'CASHOUT');
    assert.equal(dSaque.partida.valorPremioAtual, 25);
    assert.equal(dSaque.saldo.saldoDisponivel, 115);

    const { hashPartida: hashRecalculado } = gerarCompromissoPenalti(
      'MEDIO',
      dSaque.partida.defesas,
      dSaque.partida.sementeVerificacao,
    );
    assert.equal(dSaque.partida.hashPartida, hashRecalculado);
  });

  it('deve encerrar em DERROTA_DEFESA quando o goleiro defende o chute', async () => {
    defesasFixas = [
      [0, 3],
      [1, 2],
      [0, 1],
      [0, 1],
      [0, 1],
    ];

    const resIniciar = await fetch(`${urlBase}/api/jogos/penalti/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 5, dificuldade: 'MEDIO' }),
    });
    assert.equal(resIniciar.status, 201);
    const { partida } = (await resIniciar.json()) as {
      partida: { id: string };
    };

    const resChuteDefendido = await fetch(
      `${urlBase}/api/jogos/penalti/chutar`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ partidaId: partida.id, alvo: 3 }),
      },
    );
    assert.equal(resChuteDefendido.status, 200);
    const dadosDefesa = (await resChuteDefendido.json()) as {
      partida: {
        status: string;
        alvoDefendido: number | null;
        defesas: number[][] | null;
        sementeVerificacao: string | null;
      };
      rodada: { valorPremio: number; lucroLiquido: number };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(dadosDefesa.partida.status, 'DERROTA_DEFESA');
    assert.equal(dadosDefesa.partida.alvoDefendido, 3);
    assert.ok(Array.isArray(dadosDefesa.partida.defesas));
    assert.ok(dadosDefesa.partida.sementeVerificacao);
    assert.equal(dadosDefesa.rodada.valorPremio, 0);
    assert.equal(dadosDefesa.rodada.lucroLiquido, -5);
    assert.equal(dadosDefesa.saldo.saldoDisponivel, 110);
  });

  it('deve premiar VITORIA_COMPLETA automaticamente ao marcar 5 gols seguidos e listar no histórico', async () => {
    defesasFixas = [[0], [0], [0], [0], [0]];
    const resIniciar = await fetch(`${urlBase}/api/jogos/penalti/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 4, dificuldade: 'FACIL' }),
    });
    assert.equal(resIniciar.status, 201);
    const { partida } = (await resIniciar.json()) as { partida: { id: string } };

    let ultimoResultado: {
      partida: { status: string; valorPremioAtual: number; golsMarcados: number };
      saldo: { saldoDisponivel: number };
    } | null = null;

    for (let i = 0; i < 5; i += 1) {
      const res = await fetch(`${urlBase}/api/jogos/penalti/chutar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ partidaId: partida.id, alvo: 2 }),
      });
      assert.equal(res.status, 200);
      ultimoResultado = (await res.json()) as typeof ultimoResultado;
    }

    assert.ok(ultimoResultado);
    assert.equal(ultimoResultado.partida.status, 'VITORIA_COMPLETA');
    assert.equal(ultimoResultado.partida.golsMarcados, 5);
    const multEsperado = calcularMultiplicadorPenalti('FACIL', 5, 90);
    const premioEsperado = Number(
      (Math.floor(400 * Math.round(multEsperado * 10_000) / 10_000) / 100).toFixed(2),
    );
    assert.equal(ultimoResultado.partida.valorPremioAtual, premioEsperado);

    const resHistorico = await fetch(
      `${urlBase}/api/jogos/penalti/historico?pagina=1&limite=5`,
      {
        headers: { Authorization: `Bearer ${tokenJogador}` },
      },
    );
    assert.equal(resHistorico.status, 200);
    const hist = (await resHistorico.json()) as {
      itens: Array<{ tipoJogo: string }>;
      total: number;
    };
    assert.equal(hist.total, 3);
    assert.equal(hist.itens[0]?.tipoJogo, 'PENALTI_MICO');
  });
});
