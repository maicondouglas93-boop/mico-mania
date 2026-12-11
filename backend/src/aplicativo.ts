import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { obterPrisma } from './configuracoes/bancoDados';
import {
  ErroCors,
  rotaNaoEncontrada,
  tratadorErros,
} from './intermediarios/tratadorErros';
import { criarRepositorioAuditoriaPrisma } from './modelos/auditoriaModelo';
import { criarRepositorioCacaNiquelPrisma } from './modelos/cacaNiquelModelo';
import { criarRepositorioCampoMinadoPrisma } from './modelos/campoMinadoModelo';
import { criarRepositorioCarteiraPrisma } from './modelos/carteiraModelo';
import { criarRepositorioCrashFoguetePrisma } from './modelos/crashFogueteModelo';
import { criarRepositorioDadoJustoPrisma } from './modelos/dadoJustoModelo';
import { criarRepositorioDepositoPrisma } from './modelos/depositoModelo';
import { criarRepositorioFinanceiroPrisma } from './modelos/financeiroModelo';
import { criarRepositorioIndicacaoPrisma } from './modelos/indicacaoModelo';
import { criarRepositorioPlinkoPrisma } from './modelos/plinkoModelo';
import { criarRepositorioPenaltiPrisma } from './modelos/penaltiMicoModelo';
import { criarRepositorioHiLoPrisma } from './modelos/hiloMicoModelo';
import { criarRepositorioCofrePrisma } from './modelos/cofreMicoModelo';
import { criarRepositorioCorridaPrisma } from './modelos/corridaMicoModelo';
import { criarRepositorioCodigoPrisma } from './modelos/codigoMicoModelo';
import { criarRepositorioMicoOlimpoPrisma } from './modelos/micoOlimpoModelo';
import { criarRepositorioKenoPrisma } from './modelos/kenoMicoModelo';
import { criarRepositorioRaspadinhaPrisma } from './modelos/raspadinhaMicoModelo';
import { criarRepositorioRodaPrisma } from './modelos/rodaMicoModelo';
import { criarRepositorioRoletaPrisma } from './modelos/roletaModelo';
import { criarRepositorioSaquePrisma } from './modelos/saqueModelo';
import { criarRepositorioTorrePrisma } from './modelos/torreMicoModelo';
import { ModoOperacao } from './modelos/saudeModelo';
import { criarRepositorioRecuperacaoSenhaPrisma } from './modelos/recuperacaoSenhaModelo';
import { criarRepositorioSessaoPrisma } from './modelos/sessaoModelo';
import { criarRepositorioTigreDaSortePrisma } from './modelos/tigreDaSorteModelo';
import { criarRepositorioUsuarioPrisma } from './modelos/usuarioModelo';
import {
  criarRotasApi,
  OpcoesLimitesRequisicoes,
  RepositoriosApi,
} from './rotas/indiceRotas';
import { ClienteAsaas, criarClienteAsaasHttp } from './servicos/asaasCliente';
import {
  ClienteInfinitePay,
  criarClienteInfinitePayHttp,
} from './servicos/infinitePayCliente';
import {
  ClienteMercadoPago,
  criarClienteMercadoPagoHttp,
} from './servicos/mercadoPagoCliente';
import { SimboloCacaNiquel } from './utilitarios/cacaNiquel';
import { GradeTigre } from './utilitarios/tigreDaSorte';
import type { RiscoRaspadinha, SorteioRaspadinha } from './utilitarios/raspadinhaMico';
import type { AvaliadorGiroOlimpoFn } from './servicos/micoOlimpoServico';

const SEGREDO_JWT_APENAS_TESTE =
  'segredo_exclusivo_para_suite_de_testes_automatizados_32';

/**
 * Opções de configuração para montar a instância do Express.
 */
