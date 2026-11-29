import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import {
  ClienteInfinitePay,
  extrairHandleCheckoutInfinitePay,
  extrairSlugCheckoutInfinitePay,
} from '../src/servicos/infinitePayCliente';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_infinitepay_minimo_32_char';
const INFINITEPAY_WEBHOOK_TOKEN_TESTE = 'token_webhook_infinitepay_seguro_123';

describe('Depósitos via InfinitePay Checkout Integrado, Webhook e payment_check', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenIndicador = '';
  let tokenJogador = '';
  let tokenOutroJogador = '';
  let contadorLinks = 0;

  const estadoCheckoutPorOrder = new Map<
    string,
    {
      pago: boolean;
      valorCentavos: number;
      valorPagoCentavos: number;
      metodoCaptura: string | null;
      parcelas: number | null;
    }
  >();

  let ultimoInputCheck: {
    orderNsu: string;
    handle?: string | null;
    transactionNsu?: string | null;
    slug?: string | null;
  } | null = null;

  const clienteInfinitePayMock: ClienteInfinitePay = {
    async criarLinkCheckout(dados) {
      contadorLinks += 1;
      const slug = `slug-inf-${contadorLinks}`;
      estadoCheckoutPorOrder.set(dados.orderNsu, {
        pago: false,
        valorCentavos: dados.valorCentavos,
        valorPagoCentavos: dados.valorCentavos,
        metodoCaptura: null,
        parcelas: null,
      });
      return {
        orderNsu: dados.orderNsu,
        checkoutUrl: `https://checkout.infinitepay.io/mico-mania/${slug}`,
        slug,
      };
    },
    async consultarStatusPagamento(entrada) {
      ultimoInputCheck = entrada;
      return (
        estadoCheckoutPorOrder.get(entrada.orderNsu) ?? {
          pago: false,
          valorCentavos: 0,
          valorPagoCentavos: 0,
          metodoCaptura: null,
          parcelas: null,
        }
      );
    },
  };

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const indicador = banco.inserirUsuario({
      nomeCompleto: 'Lucas Indicador IP',
      email: 'indicador.ip@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 0,
    });
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Beatriz Pagadora IP',
      email: 'beatriz.ip@exemplo.com',
      cpf: '12345678909',
      indicadoPorId: indicador.id,
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 0,
    });
    const outroJogador = banco.inserirUsuario({
      nomeCompleto: 'Rafael Terceiro IP',
      email: 'rafael.ip@exemplo.com',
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
      provedorDeposito: 'infinitepay',
      clienteInfinitePay: clienteInfinitePayMock,
      infinitePayWebhookToken: INFINITEPAY_WEBHOOK_TOKEN_TESTE,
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

  it('deve extrair handle e slug da URL do Checkout InfinitePay corretamente', () => {
    assert.equal(
      extrairSlugCheckoutInfinitePay('https://checkout.infinitepay.io/loja/abc123xyz'),
      'abc123xyz',
    );
    assert.equal(extrairSlugCheckoutInfinitePay('invalida'), null);
    assert.equal(
      extrairHandleCheckoutInfinitePay(
        'https://checkout.infinitepay.io/$movecity-mobilidade-logi/ApibvQ5eng',
      ),
      'movecity-mobilidade-logi',
    );
    assert.equal(
      extrairHandleCheckoutInfinitePay('https://checkout.infinitepay.io/apenas-um'),
      null,
    );
    assert.equal(extrairHandleCheckoutInfinitePay('invalida'), null);
  });

  it('deve gerar link InfinitePay com idempotencia e retornar ticketUrl', async () => {
    const resp = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 50,
        chaveIdempotencia: 'ip-dep-001',
      }),
    });
    const body = (await resp.json()) as {
      deposito: {
        id: string;
        provedor: string;
        asaasCobrancaId: string;
        ticketUrl: string | null;
        pixCopiaECola: string | null;
        status: string;
      };
      idempotente: boolean;
    };

    assert.equal(resp.status, 201);
    assert.equal(body.idempotente, false);
    assert.equal(body.deposito.provedor, 'INFINITEPAY');
    assert.equal(body.deposito.status, 'PENDENTE');
    assert.equal(body.deposito.pixCopiaECola, null);
    assert.ok(body.deposito.ticketUrl?.startsWith('https://checkout.infinitepay.io/'));

    const respDup = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 50,
        chaveIdempotencia: 'ip-dep-001',
      }),
    });
    const bodyDup = (await respDup.json()) as {
      deposito: { id: string };
      idempotente: boolean;
    };
    assert.equal(respDup.status, 200);
    assert.equal(bodyDup.idempotente, true);
    assert.equal(bodyDup.deposito.id, body.deposito.id);
  });

  it('deve exigir token valido no webhook, validar via payment_check e creditar saldo + indicacao', async () => {
    const respLista = await fetch(`${urlBase}/api/carteira/depositos`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const lista = (await respLista.json()) as {
      itens: { asaasCobrancaId: string }[];
    };
    const orderNsu = lista.itens[0]!.asaasCobrancaId;

    // 1) Token inválido -> 401
    const respSemToken = await fetch(`${urlBase}/api/webhooks/infinitepay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_nsu: orderNsu }),
    });
    assert.equal(respSemToken.status, 401);

    // 2) Webhook com paid:false no payment_check -> não credita
    const respPendente = await fetch(
      `${urlBase}/api/webhooks/infinitepay?token=${INFINITEPAY_WEBHOOK_TOKEN_TESTE}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_nsu: orderNsu,
          invoice_slug: 'slug-inf-1',
          transaction_nsu: 'tx-ip-001',
        }),
      },
    );
    const bodyPendente = (await respPendente.json()) as { acao: string };
    assert.equal(respPendente.status, 200);
    assert.equal(bodyPendente.acao, 'aguardando_confirmacao_gateway');

    // 3) Gateway marca como pago -> webhook confirma via payment_check, credita e liquida indicação
    estadoCheckoutPorOrder.set(orderNsu, {
      pago: true,
      valorCentavos: 5000,
      valorPagoCentavos: 5000,
      metodoCaptura: 'pix',
      parcelas: 1,
    });

    const respPago = await fetch(`${urlBase}/api/webhooks/infinitepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-infinitepay-token': INFINITEPAY_WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        order_nsu: orderNsu,
        invoice_slug: 'slug-inf-1',
        transaction_nsu: 'tx-ip-001',
        capture_method: 'pix',
      }),
    });
    const bodyPago = (await respPago.json()) as {
      acao: string;
      saldo: { saldoDisponivel: number };
    };
    assert.equal(respPago.status, 200);
    assert.equal(bodyPago.acao, 'creditado');
    assert.equal(bodyPago.saldo.saldoDisponivel, 50);

    // Indicador recebeu bônus de R$ 10,00
    const respSaldoInd = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenIndicador}` },
    });
    const saldoInd = (await respSaldoInd.json()) as { saldoDisponivel: number };
    assert.equal(saldoInd.saldoDisponivel, 10);
  });

  it('deve permitir verificacao ativa com transactionNsu/slug e bloquear terceiros (404)', async () => {
    const respCriar = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 30,
        chaveIdempotencia: 'ip-dep-002',
      }),
    });
    const criado = (await respCriar.json()) as {
      deposito: { id: string; asaasCobrancaId: string };
    };
    assert.equal(respCriar.status, 201);

    const respTerceiro = await fetch(
      `${urlBase}/api/carteira/depositos/${criado.deposito.id}/verificar`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenOutroJogador}` },
      },
    );
    assert.equal(respTerceiro.status, 404);

    estadoCheckoutPorOrder.set(criado.deposito.asaasCobrancaId, {
      pago: true,
      valorCentavos: 3000,
      valorPagoCentavos: 3000,
      metodoCaptura: 'credit_card',
      parcelas: 1,
    });

    const respVerif = await fetch(
      `${urlBase}/api/carteira/depositos/${criado.deposito.id}/verificar`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJogador}`,
        },
        body: JSON.stringify({
          transactionNsu: 'tx-redirect-999',
          slug: 'slug-inf-2',
        }),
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
    assert.equal(bodyVerif.saldo.saldoDisponivel, 80);
    assert.equal(ultimoInputCheck?.transactionNsu, 'tx-redirect-999');
    assert.equal(ultimoInputCheck?.slug, 'slug-inf-2');
    assert.equal(ultimoInputCheck?.handle, 'mico-mania');
  });

  it('deve localizar deposito por slug quando order_nsu do webhook divergir e tolerar juros no paid_amount', async () => {
    const respCriar = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 20,
        chaveIdempotencia: 'ip-dep-003-fallback-slug',
      }),
    });
    const criado = (await respCriar.json()) as {
      deposito: { id: string; asaasCobrancaId: string; asaasClienteId: string };
    };
    assert.equal(respCriar.status, 201);
    const slugGerado = criado.deposito.asaasClienteId;
    const orderNsuExterno = '1e97e4a3-984b-47c1-9171-10fbdb1fa0ec';

    estadoCheckoutPorOrder.set(orderNsuExterno, {
      pago: true,
      valorCentavos: 2000,
      valorPagoCentavos: 2150,
      metodoCaptura: 'credit_card',
      parcelas: 2,
    });

    const respWebhook = await fetch(`${urlBase}/api/webhooks/infinitepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-infinitepay-token': INFINITEPAY_WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        event: 'paid',
        order_nsu: orderNsuExterno,
        invoice_slug: slugGerado,
        transaction_nsu: 'tx-cartao-juros-1',
      }),
    });
    const bodyWebhook = (await respWebhook.json()) as {
      acao: string;
      deposito: { status: string };
      saldo: { saldoDisponivel: number };
    };

    assert.equal(respWebhook.status, 200);
    assert.equal(bodyWebhook.acao, 'creditado');
    assert.equal(bodyWebhook.deposito.status, 'CONFIRMADO');
    assert.equal(bodyWebhook.saldo.saldoDisponivel, 100);
    assert.equal(ultimoInputCheck?.orderNsu, orderNsuExterno);
    assert.equal(ultimoInputCheck?.handle, 'mico-mania');
    assert.equal(ultimoInputCheck?.slug, slugGerado);
  });

  it('deve aceitar payload aninhado (data) no webhook InfinitePay', async () => {
    const respCriar = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 25,
        chaveIdempotencia: 'ip-dep-004-aninhado',
      }),
    });
    const criado = (await respCriar.json()) as {
      deposito: { id: string; asaasCobrancaId: string; asaasClienteId: string };
    };
    assert.equal(respCriar.status, 201);

    estadoCheckoutPorOrder.set(criado.deposito.asaasCobrancaId, {
      pago: true,
      valorCentavos: 2500,
      valorPagoCentavos: 2500,
      metodoCaptura: 'pix',
      parcelas: 1,
    });

    const respWebhook = await fetch(`${urlBase}/api/webhooks/infinitepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-infinitepay-token': INFINITEPAY_WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        event: 'paid',
        data: {
          order_nsu: criado.deposito.asaasCobrancaId,
          invoice_slug: criado.deposito.asaasClienteId,
          transaction_nsu: 'tx-aninhado-1',
        },
      }),
    });
    const bodyWebhook = (await respWebhook.json()) as {
      acao: string;
      saldo: { saldoDisponivel: number };
    };

    assert.equal(respWebhook.status, 200);
    assert.equal(bodyWebhook.acao, 'creditado');
    assert.equal(bodyWebhook.saldo.saldoDisponivel, 125);
  });

  it('deve marcar deposito como CANCELADO sem creditar saldo quando webhook informar canceled', async () => {
    const respCriar = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 40,
        chaveIdempotencia: 'ip-dep-005-cancelado',
      }),
    });
    const criado = (await respCriar.json()) as {
      deposito: { id: string; asaasCobrancaId: string; asaasClienteId: string };
    };
    assert.equal(respCriar.status, 201);

    const respCancel = await fetch(`${urlBase}/api/webhooks/infinitepay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-infinitepay-token': INFINITEPAY_WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        event: 'canceled',
        order_nsu: criado.deposito.asaasCobrancaId,
        invoice_slug: criado.deposito.asaasClienteId,
      }),
    });
    const bodyCancel = (await respCancel.json()) as {
      acao: string;
      deposito: { status: string };
    };

    assert.equal(respCancel.status, 200);
    assert.equal(bodyCancel.acao, 'marcado_cancelado');
    assert.equal(bodyCancel.deposito.status, 'CANCELADO');

    const respSaldo = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const saldo = (await respSaldo.json()) as { saldoDisponivel: number };
    assert.equal(saldo.saldoDisponivel, 125);
  });
});
