import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { criarAplicativo } from '../src/aplicativo';
import {
  avaliarPalpiteHiLo,
  calcularMultiplicadorHiLo,
  calcularOpcoesPalpiteHiLo,
  decodificarCartaHiLo,
  gerarCompromissoHiLo,
  MULTIPLICADOR_MAXIMO_HILO,
  obterRegrasHiLo,
  sortearSequenciaCartasHiLo,
  TOTAL_CARTAS_SEQUENCIA_HILO,
} from '../src/utilitarios/hiloMico';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_hilo_mico_teste_unitario_32_caracteres';

describe('Hi-Lo do Mico: Matemática 90% RTP, SHA-256, Pulos, Cashout e Fluxos HTTP', () => {
  it('deve avaliar corretamente todas as 13 cartas, extremos A/K, teto 1000x e EV exatamente em 90% RTP', () => {
    // Decodificação do baralho completo de 52 cartas
    assert.deepEqual(decodificarCartaHiLo(0), {
      codigo: 0,
      valor: 1,
      rotulo: 'A',
      naipe: 'ESPADAS',
      cor: 'PRETA',
    });
    assert.deepEqual(decodificarCartaHiLo(25), {
      codigo: 25,
      valor: 13,
      rotulo: 'K',
      naipe: 'COPAS',
      cor: 'VERMELHA',
    });
    assert.deepEqual(decodificarCartaHiLo(38), {
      codigo: 38,
      valor: 13,
      rotulo: 'K',
      naipe: 'OUROS',
      cor: 'VERMELHA',
    });
    assert.deepEqual(decodificarCartaHiLo(40), {
      codigo: 40,
      valor: 2,
      rotulo: '2',
      naipe: 'PAUS',
      cor: 'PRETA',
    });

    // Extremo Ás (1): MAIOR ganha > A (12/13), MENOR só ganha = A (1/13)
    assert.equal(avaliarPalpiteHiLo(1, 2, 'MAIOR').acertou, true);
    assert.equal(avaliarPalpiteHiLo(1, 1, 'MAIOR').acertou, false);
    assert.equal(avaliarPalpiteHiLo(1, 1, 'MENOR').acertou, true);
    assert.equal(avaliarPalpiteHiLo(1, 2, 'MENOR').acertou, false);

    // Extremo Rei (13): MENOR ganha < K (12/13), MAIOR só ganha = K (1/13)
    assert.equal(avaliarPalpiteHiLo(13, 12, 'MENOR').acertou, true);
    assert.equal(avaliarPalpiteHiLo(13, 13, 'MENOR').acertou, false);
    assert.equal(avaliarPalpiteHiLo(13, 13, 'MAIOR').acertou, true);
    assert.equal(avaliarPalpiteHiLo(13, 12, 'MAIOR').acertou, false);

    // Intermediária (7): empate ganha em ambos os sentidos
    assert.equal(avaliarPalpiteHiLo(7, 7, 'MAIOR').acertou, true);
    assert.equal(avaliarPalpiteHiLo(7, 7, 'MENOR').acertou, true);

    // Verifica EV teórico exato (~90%) para todas as 13 cartas em 1 passo
    for (let v = 1; v <= 13; v += 1) {
      const opcoes = calcularOpcoesPalpiteHiLo(v - 1, 1, 90, 0);
      const probMaior = opcoes.maior.casosFavoraveis / 13;
      const probMenor = opcoes.menor.casosFavoraveis / 13;
      const evMaior = probMaior * opcoes.maior.proximoMultiplicador;
      const evMenor = probMenor * opcoes.menor.proximoMultiplicador;
      assert.ok(Math.abs(evMaior - 0.9) < 0.002, `EV MAIOR carta ${v}: ${evMaior}`);
      assert.ok(Math.abs(evMenor - 0.9) < 0.002, `EV MENOR carta ${v}: ${evMenor}`);
    }

    // Verifica EV em sequências de 2 e 3 passos (ex.: K -> 7 -> 2)
    const p1 = 12 / 13; // K -> MENOR
    const p2 = 7 / 13; // 7 -> MAIOR
    const p3 = 12 / 13; // 2 -> MAIOR
    const probConjunta2 = p1 * p2;
    const probConjunta3 = p1 * p2 * p3;
    const mult2 = calcularMultiplicadorHiLo(probConjunta2, 2, 90);
    const mult3 = calcularMultiplicadorHiLo(probConjunta3, 3, 90);
    assert.ok(Math.abs(probConjunta2 * mult2 - 0.9) < 0.002);
    assert.ok(Math.abs(probConjunta3 * mult3 - 0.9) < 0.002);

    // Verifica teto de 1000x e escalonamento dinâmico para 95% RTP
    assert.equal(calcularMultiplicadorHiLo(1e-6, 5, 90), MULTIPLICADOR_MAXIMO_HILO);
    assert.ok(
      calcularMultiplicadorHiLo(1 / 13, 1, 95) >
        calcularMultiplicadorHiLo(1 / 13, 1, 90),
    );

    // Sorteio criptográfico e compromisso SHA-256
    const cartas = sortearSequenciaCartasHiLo();
    assert.equal(cartas.length, TOTAL_CARTAS_SEQUENCIA_HILO);
    assert.ok(cartas.every((c) => Number.isInteger(c) && c >= 0 && c <= 51));
    const { sementeVerificacao, hashPartida } = gerarCompromissoHiLo(cartas);
    const hashRecalculado = createHash('sha256')
      .update(JSON.stringify({ cartas, sementeVerificacao }))
      .digest('hex');
    assert.equal(hashPartida, hashRecalculado);
  });

  it('deve expor regras públicas em GET /api/jogos/hilo/regras sem termos internos', async () => {
    const banco = criarBancoMemoriaTeste();
    const app = criarAplicativo({
      ambienteExecucao: 'test',
      jwtSecret: JWT_SEGREDO_TESTE,
      repositorios: banco.repositorios,
      limitesRequisicoes: { desabilitar: true },
    });

    const servidor = await new Promise<Server>((resolver) => {
      const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    const urlBase = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;

    try {
      const resp = await fetch(`${urlBase}/api/jogos/hilo/regras`);
      assert.equal(resp.status, 200);
      const texto = await resp.text();
      assert.equal(/node:crypto|randomInt|Prisma|PostgreSQL|Asaas/i.test(texto), false);

      const regras = JSON.parse(texto) as ReturnType<typeof obterRegrasHiLo>;
      assert.equal(regras.jogo, 'HILO_MICO');
      assert.equal(regras.maxAcertos, 10);
      assert.equal(regras.maxPulos, 3);
      assert.equal(regras.rtpTeoricoPercentual, 90);
      assert.equal(regras.tabelaCartas.length, 13);
    } finally {
      await new Promise<void>((resolver, rejeitar) => {
        servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
      });
    }
  });

  describe('Fluxos HTTP completos: pulos, cashout SHA-256, derrota, vitória máxima, idempotência e RTP dinâmico', () => {
    const banco = criarBancoMemoriaTeste();
    let servidor: Server;
    let urlBase = '';
    let tokenJogador = '';
    let tokenAdmin = '';
    let sequenciaControlada: number[] = [6, 10, 4, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6];

    before(async () => {
      const senhaHash = await gerarHashSenha('JogadorHiLo123');
      const jogador = banco.inserirUsuario({
        nomeCompleto: 'Jogador Hi-Lo',
        email: 'hilo.jogador@exemplo.com',
        cpf: '52998224725',
        senhaHash,
        papel: 'JOGADOR',
      });
      const admin = banco.inserirUsuario({
        nomeCompleto: 'Admin Hi-Lo',
        email: 'hilo.admin@exemplo.com',
        cpf: '12345678909',
        senhaHash,
        papel: 'ADMINISTRADOR',
      });

      await banco.repositorios.carteira.creditarManualmente({
        usuarioId: jogador.id,
        valorCentavos: 50_000, // R$ 500,00
        tipo: 'AJUSTE_ADMINISTRATIVO',
        descricao: 'Saldo inicial Hi-Lo',
        chaveIdempotencia: 'hilo-saldo-inicial',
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
        repositorios: banco.repositorios,
        limitesRequisicoes: { desabilitar: true },
        sortearCartasHiLo: () => [...sequenciaControlada],
      });

      servidor = await new Promise<Server>((resolver) => {
        const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
      });
      urlBase = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
    });

    after(async () => {
      await new Promise<void>((resolver, rejeitar) => {
        servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
      });
    });

    it('deve iniciar partida, suportar até 3 pulos (400 no 4º), bloquear cashout com 0 acertos e permitir cashout com SHA-256 verificado', async () => {
      // Sequência: [2(1), 4(3), 6(5), 7(6), 10(9), 8(7), ...] -> valores [2, 4, 6, 7, 10, 8, ...]
      sequenciaControlada = [1, 3, 5, 6, 9, 7, 2, 4, 8, 10, 11, 12, 0, 1];
      const chaveIdemp = 'hilo-cashout-chave-001';

      const respIniciar = await fetch(`${urlBase}/api/jogos/hilo/iniciar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ valorApostado: 20, chaveIdempotencia: chaveIdemp }),
      });
      assert.equal(respIniciar.status, 201);
      const bodyIniciar = (await respIniciar.json()) as any;
      assert.equal(bodyIniciar.partida.status, 'EM_ANDAMENTO');
      assert.equal(bodyIniciar.partida.cartaAtual.rotulo, '2');
      assert.equal(bodyIniciar.partida.cartas, null);
      assert.equal(bodyIniciar.partida.sementeVerificacao, null);
      assert.equal(bodyIniciar.saldo.saldoDisponivel, 480);

      // Idempotência ao repetir iniciar
      const respIdemp = await fetch(`${urlBase}/api/jogos/hilo/iniciar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ valorApostado: 20, chaveIdempotencia: chaveIdemp }),
      });
      assert.equal(respIdemp.status, 200);
      assert.equal(((await respIdemp.json()) as any).idempotente, true);

      // Tentativa de iniciar outra partida simultânea -> 409
      const respConcorrente = await fetch(`${urlBase}/api/jogos/hilo/iniciar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ valorApostado: 10, chaveIdempotencia: 'hilo-outra-001' }),
      });
      assert.equal(respConcorrente.status, 409);

      // GET /ativa retorna partida atual
      const respAtiva = await fetch(`${urlBase}/api/jogos/hilo/ativa`, {
        headers: { Authorization: `Bearer ${tokenJogador}` },
      });
      assert.equal(respAtiva.status, 200);
      assert.equal(((await respAtiva.json()) as any).partida.id, bodyIniciar.partida.id);

      // Sacar com 0 acertos -> 400 SEM_ACERTOS_PARA_SAQUE
      const respSacarZero = await fetch(`${urlBase}/api/jogos/hilo/sacar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({}),
      });
      assert.equal(respSacarZero.status, 400);
      assert.equal(((await respSacarZero.json()) as any).codigo, 'SEM_ACERTOS_PARA_SAQUE');

      // Usar os 3 pulos permitidos (cartas 2 -> 4 -> 6 -> 7)
      for (let i = 1; i <= 3; i += 1) {
        const respPulo = await fetch(`${urlBase}/api/jogos/hilo/pular`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenJogador}`,
          },
          body: JSON.stringify({}),
        });
        assert.equal(respPulo.status, 200);
        const bodyPulo = (await respPulo.json()) as any;
        assert.equal(bodyPulo.partida.pulosUsados, i);
        assert.equal(bodyPulo.partida.pulosRestantes, 3 - i);
        assert.equal(bodyPulo.partida.acertos, 0);
      }
      // 4º pulo deve falhar com 400 LIMITE_PULOS_ATINGIDO
      const respPulo4 = await fetch(`${urlBase}/api/jogos/hilo/pular`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({}),
      });
      assert.equal(respPulo4.status, 400);
      assert.equal(((await respPulo4.json()) as any).codigo, 'LIMITE_PULOS_ATINGIDO');

      // Carta atual agora é índice 3 (código 6 -> valor 7). Próxima é índice 4 (código 9 -> valor 10). Palpite MAIOR -> acerto!
      const respAcerto1 = await fetch(`${urlBase}/api/jogos/hilo/palpite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ palpite: 'MAIOR' }),
      });
      assert.equal(respAcerto1.status, 200);
      const bodyAcerto1 = (await respAcerto1.json()) as any;
      assert.equal(bodyAcerto1.partida.acertos, 1);
      assert.equal(bodyAcerto1.partida.cartaAtual.rotulo, '10');
      assert.equal(bodyAcerto1.partida.podeSacar, true);

      // Carta atual valor 10 -> próxima índice 5 (código 7 -> valor 8). Palpite MENOR -> 2º acerto!
      const respAcerto2 = await fetch(`${urlBase}/api/jogos/hilo/palpite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ palpite: 'MENOR' }),
      });
      assert.equal(respAcerto2.status, 200);
      const bodyAcerto2 = (await respAcerto2.json()) as any;
      assert.equal(bodyAcerto2.partida.acertos, 2);

      // Cashout
      const respSacar = await fetch(`${urlBase}/api/jogos/hilo/sacar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({}),
      });
      assert.equal(respSacar.status, 200);
      const bodySacar = (await respSacar.json()) as any;
      assert.equal(bodySacar.partida.status, 'CASHOUT');
      assert.ok(Array.isArray(bodySacar.partida.cartas));
      assert.equal(bodySacar.partida.cartas.length, TOTAL_CARTAS_SEQUENCIA_HILO);
      assert.ok(typeof bodySacar.partida.sementeVerificacao === 'string');

      // Verifica compromisso SHA-256 revelado
      const codigosRevelados = bodySacar.partida.cartas.map((c: any) => c.codigo);
      const hashConferido = createHash('sha256')
        .update(
          JSON.stringify({
            cartas: codigosRevelados,
            sementeVerificacao: bodySacar.partida.sementeVerificacao,
          }),
        )
        .digest('hex');
      assert.equal(hashConferido, bodySacar.partida.hashPartida);

      const multEsperado = calcularMultiplicadorHiLo((7 / 13) * (10 / 13), 2, 90);
      assert.equal(bodySacar.partida.multiplicadorAtual, multEsperado);
      assert.equal(bodySacar.rodada.tipoJogo, 'HILO_MICO');
      assert.equal(
        bodySacar.saldo.saldoDisponivel,
        Number((480 + bodySacar.partida.valorPremioAtual).toFixed(2)),
      );
    });

    it('deve encerrar em DERROTA_PALPITE ao errar, premiar VITORIA_COMPLETA nos 10 acertos e aplicar RTP dinâmico do admin', async () => {
      // 1) Derrota: carta inicial 10 (código 9), próxima A (código 0) -> palpite MAIOR erra
      sequenciaControlada = [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
      const saldoAntesDerrotaResp = await fetch(`${urlBase}/api/carteira/saldo`, {
        headers: { Authorization: `Bearer ${tokenJogador}` },
      });
      const saldoAntesDerrota = ((await saldoAntesDerrotaResp.json()) as any).saldoDisponivel;

      await fetch(`${urlBase}/api/jogos/hilo/iniciar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ valorApostado: 10, chaveIdempotencia: 'hilo-derrota-001' }),
      });

      const respDerrota = await fetch(`${urlBase}/api/jogos/hilo/palpite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ palpite: 'MAIOR' }),
      });
      assert.equal(respDerrota.status, 200);
      const bodyDerrota = (await respDerrota.json()) as any;
      assert.equal(bodyDerrota.partida.status, 'DERROTA_PALPITE');
      assert.equal(bodyDerrota.partida.valorPremioAtual, 0);
      assert.equal(bodyDerrota.rodada.lucroLiquido, -10);
      assert.equal(bodyDerrota.saldo.saldoDisponivel, Number((saldoAntesDerrota - 10).toFixed(2)));

      // 2) Admin altera RTP dinâmico para 95%
      const respAdmin = await fetch(`${urlBase}/api/administracao/configuracoes-jogos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipoJogo: 'HILO_MICO',
          nomeExibicao: 'Hi-Lo VIP 95%',
          descricaoRegras: 'Modo promocional 95% RTP.',
          rtpTeoricoPercentual: 95,
          margemCasaPercentual: 5,
          apostaMinima: 2,
          apostaMaxima: 250,
          parametrosJson: {},
        }),
      });
      assert.equal(respAdmin.status, 201);

      const respRegrasAdmin = await fetch(`${urlBase}/api/jogos/hilo/regras`);
      const regrasAtualizadas = (await respRegrasAdmin.json()) as any;
      assert.equal(regrasAtualizadas.rtpTeoricoPercentual, 95);
      assert.equal(regrasAtualizadas.limitesAposta.minima, 2);

      // 3) Vitória completa automática após 10 acertos seguidos com sequência crescente [2,3,4,5,6,7,8,9,10,J,Q,K...]
      sequenciaControlada = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 1];
      await fetch(`${urlBase}/api/jogos/hilo/iniciar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ valorApostado: 5, chaveIdempotencia: 'hilo-vitoria-max-001' }),
      });

      let ultimoCorpo: any = null;
      for (let passo = 1; passo <= 10; passo += 1) {
        const respPasso = await fetch(`${urlBase}/api/jogos/hilo/palpite`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenJogador}`,
          },
          body: JSON.stringify({ palpite: 'MAIOR' }),
        });
        assert.equal(respPasso.status, 200);
        ultimoCorpo = await respPasso.json();
      }
      assert.equal(ultimoCorpo.partida.status, 'VITORIA_COMPLETA');
      assert.equal(ultimoCorpo.partida.acertos, 10);
      assert.equal(ultimoCorpo.partida.rtpTeoricoPercentual, 95);
      assert.ok(ultimoCorpo.rodada.valorPremio > 5);

      // 4) Histórico paginado lista as 3 rodadas finalizadas
      const respHistorico = await fetch(`${urlBase}/api/jogos/hilo/historico?pagina=1&limite=10`, {
        headers: { Authorization: `Bearer ${tokenJogador}` },
      });
      assert.equal(respHistorico.status, 200);
      const hist = (await respHistorico.json()) as any;
      assert.equal(hist.total, 3);
      assert.equal(hist.itens.length, 3);
    });
  });
});
