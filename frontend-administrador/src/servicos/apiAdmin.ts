export class ErroApiAdmin extends Error {
  public readonly status: number;
  public readonly codigo?: string;
  public readonly detalhes?: unknown;

  constructor(
    mensagem: string,
    status: number,
    codigo?: string,
    detalhes?: unknown,
  ) {
    super(mensagem);
    this.name = 'ErroApiAdmin';
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

export interface UsuarioPublico {
  id: string;
  nomeCompleto: string;
  email: string;
  cpf: string | null;
  dataNascimento: string | null;
  papel: 'JOGADOR' | 'ADMINISTRADOR';
  ativo: boolean;
  saldoDisponivel: number;
  saldoBloqueado: number;
  possuiChaveRecuperacao?: boolean;
  chaveRecuperacaoGeradaEm?: string | null;
  moeda: 'BRL';
  criadoEm: string;
}

export interface ResultadoPaginado<T> {
  itens: T[];
  pagina: number;
  limite: number;
  total: number;
}

export type StatusSaque =
  | 'PENDENTE'
  | 'EM_ANALISE'
  | 'PAGO'
  | 'REJEITADO'
  | 'CANCELADO';

export type TipoChavePix = 'CPF' | 'CNPJ' | 'EMAIL' | 'TELEFONE' | 'ALEATORIA';

export interface SolicitacaoSaque {
  id: string;
  usuarioId: string;
  valor: number;
  tipoChavePix: TipoChavePix;
  chavePix: string;
  nomeTitular: string;
  cpfTitular: string | null;
  status: StatusSaque;
  avaliadoPorId: string | null;
  avaliadoEm: string | null;
  pagoEm: string | null;
  identificadorPix: string | null;
  comprovanteUrl: string | null;
  observacaoAdmin: string | null;
  motivoRejeicao: string | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface LancamentoLedger {
  id: string;
  usuarioId: string;
  tipo: string;
  valor: number;
  saldoAnterior: number;
  saldoPosterior: number;
  referenciaId: string | null;
  chaveIdempotencia: string;
  descricao: string;
  metadados?: unknown;
  criadoEm: string;
}

export type TipoJogo =
  | 'ROLETA_EUROPEIA'
  | 'DADO_JUSTO'
  | 'CACA_NIQUEL'
  | 'TIGRE_DA_SORTE'
  | 'CAMPO_MINADO'
  | 'CRASH_FOGUETE'
  | 'PLINKO'
  | 'TORRE_MICO'
  | 'RODA_MICO'
  | 'PENALTI_MICO'
  | 'KENO_MICO'
  | 'RASPADINHA_MICO'
  | 'HILO_MICO'
  | 'MICO_OLIMPO'
  | 'COFRE_MICO'
  | 'CORRIDA_MICO'
  | 'CODIGO_MICO';

export interface ResumoAuditoriaPlataforma {
  totalUsuarios: number;
  usuariosAtivos: number;
  usuariosBloqueados: number;
  saldoTotalDisponivel: number;
  saldoTotalBloqueado: number;
  totalDepositadoConfirmado: number;
  quantidadeDepositosConfirmados: number;
  totalSacadoPago: number;
  quantidadeSaquesPendentes: number;
  valorSaquesPendentes: number;
  totalApostadoGlobal: number;
  totalPremiosGlobal: number;
  ggrTotal: number;
  fluxoCaixaLiquido: number;
  moeda: 'BRL';
  saquesPorStatus: {
    status: StatusSaque;
    quantidade: number;
    valorTotal: number;
  }[];
  estatisticasJogos: {
    tipoJogo: TipoJogo;
    totalRodadas: number;
    totalApostado: number;
    totalPremios: number;
    resultadoLiquidoCasa: number;
    rtpObservadoPercentual: number;
    rtpTeoricoMedioPercentual: number;
  }[];
}

export interface RodadaJogoAdmin {
  id: string;
  usuarioId: string;
  nomeUsuario: string;
  emailUsuario: string;
  tipoJogo: TipoJogo;
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  criadoEm: string;
}

export interface DetalhesUsuarioAdmin {
  usuario: UsuarioPublico;
  metricas: {
    totalDepositado: number;
    totalSacado: number;
    totalApostado: number;
    totalPremios: number;
    resultadoLiquidoCasa: number;
    totalRodadas: number;
  };
  ultimosSaques: {
    id: string;
    valor: number;
    status: StatusSaque;
    chavePix: string;
    tipoChavePix: TipoChavePix;
    criadoEm: string;
  }[];
  ultimosDepositos: {
    id: string;
    valor: number;
    status: StatusDepositoPix;
    criadoEm: string;
  }[];
  ultimasRodadas: RodadaJogoAdmin[];
  ultimosLancamentos: LancamentoLedger[];
}

export interface ConfiguracaoMatematicaJogo {
  id: string;
  tipoJogo: TipoJogo;
  versao: number;
  nomeExibicao: string;
  descricaoRegras: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  apostaMinima: number;
  apostaMaxima: number;
  parametros: unknown;
  ativa: boolean;
  criadoPorId: string | null;
  criadoEm: string;
}

export type StatusDepositoPix =
  | 'PENDENTE'
  | 'CONFIRMADO'
  | 'VENCIDO'
  | 'CANCELADO'
  | 'ESTORNADO';

export interface DepositoPixAdmin {
  id: string;
  usuarioId: string;
  provedor?: 'MERCADOPAGO' | 'ASAAS' | 'INFINITEPAY';
  provedorPagamentoId?: string;
  asaasCobrancaId: string;
  asaasClienteId: string;
  valor: number;
  status: StatusDepositoPix;
  confirmadoEm: string | null;
  criadoEm: string;
}

interface RespostaAutenticacaoAdminPublica {
  token: string;
  usuario: UsuarioPublico;
}

interface ManipuladoresSessaoAdmin {
  aoAtualizar?: (dados: RespostaAutenticacaoAdminPublica) => void;
  aoEncerrar?: () => void;
}

let tokenAdminEmMemoria: string | null = null;
let promessaRenovacaoAdmin: Promise<RespostaAutenticacaoAdminPublica | null> | null =
  null;
let manipuladoresSessaoAdmin: ManipuladoresSessaoAdmin = {};

export function definirTokenAdminEmMemoria(token: string | null): void {
  tokenAdminEmMemoria = token;
}

export function registrarManipuladoresSessaoAdmin(
  manipuladores: ManipuladoresSessaoAdmin,
): void {
  manipuladoresSessaoAdmin = manipuladores;
}

async function solicitarRenovacaoAdminHttp(): Promise<Response> {
  return fetch('/api/autenticacao/renovar', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'X-Contexto-App': 'administrador' },
  });
}

async function executarRenovacaoAdminUnica(): Promise<RespostaAutenticacaoAdminPublica | null> {
  if (promessaRenovacaoAdmin) {
    return promessaRenovacaoAdmin;
  }

  promessaRenovacaoAdmin = (async () => {
    try {
      let resposta = await solicitarRenovacaoAdminHttp();

      if (resposta.status === 409) {
        await resposta.body?.cancel().catch(() => undefined);
        await new Promise((resolver) => setTimeout(resolver, 200));
        resposta = await solicitarRenovacaoAdminHttp();
      }

      if (!resposta.ok) {
        await resposta.body?.cancel().catch(() => undefined);
        tokenAdminEmMemoria = null;
        return null;
      }

      const dados = (await resposta.json()) as RespostaAutenticacaoAdminPublica;
      tokenAdminEmMemoria = dados.token;
      manipuladoresSessaoAdmin.aoAtualizar?.(dados);
      return dados;
    } catch {
      return null;
    } finally {
      promessaRenovacaoAdmin = null;
    }
  })();

  return promessaRenovacaoAdmin;
}

export function renovarSessaoAdmin(): Promise<RespostaAutenticacaoAdminPublica | null> {
  return executarRenovacaoAdminUnica();
}

export async function sairAdmin(): Promise<void> {
  tokenAdminEmMemoria = null;
  const resposta = await fetch('/api/autenticacao/sair', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'X-Contexto-App': 'administrador' },
  });
  await resposta.body?.cancel().catch(() => undefined);
}

