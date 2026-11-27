import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import {
  avaliarGiroTigreDaSorte,
  calcularResumoMatematicoTigreDaSorte,
  FITA_TIGRE_DA_SORTE,
  GradeTigre,
  sortearGradeTigreDaSorte,
} from '../src/utilitarios/tigreDaSorte';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_tigre_sorte_minimo_32_caracteres_1';

describe('Tigre da Sorte 3x3: Matemática, WILD, Tela Cheia 10x e Giros HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let proximaGrade: GradeTigre = [
    'WILD',
    'LINGOTE',
    'WILD',
    'FOGOS',
    'LARANJA',
    'ENVELOPE',
    'AMULETO',
    'FOGOS',
    'SACO_MOEDAS',
  ];

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Tiago Jogador',
      email: 'tiago@exemplo.com',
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
      sortearGradeTigre: () => proximaGrade,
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

  it('deve calcular exatamente o RTP teórico (96,8609%) e margem (3,1391%)', () => {
    const resumo = calcularResumoMatematicoTigreDaSorte();
    assert.equal(resumo.rtpTeoricoPercentual, 96.8609);
    assert.equal(resumo.margemCasaPercentual, 3.1391);
  });

  it('deve sortear grades 3x3 válidas usando node:crypto', () => {
    const validos = new Set(FITA_TIGRE_DA_SORTE);
    assert.equal(FITA_TIGRE_DA_SORTE.length, 100);

    for (let i = 0; i < 50; i += 1) {
      const grade = sortearGradeTigreDaSorte();
      assert.equal(grade.length, 9);
      for (const s of grade) {
        assert.equal(validos.has(s), true);
      }
    }
  });

  it('deve avaliar corretamente WILD coringa, múltiplas linhas e Bônus Tela Cheia 10x', () => {
    // 1) WILD completando LINGOTE na linha topo (25x) + diagonal secundária LARANJA (0.85x) = 25.85x
    const duasLinhas = avaliarGiroTigreDaSorte(10, [
      'WILD',
      'LINGOTE',
      'WILD',
      'FOGOS',
      'LARANJA',
      'ENVELOPE',
      'LARANJA',
      'FOGOS',
      'SACO_MOEDAS',
    ]);
    assert.equal(duasLinhas.ganhou, true);
    assert.equal(duasLinhas.linhasVencedoras.length, 2);
    assert.equal(duasLinhas.bonusTelaCheia10x, false);
    assert.equal(duasLinhas.multiplicadorTotal, 25.85);
    assert.equal(duasLinhas.valorPremioCentavos, 25_850);

    // 2) 3x WILD no meio (50x)
    const trioWild = avaliarGiroTigreDaSorte(2, [
      'FOGOS',
      'LARANJA',
      'ENVELOPE',
      'WILD',
      'WILD',
      'WILD',
      'SACO_MOEDAS',
      'AMULETO',
      'LINGOTE',
    ]);
    assert.equal(trioWild.multiplicadorTotal, 50);
    assert.equal(trioWild.valorPremioCentavos, 10_000);

    // 3) Tela Cheia 10x com LARANJA + WILD (0.85 * 5 linhas * 10 = 42.5x)
    const telaCheiaLaranja = avaliarGiroTigreDaSorte(10, [
      'LARANJA',
      'WILD',
      'LARANJA',
      'LARANJA',
      'LARANJA',
      'LARANJA',
      'WILD',
      'LARANJA',
      'LARANJA',
    ]);
    assert.equal(telaCheiaLaranja.bonusTelaCheia10x, true);
    assert.equal(telaCheiaLaranja.linhasVencedoras.length, 5);
    assert.equal(telaCheiaLaranja.multiplicadorTotal, 42.5);
    assert.equal(telaCheiaLaranja.valorPremioCentavos, 42_500);

    // 4) Tela Cheia 10x com 9x WILD -> 2.500x (50 * 5 * 10)
    const telaCheiaWild = avaliarGiroTigreDaSorte(1, [
      'WILD',
      'WILD',
      'WILD',
      'WILD',
      'WILD',
      'WILD',
      'WILD',
      'WILD',
      'WILD',
    ]);
    assert.equal(telaCheiaWild.bonusTelaCheia10x, true);
    assert.equal(telaCheiaWild.multiplicadorTotal, 2500);
    assert.equal(telaCheiaWild.valorPremioCentavos, 250_000);
  });

  it('deve expor regras em GET /api/jogos/tigre-da-sorte/regras e processar giros HTTP com idempotência', async () => {
    const respRegras = await fetch(`${urlBase}/api/jogos/tigre-da-sorte/regras`);
    const regras = (await respRegras.json()) as {
      jogo: string;
      rtpTeoricoPercentual: number;
      bonusTelaCheiaMultiplicador: number;
    };
    assert.equal(respRegras.status, 200);
    assert.equal(regras.jogo, 'TIGRE_DA_SORTE');
    assert.equal(regras.rtpTeoricoPercentual, 96.8609);
    assert.equal(regras.bonusTelaCheiaMultiplicador, 10);

    // Giro vencedor: 1 linha LINGOTE via WILD (25x) com aposta R$ 2,00 -> prêmio R$ 50,00 (saldo 100 - 2 + 50 = 148)
    proximaGrade = [
      'WILD',
      'LINGOTE',
      'WILD',
      'FOGOS',
      'LARANJA',
      'ENVELOPE',
      'AMULETO',
      'FOGOS',
      'SACO_MOEDAS',
    ];
    const resp1 = await fetch(`${urlBase}/api/jogos/tigre-da-sorte/girar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 2,
        chaveIdempotencia: 'tigre-giro-001',
      }),
    });
    const corpo1 = (await resp1.json()) as {
      rodada: { valorPremio: number; multiplicadorAplicado: number };
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };
    assert.equal(resp1.status, 201);
    assert.equal(corpo1.rodada.valorPremio, 50);
    assert.equal(corpo1.rodada.multiplicadorAplicado, 25);
    assert.equal(corpo1.saldo.saldoDisponivel, 148);
    assert.equal(corpo1.idempotente, false);

    // Replay idempotente
    const respReplay = await fetch(`${urlBase}/api/jogos/tigre-da-sorte/girar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 2,
        chaveIdempotencia: 'tigre-giro-001',
      }),
    });
    assert.equal(respReplay.status, 200);
    assert.equal(
      ((await respReplay.json()) as { saldo: { saldoDisponivel: number } }).saldo
        .saldoDisponivel,
      148,
    );

    // Saldo insuficiente -> 422
    const respSemSaldo = await fetch(`${urlBase}/api/jogos/tigre-da-sorte/girar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 400 }),
    });
    assert.equal(respSemSaldo.status, 422);

    const respHistorico = await fetch(
      `${urlBase}/api/jogos/tigre-da-sorte/historico`,
      { headers: { Authorization: `Bearer ${tokenJogador}` } },
    );
    assert.equal(respHistorico.status, 200);
    assert.equal(((await respHistorico.json()) as { total: number }).total, 1);
  });
});
