import { randomUUID, timingSafeEqual } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { ResumoSaldo, ResultadoPaginado } from '../modelos/carteiraModelo';
import {
  DepositoPixRegistro,
  FiltroDepositos,
  RepositorioDeposito,
} from '../modelos/depositoModelo';
import type { RepositorioIndicacao } from '../modelos/indicacaoModelo';
import { RepositorioUsuario } from '../modelos/usuarioModelo';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import { ClienteAsaas } from './asaasCliente';
import {
  ClienteMercadoPago,
  verificarAssinaturaWebhookMercadoPago,
} from './mercadoPagoCliente';
import {
  ClienteInfinitePay,
  extrairHandleCheckoutInfinitePay,
  extrairSlugCheckoutInfinitePay,
} from './infinitePayCliente';

export const VALOR_MINIMO_DEPOSITO_CENTAVOS = 1_000; // R$ 10,00
export const VALOR_MAXIMO_DEPOSITO_CENTAVOS = 500_000; // R$ 5.000,00

export interface DependenciasDepositoServico {
  repositorioDeposito: RepositorioDeposito;
  repositorioUsuario: RepositorioUsuario;
  repositorioIndicacao?: RepositorioIndicacao;
  provedorAtivo?: 'mercadopago' | 'asaas' | 'infinitepay';
  clienteMercadoPago?: ClienteMercadoPago;
  mercadoPagoWebhookSecret?: string;
  descricaoPixMercadoPago?: string;
  clienteInfinitePay?: ClienteInfinitePay;
  infinitePayWebhookToken?: string;
  descricaoInfinitePay?: string;
  clienteAsaas: ClienteAsaas;
  asaasWebhookToken: string;
}

export interface EntradaGerarDepositoPix {
  valor: number;
  chaveIdempotencia?: string;
}

export interface RespostaGerarDepositoPix {
  deposito: DepositoPixRegistro;
  idempotente: boolean;
}

export interface PayloadWebhookAsaas {
  event: string;
  payment?: {
    id: string;
    value?: number;
    status?: string;
  };
  [chave: string]: unknown;
}

export interface EntradaWebhookMercadoPago {
  xSignature: string;
  xRequestId: string;
  dataIdQuery: string;
  tipoQuery: string;
  payload: Record<string, unknown>;
}

export interface RespostaWebhookAsaas {
  processado: boolean;
  acao: string;
  deposito?: DepositoPixRegistro;
  saldo?: ResumoSaldo | null;
}

export interface RespostaVerificarDeposito {
  acao: string;
  deposito: DepositoPixRegistro;
  saldo?: ResumoSaldo | null;
}

export interface DepositoServico {
  gerarDepositoPix(
    usuarioId: string,
    entrada: EntradaGerarDepositoPix,
  ): Promise<RespostaGerarDepositoPix>;
  processarWebhookAsaas(
    tokenRecebido: string,
    payload: PayloadWebhookAsaas,
  ): Promise<RespostaWebhookAsaas>;
  processarWebhookMercadoPago(
    entrada: EntradaWebhookMercadoPago,
  ): Promise<RespostaWebhookAsaas>;
  processarWebhookInfinitePay(entrada: {
    tokenRecebido?: string;
    payload: Record<string, unknown>;
  }): Promise<RespostaWebhookAsaas>;
  verificarDepositoJogador(
    usuarioId: string,
    depositoId: string,
    extras?: { orderNsu?: string; transactionNsu?: string; slug?: string },
  ): Promise<RespostaVerificarDeposito>;
  listarDepositosJogador(
    usuarioId: string,
    filtro: FiltroDepositos,
  ): Promise<ResultadoPaginado<DepositoPixRegistro>>;
  listarDepositosAdmin(
    filtro: FiltroDepositos,
  ): Promise<ResultadoPaginado<DepositoPixRegistro>>;
}

