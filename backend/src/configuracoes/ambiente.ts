import dotenv from 'dotenv';
import { z } from 'zod';
import { ModoOperacao } from '../modelos/saudeModelo';

dotenv.config({ quiet: true });

function ehUrlPostgresValida(valor: string): boolean {
  return valor.startsWith('postgresql://') || valor.startsWith('postgres://');
}

const esquemaAmbiente = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MODO_OPERACAO: z.enum(['sandbox', 'producao']).default('sandbox'),
  PORT: z.coerce
    .number()
    .int('PORT deve ser um número inteiro.')
    .min(1, 'PORT deve ser maior ou igual a 1.')
    .max(65535, 'PORT deve ser menor ou igual a 65535.')
    .default(3333),
  DATABASE_URL: z
    .string({ error: 'DATABASE_URL é obrigatória.' })
    .trim()
    .min(1, 'DATABASE_URL é obrigatória.')
    .refine(ehUrlPostgresValida, {
      message: 'DATABASE_URL deve iniciar com postgresql:// ou postgres://.',
    }),
  DIRECT_URL: z
    .string({ error: 'DIRECT_URL é obrigatória.' })
    .trim()
    .min(1, 'DIRECT_URL é obrigatória.')
    .refine(ehUrlPostgresValida, {
      message: 'DIRECT_URL deve iniciar com postgresql:// ou postgres://.',
    }),
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET é obrigatório.' })
    .trim()
    .min(32, 'JWT_SECRET deve conter no mínimo 32 caracteres.'),
  JWT_EXPIRACAO: z.string().trim().min(1, 'JWT_EXPIRACAO é obrigatório.').default('15m'),
  CORS_ORIGINS: z.string().trim().default('http://localhost:3000,http://localhost:3001'),
  PROVEDOR_DEPOSITO: z
    .enum(['mercadopago', 'asaas', 'infinitepay'])
    .default('mercadopago'),
  MERCADOPAGO_ACCESS_TOKEN: z.string().trim().optional().default(''),
  MERCADOPAGO_WEBHOOK_SECRET: z.string().trim().optional().default(''),
  MERCADOPAGO_NOTIFICATION_URL: z.string().trim().optional().default(''),
  MERCADOPAGO_NOME_EMPRESA: z.string().trim().max(40).optional().default(''),
  MERCADOPAGO_DESCRICAO_PIX: z
    .string()
    .trim()
    .max(120)
    .optional()
    .default('Depósito Mico Mania'),
  MERCADOPAGO_EXPIRACAO_MINUTOS: z.coerce
    .number()
    .int('MERCADOPAGO_EXPIRACAO_MINUTOS deve ser inteiro.')
    .min(5)
    .max(1440)
    .default(30),
  INFINITEPAY_API_KEY: z.string().trim().optional().default(''),
  INFINITEPAY_HANDLE: z.string().trim().optional().default(''),
  INFINITEPAY_REDIRECT_URL: z.string().trim().optional().default(''),
  INFINITEPAY_WEBHOOK_URL: z.string().trim().optional().default(''),
  INFINITEPAY_WEBHOOK_TOKEN: z.string().trim().optional().default(''),
  INFINITEPAY_DESCRICAO: z
    .string()
    .trim()
    .max(120)
    .optional()
    .default('Recarga Mico Mania'),
  ASAAS_AMBIENTE: z.enum(['sandbox', 'production']).default('sandbox'),
  ASAAS_API_KEY: z.string().trim().optional().default(''),
  ASAAS_WEBHOOK_TOKEN: z.string().trim().optional().default(''),
});

/**
 * Configuração validada e tipada das variáveis de ambiente do backend.
 */
