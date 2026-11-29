import { ErroAplicacao } from '../intermediarios/tratadorErros';

export interface DadosCriarLinkInfinitePay {
  valorCentavos: number;
  descricao: string;
  orderNsu: string;
  pagador: {
    nomeCompleto: string;
    email: string;
  };
}

export interface ResultadoLinkInfinitePay {
  orderNsu: string;
  checkoutUrl: string;
  slug: string | null;
}

export interface EntradaConsultarPagamentoInfinitePay {
  orderNsu: string;
  handle?: string | null;
  transactionNsu?: string | null;
  slug?: string | null;
}

export interface StatusPagamentoInfinitePay {
  pago: boolean;
  valorCentavos: number;
  valorPagoCentavos: number;
  metodoCaptura: string | null;
  parcelas: number | null;
}

/**
 * Contrato injetável de comunicação com o Checkout Integrado da InfinitePay.
 */
export interface ClienteInfinitePay {
  criarLinkCheckout(
    dados: DadosCriarLinkInfinitePay,
  ): Promise<ResultadoLinkInfinitePay>;
  consultarStatusPagamento(
    entrada: EntradaConsultarPagamentoInfinitePay,
  ): Promise<StatusPagamentoInfinitePay>;
}

export interface OpcoesClienteInfinitePayHttp {
  apiKey?: string;
  handle?: string;
  redirectUrl?: string;
  webhookUrl?: string;
}

/**
 * Extrai a InfiniteTag (handle) a partir da URL do Checkout InfinitePay.
 */
export function extrairHandleCheckoutInfinitePay(
  url?: string | null,
): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    const segmentos = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    if (segmentos.length < 2) {
      return null;
    }
    const handleExtraido = segmentos[0]!.replace(/^\$+/, '');
    return handleExtraido || null;
  } catch {
    return null;
  }
}

/**
 * Extrai o slug da fatura a partir da URL do Checkout InfinitePay.
 */
export function extrairSlugCheckoutInfinitePay(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    const segmentos = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    return segmentos.length > 0 ? segmentos[segmentos.length - 1]! : null;
  } catch {
    return null;
  }
}

/**
 * Implementação HTTP oficial do Checkout Integrado da InfinitePay (/links e /payment_check).
 */
export function criarClienteInfinitePayHttp(
  opcoes: OpcoesClienteInfinitePayHttp = {},
): ClienteInfinitePay {
  const apiKey = (opcoes.apiKey ?? '').trim();
  const handle = (opcoes.handle ?? '').trim().replace(/^\$+/, '');
  const redirectUrl = (opcoes.redirectUrl ?? '').trim();
  const webhookUrl = (opcoes.webhookUrl ?? '').trim();
  const urlBase = 'https://api.checkout.infinitepay.io';

  async function requisitarInfinitePay<T>(
    caminho: string,
    corpo: Record<string, unknown>,
  ): Promise<T> {
    if (!apiKey && !handle) {
      throw new ErroAplicacao(
        'Serviço de pagamentos InfinitePay temporariamente indisponível. Configure INFINITEPAY_API_KEY ou INFINITEPAY_HANDLE.',
        503,
        'PAGAMENTO_INDISPONIVEL',
      );
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers['X-Api-Key'] = apiKey;
    }

    const resposta = await fetch(`${urlBase}${caminho}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(corpo),
    });

    const dados = (await resposta.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (!resposta.ok) {
      console.error(
        `[InfinitePay Checkout] Falha na comunicação externa (HTTP ${resposta.status}).`,
      );
      throw new ErroAplicacao(
        'Não foi possível processar o pagamento na InfinitePay no momento.',
        502,
        'ERRO_PROCESSAMENTO_PIX',
      );
    }

    return dados as T;
  }

  return {
    async criarLinkCheckout(dados) {
      const corpo: Record<string, unknown> = {
        order_nsu: dados.orderNsu,
        items: [
          {
            quantity: 1,
            price: dados.valorCentavos,
            description: dados.descricao,
          },
        ],
        customer: {
          name: dados.pagador.nomeCompleto,
          email: dados.pagador.email,
        },
      };

      if (handle) {
        corpo.handle = handle;
      }
      if (redirectUrl.startsWith('https://')) {
        corpo.redirect_url = redirectUrl;
      }
      if (webhookUrl.startsWith('https://')) {
        corpo.webhook_url = webhookUrl;
        corpo.webhook = {
          url: webhookUrl,
          events: ['paid', 'settled', 'refunded', 'canceled'],
        };
      }
      corpo.options = {
        single_payment: true,
        require_delivery_address: false,
      };

      const resposta = await requisitarInfinitePay<{
        url?: string;
        slug?: string;
        invoice_slug?: string;
      }>('/links', corpo);

      const url = typeof resposta.url === 'string' ? resposta.url.trim() : '';
      if (!url.startsWith('https://')) {
        throw new ErroAplicacao(
          'Resposta incompleta da InfinitePay ao gerar o link de pagamento.',
          502,
          'ERRO_PROCESSAMENTO_PIX',
        );
      }

      const slug =
        (typeof resposta.slug === 'string' && resposta.slug.trim()) ||
        (typeof resposta.invoice_slug === 'string' &&
          resposta.invoice_slug.trim()) ||
        extrairSlugCheckoutInfinitePay(url);

      return {
        orderNsu: dados.orderNsu,
        checkoutUrl: url,
        slug,
      };
    },

    async consultarStatusPagamento(entrada) {
      const handleEfetivo =
        (entrada.handle ?? '').trim().replace(/^\$+/, '') || handle;
      const corpo: Record<string, unknown> = {
        order_nsu: entrada.orderNsu,
      };
      if (handleEfetivo) {
        corpo.handle = handleEfetivo;
      }
      if (entrada.transactionNsu?.trim()) {
        corpo.transaction_nsu = entrada.transactionNsu.trim();
      }
      if (entrada.slug?.trim()) {
        corpo.slug = entrada.slug.trim();
      }

      const resposta = await requisitarInfinitePay<{
        success?: boolean;
        paid?: boolean;
        amount?: number | string;
        paid_amount?: number | string;
        capture_method?: string;
        installments?: number | string;
      }>('/payment_check', corpo);

      if (resposta.success === false) {
        console.warn(
          `[InfinitePay Checkout] payment_check retornou success=false (order_nsu=${entrada.orderNsu}, hasHandle=${Boolean(handleEfetivo)}, hasTx=${Boolean(entrada.transactionNsu?.trim())}, hasSlug=${Boolean(entrada.slug?.trim())}).`,
        );
      }

      const valorCentavos = Number(resposta.amount ?? 0);
      const valorPagoCentavos = Number(
        resposta.paid_amount ?? resposta.amount ?? 0,
      );

      return {
        pago: resposta.paid === true,
        valorCentavos: Number.isFinite(valorCentavos) ? valorCentavos : 0,
        valorPagoCentavos: Number.isFinite(valorPagoCentavos)
          ? valorPagoCentavos
          : 0,
        metodoCaptura:
          typeof resposta.capture_method === 'string'
            ? resposta.capture_method
            : null,
        parcelas:
          resposta.installments !== undefined && resposta.installments !== null
            ? Number(resposta.installments)
            : null,
      };
    },
  };
}
