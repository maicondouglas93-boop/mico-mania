import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import {
  avaliarApostaKeno,
  calcularMultiplicadoresKeno,
  calcularProbabilidadesAcertosKeno,
  calcularRtpTabelaKeno,
  QUANTIDADES_ESCOLHAS_KENO,
  RISCOS_KENO_PERMITIDOS,
  sortearNumerosKeno,
} from '../src/utilitarios/kenoMico';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_keno_mico_minimo_32_caracteres_1';

describe('Keno do Mico: Matemática Hipergeométrica 90% RTP, RNG e Apostas HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let tokenAdmin = '';
  let proximoSorteio: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Carlos Keno',
      email: 'carlos.keno@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 20_000, // R$ 200,00
    });
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Admin Keno',
      email: 'admin.keno@exemplo.com',
      cpf: '12345678909',
      senhaHash,
      papel: 'ADMINISTRADOR',
    });

    tokenJogador = assinarTokenAcesso(
      { sub: jogador.id, email: jogador.email, papel: 'JOGADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );
    tokenAdmin = assinarTokenAcesso(
      { sub: admin.id, email: admin.email, papel: 'ADMINISTRADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );

    const app = criarAplicativo({
      ambienteExecucao: 'test',
      jwtSecret: JWT_SEGREDO_TESTE,
      jwtExpiracao: '1h',
      repositorios: banco.repositorios,
      sortearNumerosKeno: () => proximoSorteio,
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

  it('deve calibrar todas as 30 combinações (1..10 x risco) em ~90% RTP com probabilidades hipergeométricas válidas', () => {
    for (const qtd of QUANTIDADES_ESCOLHAS_KENO) {
      const probs = calcularProbabilidadesAcertosKeno(qtd);
      assert.equal(probs.length, qtd + 1);
      const soma = probs.reduce((acc, p) => acc + p, 0);
      assert.ok(
        Math.abs(soma - 1) < 1e-9,
        `Soma hipergeométrica inválida para k=${qtd}: ${soma}`,
      );

      for (const risco of RISCOS_KENO_PERMITIDOS) {
        const mults = calcularMultiplicadoresKeno(qtd, risco, 90);
        assert.equal(mults.length, qtd + 1);
        for (let i = 1; i < mults.length; i += 1) {
          assert.ok(
            mults[i]! >= mults[i - 1]!,
            `Tabela não monotônica em k=${qtd}, risco=${risco}`,
          );
        }
        const rtp = calcularRtpTabelaKeno(qtd, mults);
        assert.ok(
          rtp >= 89.8 && rtp <= 90.25,
          `RTP fora da faixa esperada em k=${qtd}/${risco}: ${rtp}%`,
        );
      }
    }

    const mults95 = calcularMultiplicadoresKeno(5, 'MEDIO', 95);
    const rtp95 = calcularRtpTabelaKeno(5, mults95);
    assert.ok(rtp95 >= 94.5 && rtp95 <= 95.5, `RTP escalonado inesperado: ${rtp95}`);

    for (let i = 0; i < 40; i += 1) {
      const sorteio = sortearNumerosKeno();
      assert.equal(sorteio.length, 10);
      const unicos = new Set(sorteio);
      assert.equal(unicos.size, 10);
      for (const n of sorteio) {
        assert.ok(Number.isInteger(n) && n >= 1 && n <= 36);
      }
    }

    const aval = avaliarApostaKeno(
      { numerosEscolhidos: [1, 2, 3, 4, 5], risco: 'ALTO', valorApostado: 10 },
      [1, 2, 3, 4, 5, 20, 21, 22, 23, 24],
    );
    assert.equal(aval.quantidadeAcertos, 5);
    assert.equal(aval.multiplicadorAplicado, 228.09);
    assert.equal(aval.valorPremioCentavos, 228090);
    assert.equal(aval.ganhou, true);
  });

  it('deve expor regras públicas em GET /api/jogos/keno/regras sem termos internos', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/keno/regras`);
    assert.equal(resp.status, 200);
    const texto = await resp.text();
    assert.equal(/node:crypto|randomInt|Prisma|PostgreSQL|Asaas/i.test(texto), false);

    const corpo = JSON.parse(texto) as {
      jogo: string;
      nomeExibicao: string;
      totalNumeros: number;
      quantidadeSorteada: number;
      maximoEscolhas: number;
      rtpTeoricoAlvoPercentual: number;
    };
    assert.equal(corpo.jogo, 'KENO_MICO');
    assert.equal(corpo.nomeExibicao, 'Keno do Mico');
    assert.equal(corpo.totalNumeros, 36);
    assert.equal(corpo.quantidadeSorteada, 10);
    assert.equal(corpo.maximoEscolhas, 10);
    assert.equal(corpo.rtpTeoricoAlvoPercentual, 90);
  });

  it('deve processar aposta vencedora, derrota, idempotência, validações e histórico', async () => {
    // 1) Vitória: 3/3 acertos no risco MEDIO (21.28x) com R$ 10,00 -> prêmio R$ 212,80 (+202,80 líquido -> saldo 402,80)
    proximoSorteio = [3, 15, 7, 29, 31, 32, 33, 34, 35, 36];
    const payload = {
      numerosEscolhidos: [7, 3, 15],
      risco: 'MEDIO',
      valorApostado: 10,
      chaveIdempotencia: 'keno-idemp-001',
    };

    const resp1 = await fetch(`${urlBase}/api/jogos/keno/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify(payload),
    });
    assert.equal(resp1.status, 201);
    const corpo1 = (await resp1.json()) as {
      idempotente: boolean;
      rodada: {
        quantidadeAcertos: number;
        numerosAcertados: number[];
        numerosEscolhidos: number[];
        multiplicadorAplicado: number;
        valorPremio: number;
      };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(corpo1.idempotente, false);
    assert.equal(corpo1.rodada.quantidadeAcertos, 3);
    assert.deepEqual(corpo1.rodada.numerosEscolhidos, [3, 7, 15]);
    assert.deepEqual(corpo1.rodada.numerosAcertados, [3, 7, 15]);
    assert.equal(corpo1.rodada.multiplicadorAplicado, 21.28);
    assert.equal(corpo1.rodada.valorPremio, 212.8);
    assert.equal(corpo1.saldo.saldoDisponivel, 402.8);

    // Replay idempotente
    const respReplay = await fetch(`${urlBase}/api/jogos/keno/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify(payload),
    });
    assert.equal(respReplay.status, 200);
    const corpoReplay = (await respReplay.json()) as {
      idempotente: boolean;
      saldo: { saldoDisponivel: number };
    };
    assert.equal(corpoReplay.idempotente, true);
    assert.equal(corpoReplay.saldo.saldoDisponivel, 402.8);

    // 2) Derrota 0x
    proximoSorteio = [11, 12, 13, 14, 16, 17, 18, 19, 20, 21];
    const respDerrota = await fetch(`${urlBase}/api/jogos/keno/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        numerosEscolhidos: [1, 2, 3, 4],
        risco: 'ALTO',
        valorApostado: 20,
      }),
    });
    assert.equal(respDerrota.status, 201);
    const corpoDerrota = (await respDerrota.json()) as {
      rodada: { ganhou: boolean; quantidadeAcertos: number; valorPremio: number };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(corpoDerrota.rodada.ganhou, false);
    assert.equal(corpoDerrota.rodada.quantidadeAcertos, 0);
    assert.equal(corpoDerrota.rodada.valorPremio, 0);
    assert.equal(corpoDerrota.saldo.saldoDisponivel, 382.8);

    // 3) Validações: números duplicados (400) e saldo insuficiente (422)
    const respDup = await fetch(`${urlBase}/api/jogos/keno/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        numerosEscolhidos: [5, 5],
        risco: 'BAIXO',
        valorApostado: 5,
      }),
    });
    assert.equal(respDup.status, 400);

    const respSaldo = await fetch(`${urlBase}/api/jogos/keno/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        numerosEscolhidos: [1],
        risco: 'BAIXO',
        valorApostado: 900,
      }),
    });
    assert.equal(respSaldo.status, 422);

    // 4) Admin atualiza RTP dinamicamente
    const respAdminCfg = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipoJogo: 'KENO_MICO',
          nomeExibicao: 'Keno Turbo VIP',
          descricaoRegras: 'Regra promocional de Keno com RTP elevado.',
          rtpTeoricoPercentual: 96,
          margemCasaPercentual: 4,
          apostaMinima: 2,
          apostaMaxima: 500,
          parametros: {},
          ativa: true,
        }),
      },
    );
    assert.equal(respAdminCfg.status, 201);

    const respRegrasAtual = await fetch(`${urlBase}/api/jogos/keno/regras`);
    const regrasAtual = (await respRegrasAtual.json()) as {
      nomeExibicao: string;
      rtpTeoricoAlvoPercentual: number;
      limitesAposta: { minima: number; maxima: number };
    };
    assert.equal(regrasAtual.nomeExibicao, 'Keno Turbo VIP');
    assert.equal(regrasAtual.rtpTeoricoAlvoPercentual, 96);
    assert.equal(regrasAtual.limitesAposta.minima, 2);

    // 5) Histórico
    const respHist = await fetch(`${urlBase}/api/jogos/keno/historico`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    assert.equal(respHist.status, 200);
    const hist = (await respHist.json()) as {
      itens: { tipoJogo: string }[];
      total: number;
    };
    assert.equal(hist.total, 2);
    assert.equal(hist.itens[0]?.tipoJogo, 'KENO_MICO');
  });
});