export interface ConfiguracaoAmbiente {
  nodeEnv: 'development' | 'test' | 'production';
  modoOperacao: ModoOperacao;
  porta: number;
  databaseUrl: string;
  directUrl: string;
  jwtSecret: string;
  jwtExpiracao: string;
  origensCors: string[];
  provedorDeposito: 'mercadopago' | 'asaas' | 'infinitepay';
  mercadoPagoAccessToken: string;
  mercadoPagoWebhookSecret: string;
  mercadoPagoNotificationUrl: string;
  mercadoPagoNomeEmpresa: string;
  mercadoPagoDescricaoPix: string;
  mercadoPagoExpiracaoMinutos: number;
  infinitePayApiKey: string;
  infinitePayHandle: string;
  infinitePayRedirectUrl: string;
  infinitePayWebhookUrl: string;
  infinitePayWebhookToken: string;
  infinitePayDescricao: string;
  asaasAmbiente: 'sandbox' | 'production';
  asaasApiKey: string;
  asaasWebhookToken: string;
}

/**
 * Valida um dicionário de variáveis de ambiente usando Zod.
 * Lança erro descritivo em português caso alguma variável obrigatória esteja ausente ou inválida.
 */
export function validarAmbiente(
  variaveis: Record<string, string | undefined>,
): ConfiguracaoAmbiente {
  const resultado = esquemaAmbiente.safeParse(variaveis);

  if (!resultado.success) {
    const errosFormatados = resultado.error.issues
      .map((issue) => `- ${issue.path.join('.') || 'ambiente'}: ${issue.message}`)
      .join('\n');

    throw new Error(
      `Falha na validação das variáveis de ambiente:\n${errosFormatados}`,
    );
  }

  const dados = resultado.data;
  const origensCors = dados.CORS_ORIGINS.split(',')
    .map((origem) => origem.trim())
    .filter((origem) => origem.length > 0);

  if (origensCors.length === 0) {
    throw new Error(
      'Falha na validação das variáveis de ambiente:\n- CORS_ORIGINS: informe ao menos uma origem permitida.',
    );
  }

  return {
    nodeEnv: dados.NODE_ENV,
    modoOperacao: dados.MODO_OPERACAO,
    porta: dados.PORT,
    databaseUrl: dados.DATABASE_URL,
    directUrl: dados.DIRECT_URL,
    jwtSecret: dados.JWT_SECRET,
    jwtExpiracao: dados.JWT_EXPIRACAO,
    origensCors,
    provedorDeposito: dados.PROVEDOR_DEPOSITO,
    mercadoPagoAccessToken: dados.MERCADOPAGO_ACCESS_TOKEN,
    mercadoPagoWebhookSecret: dados.MERCADOPAGO_WEBHOOK_SECRET,
    mercadoPagoNotificationUrl: dados.MERCADOPAGO_NOTIFICATION_URL,
    mercadoPagoNomeEmpresa: dados.MERCADOPAGO_NOME_EMPRESA,
    mercadoPagoDescricaoPix: dados.MERCADOPAGO_DESCRICAO_PIX,
    mercadoPagoExpiracaoMinutos: dados.MERCADOPAGO_EXPIRACAO_MINUTOS,
    infinitePayApiKey: dados.INFINITEPAY_API_KEY,
    infinitePayHandle: dados.INFINITEPAY_HANDLE,
    infinitePayRedirectUrl: dados.INFINITEPAY_REDIRECT_URL,
    infinitePayWebhookUrl: dados.INFINITEPAY_WEBHOOK_URL,
    infinitePayWebhookToken: dados.INFINITEPAY_WEBHOOK_TOKEN,
    infinitePayDescricao: dados.INFINITEPAY_DESCRICAO,
    asaasAmbiente: dados.ASAAS_AMBIENTE,
    asaasApiKey: dados.ASAAS_API_KEY,
    asaasWebhookToken: dados.ASAAS_WEBHOOK_TOKEN,
  };
}

let cacheAmbiente: ConfiguracaoAmbiente | null = null;

/**
 * Retorna a configuração validada de ambiente a partir de process.env (com cache).
 */
export function obterAmbiente(): ConfiguracaoAmbiente {
  if (!cacheAmbiente) {
    cacheAmbiente = validarAmbiente(process.env);
  }

  return cacheAmbiente;
}
