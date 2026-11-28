import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import {
  avaliarApostaPlinko,
  calcularMultiplicadoresPlinko,
  calcularProbabilidadesSlotsPlinko,
  calcularRtpPlinkoTabela,
  LINHAS_PLINKO_PERMITIDAS,
  PassoPlinko,
  RISCOS_PLINKO_PERMITIDOS,
  sortearCaminhoPlinko,
} from '../src/utilitarios/plinko';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_plinko_minimo_32_caracteres_1';

describe('Plinko Mico: Matemática Binomial, RNG Criptográfico e Apostas HTTP', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let proximoCaminho: PassoPlinko[] = [];

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Paulo Plinko',
      email: 'paulo.plinko@exemplo.com',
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
      sortearCaminhoPlinko: (linhas) => {
        if (proximoCaminho.length === linhas) {
          return proximoCaminho;
        }
        return sortearCaminhoPlinko(linhas);
      },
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

  it('deve sortear caminhos válidos com exatamente N passos E ou D usando node:crypto', () => {
    for (const linhas of LINHAS_PLINKO_PERMITIDAS) {
      for (let i = 0; i < 40; i += 1) {
        const caminho = sortearCaminhoPlinko(linhas);
        assert.equal(caminho.length, linhas);
        assert.equal(
          caminho.every((passo) => passo === 'E' || passo === 'D'),
          true,
        );
      }
    }
  });

  it('deve calibrar todas as 9 combinações de risco/linhas para 90% e respeitar RTP dinâmico de 95%', () => {
    for (const linhas of LINHAS_PLINKO_PERMITIDAS) {
      const probabilidades = calcularProbabilidadesSlotsPlinko(linhas);
      const somaProb = probabilidades.reduce((acc, p) => acc + p, 0);
      assert.equal(Math.abs(somaProb - 1) < 1e-9, true);

      for (const risco of RISCOS_PLINKO_PERMITIDOS) {
        const multBase = calcularMultiplicadoresPlinko(linhas, risco, 90);
        const rtpBase = calcularRtpPlinkoTabela(linhas, multBase);
        assert.equal(
          Math.abs(rtpBase - 90) <= 0.15,
          true,
          `RTP base fora da tolerância para ${linhas}/${risco}: ${rtpBase}`,
        );

        const mult95 = calcularMultiplicadoresPlinko(linhas, risco, 95);
        const rtp95 = calcularRtpPlinkoTabela(linhas, mult95);
        assert.equal(
          Math.abs(rtp95 - 95) <= 0.35,
          true,
          `RTP dinâmico 95% fora da tolerância para ${linhas}/${risco}: ${rtp95}`,
        );
      }
    }
  });

  it('deve calcular corretamente slot extremo e slot central em avaliação determinística', () => {
    const caminhoDireita: PassoPlinko[] = Array(8).fill('D');
    const resultadoExtremo = avaliarApostaPlinko(
      { linhas: 8, risco: 'ALTO', valorApostado: 10 },
      caminhoDireita,
    );
    assert.equal(resultadoExtremo.indiceSlot, 8);
    assert.equal(resultadoExtremo.multiplicadorAplicado, 29);
    assert.equal(resultadoExtremo.valorPremioCentavos, 29_000);
    assert.equal(resultadoExtremo.ganhou, true);

    const caminhoCentro: PassoPlinko[] = ['E', 'D', 'E', 'D', 'E', 'D', 'E', 'D'];
    const resultadoCentro = avaliarApostaPlinko(
      { linhas: 8, risco: 'ALTO', valorApostado: 10 },
      caminhoCentro,
    );
    assert.equal(resultadoCentro.indiceSlot, 4);
    assert.equal(resultadoCentro.multiplicadorAplicado < 1, true);
    assert.equal(resultadoCentro.ganhou, false);
  });

  it('deve expor regras públicas em GET /api/jogos/plinko/regras', async () => {
    const resp = await fetch(`${urlBase}/api/jogos/plinko/regras`);
    assert.equal(resp.status, 200);
    const corpo = (await resp.json()) as {
      jogo: string;
      rtpTeoricoAlvoPercentual: number;
      linhasPermitidas: number[];
      riscosPermitidos: string[];
      tabelas: Record<string, Record<string, { multiplicadores: number[] }>>;
    };

    assert.equal(corpo.jogo, 'PLINKO');
    assert.equal(corpo.rtpTeoricoAlvoPercentual, 90);
    assert.deepEqual(corpo.linhasPermitidas, [8, 12, 16]);
    assert.deepEqual(corpo.riscosPermitidos, ['BAIXO', 'MEDIO', 'ALTO']);
    assert.equal(corpo.tabelas['16'].ALTO.multiplicadores.length, 17);
  });

  it('deve executar aposta atômica, respeitar idempotência, validar saldo/limites e listar histórico', async () => {
    proximoCaminho = ['D', 'D', 'D', 'D', 'D', 'D', 'D', 'D'];

    const respostaAposta = await fetch(`${urlBase}/api/jogos/plinko/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        linhas: 8,
        risco: 'BAIXO',
        valorApostado: 10,
        chaveIdempotencia: 'plinko-teste-idem-001',
      }),
    });

    assert.equal(respostaAposta.status, 201);
    const dadosAposta = (await respostaAposta.json()) as {
      idempotente: boolean;
      rodada: {
        id: string;
        tipoJogo: string;
        indiceSlot: number;
        multiplicadorAplicado: number;
        valorPremio: number;
        ganhou: boolean;
      };
      saldo: { saldoDisponivel: number };
    };

    assert.equal(dadosAposta.idempotente, false);
    assert.equal(dadosAposta.rodada.tipoJogo, 'PLINKO');
    assert.equal(dadosAposta.rodada.indiceSlot, 8);
    assert.equal(dadosAposta.rodada.multiplicadorAplicado, 5.6);
    assert.equal(dadosAposta.rodada.valorPremio, 56);
    assert.equal(dadosAposta.rodada.ganhou, true);
    assert.equal(dadosAposta.saldo.saldoDisponivel, 146);

    // Repetição idempotente não debita novamente
    const respostaIdem = await fetch(`${urlBase}/api/jogos/plinko/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        linhas: 8,
        risco: 'BAIXO',
        valorApostado: 10,
        chaveIdempotencia: 'plinko-teste-idem-001',
      }),
    });
    assert.equal(respostaIdem.status, 200);
    const dadosIdem = (await respostaIdem.json()) as {
      idempotente: boolean;
      rodada: { id: string };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(dadosIdem.idempotente, true);
    assert.equal(dadosIdem.rodada.id, dadosAposta.rodada.id);
    assert.equal(dadosIdem.saldo.saldoDisponivel, 146);

    // Saldo insuficiente -> 422
    const respostaSemSaldo = await fetch(`${urlBase}/api/jogos/plinko/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        linhas: 8,
        risco: 'BAIXO',
        valorApostado: 500,
      }),
    });
    assert.equal(respostaSemSaldo.status, 422);

    // Linhas inválidas -> 400
    const respostaInvalida = await fetch(`${urlBase}/api/jogos/plinko/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        linhas: 10,
        risco: 'BAIXO',
        valorApostado: 10,
      }),
    });
    assert.equal(respostaInvalida.status, 400);

    // Histórico -> 200 com a rodada registrada
    const respostaHistorico = await fetch(
      `${urlBase}/api/jogos/plinko/historico?pagina=1&limite=10`,
      {
        headers: {
          Authorization: `Bearer ${tokenJogador}`,
        },
      },
    );
    assert.equal(respostaHistorico.status, 200);
    const dadosHistorico = (await respostaHistorico.json()) as {
      total: number;
      itens: { id: string }[];
    };
    assert.equal(dadosHistorico.total, 1);
    assert.equal(dadosHistorico.itens[0].id, dadosAposta.rodada.id);
  });
});