function tokensIguaisTempoConstante(esperado: string, recebido: string): boolean {
  const bufEsperado = Buffer.from(esperado, 'utf8');
  const bufRecebido = Buffer.from(recebido, 'utf8');

  if (bufEsperado.length !== bufRecebido.length) {
    return false;
  }

  return timingSafeEqual(bufEsperado, bufRecebido);
}

/**
 * Cria o serviço unificado de depósitos Pix (Mercado Pago e Asaas), webhooks autenticados
 * e liquidação atômica de saldo + bônus de indicação.
 */
export function criarDepositoServico(
  dependencias: DependenciasDepositoServico,
): DepositoServico {
  const {
    repositorioDeposito,
    repositorioUsuario,
    repositorioIndicacao,
    provedorAtivo = 'mercadopago',
    clienteMercadoPago,
    mercadoPagoWebhookSecret = '',
    clienteInfinitePay,
    infinitePayWebhookToken = '',
    clienteAsaas,
    asaasWebhookToken,
  } = dependencias;

  async function efetivarConfirmacaoLocal(
    pagamentoExternoId: string,
    valorGatewayBrl: number,
    depositoLocal: DepositoPixRegistro,
    metadadosWebhook?: Record<string, unknown>,
  ): Promise<{
    acao: 'creditado' | 'ja_confirmado';
    deposito: DepositoPixRegistro;
    saldo: ResumoSaldo | null;
  }> {
    if (paraCentavos(valorGatewayBrl) !== paraCentavos(depositoLocal.valor)) {
      throw new ErroAplicacao(
        'Divergência no valor confirmado do pagamento.',
        409,
        'VALOR_DIVERGENTE_GATEWAY',
      );
    }

    const resultado =
      await repositorioDeposito.confirmarDepositoECreditarSaldo({
        asaasCobrancaId: pagamentoExternoId,
        metadadosWebhook,
      });

    if (
      resultado.encontrado &&
      !resultado.jaConfirmado &&
      resultado.deposito &&
      repositorioIndicacao
    ) {
      await repositorioIndicacao.liquidarIndicacaoSeElegivel({
        indicadoId: resultado.deposito.usuarioId,
        gatilho: 'PRIMEIRO_DEPOSITO',
        valorDepositoCentavos: paraCentavos(resultado.deposito.valor),
        depositoQualificadorId: resultado.deposito.id,
      });
    }

    return {
      acao: resultado.jaConfirmado ? 'ja_confirmado' : 'creditado',
      deposito: resultado.deposito ?? depositoLocal,
      saldo: resultado.saldo ?? null,
    };
  }

  async function reconciliarDepositoMercadoPago(
    depositoLocal: DepositoPixRegistro,
    metadadosWebhook?: Record<string, unknown>,
  ): Promise<RespostaWebhookAsaas> {
    if (!clienteMercadoPago) {
      throw new ErroAplicacao(
        'Cliente Mercado Pago não configurado.',
        503,
        'PAGAMENTO_INDISPONIVEL',
      );
    }

    if (depositoLocal.status === 'CONFIRMADO') {
      return {
        processado: true,
        acao: 'ja_confirmado',
        deposito: depositoLocal,
      };
    }

    const statusMp = await clienteMercadoPago.consultarStatusPagamento(
      depositoLocal.asaasCobrancaId,
    );
    const statusNorm = statusMp.status.toLowerCase();
    const detalheNorm = (statusMp.statusDetail ?? '').toLowerCase();

    if (statusNorm === 'approved') {
      const efetivado = await efetivarConfirmacaoLocal(
        depositoLocal.asaasCobrancaId,
        statusMp.valor,
        depositoLocal,
        metadadosWebhook,
      );
      return {
        processado: true,
        acao: efetivado.acao,
        deposito: efetivado.deposito,
        saldo: efetivado.saldo,
      };
    }

    if (detalheNorm === 'expired' || statusNorm === 'expired') {
      const atualizado = await repositorioDeposito.atualizarStatusSemCredito(
        depositoLocal.asaasCobrancaId,
        'VENCIDO',
        metadadosWebhook,
      );
      return {
        processado: true,
        acao: 'marcado_vencido',
        deposito: atualizado ?? depositoLocal,
      };
    }

    if (statusNorm === 'cancelled' || statusNorm === 'rejected') {
      const atualizado = await repositorioDeposito.atualizarStatusSemCredito(
        depositoLocal.asaasCobrancaId,
        'CANCELADO',
        metadadosWebhook,
      );
      return {
        processado: true,
        acao: 'marcado_cancelado',
        deposito: atualizado ?? depositoLocal,
      };
    }

    if (statusNorm === 'refunded' || statusNorm === 'charged_back') {
      return {
        processado: true,
        acao: 'estorno_registrado',
        deposito: depositoLocal,
      };
    }

    return {
      processado: true,
      acao: 'aguardando_confirmacao_gateway',
      deposito: depositoLocal,
    };
  }

  async function reconciliarDepositoInfinitePay(
    depositoLocal: DepositoPixRegistro,
    extras?: {
      orderNsu?: string;
      transactionNsu?: string;
      slug?: string;
      metadadosWebhook?: Record<string, unknown>;
    },
  ): Promise<RespostaWebhookAsaas> {
    if (!clienteInfinitePay) {
      throw new ErroAplicacao(
        'Cliente InfinitePay não configurado.',
        503,
        'PAGAMENTO_INDISPONIVEL',
      );
    }

    if (depositoLocal.status === 'CONFIRMADO') {
      return {
        processado: true,
        acao: 'ja_confirmado',
        deposito: depositoLocal,
      };
    }

    const handleResolvido = extrairHandleCheckoutInfinitePay(
      depositoLocal.ticketUrl,
    );
    const slugResolvido =
      extras?.slug?.trim() ||
      (depositoLocal.asaasClienteId && depositoLocal.asaasClienteId !== 'infinitepay'
        ? depositoLocal.asaasClienteId
        : extrairSlugCheckoutInfinitePay(depositoLocal.ticketUrl));

    const orderNsuExtra = extras?.orderNsu?.trim();
    const orderNsuPrimario = orderNsuExtra || depositoLocal.asaasCobrancaId;
    const transactionNsu = extras?.transactionNsu?.trim() || null;

    let statusGateway = await clienteInfinitePay.consultarStatusPagamento({
      orderNsu: orderNsuPrimario,
      handle: handleResolvido,
      transactionNsu,
      slug: slugResolvido,
    });

    if (
      !statusGateway.pago &&
      orderNsuExtra &&
      orderNsuExtra !== depositoLocal.asaasCobrancaId
    ) {
      statusGateway = await clienteInfinitePay.consultarStatusPagamento({
        orderNsu: depositoLocal.asaasCobrancaId,
        handle: handleResolvido,
        transactionNsu,
        slug: slugResolvido,
      });
    }

    if (statusGateway.pago) {
      const valorConfirmado =
        statusGateway.valorCentavos > 0
          ? deCentavos(statusGateway.valorCentavos)
          : depositoLocal.valor;

      const efetivado = await efetivarConfirmacaoLocal(
        depositoLocal.asaasCobrancaId,
        valorConfirmado,
        depositoLocal,
        {
          ...(extras?.metadadosWebhook ?? {}),
          captureMethod: statusGateway.metodoCaptura,
          installments: statusGateway.parcelas,
          paidAmountCentavos: statusGateway.valorPagoCentavos,
        },
      );

      return {
        processado: true,
        acao: efetivado.acao,
        deposito: efetivado.deposito,
        saldo: efetivado.saldo,
      };
    }

    return {
      processado: true,
      acao: 'aguardando_confirmacao_gateway',
      deposito: depositoLocal,
    };
  }

  return {
    async gerarDepositoPix(usuarioId, entrada) {
      const valorCentavos = paraCentavos(entrada.valor);

      if (
        valorCentavos < VALOR_MINIMO_DEPOSITO_CENTAVOS ||
        valorCentavos > VALOR_MAXIMO_DEPOSITO_CENTAVOS
      ) {
        throw new ErroAplicacao(
          `O valor do depósito Pix deve estar entre R$ ${(VALOR_MINIMO_DEPOSITO_CENTAVOS / 100).toFixed(2)} e R$ ${(VALOR_MAXIMO_DEPOSITO_CENTAVOS / 100).toFixed(2)}.`,
          400,
          'VALOR_DEPOSITO_FORA_LIMITE',
        );
      }

      const chaveIdempotencia =
        entrada.chaveIdempotencia?.trim() || `deposito:req:${randomUUID()}`;

      const existente = await repositorioDeposito.buscarPorChaveIdempotencia(
        chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada para outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }

        return {
          deposito: existente,
          idempotente: true,
        };
      }

      const usuario = await repositorioUsuario.buscarPorId(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (!usuario.cpf) {
        throw new ErroAplicacao(
          'CPF obrigatório para gerar cobrança Pix.',
          400,
          'CPF_OBRIGATORIO',
        );
      }

      const valorBrl = deCentavos(valorCentavos);

      if (provedorAtivo === 'mercadopago') {
        if (!clienteMercadoPago) {
          throw new ErroAplicacao(
            'Serviço Mercado Pago indisponível no momento.',
            503,
            'PAGAMENTO_INDISPONIVEL',
          );
        }

        const cobrancaMp = await clienteMercadoPago.criarCobrancaPix({
          valor: valorBrl,
          descricao:
            dependencias.descricaoPixMercadoPago?.trim() || 'Depósito Mico Mania',
          referenciaExterna: chaveIdempotencia,
          chaveIdempotencia,
          pagador: {
            nomeCompleto: usuario.nomeCompleto,
            email: usuario.email,
            cpf: usuario.cpf,
          },
        });

        const deposito = await repositorioDeposito.criarDepositoPendente({
          usuarioId: usuario.id,
          provedor: 'MERCADOPAGO',
          asaasCobrancaId: cobrancaMp.pagamentoId,
          asaasClienteId: cobrancaMp.clienteId,
          valorCentavos,
          pixCopiaECola: cobrancaMp.pixCopiaECola,
          qrCodeBase64: cobrancaMp.qrCodeBase64,
          ticketUrl: cobrancaMp.ticketUrl,
          expiraEm: cobrancaMp.expiraEm ? new Date(cobrancaMp.expiraEm) : null,
          chaveIdempotencia,
        });

        return {
          deposito,
          idempotente: false,
        };
      }

      if (provedorAtivo === 'infinitepay') {
        if (!clienteInfinitePay) {
          throw new ErroAplicacao(
            'Serviço InfinitePay indisponível no momento.',
            503,
            'PAGAMENTO_INDISPONIVEL',
          );
        }

        const orderNsu = `mm-${randomUUID()}`;
        const link = await clienteInfinitePay.criarLinkCheckout({
          valorCentavos,
          descricao:
            dependencias.descricaoInfinitePay?.trim() || 'Recarga Mico Mania',
          orderNsu,
          pagador: {
            nomeCompleto: usuario.nomeCompleto,
            email: usuario.email,
          },
        });

        const deposito = await repositorioDeposito.criarDepositoPendente({
          usuarioId: usuario.id,
          provedor: 'INFINITEPAY',
          asaasCobrancaId: link.orderNsu,
          asaasClienteId: link.slug ?? 'infinitepay',
          valorCentavos,
          pixCopiaECola: null,
          qrCodeBase64: null,
          ticketUrl: link.checkoutUrl,
          expiraEm: null,
          chaveIdempotencia,
        });

        return {
          deposito,
          idempotente: false,
        };
      }

      const asaasClienteId = await clienteAsaas.garantirCliente({
        nomeCompleto: usuario.nomeCompleto,
        email: usuario.email,
        cpf: usuario.cpf,
        asaasClienteIdAtual: usuario.asaasClienteId,
      });

      if (asaasClienteId !== usuario.asaasClienteId) {
        await repositorioDeposito.atualizarAsaasClienteIdUsuario(
          usuario.id,
          asaasClienteId,
        );
      }

      const hojeIso = new Date().toISOString().slice(0, 10);
      const cobranca = await clienteAsaas.criarCobrancaPix({
        asaasClienteId,
        valor: valorBrl,
        descricao: `Depósito Mico Mania (${usuario.email})`,
        referenciaExterna: chaveIdempotencia,
        dataVencimento: hojeIso,
      });

      const deposito = await repositorioDeposito.criarDepositoPendente({
        usuarioId: usuario.id,
        provedor: 'ASAAS',
        asaasCobrancaId: cobranca.asaasCobrancaId,
        asaasClienteId,
        valorCentavos,
        pixCopiaECola: cobranca.pixCopiaECola,
        qrCodeBase64: cobranca.qrCodeBase64,
        ticketUrl: null,
        expiraEm: cobranca.expiraEm ? new Date(cobranca.expiraEm) : null,
        chaveIdempotencia,
      });

      return {
        deposito,
        idempotente: false,
      };
    },

    async processarWebhookAsaas(tokenRecebido, payload) {
      if (!asaasWebhookToken.trim()) {
        throw new ErroAplicacao(
          'Webhook temporariamente indisponível.',
          503,
          'WEBHOOK_NAO_CONFIGURADO',
        );
      }

      if (
        !tokenRecebido ||
        !tokensIguaisTempoConstante(asaasWebhookToken.trim(), tokenRecebido.trim())
      ) {
        throw new ErroAplicacao(
          'Token de autenticação do webhook inválido.',
          401,
          'WEBHOOK_NAO_AUTORIZADO',
        );
      }

      const paymentId = payload.payment?.id;
      if (!paymentId) {
        return { processado: true, acao: 'ignorado' };
      }

      if (
        payload.event === 'PAYMENT_RECEIVED' ||
        payload.event === 'PAYMENT_CONFIRMED'
      ) {
        const depositoLocal =
          await repositorioDeposito.buscarPorAsaasCobrancaId(paymentId);

        if (!depositoLocal) {
          return { processado: true, acao: 'deposito_desconhecido' };
        }

        if (depositoLocal.status === 'CONFIRMADO') {
          return {
            processado: true,
            acao: 'ja_confirmado',
            deposito: depositoLocal,
          };
        }

        const statusGateway = await clienteAsaas.consultarStatusCobranca(paymentId);
        const statusValido =
          statusGateway.status === 'RECEIVED' ||
          statusGateway.status === 'CONFIRMED';

        if (!statusValido) {
          return {
            processado: true,
            acao: 'aguardando_confirmacao_gateway',
            deposito: depositoLocal,
          };
        }

        const efetivado = await efetivarConfirmacaoLocal(
          paymentId,
          statusGateway.valor,
          depositoLocal,
          payload,
        );

        return {
          processado: true,
          acao: efetivado.acao,
          deposito: efetivado.deposito,
          saldo: efetivado.saldo,
        };
      }

      if (payload.event === 'PAYMENT_OVERDUE') {
        const atualizado = await repositorioDeposito.atualizarStatusSemCredito(
          paymentId,
          'VENCIDO',
          payload,
        );
        return {
          processado: true,
          acao: 'marcado_vencido',
          deposito: atualizado ?? undefined,
        };
      }

      if (payload.event === 'PAYMENT_DELETED') {
        const atualizado = await repositorioDeposito.atualizarStatusSemCredito(
          paymentId,
          'CANCELADO',
          payload,
        );
        return {
          processado: true,
          acao: 'marcado_cancelado',
          deposito: atualizado ?? undefined,
        };
      }

      return { processado: true, acao: 'ignorado' };
    },

    async processarWebhookMercadoPago(entrada) {
      if (!mercadoPagoWebhookSecret.trim()) {
        throw new ErroAplicacao(
          'Webhook Mercado Pago temporariamente indisponível.',
          503,
          'WEBHOOK_NAO_CONFIGURADO',
        );
      }

      const dataPayload =
        entrada.payload.data && typeof entrada.payload.data === 'object'
          ? (entrada.payload.data as { id?: string | number })
          : undefined;

      const dataIdAssinatura = (
        entrada.dataIdQuery ||
        (dataPayload?.id !== undefined ? String(dataPayload.id) : '') ||
        ''
      ).trim();

      const assinaturaValida = verificarAssinaturaWebhookMercadoPago({
        xSignature: entrada.xSignature,
        xRequestId: entrada.xRequestId,
        dataId: dataIdAssinatura,
        segredo: mercadoPagoWebhookSecret,
      });

      if (!assinaturaValida) {
        throw new ErroAplicacao(
          'Assinatura HMAC do webhook Mercado Pago inválida.',
          401,
          'WEBHOOK_NAO_AUTORIZADO',
        );
      }

      const tipoEvento = String(
        entrada.payload.type ||
          entrada.tipoQuery ||
          entrada.payload.topic ||
          '',
      ).toLowerCase();
      const acaoEvento = String(entrada.payload.action || '').toLowerCase();

      const ehEventoPagamento =
        tipoEvento === 'payment' ||
        acaoEvento.startsWith('payment.') ||
        (!tipoEvento && !acaoEvento && Boolean(dataIdAssinatura));

      if (!ehEventoPagamento || !dataIdAssinatura) {
        return { processado: true, acao: 'ignorado' };
      }

      const depositoLocal =
        await repositorioDeposito.buscarPorAsaasCobrancaId(dataIdAssinatura);

      if (!depositoLocal) {
        return { processado: true, acao: 'deposito_desconhecido' };
      }

      return reconciliarDepositoMercadoPago(depositoLocal, entrada.payload);
    },

    async processarWebhookInfinitePay(entrada) {
      const tokenEsperado = infinitePayWebhookToken.trim();
      if (tokenEsperado) {
        const tokenRecebido = (entrada.tokenRecebido ?? '').trim();
        if (
          !tokenRecebido ||
          !tokensIguaisTempoConstante(tokenEsperado, tokenRecebido)
        ) {
          throw new ErroAplicacao(
            'Token do webhook InfinitePay inválido.',
            401,
            'WEBHOOK_NAO_AUTORIZADO',
          );
        }
      }

      const payload = entrada.payload;
      const dadosAninhados =
        payload.data && typeof payload.data === 'object'
          ? (payload.data as Record<string, unknown>)
          : undefined;
      const lerCampoTexto = (valor: unknown): string =>
        typeof valor === 'string'
          ? valor.trim()
          : typeof valor === 'number'
            ? String(valor)
            : '';

      const evento = (
        lerCampoTexto(payload.event) ||
        lerCampoTexto(payload.type) ||
        lerCampoTexto(dadosAninhados?.event)
      ).toLowerCase();
      const orderNsu =
        lerCampoTexto(payload.order_nsu) ||
        lerCampoTexto(dadosAninhados?.order_nsu);
      const slug =
        lerCampoTexto(payload.invoice_slug) ||
        lerCampoTexto(payload.slug) ||
        lerCampoTexto(dadosAninhados?.invoice_slug) ||
        lerCampoTexto(dadosAninhados?.slug);
      const transactionNsu =
        lerCampoTexto(payload.transaction_nsu) ||
        lerCampoTexto(dadosAninhados?.transaction_nsu);

      if (!orderNsu && !slug) {
        console.info('[Webhook InfinitePay] Ignorado: sem order_nsu ou slug.');
        return { processado: true, acao: 'ignorado' };
      }

      let depositoLocal = orderNsu
        ? await repositorioDeposito.buscarPorAsaasCobrancaId(orderNsu)
        : null;
      if (!depositoLocal && slug) {
        depositoLocal = await repositorioDeposito.buscarPorSlugInfinitePay(slug);
      }

      if (!depositoLocal) {
        console.warn(
          `[Webhook InfinitePay] Depósito desconhecido (orderNsu=${orderNsu || 'vazio'}, slug=${slug || 'vazio'}).`,
        );
        return { processado: true, acao: 'deposito_desconhecido' };
      }

      if (evento === 'canceled' || evento === 'cancelled') {
        const atualizado = await repositorioDeposito.atualizarStatusSemCredito(
          depositoLocal.asaasCobrancaId,
          'CANCELADO',
          payload,
        );
        console.info(
          `[Webhook InfinitePay] Processado (depositoId=${depositoLocal.id}, acao=marcado_cancelado, evento=${evento}).`,
        );
        return {
          processado: true,
          acao: 'marcado_cancelado',
          deposito: atualizado ?? depositoLocal,
        };
      }

      if (evento === 'refunded') {
        console.info(
          `[Webhook InfinitePay] Processado (depositoId=${depositoLocal.id}, acao=estorno_registrado, evento=${evento}).`,
        );
        return {
          processado: true,
          acao: 'estorno_registrado',
          deposito: depositoLocal,
        };
      }

      const resultado = await reconciliarDepositoInfinitePay(depositoLocal, {
        orderNsu: orderNsu || undefined,
        transactionNsu: transactionNsu || undefined,
        slug: slug || undefined,
        metadadosWebhook: payload,
      });

      console.info(
        `[Webhook InfinitePay] Processado (depositoId=${depositoLocal.id}, acao=${resultado.acao}, evento=${evento || 'padrao'}).`,
      );

      return resultado;
    },

    async verificarDepositoJogador(usuarioId, depositoId, extras) {
      const depositoLocal = await repositorioDeposito.buscarPorId(depositoId);
      if (!depositoLocal || depositoLocal.usuarioId !== usuarioId) {
        throw new ErroAplicacao(
          'Depósito não encontrado.',
          404,
          'DEPOSITO_NAO_ENCONTRADO',
        );
      }

      if (depositoLocal.status === 'CONFIRMADO') {
        return { acao: 'ja_confirmado', deposito: depositoLocal };
      }

      if (depositoLocal.status !== 'PENDENTE') {
        return {
          acao: `status_${depositoLocal.status.toLowerCase()}`,
          deposito: depositoLocal,
        };
      }

      if (depositoLocal.provedor === 'MERCADOPAGO') {
        const res = await reconciliarDepositoMercadoPago(depositoLocal);
        return {
          acao: res.acao,
          deposito: res.deposito ?? depositoLocal,
          saldo: res.saldo ?? null,
        };
      }

      if (depositoLocal.provedor === 'INFINITEPAY') {
        const res = await reconciliarDepositoInfinitePay(depositoLocal, extras);
        return {
          acao: res.acao,
          deposito: res.deposito ?? depositoLocal,
          saldo: res.saldo ?? null,
        };
      }

      const statusGateway = await clienteAsaas.consultarStatusCobranca(
        depositoLocal.asaasCobrancaId,
      );
      if (
        statusGateway.status === 'RECEIVED' ||
        statusGateway.status === 'CONFIRMED'
      ) {
        const efetivado = await efetivarConfirmacaoLocal(
          depositoLocal.asaasCobrancaId,
          statusGateway.valor,
          depositoLocal,
        );
        return {
          acao: efetivado.acao,
          deposito: efetivado.deposito,
          saldo: efetivado.saldo,
        };
      }

      return {
        acao: 'aguardando_confirmacao_gateway',
        deposito: depositoLocal,
      };
    },

    listarDepositosJogador(usuarioId, filtro) {
      return repositorioDeposito.listarPorUsuario(usuarioId, filtro);
    },

    listarDepositosAdmin(filtro) {
      return repositorioDeposito.listarTodos(filtro);
    },
  };
}
