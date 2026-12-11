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
import type { RepositorioFinanceiro } from '../modelos/financeiroModelo';
import { RepositorioIndicacao } from '../modelos/indicacaoModelo';
import { RepositorioPlinko } from '../modelos/plinkoModelo';
import { RepositorioPenalti } from '../modelos/penaltiMicoModelo';
import { RepositorioHiLo } from '../modelos/hiloMicoModelo';
import type { RepositorioCofre } from '../modelos/cofreMicoModelo';
import type { RepositorioCorrida } from '../modelos/corridaMicoModelo';
import type { RepositorioCodigo } from '../modelos/codigoMicoModelo';
import { RepositorioMicoOlimpo } from '../modelos/micoOlimpoModelo';
import { RepositorioRoleta } from '../modelos/roletaModelo';
import { RepositorioSaque } from '../modelos/saqueModelo';
import { RepositorioKeno } from '../modelos/kenoMicoModelo';
import { RepositorioRaspadinha } from '../modelos/raspadinhaMicoModelo';
import { RepositorioRoda } from '../modelos/rodaMicoModelo';
import { RepositorioTorre } from '../modelos/torreMicoModelo';
import {
  criarRepositorioRecuperacaoSenhaMemoria,
  RepositorioRecuperacaoSenha,
} from '../modelos/recuperacaoSenhaModelo';
import { criarRepositorioSessaoMemoria, RepositorioSessao } from '../modelos/sessaoModelo';
import { RepositorioTigreDaSorte } from '../modelos/tigreDaSorteModelo';
import { RepositorioUsuario } from '../modelos/usuarioModelo';
import { ClienteAsaas } from '../servicos/asaasCliente';
import { ClienteInfinitePay } from '../servicos/infinitePayCliente';
import { ClienteMercadoPago } from '../servicos/mercadoPagoCliente';
import { criarAuditoriaServico } from '../servicos/auditoriaServico';
import { criarAutenticacaoServico } from '../servicos/autenticacaoServico';
import { criarCacaNiquelServico } from '../servicos/cacaNiquelServico';
import { criarCampoMinadoServico } from '../servicos/campoMinadoServico';
import { criarCarteiraServico } from '../servicos/carteiraServico';
import { criarCrashFogueteServico } from '../servicos/crashFogueteServico';
import { criarDadoJustoServico } from '../servicos/dadoJustoServico';
import { criarDepositoServico } from '../servicos/depositoServico';
import { criarFinanceiroServico } from '../servicos/financeiroServico';
import { criarIndicacaoServico } from '../servicos/indicacaoServico';
import { criarPlinkoServico } from '../servicos/plinkoServico';
import { criarPenaltiMicoServico } from '../servicos/penaltiMicoServico';
import { criarHiLoMicoServico } from '../servicos/hiloMicoServico';
import {
  AvaliadorGiroOlimpoFn,
  criarMicoOlimpoServico,
} from '../servicos/micoOlimpoServico';
import { criarKenoMicoServico } from '../servicos/kenoMicoServico';
import { criarRaspadinhaMicoServico } from '../servicos/raspadinhaMicoServico';
import { criarRodaMicoServico } from '../servicos/rodaMicoServico';
import { criarRoletaEuropeiaServico } from '../servicos/roletaEuropeiaServico';
import { criarSaudeServico, DependenciasSaudeServico } from '../servicos/saudeServico';
import { criarTorreMicoServico } from '../servicos/torreMicoServico';
import { criarTigreDaSorteServico } from '../servicos/tigreDaSorteServico';
import { SimboloCacaNiquel } from '../utilitarios/cacaNiquel';
import {
  criarCacheConfiguracaoJogos,
  criarCacheValidacaoAuth,
} from '../utilitarios/cacheRapido';
import { GradeTigre } from '../utilitarios/tigreDaSorte';
import type { RiscoRaspadinha, SorteioRaspadinha } from '../utilitarios/raspadinhaMico';
import { criarAdministracaoRotas } from './administracaoRotas';
import { criarAutenticacaoRotas } from './autenticacaoRotas';
import { criarCacaNiquelRotas } from './cacaNiquelRotas';
import { criarCampoMinadoRotas } from './campoMinadoRotas';
import { criarCarteiraRotas } from './carteiraRotas';
import { criarCrashFogueteRotas } from './crashFogueteRotas';
import { criarDadoJustoRotas } from './dadoJustoRotas';
import { criarIndicacaoRotas } from './indicacaoRotas';
import { criarPlinkoRotas } from './plinkoRotas';
import { criarPenaltiMicoRotas } from './penaltiMicoRotas';
import { criarHiLoMicoRotas } from './hiloMicoRotas';
import { criarCofreMicoRotas } from './cofreMicoRotas';
import { criarCorridaMicoRotas } from './corridaMicoRotas';
import { criarCodigoMicoRotas } from './codigoMicoRotas';
import { criarMicoOlimpoRotas } from './micoOlimpoRotas';
import { criarKenoMicoRotas } from './kenoMicoRotas';
import { criarRaspadinhaMicoRotas } from './raspadinhaMicoRotas';
import { criarRodaMicoRotas } from './rodaMicoRotas';
import { criarRoletaEuropeiaRotas } from './roletaEuropeiaRotas';
import { criarSaudeRotas } from './saudeRotas';
import { criarTorreMicoRotas } from './torreMicoRotas';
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
  plinko?: RepositorioPlinko;
  torre?: RepositorioTorre;
  roda?: RepositorioRoda;
  penalti?: RepositorioPenalti;
  keno?: RepositorioKeno;
  raspadinha?: RepositorioRaspadinha;
  hilo?: RepositorioHiLo;
  cofre?: RepositorioCofre;
  corrida?: RepositorioCorrida;
  codigo?: RepositorioCodigo;
  micoOlimpo?: RepositorioMicoOlimpo;
  auditoria: RepositorioAuditoria;
  deposito: RepositorioDeposito;
  financeiro?: RepositorioFinanceiro;
  indicacao?: RepositorioIndicacao;
  /** Opcional: na ausência, usa armazenamento em memória (demonstração/testes). */
  sessao?: RepositorioSessao;
  /** Opcional: na ausência, usa armazenamento em memória (demonstração/testes). */
  recuperacaoSenha?: RepositorioRecuperacaoSenha;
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
  provedorDeposito?: 'mercadopago' | 'asaas' | 'infinitepay';
  clienteMercadoPago?: ClienteMercadoPago;
  mercadoPagoWebhookSecret?: string;
  mercadoPagoDescricaoPix?: string;
  clienteInfinitePay?: ClienteInfinitePay;
  infinitePayWebhookToken?: string;
  descricaoInfinitePay?: string;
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
  sortearCaminhoPlinko?: (linhas: 8 | 12 | 16) => ('E' | 'D')[];
  sortearArmadilhasTorre?: (dificuldade: 'FACIL' | 'MEDIO' | 'DIFICIL' | 'EXTREMO') => number[][];
  sortearSegmentoRoda?: (segmentos: 10 | 20 | 30) => number;
  sortearDefesasPenalti?: (dificuldade: 'FACIL' | 'MEDIO' | 'DIFICIL') => number[][];
  sortearNumerosKeno?: () => number[];
  sortearBilheteRaspadinha?: (risco: RiscoRaspadinha) => SorteioRaspadinha;
  sortearCartasHiLo?: () => number[];
  avaliarGiroMicoOlimpo?: AvaliadorGiroOlimpoFn;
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
    maximoRequisicoes: limites.jogosPorMinuto ?? 240,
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

  const cacheAuth = criarCacheValidacaoAuth();
  const cacheConfig = criarCacheConfiguracaoJogos();

  const repositorioSessaoBase =
    dependencias.repositorios.sessao ?? criarRepositorioSessaoMemoria();
  const repositorioSessao: RepositorioSessao = {
    ...repositorioSessaoBase,
    async revogarSeAtiva(id, substituidaPorId) {
      cacheAuth.invalidarSessao(id);
      return repositorioSessaoBase.revogarSeAtiva(id, substituidaPorId);
    },
    async revogarTodasDoUsuario(usuarioId) {
      cacheAuth.invalidarSessoesUsuario(usuarioId);
      return repositorioSessaoBase.revogarTodasDoUsuario(usuarioId);
    },
  };

  const repositorioAuditoriaBase = dependencias.repositorios.auditoria;
  const repositorioAuditoria: RepositorioAuditoria = {
    ...repositorioAuditoriaBase,
    async atualizarStatusUsuario(usuarioId, ativo) {
      const atualizado = await repositorioAuditoriaBase.atualizarStatusUsuario(
        usuarioId,
        ativo,
      );
      if (!ativo) {
        cacheAuth.invalidarUsuario(usuarioId);
      } else {
        cacheAuth.salvarUsuarioAtivo(usuarioId, true);
      }
      return atualizado;
    },
    async listarConfiguracoesJogos(filtro) {
      if (filtro.apenasAtivas === true) {
        const chave = filtro.tipoJogo ?? '__TODAS__';
        const emCache = cacheConfig.obter(chave);
        if (emCache) {
          return emCache;
        }
        const lista =
          await repositorioAuditoriaBase.listarConfiguracoesJogos(filtro);
        cacheConfig.salvar(chave, lista);
        return lista;
      }
      return repositorioAuditoriaBase.listarConfiguracoesJogos(filtro);
    },
    async criarNovaVersaoConfiguracao(comando) {
      const criada =
        await repositorioAuditoriaBase.criarNovaVersaoConfiguracao(comando);
      cacheConfig.invalidarTudo();
      return criada;
    },
    async ativarVersaoConfiguracao(configuracaoId) {
      const ativada =
        await repositorioAuditoriaBase.ativarVersaoConfiguracao(configuracaoId);
      cacheConfig.invalidarTudo();
      return ativada;
    },
  };

  const repositorioRecuperacaoSenha =
    dependencias.repositorios.recuperacaoSenha ??
    criarRepositorioRecuperacaoSenhaMemoria();

  const autenticacaoObrigatoria = criarAutenticacaoObrigatoria(
    dependencias.jwtSecret,
    dependencias.repositorios.usuario,
    repositorioSessao,
    cacheAuth,
  );

  const saudeServico = criarSaudeServico(dependencias.saude);
  const indicacaoServico = dependencias.repositorios.indicacao
    ? criarIndicacaoServico(dependencias.repositorios.indicacao)
    : undefined;
  const autenticacaoServico = criarAutenticacaoServico({
    repositorioUsuario: dependencias.repositorios.usuario,
    repositorioSessao,
    repositorioIndicacao: dependencias.repositorios.indicacao,
    repositorioRecuperacaoSenha,
    jwtSecret: dependencias.jwtSecret,
    jwtExpiracao: dependencias.jwtExpiracao,
    duracaoSessaoDias: dependencias.duracaoSessaoDias,
  });
  const carteiraServico = criarCarteiraServico({
    repositorioCarteira: dependencias.repositorios.carteira,
    repositorioSaque: dependencias.repositorios.saque,
  });
  const auditoriaServico = criarAuditoriaServico({
    repositorioAuditoria,
    repositorioSessao,
  });
  const financeiroServico = dependencias.repositorios.financeiro
    ? criarFinanceiroServico(dependencias.repositorios.financeiro)
    : undefined;
  const depositoServico = criarDepositoServico({
    repositorioDeposito: dependencias.repositorios.deposito,
    repositorioUsuario: dependencias.repositorios.usuario,
    repositorioIndicacao: dependencias.repositorios.indicacao,
    provedorAtivo: dependencias.provedorDeposito,
    clienteMercadoPago: dependencias.clienteMercadoPago,
    mercadoPagoWebhookSecret: dependencias.mercadoPagoWebhookSecret,
    descricaoPixMercadoPago: dependencias.mercadoPagoDescricaoPix,
    clienteInfinitePay: dependencias.clienteInfinitePay,
    infinitePayWebhookToken: dependencias.infinitePayWebhookToken,
    descricaoInfinitePay: dependencias.descricaoInfinitePay,
    clienteAsaas: dependencias.clienteAsaas,
    asaasWebhookToken: dependencias.asaasWebhookToken,
  });
  const roletaServico = criarRoletaEuropeiaServico({
    repositorioRoleta: dependencias.repositorios.roleta,
    repositorioAuditoria,
    sortearNumero: dependencias.sortearNumeroRoleta,
  });
  const dadoJustoServico = criarDadoJustoServico({
    repositorioDadoJusto: dependencias.repositorios.dadoJusto,
    repositorioAuditoria,
    sortearNumero: dependencias.sortearNumeroDado,
  });
  const cacaNiquelServico = criarCacaNiquelServico({
    repositorioCacaNiquel: dependencias.repositorios.cacaNiquel,
    repositorioAuditoria,
    sortearRolos: dependencias.sortearRolosCacaNiquel,
  });
  const tigreServico = criarTigreDaSorteServico({
    repositorioTigreDaSorte: dependencias.repositorios.tigreDaSorte,
    repositorioAuditoria,
    sortearGrade: dependencias.sortearGradeTigre,
  });
  const campoMinadoServico = criarCampoMinadoServico({
    repositorioCampoMinado: dependencias.repositorios.campoMinado,
    repositorioAuditoria,
    sortearMinas: dependencias.sortearMinasCampoMinado,
  });
  const crashServico = criarCrashFogueteServico({
    repositorioCrashFoguete: dependencias.repositorios.crashFoguete,
    repositorioAuditoria,
    sortearPontoCrash: dependencias.sortearPontoCrash,
  });
  const plinkoServico = dependencias.repositorios.plinko
    ? criarPlinkoServico({
        repositorioPlinko: dependencias.repositorios.plinko,
        repositorioAuditoria,
        sortearCaminho: dependencias.sortearCaminhoPlinko,
      })
    : null;
  const torreServico = dependencias.repositorios.torre
    ? criarTorreMicoServico({
        repositorioTorre: dependencias.repositorios.torre,
        repositorioAuditoria,
        sortearArmadilhas: dependencias.sortearArmadilhasTorre,
      })
    : null;
  const rodaServico = dependencias.repositorios.roda
    ? criarRodaMicoServico({
        repositorioRoda: dependencias.repositorios.roda,
        repositorioAuditoria,
        sortearSegmento: dependencias.sortearSegmentoRoda,
      })
    : null;
  const penaltiServico = dependencias.repositorios.penalti
    ? criarPenaltiMicoServico({
        repositorioPenalti: dependencias.repositorios.penalti,
        repositorioAuditoria,
        sortearDefesas: dependencias.sortearDefesasPenalti,
      })
    : null;
  const kenoServico = dependencias.repositorios.keno
    ? criarKenoMicoServico({
        repositorioKeno: dependencias.repositorios.keno,
        repositorioAuditoria,
        sortearNumeros: dependencias.sortearNumerosKeno,
      })
    : null;
  const raspadinhaServico = dependencias.repositorios.raspadinha
    ? criarRaspadinhaMicoServico({
        repositorioRaspadinha: dependencias.repositorios.raspadinha,
        repositorioAuditoria,
        sortearBilhete: dependencias.sortearBilheteRaspadinha,
      })
    : null;
  const hiLoServico = dependencias.repositorios.hilo
    ? criarHiLoMicoServico({
        repositorioHiLo: dependencias.repositorios.hilo,
        repositorioAuditoria,
        sortearCartas: dependencias.sortearCartasHiLo,
      })
    : null;
  const micoOlimpoServico = dependencias.repositorios.micoOlimpo
    ? criarMicoOlimpoServico({
        repositorioMicoOlimpo: dependencias.repositorios.micoOlimpo,
        repositorioAuditoria,
        avaliarGiro: dependencias.avaliarGiroMicoOlimpo,
      })
    : null;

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
  if (indicacaoServico) {
    roteador.use(
      '/indicacoes',
      criarIndicacaoRotas(indicacaoServico, autenticacaoObrigatoria),
    );
  }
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
      indicacaoServico,
      financeiroServico,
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
  if (plinkoServico) {
    roteador.use(
      '/jogos/plinko',
      limitadorJogos,
      criarPlinkoRotas(plinkoServico, autenticacaoObrigatoria),
    );
  }
  if (torreServico) {
    roteador.use(
      '/jogos/torre',
      limitadorJogos,
      criarTorreMicoRotas(torreServico, autenticacaoObrigatoria),
    );
  }
  if (rodaServico) {
    roteador.use(
      '/jogos/roda',
      limitadorJogos,
      criarRodaMicoRotas(rodaServico, autenticacaoObrigatoria),
    );
  }
  if (penaltiServico) {
    roteador.use(
      '/jogos/penalti',
      limitadorJogos,
      criarPenaltiMicoRotas(penaltiServico, autenticacaoObrigatoria),
    );
  }
  if (kenoServico) {
    roteador.use(
      '/jogos/keno',
      limitadorJogos,
      criarKenoMicoRotas(kenoServico, autenticacaoObrigatoria),
    );
  }
  if (raspadinhaServico) {
    roteador.use(
      '/jogos/raspadinha',
      limitadorJogos,
      criarRaspadinhaMicoRotas(raspadinhaServico, autenticacaoObrigatoria),
    );
  }
  if (hiLoServico) {
    roteador.use(
      '/jogos/hilo',
      limitadorJogos,
      criarHiLoMicoRotas(hiLoServico, autenticacaoObrigatoria),
    );
  }
  if (dependencias.repositorios.cofre) {
    roteador.use(
      '/jogos/cofre-do-mico',
      limitadorJogos,
      criarCofreMicoRotas(dependencias.repositorios.cofre, autenticacaoObrigatoria),
    );
  }
  if (dependencias.repositorios.corrida) {
    roteador.use(
      '/jogos/corrida-do-mico',
      limitadorJogos,
      criarCorridaMicoRotas(dependencias.repositorios.corrida, autenticacaoObrigatoria),
    );
  }
  if (dependencias.repositorios.codigo) {
    roteador.use(
      '/jogos/codigo-do-mico',
      limitadorJogos,
      criarCodigoMicoRotas(dependencias.repositorios.codigo, autenticacaoObrigatoria),
    );
  }
  if (micoOlimpoServico) {
    roteador.use(
      '/jogos/mico-olimpo',
      limitadorJogos,
      criarMicoOlimpoRotas(micoOlimpoServico, autenticacaoObrigatoria),
    );
  }

  return roteador;
}
