import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import {
  calcularMultiplicadorCampoMinado,
  calcularProbabilidadeSobrevivencia,
  gerarCompromissoTabuleiro,
  MULTIPLICADOR_MAXIMO_CAMPO_MINADO,
  sortearPosicoesMinas,
} from '../src/utilitarios/campoMinado';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_campo_minado_minimo_32_caracteres';

describe('Campo Minado 5x5: Matemática, Compromisso SHA-256, Cashout e Fluxos HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let minasFixas: number[] = [0, 6, 12];

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Marina Campo Minado',
      email: 'marina.minas@exemplo.com',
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
      sortearMinasCampoMinado: () => [...minasFixas],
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

  it('deve calcular probabilidades, multiplicadores em 95% de RTP e compromisso SHA-256', () => {
    // 3 minas, 1 gema: P = 22/25 = 0.88 -> 0.95 / 0.88 = 1.079545... -> 1.0795x
    const p1 = calcularProbabilidadeSobrevivencia(3, 1);
    assert.equal(Number(p1.toFixed(6)), 0.88);
    assert.equal(calcularMultiplicadorCampoMinado(3, 1, 95), 1.0795);

    // 3 minas, 3 gemas: P = (22/25)*(21/24)*(20/23) = 0.669565... -> 0.95 / P = 1.4188x
    assert.equal(calcularMultiplicadorCampoMinado(3, 3, 95), 1.4188);

    // 24 minas, 1 gema: P = 1/25 = 0.04 -> 0.95 / 0.04 = 23.75x
    assert.equal(calcularMultiplicadorCampoMinado(24, 1, 95), 23.75);

    // Teto máximo de segurança (12 minas, 13 gemas excede 100_000x)
    assert.equal(
      calcularMultiplicadorCampoMinado(12, 13, 95),
      MULTIPLICADOR_MAXIMO_CAMPO_MINADO,
    );

    const sorteadas = sortearPosicoesMinas(5);
    assert.equal(sorteadas.length, 5);
    assert.equal(new Set(sorteadas).size, 5);

    const { sementeVerificacao, hashTabuleiro } = gerarCompromissoTabuleiro(
      [18, 2, 9],
      'semente_fixa_teste',
    );
    const esperado = createHash('sha256')
      .update('2,9,18:semente_fixa_teste')
      .digest('hex');
    assert.equal(sementeVerificacao, 'semente_fixa_teste');
    assert.equal(hashTabuleiro, esperado);
  });

  it('deve expor regras em GET /api/jogos/campo-minado/regras com RTP 95% e margem 5%', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/campo-minado/regras`);
    const regras = (await resp.json()) as {
      jogo: string;
      rtpTeoricoPercentual: number;
      margemCasaPercentual: number;
      totalCelulas: number;
    };

    assert.equal(resp.status, 200);
    assert.equal(regras.jogo, 'CAMPO_MINADO');
    assert.equal(regras.rtpTeoricoPercentual, 95);
    assert.equal(regras.margemCasaPercentual, 5);
    assert.equal(regras.totalCelulas, 25);
  });

  it('deve executar partida completa com cashout, ocultar minas durante o jogo e validar SHA-256 ao final', async () => {
    minasFixas = [0, 6, 12];

    const respIniciar = await fetch(`${urlBase}/api/jogos/campo-minado/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 10,
        quantidadeMinas: 3,
        chaveIdempotencia: 'cm-partida-001',
      }),
    });
    const inicio = (await respIniciar.json()) as {
      partida: {
        id: string;
        status: string;
        posicoesMinas: number[] | null;
        sementeVerificacao: string | null;
        hashTabuleiro: string;
        multiplicadorAtual: number;
      };
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };

    assert.equal(respIniciar.status, 201);
    assert.equal(inicio.idempotente, false);
    assert.equal(inicio.partida.status, 'EM_ANDAMENTO');
    assert.equal(inicio.partida.posicoesMinas, null);
    assert.equal(inicio.partida.sementeVerificacao, null);
    assert.equal(inicio.saldo.saldoDisponivel, 90);

    // Replay idempotente
    const respReplay = await fetch(`${urlBase}/api/jogos/campo-minado/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 10,
        quantidadeMinas: 3,
        chaveIdempotencia: 'cm-partida-001',
      }),
    });
    assert.equal(respReplay.status, 200);
    assert.equal(
      ((await respReplay.json()) as { saldo: { saldoDisponivel: number } }).saldo
        .saldoDisponivel,
      90,
    );

    // Impede segunda partida simultânea (409)
    const respSegunda = await fetch(`${urlBase}/api/jogos/campo-minado/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valorApostado: 5,
        quantidadeMinas: 3,
      }),
    });
    assert.equal(respSegunda.status, 409);

    // Impede cashout com 0 gemas (422)
    const respSacarZero = await fetch(`${urlBase}/api/jogos/campo-minado/sacar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(respSacarZero.status, 422);

    // GET /ativa oculta minas
    const respAtiva = await fetch(`${urlBase}/api/jogos/campo-minado/ativa`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const ativa = (await respAtiva.json()) as {
      partida: { id: string; posicoesMinas: number[] | null } | null;
    };
    assert.equal(respAtiva.status, 200);
    assert.equal(ativa.partida?.id, inicio.partida.id);
    assert.equal(ativa.partida?.posicoesMinas, null);

    // Revela 2 gemas seguras (posições 1 e 2)
    const r1 = await fetch(`${urlBase}/api/jogos/campo-minado/revelar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ posicao: 1 }),
    });
    assert.equal(r1.status, 200);

    // Impede clicar na mesma célula (409)
    const rRep = await fetch(`${urlBase}/api/jogos/campo-minado/revelar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ posicao: 1 }),
    });
    assert.equal(rRep.status, 409);

    const r2 = await fetch(`${urlBase}/api/jogos/campo-minado/revelar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ posicao: 2 }),
    });
    const dadosR2 = (await r2.json()) as {
      partida: { multiplicadorAtual: number; celulasReveladas: number[] };
    };
    assert.equal(r2.status, 200);
    assert.deepEqual(dadosR2.partida.celulasReveladas, [1, 2]);
    const multEsperado2 = calcularMultiplicadorCampoMinado(3, 2, 95);
    assert.equal(dadosR2.partida.multiplicadorAtual, multEsperado2);

    // Cashout
    const respSacar = await fetch(`${urlBase}/api/jogos/campo-minado/sacar`, {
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
        posicoesMinas: number[];
        sementeVerificacao: string;
        hashTabuleiro: string;
        valorPremioAtual: number;
      };
      rodada: { valorPremio: number };
      saldo: { saldoDisponivel: number };
    };

    assert.equal(respSacar.status, 200);
    assert.equal(dadosSacar.partida.status, 'CASHOUT');
    assert.deepEqual(dadosSacar.partida.posicoesMinas, [0, 6, 12]);
    assert.ok(dadosSacar.partida.sementeVerificacao.length >= 16);

    const hashRecalculado = createHash('sha256')
      .update(
        `${dadosSacar.partida.posicoesMinas.join(',')}:${dadosSacar.partida.sementeVerificacao}`,
      )
      .digest('hex');
    assert.equal(hashRecalculado, dadosSacar.partida.hashTabuleiro);

    // Prêmio com R$ 10 e 2 gemas (3 minas): floor(1000 * 12318 / 10000) = 1231 centavos = R$ 12,31
    assert.equal(dadosSacar.rodada.valorPremio, dadosSacar.partida.valorPremioAtual);
    assert.equal(
      dadosSacar.saldo.saldoDisponivel,
      Number((90 + dadosSacar.rodada.valorPremio).toFixed(2)),
    );
  });

  it('deve encerrar em DERROTA_MINA ao acertar bomba e VITORIA_COMPLETA ao limpar o tabuleiro', async () => {
    // 1) Derrota ao clicar na mina 5
    minasFixas = [5, 10, 15];
    const respInicDerrota = await fetch(`${urlBase}/api/jogos/campo-minado/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 5, quantidadeMinas: 3 }),
    });
    const { saldo: saldoAntes } = (await respInicDerrota.json()) as {
      saldo: { saldoDisponivel: number };
    };
    assert.equal(respInicDerrota.status, 201);

    const respBomba = await fetch(`${urlBase}/api/jogos/campo-minado/revelar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ posicao: 5 }),
    });
    const dadosBomba = (await respBomba.json()) as {
      partida: {
        status: string;
        celulaMinaAtingida: number;
        posicoesMinas: number[];
      };
      rodada: { valorPremio: number; lucroLiquido: number };
      saldo: { saldoDisponivel: number };
    };

    assert.equal(respBomba.status, 200);
    assert.equal(dadosBomba.partida.status, 'DERROTA_MINA');
    assert.equal(dadosBomba.partida.celulaMinaAtingida, 5);
    assert.deepEqual(dadosBomba.partida.posicoesMinas, [5, 10, 15]);
    assert.equal(dadosBomba.rodada.valorPremio, 0);
    assert.equal(dadosBomba.rodada.lucroLiquido, -5);
    assert.equal(dadosBomba.saldo.saldoDisponivel, saldoAntes.saldoDisponivel);

    // 2) Vitória completa automática: 24 minas (única casa segura = 24)
    minasFixas = Array.from({ length: 24 }, (_, i) => i);
    const respInic24 = await fetch(`${urlBase}/api/jogos/campo-minado/iniciar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valorApostado: 2, quantidadeMinas: 24 }),
    });
    assert.equal(respInic24.status, 201);

    const respGemaUnica = await fetch(`${urlBase}/api/jogos/campo-minado/revelar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ posicao: 24 }),
    });
    const dadosVitoria = (await respGemaUnica.json()) as {
      partida: { status: string; multiplicadorAtual: number };
      rodada: { valorPremio: number };
    };

    assert.equal(respGemaUnica.status, 200);
    assert.equal(dadosVitoria.partida.status, 'VITORIA_COMPLETA');
    assert.equal(dadosVitoria.partida.multiplicadorAtual, 23.75);
    assert.equal(dadosVitoria.rodada.valorPremio, 47.5);

    // 3) Histórico deve listar as 3 partidas concluídas
    const respHist = await fetch(`${urlBase}/api/jogos/campo-minado/historico`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    assert.equal(respHist.status, 200);
    assert.equal(((await respHist.json()) as { total: number }).total, 3);
  });
});