async function requisitarAdmin<T>(
  caminho: string,
  opcoes: {
    metodo?: string;
    token?: string | null;
    corpo?: unknown;
  } = {},
  jaTentouRenovar = false,
): Promise<T> {
  const cabecalhos: Record<string, string> = {
    'X-Contexto-App': 'administrador',
  };
  if (opcoes.corpo !== undefined) {
    cabecalhos['Content-Type'] = 'application/json';
  }
  const tokenEfetivo = opcoes.token
    ? (tokenAdminEmMemoria ?? opcoes.token)
    : null;
  if (tokenEfetivo) {
    cabecalhos.Authorization = `Bearer ${tokenEfetivo}`;
  }

  const resposta = await fetch(caminho, {
    method: opcoes.metodo ?? 'GET',
    headers: cabecalhos,
    credentials: 'same-origin',
    body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
    cache: 'no-store',
  });

  if (
    resposta.status === 401 &&
    opcoes.token &&
    !jaTentouRenovar &&
    !caminho.startsWith('/api/autenticacao/entrar') &&
    !caminho.startsWith('/api/autenticacao/renovar') &&
    !caminho.startsWith('/api/autenticacao/sair')
  ) {
    const renovada = await executarRenovacaoAdminUnica();
    if (renovada) {
      return requisitarAdmin<T>(
        caminho,
        { ...opcoes, token: renovada.token },
        true,
      );
    }
    manipuladoresSessaoAdmin.aoEncerrar?.();
  }

  if (resposta.status === 204) {
    return undefined as T;
  }

  const dados = (await resposta.json().catch(() => ({}))) as {
    erro?: string;
    codigo?: string;
    detalhes?: unknown;
  };

  if (!resposta.ok) {
    throw new ErroApiAdmin(
      dados.erro ?? 'Não foi possível concluir a solicitação. Tente novamente.',
      resposta.status,
      dados.codigo,
      dados.detalhes,
    );
  }

  return dados as T;
}

