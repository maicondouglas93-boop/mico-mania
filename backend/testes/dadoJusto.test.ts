import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import {
  avaliarApostaDadoJusto,
  calcularMultiplicadorDadoJusto,
  sortearNumeroDadoJusto,
} from '../src/utilitarios/dadoJusto';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_dado_justo_minimo_32_caracteres_1';

describe('Dado Justo: Matemática, RNG Criptográfico e Apostas HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let proximoNumeroSorteado = 25.4;

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Diego Jogador',
      email: 'diego@exemplo.com',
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
      sortearNumeroDado: () => proximoNumeroSorteado,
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

  it('deve sortear números válidos de 0.00 a 99.99 usando node:crypto', () => {
    for (let i = 0; i < 100; i += 1) {
      const n = sortearNumeroDadoJusto();
      assert.equal(Number.isFinite(n), true);
      assert.equal(n >= 0 && n <= 99.99, true);
    }
  });

  it('deve calcular multiplicadores e avaliar fronteiras de ABAIXO e ACIMA corretamente', () => {
    assert.equal(calcularMultiplicadorDadoJusto(50, 'ABAIXO'), 1.96);
    assert.equal(calcularMultiplicadorDadoJusto(75, 'ACIMA'), 3.92);

    // Fronteira: numero === alvo perde no ABAIXO e vence no ACIMA
    const perdeuAbaixoNaFronteira = avaliarApostaDadoJusto(
      { direcao: 'ABAIXO', alvo: 50, valorApostado: 10 },
      50,
    );
    assert.equal(perdeuAbaixoNaFronteira.ganhou, false);
    assert.equal(perdeuAbaixoNaFronteira.valorPremioCentavos, 0);

    const venceuAcimaNaFronteira = avaliarApostaDadoJusto(
      { direcao: 'ACIMA', alvo: 75, valorApostado: 10 },
      75,
    );
    assert.equal(venceuAcimaNaFronteira.ganhou, true);
    assert.equal(venceuAcimaNaFronteira.valorPremioCentavos, 3_920);
    assert.equal(venceuAcimaNaFronteira.rtpTeoricoPercentual, 98);
    assert.equal(venceuAcimaNaFronteira.margemCasaPercentual, 2);
  });

  it('deve expor regras transparentes em GET /api/jogos/dado-justo/regras', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/dado-justo/regras`);
    const corpo = (await resp.json()) as {
      jogo: string;
      rtpTeoricoAlvoPercentual: number;
      margemCasaAlvoPercentual: number;
      exemplos: unknown[];
    };

    assert.equal(resp.status, 200);
    assert.equal(corpo.jogo, 'DADO_JUSTO');
    assert.equal(corpo.rtpTeoricoAlvoPercentual, 98);
    assert.equal(corpo.margemCasaAlvoPercentual, 2);
    assert.equal(corpo.exemplos.length, 3);
  });

  it('deve processar apostas vencedora, perdedora, idempotência, erros de validação e histórico', async () => {
    proximoNumeroSorteado = 25.4;

    // Aposta R$ 25,00 ABAIXO de 50 (1.96x) -> vence R$ 49,00 (lucro +24, saldo vai de 100 para 124)
    const respGanho = await fetch(`${urlBase}/api/jogos/dado-justo/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        direcao: 'ABAIXO',
        alvo: 50,
        valorApostado: 25,
        chaveIdempotencia: 'dado-aposta-001',
      }),
    });
    const corpoGanho = (await respGanho.json()) as {
      rodada: { valorPremio: number; lucroLiquido: number };
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };
    assert.equal(respGanho.status, 201);
    assert.equal(corpoGanho.rodada.valorPremio, 49);
    assert.equal(corpoGanho.rodada.lucroLiquido, 24);
    assert.equal(corpoGanho.saldo.saldoDisponivel, 124);
    assert.equal(corpoGanho.idempotente, false);

    // Replay idempotente
    const respReplay = await fetch(`${urlBase}/api/jogos/dado-justo/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        direcao: 'ABAIXO',
        alvo: 50,
        valorApostado: 25,
        chaveIdempotencia: 'dado-aposta-001',
      }),
    });
    assert.equal(respReplay.status, 200);
    assert.equal(
      ((await respReplay.json()) as { saldo: { saldoDisponivel: number } }).saldo
        .saldoDisponivel,
      124,
    );

    // Aposta perdedora: R$ 24,00 ACIMA de 60 (sorteio 25.40 perde -> saldo vai para 100)
    const respPerda = await fetch(`${urlBase}/api/jogos/dado-justo/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        direcao: 'ACIMA',
        alvo: 60,
        valorApostado: 24,
      }),
    });
    const corpoPerda = (await respPerda.json()) as {
      rodada: { valorPremio: number; lucroLiquido: number };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(respPerda.status, 201);
    assert.equal(corpoPerda.rodada.valorPremio, 0);
    assert.equal(corpoPerda.rodada.lucroLiquido, -24);
    assert.equal(corpoPerda.saldo.saldoDisponivel, 100);

    // Alvo inválido (99 > 98) -> 400
    const respAlvoInvalido = await fetch(`${urlBase}/api/jogos/dado-justo/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        direcao: 'ABAIXO',
        alvo: 99,
        valorApostado: 10,
      }),
    });
    assert.equal(respAlvoInvalido.status, 400);

    // Saldo insuficiente -> 422
    const respSemSaldo = await fetch(`${urlBase}/api/jogos/dado-justo/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        direcao: 'ABAIXO',
        alvo: 50,
        valorApostado: 500,
      }),
    });
    assert.equal(respSemSaldo.status, 422);

    const respHistorico = await fetch(`${urlBase}/api/jogos/dado-justo/historico`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const corpoHistorico = (await respHistorico.json()) as { total: number };
    assert.equal(respHistorico.status, 200);
    assert.equal(corpoHistorico.total, 2);
  });
});
