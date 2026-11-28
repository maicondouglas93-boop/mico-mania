import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { ClienteAsaas } from '../src/servicos/asaasCliente';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_asaas_minimo_32_caracteres_12345';
const WEBHOOK_TOKEN_TESTE = 'token_webhook_asaas_super_seguro_teste';

describe('Depósitos Pix via Asaas e Webhook Autenticado', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let tokenAdmin = '';
  let jogadorId = '';
  let statusCobrancaGateway = 'RECEIVED';
  let valorCobrancaGateway = 50;
  let contadorCobrancas = 0;

  const clienteAsaasMock: ClienteAsaas = {
    async garantirCliente() {
      return 'cus_mock_001';
    },
    async criarCobrancaPix(dados) {
      contadorCobrancas += 1;
      const id = `pay_mock_00${contadorCobrancas}`;
      return {
        asaasCobrancaId: id,
        pixCopiaECola: `00020126580014br.gov.bcb.pix0136${id}`,
        qrCodeBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        expiraEm: '2026-12-31T23:59:59.000Z',
      };
    },
    async consultarStatusCobranca() {
      return {
        status: statusCobrancaGateway,
        valor: valorCobrancaGateway,
      };
    },
  };

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Lucas Depositante',
      email: 'lucas@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
    });
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Ana Admin',
      email: 'admin@exemplo.com',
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
      clienteAsaas: clienteAsaasMock,
      asaasWebhookToken: WEBHOOK_TOKEN_TESTE,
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

  it('deve rejeitar depósito abaixo do mínimo (R$ 20,00) e gerar cobrança Pix idempotente', async () => {
    const respInvalido = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valor: 19 }),
    });
    assert.equal(respInvalido.status, 400);

    const payload = {
      valor: 50,
      chaveIdempotencia: 'dep-pix-idempotente-001',
    };

    const resp1 = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify(payload),
    });
    const corpo1 = (await resp1.json()) as {
      deposito: { asaasCobrancaId: string; status: string; pixCopiaECola: string };
      idempotente: boolean;
    };
    assert.equal(resp1.status, 201);
    assert.equal(corpo1.deposito.asaasCobrancaId, 'pay_mock_001');
    assert.equal(corpo1.deposito.status, 'PENDENTE');
    assert.equal(corpo1.idempotente, false);

    // Replay idempotente retorna mesma cobrança sem chamar Asaas novamente
    const resp2 = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify(payload),
    });
    const corpo2 = (await resp2.json()) as {
      deposito: { asaasCobrancaId: string };
      idempotente: boolean;
    };
    assert.equal(resp2.status, 200);
    assert.equal(corpo2.deposito.asaasCobrancaId, 'pay_mock_001');
    assert.equal(corpo2.idempotente, true);
    assert.equal(contadorCobrancas, 1);
  });

  it('deve rejeitar webhook sem token válido (401), validar status no gateway e creditar com idempotência', async () => {
    const respSemToken = await fetch(`${urlBase}/api/webhooks/asaas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'PAYMENT_RECEIVED',
        payment: { id: 'pay_mock_001', value: 50, status: 'RECEIVED' },
      }),
    });
    assert.equal(respSemToken.status, 401);

    // Se no Asaas ainda estiver PENDING, não deve creditar
    statusCobrancaGateway = 'PENDING';
    const respPendenteGateway = await fetch(`${urlBase}/api/webhooks/asaas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'asaas-access-token': WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        event: 'PAYMENT_RECEIVED',
        payment: { id: 'pay_mock_001', value: 50, status: 'RECEIVED' },
      }),
    });
    const corpoPendente = (await respPendenteGateway.json()) as { acao: string };
    assert.equal(respPendenteGateway.status, 200);
    assert.equal(corpoPendente.acao, 'aguardando_confirmacao_gateway');

    // Quando confirmado no gateway, credita R$ 50,00 uma única vez
    statusCobrancaGateway = 'RECEIVED';
    valorCobrancaGateway = 50;

    const respConfirmado = await fetch(`${urlBase}/api/webhooks/asaas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'asaas-access-token': WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        event: 'PAYMENT_RECEIVED',
        payment: { id: 'pay_mock_001', value: 50, status: 'RECEIVED' },
      }),
    });
    const corpoConfirmado = (await respConfirmado.json()) as {
      acao: string;
      deposito: { status: string };
    };
    assert.equal(respConfirmado.status, 200);
    assert.equal(corpoConfirmado.acao, 'creditado');
    assert.equal(corpoConfirmado.deposito.status, 'CONFIRMADO');

    // Replay do webhook não duplica saldo
    const respReplay = await fetch(`${urlBase}/api/webhooks/asaas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'asaas-access-token': WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        event: 'PAYMENT_RECEIVED',
        payment: { id: 'pay_mock_001', value: 50, status: 'RECEIVED' },
      }),
    });
    const corpoReplay = (await respReplay.json()) as { acao: string };
    assert.equal(respReplay.status, 200);
    assert.equal(corpoReplay.acao, 'ja_confirmado');

    const respSaldo = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const saldo = (await respSaldo.json()) as { saldoDisponivel: number };
    assert.equal(saldo.saldoDisponivel, 50);

    const respExtrato = await fetch(`${urlBase}/api/carteira/extrato`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const extrato = (await respExtrato.json()) as {
      itens: { tipo: string; valor: number }[];
    };
    assert.equal(extrato.itens[0]?.tipo, 'DEPOSITO_PIX');
    assert.equal(extrato.itens[0]?.valor, 50);
  });

  it('deve listar depósitos para o jogador e para o administrador (bloqueando jogador no endpoint admin)', async () => {
    const respJogador = await fetch(`${urlBase}/api/carteira/depositos`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const listaJogador = (await respJogador.json()) as { total: number };
    assert.equal(respJogador.status, 200);
    assert.equal(listaJogador.total, 1);

    const respNegado = await fetch(`${urlBase}/api/administracao/depositos`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    assert.equal(respNegado.status, 403);

    const respAdmin = await fetch(`${urlBase}/api/administracao/depositos`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    const listaAdmin = (await respAdmin.json()) as {
      total: number;
      itens: { usuarioId: string }[];
    };
    assert.equal(respAdmin.status, 200);
    assert.equal(listaAdmin.total, 1);
    assert.equal(listaAdmin.itens[0]?.usuarioId, jogadorId);
  });
});
