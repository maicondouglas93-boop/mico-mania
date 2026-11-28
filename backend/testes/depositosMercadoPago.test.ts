import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import {
  ClienteMercadoPago,
  sanitizarStatementDescriptor,
  verificarAssinaturaWebhookMercadoPago,
} from '../src/servicos/mercadoPagoCliente';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_mp_minimo_32_caracteres_12345';
const MP_WEBHOOK_SECRET_TESTE = 'segredo_webhook_mercadopago_hmac_teste_987654';

function assinarWebhookMp(params: {
  dataId: string;
  requestId: string;
  ts: string;
  segredo: string;
}): string {
  const manifesto = `id:${params.dataId.toLowerCase()};request-id:${params.requestId};ts:${params.ts};`;
  const v1 = createHmac('sha256', params.segredo)
    .update(manifesto)
    .digest('hex');
  return `ts=${params.ts},v1=${v1}`;
}

describe('Depósitos Pix via Mercado Pago, Webhook HMAC-SHA256 e Verificação Ativa', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenIndicador = '';
  let tokenJogador = '';
  let tokenOutroJogador = '';
  let contadorPagamentos = 0;

  const estadoGatewayPorId = new Map<
    string,
    { status: string; statusDetail: string | null; valor: number }
  >();

  const clienteMpMock: ClienteMercadoPago = {
    async criarCobrancaPix(dados) {
      contadorPagamentos += 1;
      const pagamentoId = `${99000000 + contadorPagamentos}`;
      estadoGatewayPorId.set(pagamentoId, {
        status: 'pending',
        statusDetail: 'pending_waiting_transfer',
        valor: dados.valor,
      });
      return {
        pagamentoId,
        clienteId: 'mp-pix-001',
        pixCopiaECola: `00020126580014br.gov.bcb.pix0136mp_${pagamentoId}`,
        qrCodeBase64:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        ticketUrl: `https://www.mercadopago.com.br/payments/${pagamentoId}/ticket`,
        expiraEm: '2026-12-31T23:59:59.000Z',
      };
    },
    async consultarStatusPagamento(pagamentoId) {
      return (
        estadoGatewayPorId.get(pagamentoId) ?? {
          status: 'pending',
          statusDetail: 'pending_waiting_transfer',
          valor: 0,
        }
      );
    },
  };

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const indicador = banco.inserirUsuario({
      nomeCompleto: 'Marcos Indicador MP',
      email: 'indicador.mp@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 0,
    });
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Ana Depositante MP',
      email: 'ana.mp@exemplo.com',
      cpf: '12345678909',
      indicadoPorId: indicador.id,
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 0,
    });
    const outroJogador = banco.inserirUsuario({
      nomeCompleto: 'Pedro Terceiro',
      email: 'pedro.mp@exemplo.com',
      cpf: '98765432100',
      senhaHash,
      papel: 'JOGADOR',
    });

    await banco.repositorios.indicacao!.registrarIndicacao({
      indicadorId: indicador.id,
      indicadoId: jogador.id,
      codigoUtilizado: indicador.codigoIndicacao,
    });

    tokenIndicador = assinarTokenAcesso(
      { sub: indicador.id, email: indicador.email, papel: 'JOGADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );
    tokenJogador = assinarTokenAcesso(
      { sub: jogador.id, email: jogador.email, papel: 'JOGADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );
    tokenOutroJogador = assinarTokenAcesso(
      { sub: outroJogador.id, email: outroJogador.email, papel: 'JOGADOR' },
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
      mercadoPagoWebhookSecret: MP_WEBHOOK_SECRET_TESTE,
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

  it('deve validar assinatura HMAC-SHA256 oficial do Mercado Pago corretamente', () => {
    const assinatura = assinarWebhookMp({
      dataId: '99000001',
      requestId: 'req-abc-123',
      ts: '1704908010',
      segredo: MP_WEBHOOK_SECRET_TESTE,
    });

    assert.equal(
      verificarAssinaturaWebhookMercadoPago({
        xSignature: assinatura,
        xRequestId: 'req-abc-123',
        dataId: '99000001',
        segredo: MP_WEBHOOK_SECRET_TESTE,
      }),
      true,
    );

    assert.equal(
      verificarAssinaturaWebhookMercadoPago({
        xSignature: assinatura,
        xRequestId: 'req-adulterado',
        dataId: '99000001',
        segredo: MP_WEBHOOK_SECRET_TESTE,
      }),
      false,
    );
  });

  it('deve gerar cobrança Pix no Mercado Pago com idempotência e ticketUrl', async () => {
    const respAbaixoMinimo = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ valor: 19 }),
    });
    assert.equal(respAbaixoMinimo.status, 400);

    const payload = {
      valor: 40,
      chaveIdempotencia: 'mp-pix-idempotente-001',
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
      deposito: {
        id: string;
        provedor: string;
        asaasCobrancaId: string;
        status: string;
        ticketUrl: string | null;
        pixCopiaECola: string;
      };
      idempotente: boolean;
    };
    assert.equal(resp1.status, 201);
    assert.equal(corpo1.deposito.provedor, 'MERCADOPAGO');
    assert.equal(corpo1.deposito.asaasCobrancaId, '99000001');
    assert.equal(corpo1.deposito.status, 'PENDENTE');
    assert.match(corpo1.deposito.ticketUrl ?? '', /mercadopago\.com\.br/);
    assert.equal(corpo1.idempotente, false);

    // Replay idempotente retorna mesma cobrança sem duplicar chamada ao MP
    const resp2 = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify(payload),
    });
    const corpo2 = (await resp2.json()) as { idempotente: boolean };
    assert.equal(resp2.status, 200);
    assert.equal(corpo2.idempotente, true);
    assert.equal(contadorPagamentos, 1);
  });

  it('deve rejeitar webhook sem HMAC válido, evitar crédito antes da aprovação, creditar ao aprovar e pagar bônus de indicação', async () => {
    const respSemAssinatura = await fetch(
      `${urlBase}/api/webhooks/mercadopago?data.id=99000001&type=payment`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'payment', data: { id: '99000001' } }),
      },
    );
    assert.equal(respSemAssinatura.status, 401);

    const requestId = 'req-mp-001';
    const ts = '1704908011';
    const xSignature = assinarWebhookMp({
      dataId: '99000001',
      requestId,
      ts,
      segredo: MP_WEBHOOK_SECRET_TESTE,
    });

    // 1) Gateway ainda pending -> não credita
    const respPending = await fetch(
      `${urlBase}/api/webhooks/mercadopago?data.id=99000001&type=payment`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-signature': xSignature,
          'x-request-id': requestId,
        },
        body: JSON.stringify({ type: 'payment', data: { id: '99000001' } }),
      },
    );
    const bodyPending = (await respPending.json()) as { acao: string };
    assert.equal(respPending.status, 200);
    assert.equal(bodyPending.acao, 'aguardando_confirmacao_gateway');

    // 2) Valor divergente no gateway -> 409
    estadoGatewayPorId.set('99000001', {
      status: 'approved',
      statusDetail: 'accredited',
      valor: 15,
    });
    const respDivergente = await fetch(
      `${urlBase}/api/webhooks/mercadopago?data.id=99000001&type=payment`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-signature': xSignature,
          'x-request-id': requestId,
        },
        body: JSON.stringify({ type: 'payment', data: { id: '99000001' } }),
      },
    );
    assert.equal(respDivergente.status, 409);

    // 3) Aprovado com valor exato -> credita depósito + libera bônus de indicação (R$ 10,00 padrão)
    estadoGatewayPorId.set('99000001', {
      status: 'approved',
      statusDetail: 'accredited',
      valor: 40,
    });
    const respAprovado = await fetch(
      `${urlBase}/api/webhooks/mercadopago?data.id=99000001&type=payment`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-signature': xSignature,
          'x-request-id': requestId,
        },
        body: JSON.stringify({ type: 'payment', data: { id: '99000001' } }),
      },
    );
    const bodyAprovado = (await respAprovado.json()) as {
      acao: string;
      deposito: { status: string };
    };
    assert.equal(respAprovado.status, 200);
    assert.equal(bodyAprovado.acao, 'creditado');
    assert.equal(bodyAprovado.deposito.status, 'CONFIRMADO');

    // Replay do webhook -> ja_confirmado, sem duplicar saldo
    const respReplay = await fetch(
      `${urlBase}/api/webhooks/mercadopago?data.id=99000001&type=payment`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-signature': xSignature,
          'x-request-id': requestId,
        },
        body: JSON.stringify({ type: 'payment', data: { id: '99000001' } }),
      },
    );
    const bodyReplay = (await respReplay.json()) as { acao: string };
    assert.equal(respReplay.status, 200);
    assert.equal(bodyReplay.acao, 'ja_confirmado');

    const respSaldoJogador = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const saldoJogador = (await respSaldoJogador.json()) as {
      saldoDisponivel: number;
    };
    assert.equal(saldoJogador.saldoDisponivel, 40);

    const respSaldoIndicador = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenIndicador}` },
    });
    const saldoIndicador = (await respSaldoIndicador.json()) as {
      saldoDisponivel: number;
    };
    assert.equal(saldoIndicador.saldoDisponivel, 10);
  });

  it('deve permitir verificação ativa do depósito pelo dono e bloquear terceiros (404)', async () => {
    const respCriar = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 25,
        chaveIdempotencia: 'mp-pix-verificacao-002',
      }),
    });
    const criado = (await respCriar.json()) as {
      deposito: { id: string; asaasCobrancaId: string };
    };
    assert.equal(respCriar.status, 201);

    // Outro jogador não pode consultar/verificar o depósito alheio
    const respTerceiro = await fetch(
      `${urlBase}/api/carteira/depositos/${criado.deposito.id}/verificar`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenOutroJogador}` },
      },
    );
    assert.equal(respTerceiro.status, 404);

    // Aprova no Mercado Pago e verifica ativamente pelo botão "Já paguei"
    estadoGatewayPorId.set(criado.deposito.asaasCobrancaId, {
      status: 'approved',
      statusDetail: 'accredited',
      valor: 25,
    });

    const respVerif = await fetch(
      `${urlBase}/api/carteira/depositos/${criado.deposito.id}/verificar`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenJogador}` },
      },
    );
    const bodyVerif = (await respVerif.json()) as {
      acao: string;
      deposito: { status: string };
      saldo: { saldoDisponivel: number };
    };
    assert.equal(respVerif.status, 200);
    assert.equal(bodyVerif.acao, 'creditado');
    assert.equal(bodyVerif.deposito.status, 'CONFIRMADO');
    assert.equal(bodyVerif.saldo.saldoDisponivel, 65);
  });

  it('deve sanitizar statement_descriptor da empresa removendo acentos e limitando a 22 chars', () => {
    assert.equal(
      sanitizarStatementDescriptor('Mico Mania — Entretenimento Digital Ltda'),
      'Mico Mania Entretenime',
    );
    assert.equal(
      sanitizarStatementDescriptor('  Mercado On!! '),
      'Mercado On',
    );
    assert.equal(sanitizarStatementDescriptor('   '), undefined);
  });

  it('deve repassar descricao customizada do Pix para o cliente Mercado Pago', async () => {
    let descricaoRecebida = '';
    const appDesc = criarAplicativo({
      ambienteExecucao: 'test',
      jwtSecret: JWT_SEGREDO_TESTE,
      jwtExpiracao: '1h',
      repositorios: banco.repositorios,
      provedorDeposito: 'mercadopago',
      mercadoPagoDescricaoPix: 'Recarga Mercado On',
      clienteMercadoPago: {
        async criarCobrancaPix(dados) {
          descricaoRecebida = dados.descricao;
          return {
            pagamentoId: 'mp-desc-001',
            clienteId: 'mp-cli',
            pixCopiaECola: 'pix-desc-001',
            qrCodeBase64: 'base64-desc',
            ticketUrl: null,
            expiraEm: null,
          };
        },
        async consultarStatusPagamento() {
          return { status: 'pending', statusDetail: null, valor: 20 };
        },
      },
    });

    const srv = await new Promise<Server>((resolver) => {
      const instancia = appDesc.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    const addr = srv.address() as AddressInfo;

    try {
      const resp = await fetch(
        `http://127.0.0.1:${addr.port}/api/carteira/depositos/pix`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenJogador}`,
          },
          body: JSON.stringify({
            valor: 20,
            chaveIdempotencia: 'mp-pix-descricao-003',
          }),
        },
      );
      assert.equal(resp.status, 201);
      assert.equal(descricaoRecebida, 'Recarga Mercado On');
    } finally {
      await new Promise<void>((resolver, rejeitar) => {
        srv.close((erro) => (erro ? rejeitar(erro) : resolver()));
      });
    }
  });
});
