import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import {
  avaliarApostaRoda,
  calcularRtpFatiasRoda,
  construirFatiasRoda,
  RISCOS_RODA_PERMITIDOS,
  SEGMENTOS_RODA_PERMITIDOS,
  sortearSegmentoRoda,
} from '../src/utilitarios/rodaMico';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_roda_mico_minimo_32_caracteres_1';

describe('Roda do Mico: Matemática 90% RTP, RNG Criptográfico e Apostas HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let proximoSegmentoSorteado = 0;

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Bruno Roda',
      email: 'bruno.roda@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 20_000, // R$ 200,00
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
      sortearSegmentoRoda: () => proximoSegmentoSorteado,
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

  it('deve calibrar todas as 9 combinações de segmentos/risco exatamente em 90% RTP e escalonar RTP dinâmico', () => {
    for (const seg of SEGMENTOS_RODA_PERMITIDOS) {
      for (const risco of RISCOS_RODA_PERMITIDOS) {
        const fatias = construirFatiasRoda(seg, risco, 90);
        assert.equal(fatias.length, seg);
        const rtp = calcularRtpFatiasRoda(fatias);
        assert.equal(rtp, 90, `RTP base divergente em ${seg}/${risco}: ${rtp}`);
        // Índice 0 sempre é o maior multiplicador (topo 12h)
        const maxMult = Math.max(...fatias.map((f) => f.multiplicador));
        assert.equal(fatias[0]?.multiplicador, maxMult);
      }
    }

    const fatias95 = construirFatiasRoda(10, 'ALTO', 95);
    assert.equal(calcularRtpFatiasRoda(fatias95), 95);

    for (let i = 0; i < 40; i += 1) {
      const idx = sortearSegmentoRoda(20);
      assert.ok(Number.isInteger(idx) && idx >= 0 && idx < 20);
    }

    const aval = avaliarApostaRoda(
      { segmentos: 30, risco: 'ALTO', valorApostado: 10 },
      0,
    );
    assert.equal(aval.multiplicadorAplicado, 25);
    assert.equal(aval.valorPremioCentavos, 25000);
    assert.equal(aval.ganhou, true);
  });

  it('deve expor regras públicas em GET /api/jogos/roda/regras', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/roda/regras`);
    assert.equal(resp.status, 200);
    const corpo = (await resp.json()) as {
      jogo: string;
      nomeExibicao: string;
      rtpTeoricoAlvoPercentual: number;
      segmentosPermitidos: number[];
      riscosPermitidos: string[];
    };
    assert.equal(corpo.jogo, 'RODA_MICO');
    assert.equal(corpo.nomeExibicao, 'Roda do Mico');
    assert.equal(corpo.rtpTeoricoAlvoPercentual, 90);
    assert.deepEqual(corpo.segmentosPermitidos, [10, 20, 30]);
    assert.deepEqual(corpo.riscosPermitidos, ['BAIXO', 'MEDIO', 'ALTO']);
  });

  it('deve executar giro com jackpot 25x, derrota 0x, idempotência, validações e histórico', async () => {
    // 1) Giro vencedor no topo (segmento 0 em 30/ALTO = 25x) com R$ 10 -> +R$ 240 líquido (saldo 200 -> 440)
    proximoSegmentoSorteado = 0;
    const payload = {
      segmentos: 30,
      risco: 'ALTO',
      valorApostado: 10,
      chaveIdempotencia: 'roda-idemp-001',
    };

    const resp1 = await fetch(`${urlBase}/api/jogos/roda/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify(payload),
    });
    const corpo1 = (await resp1.json()) as {
      rodada: {
        multiplicadorAplicado: number;
        valorPremio: number;
        ganhou: boolean;
        corSegmento: string;
      };
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };
    assert.equal(resp1.status, 201);
    assert.equal(corpo1.rodada.multiplicadorAplicado, 25);
    assert.equal(corpo1.rodada.valorPremio, 250);
    assert.equal(corpo1.rodada.ganhou, true);
    assert.equal(corpo1.rodada.corSegmento, 'OURO');
    assert.equal(corpo1.saldo.saldoDisponivel, 440);
    assert.equal(corpo1.idempotente, false);

    // Replay idempotente
    const respReplay = await fetch(`${urlBase}/api/jogos/roda/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify(payload),
    });
    const corpoReplay = (await respReplay.json()) as {
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };
    assert.equal(respReplay.status, 200);
    assert.equal(corpoReplay.idempotente, true);
    assert.equal(corpoReplay.saldo.saldoDisponivel, 440);

    // 2) Giro perdedor (segmento 1 em 30/ALTO = 0x) com R$ 20 -> saldo 440 -> 420
    proximoSegmentoSorteado = 1;
    const respDerrota = await fetch(`${urlBase}/api/jogos/roda/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        segmentos: 30,
        risco: 'ALTO',
        valorApostado: 20,
      }),
    });
    const corpoDerrota = (await respDerrota.json()) as {
      rodada: { ganhou: boolean; valorPremio: number };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(respDerrota.status, 201);
    assert.equal(corpoDerrota.rodada.ganhou, false);
    assert.equal(corpoDerrota.rodada.valorPremio, 0);
    assert.equal(corpoDerrota.saldo.saldoDisponivel, 420);

    // 3) Validações: segmentos inválidos (400) e saldo insuficiente (422)
    const respSegInvalido = await fetch(`${urlBase}/api/jogos/roda/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        segmentos: 15,
        risco: 'MEDIO',
        valorApostado: 10,
      }),
    });
    assert.equal(respSegInvalido.status, 400);

    const respSemSaldo = await fetch(`${urlBase}/api/jogos/roda/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        segmentos: 10,
        risco: 'BAIXO',
        valorApostado: 800,
      }),
    });
    assert.equal(respSemSaldo.status, 422);

    // 4) Histórico paginado
    const respHist = await fetch(`${urlBase}/api/jogos/roda/historico`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const hist = (await respHist.json()) as {
      total: number;
      itens: { tipoJogo: string }[];
    };
    assert.equal(respHist.status, 200);
    assert.equal(hist.total, 2);
    assert.equal(hist.itens[0]?.tipoJogo, 'RODA_MICO');
  });
});
