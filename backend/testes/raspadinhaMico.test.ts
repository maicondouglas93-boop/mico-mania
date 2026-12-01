import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import {
  calcularRtpRaspadinha,
  montarCartelaRaspadinha,
  obterFaixasRaspadinha,
  RISCOS_RASPADINHA_PERMITIDOS,
  RiscoRaspadinha,
  sortearBilheteRaspadinha,
  SorteioRaspadinha,
} from '../src/utilitarios/raspadinhaMico';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE =
  'segredo_jwt_teste_raspadinha_mico_minimo_32_caracteres_1';

describe('Raspadinha do Mico: Matemática 90% RTP, Cartela 3x3 e Apostas HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let tokenAdmin = '';
  let proximoSorteio: SorteioRaspadinha = {
    bilhete: 0,
    simboloVencedor: 'MICO_OURO',
    ...montarCartelaRaspadinha('MICO_OURO'),
  };

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Marina Raspadinha',
      email: 'marina.raspadinha@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 20_000, // R$ 200,00
    });
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Admin Raspadinha',
      email: 'admin.raspadinha@exemplo.com',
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
      sortearBilheteRaspadinha: (_risco: RiscoRaspadinha) => proximoSorteio,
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

  it('deve calibrar exatamente em 90,0000% RTP nas 3 modalidades, escalonar RTP dinâmico e garantir integridade da cartela 3x3', () => {
    for (const risco of RISCOS_RASPADINHA_PERMITIDOS) {
      const faixas = obterFaixasRaspadinha(risco, 90);
      assert.equal(calcularRtpRaspadinha(faixas), 90);

      const faixas95 = obterFaixasRaspadinha(risco, 95);
      const rtp95 = calcularRtpRaspadinha(faixas95);
      assert.ok(rtp95 >= 94.5 && rtp95 <= 95.5, `RTP 95 divergente: ${rtp95}`);
    }

    for (let i = 0; i < 100; i += 1) {
      const risco = RISCOS_RASPADINHA_PERMITIDOS[i % 3]!;
      const sorteio = sortearBilheteRaspadinha(risco);
      assert.equal(sorteio.grade.length, 9);

      const contagem = new Map<string, number>();
      for (const s of sorteio.grade) {
        contagem.set(s, (contagem.get(s) ?? 0) + 1);
      }

      if (sorteio.simboloVencedor !== null) {
        assert.equal(contagem.get(sorteio.simboloVencedor), 3);
        assert.equal(sorteio.posicoesVencedoras.length, 3);
        for (const [sym, qtd] of contagem.entries()) {
          if (sym !== sorteio.simboloVencedor) {
            assert.ok(qtd < 3, `Trinca extra detectada para ${sym}`);
          }
        }
      } else {
        assert.equal(sorteio.posicoesVencedoras.length, 0);
        for (const [sym, qtd] of contagem.entries()) {
          assert.ok(qtd < 3, `Trinca falsa na derrota para ${sym}`);
        }
      }
    }
  });

  it('deve expor regras públicas em GET /api/jogos/raspadinha/regras sem termos internos', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/raspadinha/regras`);
    assert.equal(resp.status, 200);
    const texto = await resp.text();
    assert.equal(/node:crypto|randomInt|Prisma|PostgreSQL|Asaas/i.test(texto), false);

    const corpo = JSON.parse(texto) as {
      jogo: string;
      nomeExibicao: string;
      totalCasas: number;
      rtpTeoricoAlvoPercentual: number;
      riscosPermitidos: string[];
    };
    assert.equal(corpo.jogo, 'RASPADINHA_MICO');
    assert.equal(corpo.nomeExibicao, 'Raspadinha do Mico');
    assert.equal(corpo.totalCasas, 9);
    assert.equal(corpo.rtpTeoricoAlvoPercentual, 90);
    assert.deepEqual(corpo.riscosPermitidos, ['BAIXO', 'MEDIO', 'ALTO']);
  });

  it('deve processar compra/raspagem com jackpot 250x, derrota 0x, idempotência, validações e histórico', async () => {
    // 1) Jackpot ALTO MICO_OURO (250x) com R$ 10 -> +R$ 2.500 prêmio (saldo 200 - 10 + 2500 = 2690)
    const trincaMico = montarCartelaRaspadinha('MICO_OURO');
    proximoSorteio = {
      bilhete: 1,
      simboloVencedor: 'MICO_OURO',
      ...trincaMico,
    };

    const payload = {
      risco: 'ALTO',
      valorApostado: 10,
      chaveIdempotencia: 'raspadinha-idemp-001',
    };

    const resp1 = await fetch(`${urlBase}/api/jogos/raspadinha/apostar`, {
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
        ganhou: boolean;
        simboloVencedor: string | null;
        grade: string[];
        posicoesVencedoras: number[];
        multiplicadorAplicado: number;
        valorPremio: number;
      };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(corpo1.idempotente, false);
    assert.equal(corpo1.rodada.ganhou, true);
    assert.equal(corpo1.rodada.simboloVencedor, 'MICO_OURO');
    assert.equal(corpo1.rodada.grade.length, 9);
    assert.equal(corpo1.rodada.posicoesVencedoras.length, 3);
    assert.equal(corpo1.rodada.multiplicadorAplicado, 250);
    assert.equal(corpo1.rodada.valorPremio, 2500);
    assert.equal(corpo1.saldo.saldoDisponivel, 2690);

    // Replay idempotente
    const respReplay = await fetch(`${urlBase}/api/jogos/raspadinha/apostar`, {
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
    assert.equal(corpoReplay.saldo.saldoDisponivel, 2690);

    // 2) Derrota 0x
    const derrota = montarCartelaRaspadinha(null);
    proximoSorteio = {
      bilhete: 9900,
      simboloVencedor: null,
      ...derrota,
    };
    const respDerrota = await fetch(`${urlBase}/api/jogos/raspadinha/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        risco: 'BAIXO',
        valorApostado: 20,
      }),
    });
    assert.equal(respDerrota.status, 201);
    const corpoDerrota = (await respDerrota.json()) as {
      rodada: { ganhou: boolean; simboloVencedor: string | null; valorPremio: number };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(corpoDerrota.rodada.ganhou, false);
    assert.equal(corpoDerrota.rodada.simboloVencedor, null);
    assert.equal(corpoDerrota.rodada.valorPremio, 0);
    assert.equal(corpoDerrota.saldo.saldoDisponivel, 2670);

    // 3) Validações: risco inválido (400), aposta fora limite (400), saldo insuficiente (422)
    const respRiscoInv = await fetch(`${urlBase}/api/jogos/raspadinha/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ risco: 'VIP', valorApostado: 10 }),
    });
    assert.equal(respRiscoInv.status, 400);

    const respSaldo = await fetch(`${urlBase}/api/jogos/raspadinha/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ risco: 'BAIXO', valorApostado: 5000 }),
    });
    assert.equal(respSaldo.status, 400);

    const respSaldoInsuf = await fetch(`${urlBase}/api/jogos/raspadinha/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ risco: 'BAIXO', valorApostado: 900 }),
    });
    // Saldo é 2670, então para testar 422 vamos usar 1000 x 3 não — saldo é 2670 (> 1000). Testemos apenas após 3 apostas de 900 ou admin limit override!
    assert.equal(respSaldoInsuf.status, 201); // 2670 - 900 = 1770

    // 4) Admin atualiza RTP dinamicamente para 96% e limite máximo para 2000
    const respAdminCfg = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipoJogo: 'RASPADINHA_MICO',
          nomeExibicao: 'Raspadinha Ouro Especial',
          descricaoRegras: 'Raspadinha promocional com RTP elevado.',
          rtpTeoricoPercentual: 96,
          margemCasaPercentual: 4,
          apostaMinima: 2,
          apostaMaxima: 2000,
          parametros: {},
          ativa: true,
        }),
      },
    );
    assert.equal(respAdminCfg.status, 201);

    const respRegrasAtual = await fetch(`${urlBase}/api/jogos/raspadinha/regras`);
    const regrasAtual = (await respRegrasAtual.json()) as {
      nomeExibicao: string;
      rtpTeoricoAlvoPercentual: number;
      limitesAposta: { minima: number; maxima: number };
    };
    assert.equal(regrasAtual.nomeExibicao, 'Raspadinha Ouro Especial');
    assert.equal(regrasAtual.rtpTeoricoAlvoPercentual, 96);
    assert.equal(regrasAtual.limitesAposta.minima, 2);

    // Agora aposta de 1900 (> saldo atual 1770, <= max 2000) deve retornar 422
    const resp422 = await fetch(`${urlBase}/api/jogos/raspadinha/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ risco: 'BAIXO', valorApostado: 1900 }),
    });
    assert.equal(resp422.status, 422);

    // 5) Histórico
    const respHist = await fetch(`${urlBase}/api/jogos/raspadinha/historico`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    assert.equal(respHist.status, 200);
    const hist = (await respHist.json()) as {
      itens: { tipoJogo: string }[];
      total: number;
    };
    assert.equal(hist.total, 3);
    assert.equal(hist.itens[0]?.tipoJogo, 'RASPADINHA_MICO');
  });
});