export interface OpcoesAplicativo {
  origensCors?: string[];
  ambienteExecucao?: string;
  modoOperacao?: ModoOperacao;
  verificarBancoDados?: () => Promise<boolean>;
  jwtSecret?: string;
  jwtExpiracao?: string;
  repositorios?: RepositoriosApi;
  provedorDeposito?: 'mercadopago' | 'asaas' | 'infinitepay';
  clienteMercadoPago?: ClienteMercadoPago;
  mercadoPagoAccessToken?: string;
  mercadoPagoWebhookSecret?: string;
  mercadoPagoNotificationUrl?: string;
  mercadoPagoNomeEmpresa?: string;
  mercadoPagoDescricaoPix?: string;
  mercadoPagoExpiracaoMinutos?: number;
  clienteInfinitePay?: ClienteInfinitePay;
  infinitePayApiKey?: string;
  infinitePayHandle?: string;
  infinitePayRedirectUrl?: string;
  infinitePayWebhookUrl?: string;
  infinitePayWebhookToken?: string;
  infinitePayDescricao?: string;
  clienteAsaas?: ClienteAsaas;
  asaasApiKey?: string;
  asaasAmbiente?: 'sandbox' | 'production';
  asaasWebhookToken?: string;
  limitesRequisicoes?: OpcoesLimitesRequisicoes;
  sortearNumeroRoleta?: () => number;
  sortearNumeroDado?: () => number;
  sortearRolosCacaNiquel?: () => [
    SimboloCacaNiquel,
    SimboloCacaNiquel,
    SimboloCacaNiquel,
  ];
  sortearGradeTigre?: () => GradeTigre;
  sortearMinasCampoMinado?: (quantidadeMinas: number) => number[];
  sortearPontoCrash?: (rtpPercentual: number) => number;
  sortearCaminhoPlinko?: (linhas: 8 | 12 | 16) => ('E' | 'D')[];
  sortearArmadilhasTorre?: (dificuldade: 'FACIL' | 'MEDIO' | 'DIFICIL' | 'EXTREMO') => number[][];
  sortearSegmentoRoda?: (segmentos: 10 | 20 | 30) => number;
  sortearDefesasPenalti?: (dificuldade: 'FACIL' | 'MEDIO' | 'DIFICIL') => number[][];
  sortearNumerosKeno?: () => number[];
  sortearBilheteRaspadinha?: (risco: RiscoRaspadinha) => SorteioRaspadinha;
  sortearCartasHiLo?: () => number[];
  avaliarGiroMicoOlimpo?: AvaliadorGiroOlimpoFn;
  obterAgoraMsCrash?: () => number;
}

function resolverRepositorios(
  repositoriosCustomizados?: RepositoriosApi,
  obterAgoraMsCrash?: () => number,
): RepositoriosApi {
  if (repositoriosCustomizados) {
    return repositoriosCustomizados;
  }

  const prisma = obterPrisma();
  return {
    usuario: criarRepositorioUsuarioPrisma(prisma),
    carteira: criarRepositorioCarteiraPrisma(prisma),
    saque: criarRepositorioSaquePrisma(prisma),
    roleta: criarRepositorioRoletaPrisma(prisma),
    dadoJusto: criarRepositorioDadoJustoPrisma(prisma),
    cacaNiquel: criarRepositorioCacaNiquelPrisma(prisma),
    tigreDaSorte: criarRepositorioTigreDaSortePrisma(prisma),
    campoMinado: criarRepositorioCampoMinadoPrisma(prisma),
    crashFoguete: criarRepositorioCrashFoguetePrisma(prisma, obterAgoraMsCrash),
    plinko: criarRepositorioPlinkoPrisma(prisma),
    torre: criarRepositorioTorrePrisma(prisma),
    roda: criarRepositorioRodaPrisma(prisma),
    penalti: criarRepositorioPenaltiPrisma(prisma),
    keno: criarRepositorioKenoPrisma(prisma),
    raspadinha: criarRepositorioRaspadinhaPrisma(prisma),
    hilo: criarRepositorioHiLoPrisma(prisma),
    cofre: criarRepositorioCofrePrisma(prisma),
    corrida: criarRepositorioCorridaPrisma(prisma),
    codigo: criarRepositorioCodigoPrisma(prisma),
    micoOlimpo: criarRepositorioMicoOlimpoPrisma(prisma),
    auditoria: criarRepositorioAuditoriaPrisma(prisma),
    deposito: criarRepositorioDepositoPrisma(prisma),
    financeiro: criarRepositorioFinanceiroPrisma(prisma),
    indicacao: criarRepositorioIndicacaoPrisma(prisma),
    sessao: criarRepositorioSessaoPrisma(prisma),
    recuperacaoSenha: criarRepositorioRecuperacaoSenhaPrisma(prisma),
  };
}