export function entrarAdmin(dados: {
  email: string;
  senha: string;
}): Promise<{ token: string; usuario: UsuarioPublico }> {
  return requisitarAdmin('/api/autenticacao/entrar', {
    metodo: 'POST',
    corpo: dados,
  });
}

export function obterPerfilAdmin(
  token: string,
): Promise<{ usuario: UsuarioPublico }> {
  return requisitarAdmin('/api/autenticacao/perfil', { token });
}

export function obterResumoAuditoria(
  token: string,
): Promise<ResumoAuditoriaPlataforma> {
  return requisitarAdmin('/api/administracao/auditoria/resumo', { token });
}

export function listarSaquesAdmin(
  token: string,
  filtro: { status?: StatusSaque; pagina?: number; limite?: number } = {},
): Promise<ResultadoPaginado<SolicitacaoSaque>> {
  const params = new URLSearchParams();
  if (filtro.status) params.set('status', filtro.status);
  params.set('pagina', String(filtro.pagina ?? 1));
  params.set('limite', String(filtro.limite ?? 30));

  return requisitarAdmin(`/api/administracao/saques?${params.toString()}`, {
    token,
  });
}

export function marcarSaqueEmAnalise(
  token: string,
  saqueId: string,
): Promise<{ solicitacao: SolicitacaoSaque }> {
  return requisitarAdmin(`/api/administracao/saques/${saqueId}/em-analise`, {
    metodo: 'PATCH',
    token,
  });
}

