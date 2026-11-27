import { Router } from 'express';
import { criarAutenticacaoObrigatoria } from '../intermediarios/autenticacao';
import { criarLimitadorRequisicoes } from '../intermediarios/limitadorRequisicoes';
import { RepositorioAuditoria } from '../modelos/auditoriaModelo';
import { RepositorioCacaNiquel } from '../modelos/cacaNiquelModelo';
import { RepositorioCampoMinado } from '../modelos/campoMinadoModelo';
import { RepositorioCarteira } from '../modelos/carteiraModelo';
import { RepositorioCrashFoguete } from '../modelos/crashFogueteModelo';
import { RepositorioDadoJusto } from '../modelos/dadoJustoModelo';
import { RepositorioDeposito } from '../modelos/depositoModelo';
import { RepositorioRoleta } from '../modelos/roletaModelo';
import { RepositorioSaque } from '../modelos/saqueModelo';
import { criarRepositorioSessaoMemoria, RepositorioSessao } from '../modelos/sessaoModelo';
import { RepositorioTigreDaSorte } from '../modelos/tigreDaSorteModelo';
import { RepositorioUsuario } from '../modelos/usuarioModelo';
import { ClienteAsaas } from '../servicos/asaasCliente';
import { criarAuditoriaServico } from '../servicos/auditoriaServico';
import { criarAutenticacaoServico } from '../servicos/autenticacaoServico';
import { criarCacaNiquelServico } from '../servicos/cacaNiquelServico';
import { criarCampoMinadoServico } from '../servicos/campoMinadoServico';
import { criarCarteiraServico } from '../servicos/carteiraServico';
import { criarCrashFogueteServico } from '../servicos/crashFogueteServico';
import { criarDadoJustoServico } from '../servicos/dadoJustoServico';
import { criarDepositoServico } from '../servicos/depositoServico';
import { criarRoletaEuropeiaServico } from '../servicos/roletaEuropeiaServico';
import { criarSaudeServico, DependenciasSaudeServico } from '../servicos/saudeServico';
import { criarTigreDaSorteServico } from '../servicos/tigreDaSorteServico';
import { SimboloCacaNiquel } from '../utilitarios/cacaNiquel';
import { GradeTigre } from '../utilitarios/tigreDaSorte';
import { criarAdministracaoRotas } from './administracaoRotas';
import { criarAutenticacaoRotas } from './autenticacaoRotas';
import { criarCacaNiquelRotas } from './cacaNiquelRotas';
import { criarCampoMinadoRotas } from './campoMinadoRotas';
import { criarCarteiraRotas } from './carteiraRotas';
import { criarCrashFogueteRotas } from './crashFogueteRotas';
import { criarDadoJustoRotas } from './dadoJustoRotas';
import { criarRoletaEuropeiaRotas } from './roletaEuropeiaRotas';
import { criarSaudeRotas } from './saudeRotas';
import { criarTigreDaSorteRotas } from './tigreDaSorteRotas';
import { criarWebhookRotas } from './webhookRotas';

export interface RepositoriosApi {
  usuario: RepositorioUsuario;
  carteira: RepositorioCarteira;
  saque: RepositorioSaque;
  roleta: RepositorioRoleta;
  dadoJusto: RepositorioDadoJusto;
  cacaNiquel: RepositorioCacaNiquel;
  tigreDaSorte: RepositorioTigreDaSorte;
  campoMinado: RepositorioCampoMinado;
  crashFoguete: RepositorioCrashFoguete;
  auditoria: RepositorioAuditoria;
  deposito: RepositorioDeposito;
  /** Opcional: na ausência, usa armazenamento em memória (demonstração/testes). */
  sessao?: RepositorioSessao;
}

export interface OpcoesLimitesRequisicoes {
  desabilitar?: boolean;
  globalPorMinuto?: number;
  autenticacaoPor15Min?: number;
  financeiroPor15Min?: number;
  jogosPorMinuto?: number;
  webhooksPorMinuto?: number;
}

export interface DependenciasRotasApi {
  saude?: DependenciasSaudeServico;
  repositorios: RepositoriosApi;
  jwtSecret: string;
  jwtExpiracao: string;
  /** Marca o cookie de sessão como Secure (obrigatório em produção/HTTPS). */
  cookieSeguro?: boolean;
  duracaoSessaoDias?: number;
  clienteAsaas: ClienteAsaas;
  asaasWebhookToken: string;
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
}

/**
 * Agrega todas as rotas da API sob o prefixo /api com limites de taxa por categoria.
 */
