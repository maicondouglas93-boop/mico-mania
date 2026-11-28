import { createHmac, timingSafeEqual } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';

export interface DadosCobrancaPixMercadoPago {
  valor: number;
  descricao: string;
  referenciaExterna: string;
  chaveIdempotencia: string;
  pagador: {
    nomeCompleto: string;
    email: string;
    cpf: string;
  };
  expiracaoMinutos?: number;
}

export interface ResultadoCobrancaPixMercadoPago {
  pagamentoId: string;
  clienteId: string;
  pixCopiaECola: string;
  qrCodeBase64: string;
  ticketUrl: string | null;
  expiraEm: string | null;
}

export interface StatusPagamentoMercadoPago {
  status: string;
  statusDetail: string | null;
  valor: number;
}

/**
 * Contrato injetável de comunicação com a API oficial v1 do Mercado Pago.
 */
export interface ClienteMercadoPago {
  criarCobrancaPix(
    dados: DadosCobrancaPixMercadoPago,
  ): Promise<ResultadoCobrancaPixMercadoPago>;
  consultarStatusPagamento(
    pagamentoId: string,
  ): Promise<StatusPagamentoMercadoPago>;
}

export interface OpcoesClienteMercadoPagoHttp {
  accessToken?: string;
  notificationUrl?: string;
  nomeEmpresa?: string;
  expiracaoMinutos?: number;
}

/**
 * Sanitiza o nome da empresa para o campo `statement_descriptor` (ASCII alfanumérico + espaços, até 22 caracteres).
 */
export function sanitizarStatementDescriptor(nome?: string): string | undefined {
  if (!nome) return undefined;
  const limpo = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 22)
    .trim();

  return limpo.length > 0 ? limpo : undefined;
}

export interface ParametrosAssinaturaMercadoPago {
  xSignature?: string;
  xRequestId?: string;
  dataId?: string;
  segredo: string;
}

function dividirNomeCompleto(nomeCompleto: string): {
  firstName: string;
  lastName: string;
} {
  const partes = nomeCompleto.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) {
    return { firstName: 'Cliente', lastName: 'MicoMania' };
  }
  if (partes.length === 1) {
    return { firstName: partes[0]!, lastName: 'MicoMania' };
  }
  return {
    firstName: partes[0]!,
    lastName: partes.slice(1).join(' '),
  };
}

/**
 * Verifica a assinatura HMAC-SHA256 oficial enviada pelo Mercado Pago nos cabeçalhos
 * `x-signature` (ts=...,v1=...) e `x-request-id`, montando o manifesto canônico.
 */
export function verificarAssinaturaWebhookMercadoPago(
  entrada: ParametrosAssinaturaMercadoPago,
): boolean {
  const segredo = entrada.segredo.trim();
  const xSignature = (entrada.xSignature ?? '').trim();
  if (!segredo || !xSignature) {
    return false;
  }

  let ts = '';
  let v1 = '';
  for (const parte of xSignature.split(',')) {
    const idx = parte.indexOf('=');
    if (idx === -1) continue;
    const chave = parte.slice(0, idx).trim();
    const valor = parte.slice(idx + 1).trim();
    if (chave === 'ts') ts = valor;
    if (chave === 'v1') v1 = valor.toLowerCase();
  }

  if (!ts || !v1 || !/^[a-f0-9]{64}$/.test(v1)) {
    return false;
  }

  const segmentos: string[] = [];
  const dataId = (entrada.dataId ?? '').trim();
  const xRequestId = (entrada.xRequestId ?? '').trim();

  if (dataId) {
    segmentos.push(`id:${dataId.toLowerCase()}`);
  }
  if (xRequestId) {
    segmentos.push(`request-id:${xRequestId}`);
  }
  segmentos.push(`ts:${ts}`);

  const manifesto = `${segmentos.join(';')};`;
  const calculadoHex = createHmac('sha256', segredo)
    .update(manifesto)
    .digest('hex')
    .toLowerCase();

  const bufEsperado = Buffer.from(calculadoHex, 'utf8');
  const bufRecebido = Buffer.from(v1, 'utf8');
  if (bufEsperado.length !== bufRecebido.length) {
    return false;
  }

  return timingSafeEqual(bufEsperado, bufRecebido);
}

/**
 * Implementação HTTP oficial da API v1/payments do Mercado Pago (Pix).
 */
