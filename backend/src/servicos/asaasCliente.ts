import { ErroAplicacao } from '../intermediarios/tratadorErros';

export interface DadosClienteAsaas {
  nomeCompleto: string;
  email: string;
  cpf: string;
  asaasClienteIdAtual?: string | null;
}

export interface DadosCobrancaPixAsaas {
  asaasClienteId: string;
  valor: number;
  descricao: string;
  referenciaExterna: string;
  dataVencimento: string;
}

export interface ResultadoCobrancaPixAsaas {
  asaasCobrancaId: string;
  pixCopiaECola: string;
  qrCodeBase64: string;
  expiraEm: string | null;
}

export interface StatusCobrancaAsaas {
  status: string;
  valor: number;
}

/**
 * Contrato injetável de comunicação com a API do gateway Asaas.
 */
export interface ClienteAsaas {
  garantirCliente(dados: DadosClienteAsaas): Promise<string>;
  criarCobrancaPix(
    dados: DadosCobrancaPixAsaas,
  ): Promise<ResultadoCobrancaPixAsaas>;
  consultarStatusCobranca(
    asaasCobrancaId: string,
  ): Promise<StatusCobrancaAsaas>;
}

export interface OpcoesClienteAsaasHttp {
  apiKey?: string;
  ambiente?: 'sandbox' | 'production';
}

/**
 * Implementação HTTP oficial da API v3 do Asaas (Sandbox ou Produção).
 */
export function criarClienteAsaasHttp(
  opcoes: OpcoesClienteAsaasHttp = {},
): ClienteAsaas {
  const apiKey = (opcoes.apiKey ?? '').trim();
  const ambiente = opcoes.ambiente ?? 'sandbox';
  const urlBase =
    ambiente === 'production'
      ? 'https://api.asaas.com/v3'
      : 'https://api-sandbox.asaas.com/v3';

  async function requisitarAsaas<T>(
    caminho: string,
    metodo: 'GET' | 'POST',
    corpo?: unknown,
  ): Promise<T> {
    if (!apiKey) {
      throw new ErroAplicacao(
        'Serviço de pagamentos Pix temporariamente indisponível.',
        503,
        'PAGAMENTO_INDISPONIVEL',
      );
    }

    const resposta = await fetch(`${urlBase}${caminho}`, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        access_token: apiKey,
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });

    const dados = (await resposta.json().catch(() => ({}))) as {
      errors?: { description?: string }[];
    };

    if (!resposta.ok) {
      console.error(
        `[Pagamentos Pix] Falha na comunicação externa (HTTP ${resposta.status}).`,
      );
      throw new ErroAplicacao(
        'Não foi possível processar a cobrança Pix no momento.',
        502,
        'ERRO_PROCESSAMENTO_PIX',
      );
    }

    return dados as T;
  }

  return {
    async garantirCliente(dados) {
      if (dados.asaasClienteIdAtual) {
        return dados.asaasClienteIdAtual;
      }

      const busca = await requisitarAsaas<{ data?: { id: string }[] }>(
        `/customers?cpfCnpj=${encodeURIComponent(dados.cpf)}`,
        'GET',
      );

      if (busca.data && busca.data.length > 0 && busca.data[0]?.id) {
        return busca.data[0].id;
      }

      const criado = await requisitarAsaas<{ id: string }>('/customers', 'POST', {
        name: dados.nomeCompleto,
        email: dados.email,
        cpfCnpj: dados.cpf,
      });

      return criado.id;
    },

    async criarCobrancaPix(dados) {
      const cobranca = await requisitarAsaas<{ id: string }>(
        '/payments',
        'POST',
        {
          customer: dados.asaasClienteId,
          billingType: 'PIX',
          value: dados.valor,
          dueDate: dados.dataVencimento,
          description: dados.descricao,
          externalReference: dados.referenciaExterna,
        },
      );

      const qr = await requisitarAsaas<{
        encodedImage: string;
        payload: string;
        expirationDate?: string;
      }>(`/payments/${encodeURIComponent(cobranca.id)}/pixQrCode`, 'GET');

      return {
        asaasCobrancaId: cobranca.id,
        pixCopiaECola: qr.payload,
        qrCodeBase64: qr.encodedImage,
        expiraEm: qr.expirationDate ?? null,
      };
    },

    async consultarStatusCobranca(asaasCobrancaId) {
      const cobranca = await requisitarAsaas<{ status: string; value: number }>(
        `/payments/${encodeURIComponent(asaasCobrancaId)}`,
        'GET',
      );

      return {
        status: cobranca.status,
        valor: cobranca.value,
      };
    },
  };
}
