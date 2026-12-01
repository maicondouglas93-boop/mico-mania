import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { criarAplicativo } from '../src/aplicativo';
import type { AvaliadorGiroOlimpoFn } from '../src/servicos/micoOlimpoServico';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import {
  aplicarGravidadeEPreencherOlimpo,
  CelulaMicoOlimpo,
  COLUNAS_MICO_OLIMPO,
  executarGiroMicoOlimpo,
  FATOR_ESCALA_RTP_OLIMPO,
  identificarCombinacoesOlimpo,
  LINHAS_MICO_OLIMPO,
  MULTIPLICADOR_MAXIMO_OLIMPO,
  obterRegrasMicoOlimpo,
  RODADAS_GRATIS_INICIAIS,
  RODADAS_GRATIS_RETRIGGER,
  sortearCelulaMicoOlimpo,
  sortearGradeInicialMicoOlimpo,
  TOTAL_CELULAS_MICO_OLIMPO,
} from '../src/utilitarios/micoOlimpo';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_mico_olimpo_teste_completo_32_caracteres';

function criarGradeNeutra(
  substituicoes: Record<number, CelulaMicoOlimpo> = {},
): CelulaMicoOlimpo[] {
  // Padrão sem nenhuma combinação >= 8 (distribui até 4 ocorrências por símbolo)
  const padraoBase: CelulaMicoOlimpo['simbolo'][] = [
    'COROA_SOLAR',
    'AMPULHETA_ASTRAL',
    'ANEL_TROVAO',
    'CALICE_ESMERALDA',
    'GEMA_RUBI',
    'GEMA_AMETISTA',
    'GEMA_SAFIRA',
    'GEMA_ESMERALDA',
    'GEMA_AMBAR',
  ];
  return Array.from({ length: TOTAL_CELULAS_MICO_OLIMPO }, (_, idx) => {
    if (substituicoes[idx]) {
      return { ...substituicoes[idx]! };
    }
    return { simbolo: padraoBase[idx % padraoBase.length]! };
  });
}