export function criarClienteMercadoPagoHttp(
  opcoes: OpcoesClienteMercadoPagoHttp = {},
): ClienteMercadoPago {
  const accessToken = (opcoes.accessToken ?? '').trim();
  const notificationUrl = (opcoes.notificationUrl ?? '').trim();
  const statementDescriptor = sanitizarStatementDescriptor(opcoes.nomeEmpresa);
  const expiracaoPadraoMinutos = opcoes.expiracaoMinutos ?? 30;
  const urlBase = 'https://api.mercadopago.com/v1';

  async function requisitarMercadoPago<T>(
    caminho: string,
    metodo: 'GET' | 'POST',
    corpo?: unknown,
    chaveIdempotencia?: string,
  ): Promise<T> {
    if (!accessToken) {
      throw new ErroAplicacao(
        'Serviço de pagamentos Pix (Mercado Pago) temporariamente indisponível. Configure MERCADOPAGO_ACCESS_TOKEN.',
        503,
        'PAGAMENTO_INDISPONIVEL',
      );
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };
    if (chaveIdempotencia) {
      headers['X-Idempotency-Key'] = chaveIdempotencia;
    }

    const resposta = await fetch(`${urlBase}${caminho}`, {
      method: metodo,
      headers,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });

    const dados = (await resposta.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (!resposta.ok) {
      console.error(
        `[Mercado Pago Pix] Falha na comunicação externa (HTTP ${resposta.status}).`,
      );
      throw new ErroAplicacao(
        'Não foi possível processar o pagamento Pix no Mercado Pago no momento.',
        502,
        'ERRO_PROCESSAMENTO_PIX',
      );
    }

    return dados as T;
  }

  return {
    async criarCobrancaPix(dados) {
      const minutos = dados.expiracaoMinutos ?? expiracaoPadraoMinutos;
      const expiraIso = new Date(Date.now() + minutos * 60_000).toISOString();
      const { firstName, lastName } = dividirNomeCompleto(
        dados.pagador.nomeCompleto,
      );
      const cpfLimpo = dados.pagador.cpf.replace(/\D/g, '');

      const corpo: Record<string, unknown> = {
        transaction_amount: dados.valor,
        description: dados.descricao,
        payment_method_id: 'pix',
        external_reference: dados.referenciaExterna,
        date_of_expiration: expiraIso,
        payer: {
          email: dados.pagador.email,
          first_name: firstName,
          last_name: lastName,
          identification: {
            type: 'CPF',
            number: cpfLimpo,
          },
        },
      };

      if (notificationUrl.startsWith('https://')) {
        corpo.notification_url = notificationUrl;
      }
      if (statementDescriptor) {
        corpo.statement_descriptor = statementDescriptor;
      }

      const resposta = await requisitarMercadoPago<{
        id?: number | string;
        date_of_expiration?: string;
        payer?: { id?: number | string };
        point_of_interaction?: {
          transaction_data?: {
            qr_code?: string;
            qr_code_base64?: string;
            ticket_url?: string;
          };
        };
      }>('/payments', 'POST', corpo, dados.chaveIdempotencia);

      const txData = resposta.point_of_interaction?.transaction_data;
      if (!resposta.id || !txData?.qr_code || !txData?.qr_code_base64) {
        throw new ErroAplicacao(
          'Resposta incompleta do Mercado Pago ao gerar QR Code Pix.',
          502,
          'ERRO_PROCESSAMENTO_PIX',
        );
      }

      return {
        pagamentoId: String(resposta.id),
        clienteId: resposta.payer?.id ? String(resposta.payer.id) : 'mp-pix',
        pixCopiaECola: txData.qr_code,
        qrCodeBase64: txData.qr_code_base64,
        ticketUrl: txData.ticket_url ?? null,
        expiraEm: resposta.date_of_expiration ?? expiraIso,
      };
    },

    async consultarStatusPagamento(pagamentoId) {
      const resposta = await requisitarMercadoPago<{
        status?: string;
        status_detail?: string;
        transaction_amount?: number;
      }>(`/payments/${encodeURIComponent(pagamentoId)}`, 'GET');

      return {
        status: String(resposta.status ?? ''),
        statusDetail: resposta.status_detail ?? null,
        valor: Number(resposta.transaction_amount ?? 0),
      };
    },
  };
}