export function criarRotasApi(dependencias: DependenciasRotasApi): Router {
  const roteador = Router();

  const limites = dependencias.limitesRequisicoes ?? {};
  const desabilitado = limites.desabilitar ?? false;

  const limitadorGlobal = criarLimitadorRequisicoes({
    janelaMs: 60_000,
    maximoRequisicoes: limites.globalPorMinuto ?? 300,
    prefixoChave: 'global',
    desabilitado,
  });

  const limitadorAutenticacao = criarLimitadorRequisicoes({
    janelaMs: 15 * 60_000,
    maximoRequisicoes: limites.autenticacaoPor15Min ?? 15,
    prefixoChave: 'auth',
    desabilitado,
  });

  const limitadorFinanceiro = criarLimitadorRequisicoes({
    janelaMs: 15 * 60_000,
    maximoRequisicoes: limites.financeiroPor15Min ?? 30,
    prefixoChave: 'fin',
    desabilitado,
  });

  const limitadorJogos = criarLimitadorRequisicoes({
    janelaMs: 60_000,
    maximoRequisicoes: limites.jogosPorMinuto ?? 120,
    prefixoChave: 'jogos',
    desabilitado,
  });

  const limitadorWebhooks = criarLimitadorRequisicoes({
    janelaMs: 60_000,
    maximoRequisicoes: limites.webhooksPorMinuto ?? 60,
    prefixoChave: 'webhook',
    desabilitado,
  });

  const limitadorRenovacao = criarLimitadorRequisicoes({
    janelaMs: 15 * 60_000,
    maximoRequisicoes: 120,
    prefixoChave: 'renovacao',
    desabilitado,
  });

  const repositorioSessao =
    dependencias.repositorios.sessao ?? criarRepositorioSessaoMemoria();

  const autenticacaoObrigatoria = criarAutenticacaoObrigatoria(
    dependencias.jwtSecret,
    dependencias.repositorios.usuario,
    repositorioSessao,
  );

  const saudeServico = criarSaudeServico(dependencias.saude);
  const autenticacaoServico = criarAutenticacaoServico({
    repositorioUsuario: dependencias.repositorios.usuario,
    repositorioSessao,
    jwtSecret: dependencias.jwtSecret,
    jwtExpiracao: dependencias.jwtExpiracao,
    duracaoSessaoDias: dependencias.duracaoSessaoDias,
  });
  const carteiraServico = criarCarteiraServico({
    repositorioCarteira: dependencias.repositorios.carteira,
    repositorioSaque: dependencias.repositorios.saque,
  });
  const auditoriaServico = criarAuditoriaServico({
    repositorioAuditoria: dependencias.repositorios.auditoria,
    repositorioSessao,
  });
  const depositoServico = criarDepositoServico({
    repositorioDeposito: dependencias.repositorios.deposito,
    repositorioUsuario: dependencias.repositorios.usuario,
    clienteAsaas: dependencias.clienteAsaas,
    asaasWebhookToken: dependencias.asaasWebhookToken,
  });
  const roletaServico = criarRoletaEuropeiaServico({
    repositorioRoleta: dependencias.repositorios.roleta,
    repositorioAuditoria: dependencias.repositorios.auditoria,
    sortearNumero: dependencias.sortearNumeroRoleta,
  });
  const dadoJustoServico = criarDadoJustoServico({
    repositorioDadoJusto: dependencias.repositorios.dadoJusto,
    repositorioAuditoria: dependencias.repositorios.auditoria,
    sortearNumero: dependencias.sortearNumeroDado,
  });
  const cacaNiquelServico = criarCacaNiquelServico({
    repositorioCacaNiquel: dependencias.repositorios.cacaNiquel,
    repositorioAuditoria: dependencias.repositorios.auditoria,
    sortearRolos: dependencias.sortearRolosCacaNiquel,
  });
  const tigreServico = criarTigreDaSorteServico({
    repositorioTigreDaSorte: dependencias.repositorios.tigreDaSorte,
    repositorioAuditoria: dependencias.repositorios.auditoria,
    sortearGrade: dependencias.sortearGradeTigre,
  });
  const campoMinadoServico = criarCampoMinadoServico({
    repositorioCampoMinado: dependencias.repositorios.campoMinado,
    repositorioAuditoria: dependencias.repositorios.auditoria,
    sortearMinas: dependencias.sortearMinasCampoMinado,
  });
  const crashServico = criarCrashFogueteServico({
    repositorioCrashFoguete: dependencias.repositorios.crashFoguete,
    repositorioAuditoria: dependencias.repositorios.auditoria,
    sortearPontoCrash: dependencias.sortearPontoCrash,
  });

  roteador.use(limitadorGlobal);

  roteador.use('/saude', criarSaudeRotas(saudeServico));
  roteador.use(
    '/autenticacao',
    criarAutenticacaoRotas(
      autenticacaoServico,
      autenticacaoObrigatoria,
      limitadorAutenticacao,
      { cookieSeguro: dependencias.cookieSeguro, limitadorRenovacao },
    ),
  );
  roteador.use(
    '/carteira',
    limitadorFinanceiro,
    criarCarteiraRotas(
      carteiraServico,
      depositoServico,
      autenticacaoObrigatoria,
    ),
  );
  roteador.use(
    '/administracao',
    criarAdministracaoRotas(
      carteiraServico,
      auditoriaServico,
      depositoServico,
      autenticacaoObrigatoria,
      autenticacaoServico,
    ),
  );
  roteador.use(
    '/webhooks',
    limitadorWebhooks,
    criarWebhookRotas(depositoServico),
  );
  roteador.use(
    '/jogos/roleta-europeia',
    limitadorJogos,
    criarRoletaEuropeiaRotas(roletaServico, autenticacaoObrigatoria),
  );
  roteador.use(
    '/jogos/dado-justo',
    limitadorJogos,
    criarDadoJustoRotas(dadoJustoServico, autenticacaoObrigatoria),
  );
  roteador.use(
    '/jogos/caca-niquel',
    limitadorJogos,
    criarCacaNiquelRotas(cacaNiquelServico, autenticacaoObrigatoria),
  );
  roteador.use(
    '/jogos/tigre-da-sorte',
    limitadorJogos,
    criarTigreDaSorteRotas(tigreServico, autenticacaoObrigatoria),
  );
  roteador.use(
    '/jogos/campo-minado',
    limitadorJogos,
    criarCampoMinadoRotas(campoMinadoServico, autenticacaoObrigatoria),
  );
  roteador.use(
    '/jogos/crash',
    limitadorJogos,
    criarCrashFogueteRotas(crashServico, autenticacaoObrigatoria),
  );

  return roteador;
}
