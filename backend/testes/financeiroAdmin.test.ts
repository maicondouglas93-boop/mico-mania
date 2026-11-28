import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { ResumoFinanceiroCompleto } from '../src/modelos/financeiroModelo';
import { ClienteMercadoPago } from '../src/servicos/mercadoPagoCliente';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_financeiro_admin_minimo_32_char';

describe('Módulo Financeiro Admin (Lucros, Entradas, Saídas e Livro Caixa)', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let tokenAdmin = '';
  let jogadorId = '';
  let lancamentoCriadoId = '';

  const clienteMpMock: ClienteMercadoPago = {
    async criarCobrancaPix(dados) {
      return {
        pagamentoId: 'mp-fin-001',
        clienteId: 'mp-cli-001',
        pixCopiaECola: `pix-${dados.valor}`,
        qrCodeBase64: 'base64-qr',
        ticketUrl: null,
        expiraEm: null,
      };
    },
    async consultarStatusPagamento() {
      return {
        status: 'approved',
        statusDetail: 'accredited',
        valor: 100,
      };
    },
  };

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Carlos Apostador',
      email: 'carlos.fin@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 0,
    });
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Marina Diretora Financeira',
      email: 'marina.admin@exemplo.com',
      cpf: '12345678909',
      senhaHash,
      papel: 'ADMINISTRADOR',
    });

    jogadorId = jogador.id;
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
      provedorDeposito: 'mercadopago',
      clienteMercadoPago: clienteMpMock,
      sortearNumeroRoleta: () => 2, // PRETO -> jogador perde apostando em VERMELHO
    });

    servidor = await new Promise<Server>((resolver) => {
      const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    const endereco = servidor.address() as AddressInfo;
    urlBase = `http://127.0.0.1:${endereco.port}`;

    // 1) Depósito Pix confirmado de R$ 100,00
    const respDep = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valor: 100 }),
    });
    assert.equal(respDep.status, 201);
    const depBody = (await respDep.json()) as { deposito: { id: string } };
    const respVerifDep = await fetch(
      `${urlBase}/api/carteira/depositos/${depBody.deposito.id}/verificar`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenJogador}` },
      },
    );
    assert.equal(respVerifDep.status, 200);

    // 2) Bônus manual de R$ 10,00 (saldo -> R$ 110,00)
    await fetch(`${urlBase}/api/administracao/creditos-manuais`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({
        usuarioId: jogadorId,
        valor: 10,
        tipo: 'BONUS_CREDITO',
        descricao: 'Bônus promocional',
      }),
    });

    // 3) Aposta de R$ 30,00 em VERMELHO perdida (saldo -> R$ 80,00, GGR = R$ 30,00)
    await fetch(`${urlBase}/api/jogos/roleta-europeia/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ tipoAposta: 'VERMELHO', valorApostado: 30 }),
    });

    // 4) Saque pago de R$ 40,00 + Saque pendente de R$ 30,00 (saldo disp = R$ 10,00, bloq = R$ 30,00)
    const respSaque1 = await fetch(`${urlBase}/api/carteira/saques`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 40,
        tipoChavePix: 'CPF',
        chavePix: '52998224725',
        nomeTitular: 'Carlos Apostador',
      }),
    });
    const saque1 = ((await respSaque1.json()) as { solicitacao: { id: string } })
      .solicitacao;
    await fetch(`${urlBase}/api/administracao/saques/${saque1.id}/aprovar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ identificadorPix: 'PIX-FIN-1' }),
    });

    await fetch(`${urlBase}/api/carteira/saques`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 30,
        tipoChavePix: 'CPF',
        chavePix: '52998224725',
        nomeTitular: 'Carlos Apostador',
      }),
    });
  });

  after(async () => {
    await new Promise<void>((resolver, rejeitar) => {
      servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
    });
  });

  it('deve bloquear jogador comum nas rotas financeiras com 403', async () => {
    const resp = await fetch(`${urlBase}/api/administracao/financeiro/resumo`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    assert.equal(resp.status, 403);
  });

  it('deve validar incompatibilidade de categoria e periodo invalido', async () => {
    const hoje = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
    }).format(new Date());

    const respCat = await fetch(
      `${urlBase}/api/administracao/financeiro/lancamentos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipo: 'SAIDA',
          categoria: 'APORTE_CAIXA',
          valor: 50,
          descricao: 'Categoria errada',
          dataReferencia: hoje,
        }),
      },
    );
    assert.equal(respCat.status, 400);

    const respPeriodo = await fetch(
      `${urlBase}/api/administracao/financeiro/resumo?dataInicio=2026-12-31&dataFim=2026-01-01`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    assert.equal(respPeriodo.status, 400);
  });

  it('deve registrar lancamentos no livro caixa e consolidar lucros, entradas e saidas', async () => {
    const hoje = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
    }).format(new Date());

    // Aporte de R$ 200,00
    const r1 = await fetch(
      `${urlBase}/api/administracao/financeiro/lancamentos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipo: 'ENTRADA',
          categoria: 'APORTE_CAIXA',
          valor: 200,
          descricao: 'Aporte inicial de banca',
          dataReferencia: hoje,
        }),
      },
    );
    assert.equal(r1.status, 201);

    // Despesa operacional de R$ 15,00
    const r2 = await fetch(
      `${urlBase}/api/administracao/financeiro/lancamentos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipo: 'SAIDA',
          categoria: 'MARKETING',
          valor: 15,
          descricao: 'Campanha trafego pago',
          dataReferencia: hoje,
        }),
      },
    );
    assert.equal(r2.status, 201);
    const bodyDesp = (await r2.json()) as { lancamento: { id: string } };
    lancamentoCriadoId = bodyDesp.lancamento.id;

    // Retirada de lucro de R$ 25,00
    const r3 = await fetch(
      `${urlBase}/api/administracao/financeiro/lancamentos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipo: 'RETIRADA_LUCRO',
          categoria: 'RETIRADA_SOCIO',
          valor: 25,
          descricao: 'Retirada semanal socio',
          dataReferencia: hoje,
        }),
      },
    );
    assert.equal(r3.status, 201);

    const respResumo = await fetch(
      `${urlBase}/api/administracao/financeiro/resumo?dataInicio=${hoje}&dataFim=${hoje}`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    assert.equal(respResumo.status, 200);
    const resumo = (await respResumo.json()) as ResumoFinanceiroCompleto;

    // Entradas = 100 Pix + 200 aporte = 300
    assert.equal(resumo.entradas.depositosConfirmadosValor, 100);
    assert.equal(resumo.entradas.aportesManuaisValor, 200);
    assert.equal(resumo.entradas.totalEntradasCaixa, 300);

    // Saídas = 40 saque + 15 despesa + 25 retirada = 80
    assert.equal(resumo.saidas.saquesPagosValor, 40);
    assert.equal(resumo.saidas.saquesPendentesValor, 30);
    assert.equal(resumo.saidas.despesasOperacionaisValor, 15);
    assert.equal(resumo.saidas.retiradasLucroValor, 25);
    assert.equal(resumo.saidas.totalSaidasCaixa, 80);

    // Jogos: apostado 30, premios 0 -> GGR 30, bonus 10 -> NGR 20, lucro liquido 20 - 15 = 5
    assert.equal(resumo.jogos.totalApostado, 30);
    assert.equal(resumo.jogos.ggr, 30);
    assert.equal(resumo.jogos.bonusConcedidos, 10);
    assert.equal(resumo.jogos.ngr, 20);
    assert.equal(resumo.lucros.lucroLiquidoOperacional, 5);

    // Caixa periodo = 300 - 80 = 220; Passivo = 10 + 30 = 40; Caixa livre = 220 - 40 = 180
    assert.equal(resumo.lucros.saldoCaixaPeriodo, 220);
    assert.equal(resumo.lucros.passivoCarteirasTotal, 40);
    assert.equal(resumo.lucros.caixaLivreEstimado, 180);

    assert.equal(resumo.despesasPorCategoria[0]?.categoria, 'MARKETING');
    assert.equal(resumo.despesasPorCategoria[0]?.valor, 15);
    assert.equal(resumo.lucroPorJogo[0]?.tipoJogo, 'ROLETA_EUROPEIA');
    assert.equal(resumo.serieDiaria.length, 1);
    assert.equal(resumo.movimentacoesCaixa.length, 5);
  });

  it('deve excluir lancamento do livro caixa e recalcular totais', async () => {
    const respDel = await fetch(
      `${urlBase}/api/administracao/financeiro/lancamentos/${lancamentoCriadoId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      },
    );
    assert.equal(respDel.status, 204);

    const respDel2 = await fetch(
      `${urlBase}/api/administracao/financeiro/lancamentos/${lancamentoCriadoId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      },
    );
    assert.equal(respDel2.status, 404);

    const respResumo = await fetch(
      `${urlBase}/api/administracao/financeiro/resumo`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    const resumo = (await respResumo.json()) as ResumoFinanceiroCompleto;
    assert.equal(resumo.saidas.despesasOperacionaisValor, 0);
    assert.equal(resumo.lucros.lucroLiquidoOperacional, 20);
  });
});