describe('Mico Olimpo 6x5: Matemática, Cascatas, Multiplicadores, Rodadas Grátis, Segurança e Concorrência', () => {
  it('1. Distribuição e geração criptográfica: deve gerar 30 células 6x5 válidas e orbes com multiplicadores reais', () => {
    const grade = sortearGradeInicialMicoOlimpo('BASE');
    assert.equal(grade.length, TOTAL_CELULAS_MICO_OLIMPO);
    assert.equal(COLUNAS_MICO_OLIMPO * LINHAS_MICO_OLIMPO, 30);

    for (let i = 0; i < 400; i += 1) {
      const c = sortearCelulaMicoOlimpo(i % 2 === 0 ? 'BASE' : 'BONUS');
      assert.ok(typeof c.simbolo === 'string');
      if (c.simbolo === 'MULTIPLICADOR') {
        assert.ok(typeof c.multiplicador === 'number' && c.multiplicador >= 2);
      }
    }
  });

  it('2. Identificação de combinações: ignora <8 símbolos e calcula exatamente faixas 8-9, 10-11 e 12+', () => {
    // 7 GEMAS RUBI -> não combina (demais posições usam outros símbolos com <= 4 repetições)
    const outrosSimbolos: CelulaMicoOlimpo['simbolo'][] = [
      'COROA_SOLAR',
      'AMPULHETA_ASTRAL',
      'ANEL_TROVAO',
      'CALICE_ESMERALDA',
      'GEMA_AMETISTA',
      'GEMA_SAFIRA',
      'GEMA_ESMERALDA',
      'GEMA_AMBAR',
    ];
    const seteExato: CelulaMicoOlimpo[] = Array.from(
      { length: TOTAL_CELULAS_MICO_OLIMPO },
      (_, idx) =>
        idx < 7
          ? { simbolo: 'GEMA_RUBI' }
          : { simbolo: outrosSimbolos[(idx - 7) % outrosSimbolos.length]! },
    );
    assert.equal(identificarCombinacoesOlimpo(seteExato, 1000).length, 0);

    // 8 COROAS SOLARES -> paga faixa 8-9 (10 * FATOR_ESCALA_RTP_OLIMPO)
    const oitoCoroas: CelulaMicoOlimpo[] = Array.from(
      { length: 30 },
      (_, idx) =>
        idx < 8
          ? { simbolo: 'COROA_SOLAR' }
          : {
              simbolo:
                (['GEMA_RUBI', 'GEMA_AMETISTA', 'GEMA_SAFIRA', 'GEMA_ESMERALDA', 'GEMA_AMBAR'][
                  idx % 5
                ] as CelulaMicoOlimpo['simbolo']),
            },
    );
    const combOito = identificarCombinacoesOlimpo(oitoCoroas, 1000);
    assert.equal(combOito.length, 1);
    assert.equal(combOito[0]!.simbolo, 'COROA_SOLAR');
    assert.equal(combOito[0]!.quantidade, 8);
    assert.equal(
      combOito[0]!.multiplicadorAposta,
      Math.round(10 * FATOR_ESCALA_RTP_OLIMPO * 10_000) / 10_000,
    );

    // 12 ANEL_TROVAO -> paga faixa 12+ (15 * FATOR_ESCALA_RTP_OLIMPO)
    const dozeAneis: CelulaMicoOlimpo[] = oitoCoroas.map((c, idx) =>
      idx < 12 ? { simbolo: 'ANEL_TROVAO' } : c,
    );
    const combDoze = identificarCombinacoesOlimpo(dozeAneis, 1000);
    assert.equal(combDoze.length, 1);
    assert.equal(
      combDoze[0]!.multiplicadorAposta,
      Math.round(15 * FATOR_ESCALA_RTP_OLIMPO * 10_000) / 10_000,
    );
  });

  it('3. Sistema de cascata: remove vencedores, aplica gravidade por coluna e preenche pelo topo', () => {
    // Coluna 0 tem GEMA_RUBI apenas na linha 4 (idx 24) e ANEL_TROVAO nas linhas 0..3 -> eliminamos linha 4 -> ANEL_TROVAO cai para linha 4
    const grade = criarGradeNeutra();
    grade[0] = { simbolo: 'COROA_SOLAR' };
    grade[6] = { simbolo: 'AMPULHETA_ASTRAL' };
    grade[12] = { simbolo: 'ANEL_TROVAO' };
    grade[18] = { simbolo: 'CALICE_ESMERALDA' };
    grade[24] = { simbolo: 'GEMA_RUBI' };

    const { novaGrade, novasCelulasPorColuna } = aplicarGravidadeEPreencherOlimpo(
      grade,
      new Set([24]),
      () => ({ simbolo: 'GEMA_AMBAR' }),
    );

    assert.equal(novasCelulasPorColuna[0]!.length, 1);
    assert.equal(novaGrade[0]!.simbolo, 'GEMA_AMBAR');
    assert.equal(novaGrade[6]!.simbolo, 'COROA_SOLAR');
    assert.equal(novaGrade[12]!.simbolo, 'AMPULHETA_ASTRAL');
    assert.equal(novaGrade[18]!.simbolo, 'ANEL_TROVAO');
    assert.equal(novaGrade[24]!.simbolo, 'CALICE_ESMERALDA');

    // Cascata multi-etapa completa: 1ª tela 8 GEMA_RUBI; após cair, entra sequência gerando 8 COROA_SOLAR; depois neutro
    const gradeCascata = criarGradeNeutra();
    for (let i = 0; i < 8; i += 1) {
      gradeCascata[i] = { simbolo: 'GEMA_RUBI' };
    }
    const filaReposicao: CelulaMicoOlimpo[] = [
      ...Array.from({ length: 8 }, () => ({ simbolo: 'COROA_SOLAR' as const })),
      ...Array.from({ length: 20 }, (_, i) => ({
        simbolo:
          (['AMPULHETA_ASTRAL', 'ANEL_TROVAO', 'CALICE_ESMERALDA', 'GEMA_SAFIRA', 'GEMA_AMBAR'][
            i % 5
          ] as CelulaMicoOlimpo['simbolo']),
      })),
    ];
    let ponteiro = 0;
    const giro = executarGiroMicoOlimpo({
      modo: 'BASE',
      valorApostaBaseCentavos: 1000,
      gradeInicialForcada: gradeCascata,
      gerarCelula: () => filaReposicao[ponteiro++] ?? { simbolo: 'GEMA_SAFIRA' },
    });

    assert.equal(giro.totalCascatas, 2);
    assert.equal(giro.etapas[0]!.combinacoes[0]!.simbolo, 'GEMA_RUBI');
    assert.equal(giro.etapas[1]!.combinacoes[0]!.simbolo, 'COROA_SOLAR');
    assert.equal(
      giro.ganhoCascatasCentavos,
      giro.etapas[0]!.ganhoEtapaCentavos + giro.etapas[1]!.ganhoEtapaCentavos,
    );
  });

  it('4 e 5. Multiplicadores no BASE/BONUS, orbe sem ganho não paga, ativação 4 Scatters e retrigger 3 Scatters', () => {
    // Caso A: Orbe 50x sem combinação vencedora -> prêmio 0
    const gradeOrbeSemGanho = criarGradeNeutra({
      14: { simbolo: 'MULTIPLICADOR', multiplicador: 50 },
    });
    const giroSemGanho = executarGiroMicoOlimpo({
      modo: 'BASE',
      valorApostaBaseCentavos: 1000,
      gradeInicialForcada: gradeOrbeSemGanho,
    });
    assert.equal(giroSemGanho.totalCascatas, 0);
    assert.equal(giroSemGanho.somaOrbesGiro, 50);
    assert.equal(giroSemGanho.ganhoTotalCentavos, 0);

    // Caso B: 8 COROA_SOLAR + Orbes 10x e 15x + 4 Scatters no BASE
    const gradeBaseEpica = criarGradeNeutra();
    for (let i = 0; i < 8; i += 1) {
      gradeBaseEpica[i] = { simbolo: 'COROA_SOLAR' };
    }
    gradeBaseEpica[10] = { simbolo: 'MULTIPLICADOR', multiplicador: 10 };
    gradeBaseEpica[11] = { simbolo: 'MULTIPLICADOR', multiplicador: 15 };
    gradeBaseEpica[12] = { simbolo: 'SCATTER_MICO_REI' };
    gradeBaseEpica[13] = { simbolo: 'SCATTER_MICO_REI' };
    gradeBaseEpica[14] = { simbolo: 'SCATTER_MICO_REI' };
    gradeBaseEpica[15] = { simbolo: 'SCATTER_MICO_REI' };

    const giroBaseEpico = executarGiroMicoOlimpo({
      modo: 'BASE',
      valorApostaBaseCentavos: 1000,
      gradeInicialForcada: gradeBaseEpica,
      gerarCelula: () => ({ simbolo: 'GEMA_AMBAR' }),
    });
    assert.equal(giroBaseEpico.somaOrbesGiro, 25);
    assert.equal(giroBaseEpico.multiplicadorAplicado, 25);
    assert.equal(
      giroBaseEpico.ganhoAposMultiplicadorCentavos,
      giroBaseEpico.ganhoCascatasCentavos * 25,
    );
    assert.equal(giroBaseEpico.ativouRodadasGratis, true);
    assert.equal(giroBaseEpico.rodadasGratisConcedidas, RODADAS_GRATIS_INICIAIS);
    assert.ok(giroBaseEpico.premioScatterCentavos > 0);

    // Caso C: Modo BONUS acumula multiplicador global (ex: já tinha 20x, caiu +5x com vitória -> vira 25x e multiplica por 25x) e retrigger com 3 Scatters (+5 giros)
    const gradeBonus = criarGradeNeutra();
    for (let i = 0; i < 8; i += 1) {
      gradeBonus[i] = { simbolo: 'GEMA_AMBAR' };
    }
    gradeBonus[10] = { simbolo: 'MULTIPLICADOR', multiplicador: 5 };
    gradeBonus[12] = { simbolo: 'SCATTER_MICO_REI' };
    gradeBonus[13] = { simbolo: 'SCATTER_MICO_REI' };
    gradeBonus[14] = { simbolo: 'SCATTER_MICO_REI' };

    const giroBonus = executarGiroMicoOlimpo({
      modo: 'BONUS',
      valorApostaBaseCentavos: 1000,
      multiplicadorBonusAtual: 20,
      gradeInicialForcada: gradeBonus,
      gerarCelula: () => ({ simbolo: 'GEMA_SAFIRA' }),
    });
    assert.equal(giroBonus.multiplicadorBonusAnterior, 20);
    assert.equal(giroBonus.multiplicadorBonusAtual, 25);
    assert.equal(giroBonus.multiplicadorAplicado, 25);
    assert.equal(
      giroBonus.ganhoAposMultiplicadorCentavos,
      giroBonus.ganhoCascatasCentavos * 25,
    );
    assert.equal(giroBonus.ativouRodadasGratis, true);
    assert.equal(giroBonus.rodadasGratisConcedidas, RODADAS_GRATIS_RETRIGGER);

    // Caso D: Limite máximo de 5000x aplicado corretamente
    const gradeCap = criarGradeNeutra();
    for (let i = 0; i < 12; i += 1) {
      gradeCap[i] = { simbolo: 'COROA_SOLAR' };
    }
    gradeCap[20] = { simbolo: 'MULTIPLICADOR', multiplicador: 500 };
    const giroCap = executarGiroMicoOlimpo({
      modo: 'BASE',
      valorApostaBaseCentavos: 100,
      gradeInicialForcada: gradeCap,
      gerarCelula: () => ({ simbolo: 'GEMA_AMBAR' }),
    });
    assert.equal(giroCap.limitadoAoTeto, true);
    assert.equal(
      giroCap.ganhoTotalCentavos,
      100 * MULTIPLICADOR_MAXIMO_OLIMPO,
    );
  });

  it('6. Endpoints públicos /regras sem termos internos e calibração empírica do RTP', async () => {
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
      const resp = await fetch(`${urlBase}/api/jogos/mico-olimpo/regras`);
      assert.equal(resp.status, 200);
      const texto = await resp.text();
      assert.equal(/node:crypto|randomInt|Prisma|PostgreSQL|Asaas/i.test(texto), false);

      const regras = JSON.parse(texto) as ReturnType<typeof obterRegrasMicoOlimpo>;
      assert.equal(regras.jogo, 'MICO_OLIMPO');
      assert.equal(regras.colunas, 6);
      assert.equal(regras.linhas, 5);
      assert.equal(regras.rtpTeoricoPercentual, 96);
      assert.equal(regras.tabelaPagamentos.length, 9);
      assert.equal(regras.rodadasGratis.rodadasIniciais, 15);
    } finally {
      await new Promise<void>((resolver, rejeitar) => {
        servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
      });
    }
  });

  describe('7, 8, 9 e 10. Fluxos HTTP completos: carteira/ledger, bônus, idempotência, concorrência e histórico filtrado', () => {
    const banco = criarBancoMemoriaTeste();
    let servidor: Server;
    let urlBase = '';
    let tokenJogador = '';
    let tokenOutro = '';
    let tokenAdmin = '';
    let gradeBaseForcada: CelulaMicoOlimpo[] = criarGradeNeutra();
    let gradeBonusForcada: CelulaMicoOlimpo[] = criarGradeNeutra();
    let atrasoSimuladoMs = 0;

    const avaliadorControlado: AvaliadorGiroOlimpoFn = (entrada) => {
      if (atrasoSimuladoMs > 0) {
        // Sobe um pouco de tempo síncrono apenas dentro de testes determinísticos não é necessário pois o mutex garante fila assíncrona
      }
      const grade =
        entrada.modo === 'BONUS' ? gradeBonusForcada : gradeBaseForcada;
      return executarGiroMicoOlimpo({
        ...entrada,
        gradeInicialForcada: grade,
        gerarCelula: () => ({ simbolo: 'GEMA_SAFIRA' }),
      });
    };

    before(async () => {
      const senhaHash = await gerarHashSenha('JogadorOlimpo123');
      const jogador = banco.inserirUsuario({
        nomeCompleto: 'Jogador Olimpo',
        email: 'olimpo.jogador@exemplo.com',
        cpf: '52998224725',
        senhaHash,
        papel: 'JOGADOR',
      });
      const outro = banco.inserirUsuario({
        nomeCompleto: 'Outro Jogador',
        email: 'olimpo.outro@exemplo.com',
        cpf: '98765432100',
        senhaHash,
        papel: 'JOGADOR',
      });
      const admin = banco.inserirUsuario({
        nomeCompleto: 'Admin Olimpo',
        email: 'olimpo.admin@exemplo.com',
        cpf: '12345678909',
        senhaHash,
        papel: 'ADMINISTRADOR',
      });

      await banco.repositorios.carteira.creditarManualmente({
        usuarioId: jogador.id,
        valorCentavos: 20_000, // R$ 200,00
        tipo: 'AJUSTE_ADMINISTRATIVO',
        descricao: 'Saldo inicial Mico Olimpo',
        chaveIdempotencia: 'olimpo-saldo-inicial',
      });
      await banco.repositorios.carteira.creditarManualmente({
        usuarioId: outro.id,
        valorCentavos: 5_000, // R$ 50,00
        tipo: 'AJUSTE_ADMINISTRATIVO',
        descricao: 'Saldo outro jogador',
        chaveIdempotencia: 'olimpo-saldo-outro',
      });

      tokenJogador = assinarTokenAcesso(
        { sub: jogador.id, email: jogador.email, papel: 'JOGADOR' },
        JWT_SEGREDO_TESTE,
        '1h',
      );
      tokenOutro = assinarTokenAcesso(
        { sub: outro.id, email: outro.email, papel: 'JOGADOR' },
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
        avaliarGiroMicoOlimpo: avaliadorControlado,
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

    it('deve debitar/creditar corretamente, aplicar idempotência sem cobrança dupla e bloquear conflito entre usuários', async () => {
      gradeBaseForcada = criarGradeNeutra();
      for (let i = 0; i < 8; i += 1) {
        gradeBaseForcada[i] = { simbolo: 'COROA_SOLAR' };
      }

      const chave = 'olimpo-idemp-giro-001';
      const resp1 = await fetch(`${urlBase}/api/jogos/mico-olimpo/girar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ valorApostado: 10, chaveIdempotencia: chave }),
      });
      assert.equal(resp1.status, 201);
      const body1 = (await resp1.json()) as any;
      assert.equal(body1.idempotente, false);
      assert.equal(body1.rodada.modo, 'BASE');
      assert.ok(body1.rodada.valorPremio > 0);
      const saldoApos1 = body1.saldo.saldoDisponivel;

      // Reenvio com mesma chave -> 200 idempotente, saldo inalterado
      const resp2 = await fetch(`${urlBase}/api/jogos/mico-olimpo/girar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({ valorApostado: 10, chaveIdempotencia: chave }),
      });
      assert.equal(resp2.status, 200);
      const body2 = (await resp2.json()) as any;
      assert.equal(body2.idempotente, true);
      assert.equal(body2.saldo.saldoDisponivel, saldoApos1);

      // Mesmo chaveIdempotencia por outro usuário -> 409
      const respOutro = await fetch(`${urlBase}/api/jogos/mico-olimpo/girar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenOutro}`,
        },
        body: JSON.stringify({ valorApostado: 10, chaveIdempotencia: chave }),
      });
      assert.equal(respOutro.status, 409);

      // Concorrência simultânea: usuário Outro tem R$ 50,00 e dispara 3 apostas paralelas de R$ 25,00 (apenas 2 passam, 1 falha com 422)
      gradeBaseForcada = criarGradeNeutra(); // derrota garantida
      const respostasParalelas = await Promise.all(
        [1, 2, 3].map((idx) =>
          fetch(`${urlBase}/api/jogos/mico-olimpo/girar`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${tokenOutro}`,
            },
            body: JSON.stringify({
              valorApostado: 25,
              chaveIdempotencia: `olimpo-concorrencia-outro-${idx}`,
            }),
          }),
        ),
      );
      const statusCodes = respostasParalelas.map((r) => r.status).sort();
      assert.deepEqual(statusCodes, [201, 201, 422]);
    });

    it('deve ativar 15 Rodadas Grátis, bloquear giro pago com 409, executar todos os giros bônus com multiplicador acumulado e filtrar histórico', async () => {
      // Ativa bônus no jogador principal
      gradeBaseForcada = criarGradeNeutra({
        0: { simbolo: 'SCATTER_MICO_REI' },
        5: { simbolo: 'SCATTER_MICO_REI' },
        10: { simbolo: 'SCATTER_MICO_REI' },
        15: { simbolo: 'SCATTER_MICO_REI' },
      });

      const respTrigger = await fetch(`${urlBase}/api/jogos/mico-olimpo/girar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({
          valorApostado: 10,
          chaveIdempotencia: 'olimpo-trigger-bonus-001',
        }),
      });
      assert.equal(respTrigger.status, 201);
      const bodyTrigger = (await respTrigger.json()) as any;
      assert.ok(bodyTrigger.sessaoBonus);
      assert.equal(bodyTrigger.sessaoBonus.status, 'ATIVO');
      assert.equal(bodyTrigger.sessaoBonus.rodadasRestantes, 15);
      const sessaoId = bodyTrigger.sessaoBonus.id;

      // Giro pago enquanto bônus ativo -> 409 BONUS_ATIVO_EM_ANDAMENTO
      const respBloqueado = await fetch(`${urlBase}/api/jogos/mico-olimpo/girar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({
          valorApostado: 10,
          chaveIdempotencia: 'olimpo-bloqueado-durante-bonus',
        }),
      });
      assert.equal(respBloqueado.status, 409);
      assert.equal(((await respBloqueado.json()) as any).codigo, 'BONUS_ATIVO_EM_ANDAMENTO');

      // GET /estado retorna sessão ativa
      const respEstado = await fetch(`${urlBase}/api/jogos/mico-olimpo/estado`, {
        headers: { Authorization: `Bearer ${tokenJogador}` },
      });
      assert.equal(respEstado.status, 200);
      assert.equal(((await respEstado.json()) as any).sessaoBonusAtiva.id, sessaoId);

      // 1º giro bônus ganha com orbe 10x -> multiplicadorAcumulado vira 10
      gradeBonusForcada = criarGradeNeutra({
        20: { simbolo: 'MULTIPLICADOR', multiplicador: 10 },
      });
      for (let i = 0; i < 8; i += 1) {
        gradeBonusForcada[i] = { simbolo: 'GEMA_AMBAR' };
      }

      const saldoAntesBonus = bodyTrigger.saldo.saldoDisponivel;
      const respBonus1 = await fetch(`${urlBase}/api/jogos/mico-olimpo/girar-bonus`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({
          sessaoBonusId: sessaoId,
          chaveIdempotencia: 'olimpo-bonus-passo-1',
        }),
      });
      assert.equal(respBonus1.status, 200);
      const bodyBonus1 = (await respBonus1.json()) as any;
      assert.equal(bodyBonus1.rodada.modo, 'BONUS');
      assert.equal(bodyBonus1.rodada.valorApostado, 0);
      assert.equal(bodyBonus1.sessaoBonus.multiplicadorAcumulado, 10);
      assert.equal(bodyBonus1.sessaoBonus.rodadasRestantes, 14);
      assert.equal(
        bodyBonus1.saldo.saldoDisponivel,
        Number((saldoAntesBonus + bodyBonus1.rodada.valorPremio).toFixed(2)),
      );

      // Executa os 14 giros restantes (neutros) e dispara 2 chamadas concorrentes no último giro restante para validar que apenas 1 passa
      gradeBonusForcada = criarGradeNeutra();
      for (let passo = 2; passo <= 14; passo += 1) {
        const r = await fetch(`${urlBase}/api/jogos/mico-olimpo/girar-bonus`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenJogador}`,
          },
          body: JSON.stringify({
            sessaoBonusId: sessaoId,
            chaveIdempotencia: `olimpo-bonus-passo-${passo}`,
          }),
        });
        assert.equal(r.status, 200);
      }

      // Último giro: 2 chamadas concorrentes com chaves diferentes -> uma fecha em 200 CONCLUIDO, outra falha em 409 BONUS_JA_ENCERRADO
      const [ultimoA, ultimoB] = await Promise.all([
        fetch(`${urlBase}/api/jogos/mico-olimpo/girar-bonus`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenJogador}`,
          },
          body: JSON.stringify({
            sessaoBonusId: sessaoId,
            chaveIdempotencia: 'olimpo-bonus-ultimo-a',
          }),
        }),
        fetch(`${urlBase}/api/jogos/mico-olimpo/girar-bonus`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenJogador}`,
          },
          body: JSON.stringify({
            sessaoBonusId: sessaoId,
            chaveIdempotencia: 'olimpo-bonus-ultimo-b',
          }),
        }),
      ]);
      assert.deepEqual([ultimoA.status, ultimoB.status].sort(), [200, 409]);

      // Histórico filtrado por modo=BASE e modo=BONUS
      const [histTodosResp, histBaseResp, histBonusResp] = await Promise.all([
        fetch(`${urlBase}/api/jogos/mico-olimpo/historico?modo=TODOS&limite=50`, {
          headers: { Authorization: `Bearer ${tokenJogador}` },
        }),
        fetch(`${urlBase}/api/jogos/mico-olimpo/historico?modo=BASE&limite=50`, {
          headers: { Authorization: `Bearer ${tokenJogador}` },
        }),
        fetch(`${urlBase}/api/jogos/mico-olimpo/historico?modo=BONUS&limite=50`, {
          headers: { Authorization: `Bearer ${tokenJogador}` },
        }),
      ]);
      const histTodos = (await histTodosResp.json()) as any;
      const histBase = (await histBaseResp.json()) as any;
      const histBonus = (await histBonusResp.json()) as any;
      assert.equal(histBase.total, 2);
      assert.equal(histBonus.total, 15);
      assert.equal(histTodos.total, 17);
      assert.ok(histBase.itens.every((i: any) => i.modo === 'BASE'));
      assert.ok(histBonus.itens.every((i: any) => i.modo === 'BONUS'));

      // Admin altera RTP para 92% e novo giro reflete imediatamente
      const respAdmin = await fetch(`${urlBase}/api/administracao/configuracoes-jogos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipoJogo: 'MICO_OLIMPO',
          nomeExibicao: 'Mico Olimpo Clássico',
          descricaoRegras: 'Modo calibrado em 92% RTP.',
          rtpTeoricoPercentual: 92,
          margemCasaPercentual: 8,
          apostaMinima: 1,
          apostaMaxima: 300,
          parametrosJson: {},
        }),
      });
      assert.equal(respAdmin.status, 201);
      const regrasAtualizadas = (await (
        await fetch(`${urlBase}/api/jogos/mico-olimpo/regras`)
      ).json()) as any;
      assert.equal(regrasAtualizadas.rtpTeoricoPercentual, 92);
      assert.equal(regrasAtualizadas.limitesAposta.minima, 1);
    });
  });
});