function resolverJwtSecret(opcoes: OpcoesAplicativo): string {
  if (opcoes.jwtSecret && opcoes.jwtSecret.trim().length >= 32) {
    return opcoes.jwtSecret;
  }

  const secretEnv = process.env.JWT_SECRET?.trim();
  if (secretEnv && secretEnv.length >= 32) {
    return secretEnv;
  }

  const ehAmbienteTeste =
    opcoes.ambienteExecucao === 'test' || process.env.NODE_ENV === 'test';
  if (ehAmbienteTeste) {
    return SEGREDO_JWT_APENAS_TESTE;
  }

  throw new Error(
    'JWT_SECRET não configurado ou menor que 32 caracteres ao inicializar o aplicativo.',
  );
}

/**
 * Constrói e configura o aplicativo Express com cabeçalhos de segurança,
 * CORS restritivo, parseamento JSON e rotas MVC sob /api.
 */
export function criarAplicativo(opcoes: OpcoesAplicativo = {}): Express {
  const aplicativo = express();
  const origensPermitidas = opcoes.origensCors ?? [
    'http://localhost:3000',
    'http://localhost:3001',
  ];

  const jwtSecret = resolverJwtSecret(opcoes);
  // Token de acesso curto; a continuidade do login vem da sessão renovável (cookie HttpOnly).
  const jwtExpiracao = opcoes.jwtExpiracao ?? process.env.JWT_EXPIRACAO ?? '15m';
  const ambienteEfetivo = opcoes.ambienteExecucao ?? process.env.NODE_ENV;
  const cookieSeguro =
    process.env.COOKIE_SEGURO !== undefined
      ? process.env.COOKIE_SEGURO === 'true'
      : ambienteEfetivo === 'production';
  const duracaoSessaoDias = Number(process.env.SESSAO_DURACAO_DIAS) || 30;
  const repositorios = resolverRepositorios(
    opcoes.repositorios,
    opcoes.obterAgoraMsCrash,
  );
  const provedorDeposito =
    opcoes.provedorDeposito ??
    (opcoes.clienteMercadoPago
      ? 'mercadopago'
      : opcoes.clienteInfinitePay
        ? 'infinitepay'
        : opcoes.clienteAsaas
          ? 'asaas'
          : process.env.PROVEDOR_DEPOSITO === 'infinitepay'
            ? 'infinitepay'
            : process.env.PROVEDOR_DEPOSITO === 'asaas'
              ? 'asaas'
              : 'mercadopago');
  const clienteMercadoPago =
    opcoes.clienteMercadoPago ??
    criarClienteMercadoPagoHttp({
      accessToken:
        opcoes.mercadoPagoAccessToken ?? process.env.MERCADOPAGO_ACCESS_TOKEN,
      notificationUrl:
        opcoes.mercadoPagoNotificationUrl ??
        process.env.MERCADOPAGO_NOTIFICATION_URL,
      nomeEmpresa:
        opcoes.mercadoPagoNomeEmpresa ?? process.env.MERCADOPAGO_NOME_EMPRESA,
      expiracaoMinutos: opcoes.mercadoPagoExpiracaoMinutos,
    });
  const mercadoPagoDescricaoPix =
    opcoes.mercadoPagoDescricaoPix ??
    process.env.MERCADOPAGO_DESCRICAO_PIX ??
    'Depósito Mico Mania';
  const mercadoPagoWebhookSecret =
    opcoes.mercadoPagoWebhookSecret ??
    process.env.MERCADOPAGO_WEBHOOK_SECRET ??
    '';
  const clienteInfinitePay =
    opcoes.clienteInfinitePay ??
    criarClienteInfinitePayHttp({
      apiKey: opcoes.infinitePayApiKey ?? process.env.INFINITEPAY_API_KEY,
      handle: opcoes.infinitePayHandle ?? process.env.INFINITEPAY_HANDLE,
      redirectUrl:
        opcoes.infinitePayRedirectUrl ?? process.env.INFINITEPAY_REDIRECT_URL,
      webhookUrl:
        opcoes.infinitePayWebhookUrl ?? process.env.INFINITEPAY_WEBHOOK_URL,
    });
  const infinitePayWebhookToken =
    opcoes.infinitePayWebhookToken ??
    process.env.INFINITEPAY_WEBHOOK_TOKEN ??
    '';
  const descricaoInfinitePay =
    opcoes.infinitePayDescricao ??
    process.env.INFINITEPAY_DESCRICAO ??
    'Recarga Mico Mania';
  const clienteAsaas =
    opcoes.clienteAsaas ??
    criarClienteAsaasHttp({
      apiKey: opcoes.asaasApiKey ?? process.env.ASAAS_API_KEY,
      ambiente:
        opcoes.asaasAmbiente ??
        (process.env.ASAAS_AMBIENTE === 'production' ? 'production' : 'sandbox'),
    });
  const asaasWebhookToken =
    opcoes.asaasWebhookToken ?? process.env.ASAAS_WEBHOOK_TOKEN ?? '';

  // Número de proxies confiáveis à frente da API (ex.: proxy do Next.js + balanceador do Render).
  aplicativo.set('trust proxy', Number(process.env.PROXIES_CONFIAVEIS) || 1);
  aplicativo.disable('x-powered-by');
  aplicativo.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      frameguard: { action: 'deny' },
      hsts: { maxAge: 31_536_000, includeSubDomains: true },
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  aplicativo.use((_requisicao, resposta, proximo) => {
    resposta.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private',
    );
    resposta.setHeader('Pragma', 'no-cache');
    resposta.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=()',
    );
    resposta.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    proximo();
  });
  aplicativo.use(
    cors({
      origin(origem, retornar) {
        // Permite chamadas sem cabeçalho Origin (health checks internos, curl e testes de servidor).
        if (!origem || origensPermitidas.includes(origem)) {
          retornar(null, true);
          return;
        }

        retornar(new ErroCors());
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Contexto-App'],
      maxAge: 86_400,
    }),
  );
  aplicativo.use(express.json({ limit: '50kb', strict: true }));

  aplicativo.get('/health', (_requisicao, resposta) => {
    resposta.status(200).json({
      status: 'online',
    });
  });

  aplicativo.use(
    '/api',
    criarRotasApi({
      saude: {
        ambienteExecucao: opcoes.ambienteExecucao,
        modoOperacao: opcoes.modoOperacao,
        verificarBancoDados: opcoes.verificarBancoDados,
      },
      repositorios,
      jwtSecret,
      jwtExpiracao,
      cookieSeguro,
      duracaoSessaoDias,
      provedorDeposito,
      clienteMercadoPago,
      mercadoPagoWebhookSecret,
      mercadoPagoDescricaoPix,
      clienteInfinitePay,
      infinitePayWebhookToken,
      descricaoInfinitePay,
      clienteAsaas,
      asaasWebhookToken,
      limitesRequisicoes: opcoes.limitesRequisicoes,
      sortearNumeroRoleta: opcoes.sortearNumeroRoleta,
      sortearNumeroDado: opcoes.sortearNumeroDado,
      sortearRolosCacaNiquel: opcoes.sortearRolosCacaNiquel,
      sortearGradeTigre: opcoes.sortearGradeTigre,
      sortearMinasCampoMinado: opcoes.sortearMinasCampoMinado,
      sortearPontoCrash: opcoes.sortearPontoCrash,
      sortearCaminhoPlinko: opcoes.sortearCaminhoPlinko,
      sortearArmadilhasTorre: opcoes.sortearArmadilhasTorre,
      sortearSegmentoRoda: opcoes.sortearSegmentoRoda,
      sortearDefesasPenalti: opcoes.sortearDefesasPenalti,
      sortearNumerosKeno: opcoes.sortearNumerosKeno,
      sortearBilheteRaspadinha: opcoes.sortearBilheteRaspadinha,
      sortearCartasHiLo: opcoes.sortearCartasHiLo,
      avaliarGiroMicoOlimpo: opcoes.avaliarGiroMicoOlimpo,
    }),
  );

  aplicativo.use(rotaNaoEncontrada);
  aplicativo.use(tratadorErros);

  return aplicativo;
}