export function aprovarSaqueAdmin(
  token: string,
  saqueId: string,
  dados: {
    identificadorPix?: string;
    comprovanteUrl?: string;
    observacaoAdmin?: string;
  },
): Promise<{ solicitacao: SolicitacaoSaque }> {
  return requisitarAdmin(`/api/administracao/saques/${saqueId}/aprovar`, {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function rejeitarSaqueAdmin(
  token: string,
  saqueId: string,
  dados: {
    motivoRejeicao: string;
    observacaoAdmin?: string;
  },
): Promise<{ solicitacao: SolicitacaoSaque }> {
  return requisitarAdmin(`/api/administracao/saques/${saqueId}/rejeitar`, {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarUsuariosAdmin(
  token: string,
  filtro: {
    papel?: 'JOGADOR' | 'ADMINISTRADOR';
    ativo?: boolean;
    busca?: string;
    pagina?: number;
    limite?: number;
  } = {},
): Promise<ResultadoPaginado<UsuarioPublico>> {
  const params = new URLSearchParams();
  if (filtro.papel) params.set('papel', filtro.papel);
  if (filtro.ativo !== undefined) params.set('ativo', String(filtro.ativo));
  if (filtro.busca) params.set('busca', filtro.busca);
  params.set('pagina', String(filtro.pagina ?? 1));
  params.set('limite', String(filtro.limite ?? 30));

  return requisitarAdmin(`/api/administracao/usuarios?${params.toString()}`, {
    token,
  });
}

export function obterDetalhesUsuarioAdmin(
  token: string,
  usuarioId: string,
): Promise<DetalhesUsuarioAdmin> {
  return requisitarAdmin(`/api/administracao/usuarios/${usuarioId}`, { token });
}

export function alterarStatusUsuarioAdmin(
  token: string,
  usuarioId: string,
  ativo: boolean,
): Promise<{ usuario: UsuarioPublico }> {
  return requisitarAdmin(`/api/administracao/usuarios/${usuarioId}/status`, {
    metodo: 'PATCH',
    token,
    corpo: { ativo },
  });
}

export function obterSessoesAtivasUsuarioAdmin(
  token: string,
  usuarioId: string,
): Promise<{ sessoesAtivas: number }> {
  return requisitarAdmin(`/api/administracao/usuarios/${usuarioId}/sessoes`, {
    token,
  });
}

export function encerrarSessoesUsuarioAdmin(
  token: string,
  usuarioId: string,
): Promise<{ sessoesEncerradas: number }> {
  return requisitarAdmin(
    `/api/administracao/usuarios/${usuarioId}/sessoes/encerrar`,
    {
      metodo: 'POST',
      token,
    },
  );
}

export interface ResultadoCodigoRecuperacaoAdmin {
  codigoTemporario: string;
  expiraEm: string;
  validadeMinutos: number;
  usuario: {
    id: string;
    nomeCompleto: string;
    email: string;
  };
}

export function gerarCodigoRecuperacaoAdmin(
  token: string,
  usuarioId: string,
): Promise<ResultadoCodigoRecuperacaoAdmin> {
  return requisitarAdmin(
    `/api/administracao/usuarios/${encodeURIComponent(usuarioId)}/codigo-recuperacao`,
    {
      metodo: 'POST',
      token,
    },
  );
}

export function listarRodadasAdmin(
  token: string,
  filtro: {
    tipoJogo?: TipoJogo;
    usuarioId?: string;
    apenasPremiadas?: boolean;
    pagina?: number;
    limite?: number;
  } = {},
): Promise<ResultadoPaginado<RodadaJogoAdmin>> {
  const params = new URLSearchParams();
  if (filtro.tipoJogo) params.set('tipoJogo', filtro.tipoJogo);
  if (filtro.usuarioId) params.set('usuarioId', filtro.usuarioId);
  if (filtro.apenasPremiadas) params.set('apenasPremiadas', 'true');
  params.set('pagina', String(filtro.pagina ?? 1));
  params.set('limite', String(filtro.limite ?? 30));

  return requisitarAdmin(`/api/administracao/rodadas?${params.toString()}`, {
    token,
  });
}

export function creditarManualmenteAdmin(
  token: string,
  dados: {
    usuarioId: string;
    valor: number;
    tipo: 'BONUS_CREDITO' | 'AJUSTE_ADMINISTRATIVO';
    descricao: string;
    chaveIdempotencia?: string;
  },
): Promise<{
  lancamento: LancamentoLedger;
  saldo: { saldoDisponivel: number; saldoBloqueado: number };
  idempotente: boolean;
}> {
  return requisitarAdmin('/api/administracao/creditos-manuais', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarLedgerAdmin(
  token: string,
  filtro: { usuarioId?: string; tipo?: string; pagina?: number; limite?: number } = {},
): Promise<ResultadoPaginado<LancamentoLedger>> {
  const params = new URLSearchParams();
  if (filtro.usuarioId) params.set('usuarioId', filtro.usuarioId);
  if (filtro.tipo) params.set('tipo', filtro.tipo);
  params.set('pagina', String(filtro.pagina ?? 1));
  params.set('limite', String(filtro.limite ?? 40));

  return requisitarAdmin(`/api/administracao/ledger?${params.toString()}`, {
    token,
  });
}

export function listarConfiguracoesJogosAdmin(
  token: string,
  filtro: { tipoJogo?: TipoJogo; apenasAtivas?: boolean } = {},
): Promise<{ itens: ConfiguracaoMatematicaJogo[] }> {
  const params = new URLSearchParams();
  if (filtro.tipoJogo) params.set('tipoJogo', filtro.tipoJogo);
  if (filtro.apenasAtivas) params.set('apenasAtivas', 'true');

  return requisitarAdmin(
    `/api/administracao/configuracoes-jogos?${params.toString()}`,
    { token },
  );
}

export function criarConfiguracaoJogoAdmin(
  token: string,
  dados: {
    tipoJogo: TipoJogo;
    nomeExibicao: string;
    descricaoRegras: string;
    rtpTeoricoPercentual: number;
    margemCasaPercentual: number;
    apostaMinima: number;
    apostaMaxima: number;
    parametros: Record<string, unknown>;
    ativa: boolean;
  },
): Promise<{ configuracao: ConfiguracaoMatematicaJogo }> {
  return requisitarAdmin('/api/administracao/configuracoes-jogos', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function ativarConfiguracaoJogoAdmin(
  token: string,
  configuracaoId: string,
): Promise<{ configuracao: ConfiguracaoMatematicaJogo }> {
  return requisitarAdmin(
    `/api/administracao/configuracoes-jogos/${configuracaoId}/ativar`,
    {
      metodo: 'POST',
      token,
    },
  );
}

export function listarDepositosAdmin(
  token: string,
  filtro: { status?: StatusDepositoPix; pagina?: number; limite?: number } = {},
): Promise<ResultadoPaginado<DepositoPixAdmin>> {
  const params = new URLSearchParams();
  if (filtro.status) params.set('status', filtro.status);
  params.set('pagina', String(filtro.pagina ?? 1));
  params.set('limite', String(filtro.limite ?? 30));

  return requisitarAdmin(`/api/administracao/depositos?${params.toString()}`, {
    token,
  });
}

export type GatilhoBonusIndicacao = 'PRIMEIRO_DEPOSITO' | 'CADASTRO';
export type StatusIndicacao = 'PENDENTE' | 'CREDITADO' | 'CANCELADO';

export interface ConfiguracaoIndicacaoAdmin {
  id: string;
  ativa: boolean;
  valorBonusIndicador: number;
  valorBonusIndicado: number;
  depositoMinimo: number;
  gatilho: GatilhoBonusIndicacao;
  atualizadoPorId: string | null;
  atualizadoEm: string;
}

export interface IndicacaoAdminRegistro {
  id: string;
  indicadorId: string;
  nomeIndicador: string;
  emailIndicador: string;
  indicadoId: string;
  nomeIndicado: string;
  emailIndicado: string;
  codigoUtilizado: string;
  status: StatusIndicacao;
  gatilhoAplicado: GatilhoBonusIndicacao | null;
  valorBonusIndicador: number;
  valorBonusIndicado: number;
  depositoQualificadorId: string | null;
  creditadoEm: string | null;
  criadoEm: string;
}

export interface ResumoIndicacoesAdmin {
  totalIndicacoes: number;
  totalCreditadas: number;
  totalPendentes: number;
  totalPagoIndicadores: number;
  totalPagoIndicados: number;
  totalPagoGeral: number;
}

export function obterConfiguracaoIndicacaoAdmin(
  token: string,
): Promise<{ configuracao: ConfiguracaoIndicacaoAdmin }> {
  return requisitarAdmin('/api/administracao/indicacoes/configuracao', {
    token,
  });
}

export function atualizarConfiguracaoIndicacaoAdmin(
  token: string,
  dados: {
    ativa: boolean;
    valorBonusIndicador: number;
    valorBonusIndicado: number;
    depositoMinimo: number;
    gatilho: GatilhoBonusIndicacao;
  },
): Promise<{ configuracao: ConfiguracaoIndicacaoAdmin }> {
  return requisitarAdmin('/api/administracao/indicacoes/configuracao', {
    metodo: 'PATCH',
    token,
    corpo: dados,
  });
}

export function listarIndicacoesAdmin(
  token: string,
  filtro: { status?: StatusIndicacao; pagina?: number; limite?: number } = {},
): Promise<{
  resumo: ResumoIndicacoesAdmin;
  indicacoes: ResultadoPaginado<IndicacaoAdminRegistro>;
}> {
  const params = new URLSearchParams();
  if (filtro.status) params.set('status', filtro.status);
  params.set('pagina', String(filtro.pagina ?? 1));
  params.set('limite', String(filtro.limite ?? 30));

  return requisitarAdmin(`/api/administracao/indicacoes?${params.toString()}`, {
    token,
  });
}

export type TipoLancamentoCaixa = 'ENTRADA' | 'SAIDA' | 'RETIRADA_LUCRO';

export type CategoriaLancamentoCaixa =
  | 'APORTE_CAIXA'
  | 'RECEITA_EXTRA'
  | 'MARKETING'
  | 'INFRAESTRUTURA'
  | 'TAXAS_GATEWAY'
  | 'EQUIPE'
  | 'IMPOSTOS'
  | 'RETIRADA_SOCIO'
  | 'OUTROS';

export interface LancamentoCaixaEmpresa {
  id: string;
  tipo: TipoLancamentoCaixa;
  categoria: CategoriaLancamentoCaixa;
  valor: number;
  descricao: string;
  dataReferencia: string;
  observacao: string | null;
  criadoPorId: string | null;
  criadoPorNome: string | null;
  criadoEm: string;
}

export interface SerieDiariaFinanceira {
  data: string;
  entradasPix: number;
  aportes: number;
  saidasSaques: number;
  despesas: number;
  retiradas: number;
  fluxoLiquido: number;
  ggr: number;
  lucroLiquido: number;
}

export interface MovimentacaoCaixaConsolidada {
  id: string;
  data: string;
  direcao: 'ENTRADA' | 'SAIDA';
  origem:
    | 'DEPOSITO_PIX'
    | 'SAQUE_PAGO'
    | 'APORTE_EMPRESA'
    | 'DESPESA_EMPRESA'
    | 'RETIRADA_LUCRO';
  categoria: string;
  descricao: string;
  valor: number;
  usuarioNome: string | null;
}

export interface DespesaPorCategoriaFinanceira {
  categoria: CategoriaLancamentoCaixa;
  valor: number;
  quantidade: number;
}

export interface LucroPorJogoFinanceiro {
  tipoJogo: TipoJogo;
  totalRodadas: number;
  totalApostado: number;
  totalPremios: number;
  ggr: number;
  margemPercentual: number;
  rtpObservadoPercentual: number;
}

export interface ResumoFinanceiroCompleto {
  periodo: {
    dataInicio: string | null;
    dataFim: string | null;
  };
  moeda: 'BRL';
  entradas: {
    depositosConfirmadosValor: number;
    depositosConfirmadosQtd: number;
    ticketMedioDeposito: number;
    depositosPendentesValor: number;
    depositosPendentesQtd: number;
    aportesManuaisValor: number;
    aportesManuaisQtd: number;
    totalEntradasCaixa: number;
  };
  saidas: {
    saquesPagosValor: number;
    saquesPagosQtd: number;
    ticketMedioSaque: number;
    saquesPendentesValor: number;
    saquesPendentesQtd: number;
    despesasOperacionaisValor: number;
    despesasOperacionaisQtd: number;
    retiradasLucroValor: number;
    retiradasLucroQtd: number;
    totalSaidasCaixa: number;
  };
  jogos: {
    totalRodadas: number;
    totalApostado: number;
    totalPremios: number;
    ggr: number;
    margemRealPercentual: number;
    bonusConcedidos: number;
    ajustesManuais: number;
    ngr: number;
  };
  lucros: {
    fluxoCaixaOperacional: number;
    saldoCaixaPeriodo: number;
    lucroLiquidoOperacional: number;
    passivoCarteirasDisponivel: number;
    passivoCarteirasBloqueado: number;
    passivoCarteirasTotal: number;
    saldoCaixaAcumuladoTotal: number;
    caixaLivreEstimado: number;
  };
  despesasPorCategoria: DespesaPorCategoriaFinanceira[];
  lucroPorJogo: LucroPorJogoFinanceiro[];
  serieDiaria: SerieDiariaFinanceira[];
  movimentacoesCaixa: MovimentacaoCaixaConsolidada[];
  lancamentosEmpresa: LancamentoCaixaEmpresa[];
}

export function obterResumoFinanceiroAdmin(
  token: string,
  filtro: { dataInicio?: string; dataFim?: string } = {},
): Promise<ResumoFinanceiroCompleto> {
  const params = new URLSearchParams();
  if (filtro.dataInicio) params.set('dataInicio', filtro.dataInicio);
  if (filtro.dataFim) params.set('dataFim', filtro.dataFim);
  const qs = params.toString();

  return requisitarAdmin(
    `/api/administracao/financeiro/resumo${qs ? `?${qs}` : ''}`,
    { token },
  );
}

export function criarLancamentoCaixaAdmin(
  token: string,
  dados: {
    tipo: TipoLancamentoCaixa;
    categoria: CategoriaLancamentoCaixa;
    valor: number;
    descricao: string;
    dataReferencia: string;
    observacao?: string;
  },
): Promise<{ lancamento: LancamentoCaixaEmpresa }> {
  return requisitarAdmin('/api/administracao/financeiro/lancamentos', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function excluirLancamentoCaixaAdmin(
  token: string,
  id: string,
): Promise<void> {
  return requisitarAdmin(
    `/api/administracao/financeiro/lancamentos/${encodeURIComponent(id)}`,
    {
      metodo: 'DELETE',
      token,
    },
  );
}

export interface DetalhesRodadaAdmin {
  rodada: RodadaJogoAdmin & {
    entradaAposta: unknown;
    resultadoSorteio: unknown;
    chaveIdempotencia: string;
  };
  lancamentosRelacionados: LancamentoLedger[];
}

export interface DetalhesLancamentoAdmin {
  lancamento: LancamentoLedger;
  usuario: {
    id: string;
    nomeCompleto: string;
    email: string;
  };
  relacionados: LancamentoLedger[];
}

export interface DetalhesSaqueAdmin {
  saque: SolicitacaoSaque;
  usuario: {
    id: string;
    nomeCompleto: string;
    email: string;
    cpf: string | null;
  };
  avaliadoPor: {
    id: string;
    nomeCompleto: string;
    email: string;
  } | null;
  lancamentosRelacionados: LancamentoLedger[];
}

export interface DetalhesDepositoAdmin {
  deposito: DepositoPixAdmin & {
    ticketUrl?: string | null;
    expiraEm: string | null;
    chaveIdempotencia: string;
    metadadosWebhook: unknown;
    atualizadoEm: string;
  };
  usuario: {
    id: string;
    nomeCompleto: string;
    email: string;
    cpf: string | null;
  };
  lancamentosRelacionados: LancamentoLedger[];
}

export function obterDetalhesRodadaAdmin(
  token: string,
  rodadaId: string,
): Promise<DetalhesRodadaAdmin> {
  return requisitarAdmin(
    `/api/administracao/rodadas/${encodeURIComponent(rodadaId)}`,
    { token },
  );
}

export function obterDetalhesLancamentoAdmin(
  token: string,
  lancamentoId: string,
): Promise<DetalhesLancamentoAdmin> {
  return requisitarAdmin(
    `/api/administracao/ledger/${encodeURIComponent(lancamentoId)}`,
    { token },
  );
}

export function obterDetalhesSaqueAdmin(
  token: string,
  saqueId: string,
): Promise<DetalhesSaqueAdmin> {
  return requisitarAdmin(
    `/api/administracao/saques/${encodeURIComponent(saqueId)}`,
    { token },
  );
}

export function obterDetalhesDepositoAdmin(
  token: string,
  depositoId: string,
): Promise<DetalhesDepositoAdmin> {
  return requisitarAdmin(
    `/api/administracao/depositos/${encodeURIComponent(depositoId)}`,
    { token },
  );
}

export interface SaudeSistemaAdmin {
  status: string;
  timestamp: string;
}

export function verificarSaudeSistemaAdmin(): Promise<SaudeSistemaAdmin> {
  return requisitarAdmin('/api/saude?verificarBanco=true');
}
