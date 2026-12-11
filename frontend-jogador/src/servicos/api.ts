export class ErroApi extends Error {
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
    this.name = 'ErroApi';
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

export interface PreferenciasAudioUsuario {
  ativo: boolean;
  musicaAtiva: boolean;
  efeitosAtivos: boolean;
  volumeMusica: number;
  volumeEfeitos: number;
}

export interface UsuarioPublico {
  id: string;
  nomeCompleto: string;
  email: string;
  cpf: string | null;
  dataNascimento: string | null;
  papel: 'JOGADOR' | 'ADMINISTRADOR';
  ativo: boolean;
  codigoIndicacao?: string;
  saldoDisponivel: number;
  saldoBloqueado: number;
  preferenciasAudio?: PreferenciasAudioUsuario;
  possuiChaveRecuperacao?: boolean;
  chaveRecuperacaoGeradaEm?: string | null;
  moeda: 'BRL';
  criadoEm: string;
}

export type GatilhoBonusIndicacao = 'PRIMEIRO_DEPOSITO' | 'CADASTRO';
export type StatusIndicacao = 'PENDENTE' | 'CREDITADO' | 'CANCELADO';

export interface ConfiguracaoIndicacaoPublica {
  ativa: boolean;
  valorBonusIndicador: number;
  valorBonusIndicado: number;
  depositoMinimo: number;
  gatilho: GatilhoBonusIndicacao;
}

export interface ItemIndicacaoJogador {
  id: string;
  nomeIndicado: string;
  status: StatusIndicacao;
  valorBonusRecebido: number;
  criadoEm: string;
  creditadoEm: string | null;
}

export interface ResumoIndicacoesUsuario {
  codigoIndicacao: string;
  configuracao: ConfiguracaoIndicacaoPublica;
  totalIndicados: number;
  indicadosCreditados: number;
  indicadosPendentes: number;
  totalBonusRecebido: number;
  indicacoes: ItemIndicacaoJogador[];
}

export interface ResumoSaldo {
  saldoDisponivel: number;
  saldoBloqueado: number;
  moeda: 'BRL';
}

export interface ResultadoPaginado<T> {
  itens: T[];
  pagina: number;
  limite: number;
  total: number;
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
  criadoEm: string;
}

export type TipoChavePix = 'CPF' | 'CNPJ' | 'EMAIL' | 'TELEFONE' | 'ALEATORIA';

export type StatusSolicitacaoSaque =
  | 'PENDENTE'
  | 'EM_ANALISE'
  | 'PAGO'
  | 'REJEITADO'
  | 'CANCELADO';

export interface SolicitacaoSaque {
  id: string;
  usuarioId: string;
  valor: number;
  tipoChavePix: TipoChavePix;
  chavePix: string;
  nomeTitular: string;
  cpfTitular: string | null;
  status: StatusSolicitacaoSaque;
  identificadorPix: string | null;
  comprovanteUrl: string | null;
  motivoRejeicao: string | null;
  criadoEm: string;
  pagoEm: string | null;
}

export type StatusDepositoPix =
  | 'PENDENTE'
  | 'CONFIRMADO'
  | 'VENCIDO'
  | 'CANCELADO'
  | 'ESTORNADO';

export type ProvedorDepositoPix = 'MERCADOPAGO' | 'ASAAS' | 'INFINITEPAY';

export interface DepositoPix {
  id: string;
  usuarioId: string;
  provedor?: ProvedorDepositoPix;
  provedorPagamentoId?: string;
  asaasCobrancaId: string;
  asaasClienteId?: string;
  valor: number;
  status: StatusDepositoPix;
  pixCopiaECola: string | null;
  qrCodeBase64: string | null;
  ticketUrl?: string | null;
  expiraEm: string | null;
  confirmadoEm: string | null;
  criadoEm: string;
}

export type TipoApostaRoleta =
  | 'PLENO'
  | 'VERMELHO'
  | 'PRETO'
  | 'PAR'
  | 'IMPAR'
  | 'BAIXO'
  | 'ALTO'
  | 'DUZIA'
  | 'COLUNA';

export interface RegrasRoletaEuropeia {
  jogo: string;
  nomeExibicao: string;
  descricaoRegras?: string;
  totalCasas: number;
  limitesAposta: { minima: number; maxima: number };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  tiposAposta: {
    tipo: TipoApostaRoleta;
    descricao: string;
    probabilidadeVitoriaPercentual: number;
    multiplicadorRetornoTotal: number;
    rtpTeoricoPercentual: number;
    margemCasaPercentual: number;
  }[];
}

export interface RodadaRoletaRegistro {
  id: string;
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  entradaAposta: {
    tipoAposta: TipoApostaRoleta;
    valorApostado: number;
    numero?: number;
    duzia?: 1 | 2 | 3;
    coluna?: 1 | 2 | 3;
  };
  resultadoSorteio: {
    ganhou: boolean;
    numeroSorteado: number;
    corSorteada: 'VERDE' | 'VERMELHO' | 'PRETO';
  };
  criadoEm: string;
}

export type DirecaoDado = 'ABAIXO' | 'ACIMA';

export interface RegrasDadoJusto {
  jogo: string;
  nomeExibicao: string;
  descricaoRegras?: string;
  intervaloSorteio: { minimo: number; maximo: number; precisaoCasas: number };
  intervaloAlvo: { minimo: number; maximo: number };
  regrasDirecao: { ABAIXO: string; ACIMA: string };
  limitesAposta: { minima: number; maxima: number };
  rtpTeoricoAlvoPercentual: number;
  margemCasaAlvoPercentual: number;
  rng: string;
  exemplos: {
    direcao: DirecaoDado;
    alvo: number;
    probabilidadeVitoriaPercentual: number;
    multiplicadorRetornoTotal: number;
    rtpTeoricoPercentual: number;
    margemCasaPercentual: number;
  }[];
}

export interface RodadaDadoJustoRegistro {
  id: string;
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  entradaAposta: {
    direcao: DirecaoDado;
    alvo: number;
    valorApostado: number;
  };
  resultadoSorteio: {
    ganhou: boolean;
    numeroSorteado: number;
    direcao: DirecaoDado;
    alvo: number;
    probabilidadeVitoria: number;
  };
  criadoEm: string;
}

export type SimboloCacaNiquel =
  | 'SETE'
  | 'COROA'
  | 'MOEDA'
  | 'BANANA'
  | 'FOLHA';

export interface RegrasCacaNiquel {
  jogo: string;
  nomeExibicao: string;
  descricaoRegras?: string;
  posicoesPorRolo: number;
  totalCombinacoes: number;
  limitesAposta: { minima: number; maxima: number };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  tabelaPagamentos: {
    combinacao: string;
    descricao: string;
    probabilidadePercentual: number;
    multiplicadorRetornoTotal: number;
  }[];
}

export interface RodadaCacaNiquelRegistro {
  id: string;
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  resultadoSorteio: {
    ganhou: boolean;
    rolos: [SimboloCacaNiquel, SimboloCacaNiquel, SimboloCacaNiquel];
    combinacao: string;
    descricaoCombinacao: string;
  };
  criadoEm: string;
}

export type SimboloTigre =
  | 'WILD'
  | 'LINGOTE'
  | 'AMULETO'
  | 'SACO_MOEDAS'
  | 'ENVELOPE'
  | 'FOGOS'
  | 'LARANJA';

export interface LinhaVencedoraTigre {
  linha: string;
  indices: [number, number, number];
  simboloPremiado: SimboloTigre;
  multiplicadorLinha: number;
}

export interface RegrasTigreDaSorte {
  jogo: string;
  nomeExibicao: string;
  descricaoRegras?: string;
  grade: string;
  totalLinhasPagamento: number;
  bonusTelaCheiaMultiplicador: number;
  multiplicadorMaximoTotal: number;
  limitesAposta: { minima: number; maxima: number };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  simbolos: {
    simbolo: SimboloTigre;
    nomeExibicao: string;
    pesoPercentual: number;
    multiplicadorLinha: number;
    multiplicadorTelaCheia: number;
  }[];
}

export interface RodadaTigreDaSorteRegistro {
  id: string;
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  resultadoSorteio: {
    ganhou: boolean;
    grade: SimboloTigre[];
    linhasVencedoras: LinhaVencedoraTigre[];
    bonusTelaCheia10x: boolean;
    multiplicadorBaseLinhas: number;
  };
  criadoEm: string;
}

export type StatusPartidaCampoMinado =
  | 'EM_ANDAMENTO'
  | 'CASHOUT'
  | 'VITORIA_COMPLETA'
  | 'DERROTA_MINA';

export interface ExemploMultiplicadorCampoMinado {
  quantidadeMinas: number;
  primeiraGema: number;
  terceiraGema: number | null;
  quintaGema: number | null;
  maximoGemas: number;
  multiplicadorMaximo: number;
}

export interface RegrasCampoMinado {
  jogo: string;
  nomeExibicao: string;
  descricaoRegras?: string;
  grade: string;
  totalCelulas: number;
  minasMinimas: number;
  minasMaximas: number;
  minasPadrao: number;
  multiplicadorMaximoTeto: number;
  limitesAposta: { minima: number; maxima: number };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  tabelaExemplos: ExemploMultiplicadorCampoMinado[];
}

export interface PartidaCampoMinadoPublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaCampoMinado;
  valorApostado: number;
  quantidadeMinas: number;
  celulasReveladas: number[];
  celulaMinaAtingida: number | null;
  posicoesMinas: number[] | null;
  sementeVerificacao: string | null;
  hashTabuleiro: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  proximoMultiplicador: number | null;
  valorPremioAtual: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaCampoMinadoRegistro {
  id: string;
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  entradaAposta: {
    valorApostado: number;
    quantidadeMinas: number;
  };
  resultadoSorteio: {
    ganhou: boolean;
    status: Exclude<StatusPartidaCampoMinado, 'EM_ANDAMENTO'>;
    quantidadeMinas: number;
    gemasReveladas: number;
    celulasReveladas: number[];
    posicoesMinas: number[];
    celulaMinaAtingida: number | null;
    hashTabuleiro: string;
    sementeVerificacao: string;
  };
  criadoEm: string;
}

export type StatusPartidaCrash = 'EM_VOO' | 'CASHOUT' | 'CRASH';

export interface ProbabilidadeAlvoCrash {
  alvo: number;
  probabilidadePercentual: number;
}

export interface RegrasCrashFoguete {
  jogo: string;
  nomeExibicao: string;
  descricaoRegras?: string;
  taxaCrescimentoPorSeg: number;
  multiplicadorMinimoSaque: number;
  multiplicadorMaximo: number;
  limitesAposta: { minima: number; maxima: number };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  tabelaProbabilidades: ProbabilidadeAlvoCrash[];
}

export interface PartidaCrashPublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaCrash;
  valorApostado: number;
  autoCashout: number | null;
  pontoCrash: number | null;
  multiplicadorSaque: number | null;
  valorPremio: number;
  multiplicadorServidorAtual: number;
  sementeVerificacao: string | null;
  hashRodada: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  chaveIdempotencia: string;
  iniciadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaCrashRegistro {
  id: string;
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  entradaAposta: {
    valorApostado: number;
    autoCashout: number | null;
  };
  resultadoSorteio: {
    ganhou: boolean;
    status: Exclude<StatusPartidaCrash, 'EM_VOO'>;
    pontoCrash: number;
    multiplicadorSaque: number | null;
    autoCashout: number | null;
    hashRodada: string;
    sementeVerificacao: string;
  };
  criadoEm: string;
}

interface RespostaAutenticacaoPublica {
  token: string;
  usuario: UsuarioPublico;
}

interface ManipuladoresSessao {
  aoAtualizar?: (dados: RespostaAutenticacaoPublica) => void;
  aoEncerrar?: () => void;
}

let tokenEmMemoria: string | null = null;
let promessaRenovacao: Promise<RespostaAutenticacaoPublica | null> | null = null;
let manipuladoresSessao: ManipuladoresSessao = {};

export function definirTokenEmMemoria(token: string | null): void {
  tokenEmMemoria = token;
}

export function registrarManipuladoresSessao(
  manipuladores: ManipuladoresSessao,
): void {
  manipuladoresSessao = manipuladores;
}

async function solicitarRenovacaoHttp(): Promise<Response> {
  return fetch('/api/autenticacao/renovar', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'X-Contexto-App': 'jogador' },
  });
}

async function executarRenovacaoUnica(): Promise<RespostaAutenticacaoPublica | null> {
  if (promessaRenovacao) {
    return promessaRenovacao;
  }

  promessaRenovacao = (async () => {
    try {
      let resposta = await solicitarRenovacaoHttp();

      // Corrida entre abas: a outra aba acabou de gravar o novo cookie. Aguarda e tenta novamente.
      if (resposta.status === 409) {
        await resposta.body?.cancel().catch(() => undefined);
        await new Promise((resolver) => setTimeout(resolver, 200));
        resposta = await solicitarRenovacaoHttp();
      }

      if (!resposta.ok) {
        await resposta.body?.cancel().catch(() => undefined);
        tokenEmMemoria = null;
        return null;
      }

      const dados = (await resposta.json()) as RespostaAutenticacaoPublica;
      tokenEmMemoria = dados.token;
      manipuladoresSessao.aoAtualizar?.(dados);
      return dados;
    } catch {
      return null;
    } finally {
      promessaRenovacao = null;
    }
  })();

  return promessaRenovacao;
}

export function renovarSessao(): Promise<RespostaAutenticacaoPublica | null> {
  return executarRenovacaoUnica();
}

export async function sairSessao(): Promise<void> {
  tokenEmMemoria = null;
  const resposta = await fetch('/api/autenticacao/sair', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'X-Contexto-App': 'jogador' },
  });
  await resposta.body?.cancel().catch(() => undefined);
}

const API_DIRETA_BASE = (process.env.NEXT_PUBLIC_API_DIRETA_URL ?? '')
  .trim()
  .replace(/\/$/, '');

async function requisitar<T>(
  caminho: string,
  opcoes: {
    metodo?: string;
    token?: string | null;
    corpo?: unknown;
    signal?: AbortSignal;
  } = {},
  jaTentouRenovar = false,
): Promise<T> {
  const cabecalhos: Record<string, string> = {
    'X-Contexto-App': 'jogador',
  };
  if (opcoes.corpo !== undefined) {
    cabecalhos['Content-Type'] = 'application/json';
  }
  const tokenEfetivo = opcoes.token ? (tokenEmMemoria ?? opcoes.token) : null;
  if (tokenEfetivo) {
    cabecalhos.Authorization = `Bearer ${tokenEfetivo}`;
  }

  const usarConexaoDireta =
    Boolean(API_DIRETA_BASE) && caminho.startsWith('/api/jogos/');
  const opcoesFetchComuns = {
    method: opcoes.metodo ?? 'GET',
    headers: cabecalhos,
    body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
    cache: 'no-store' as const,
    signal: opcoes.signal,
  };

  let resposta: Response;
  if (usarConexaoDireta) {
    try {
      resposta = await fetch(`${API_DIRETA_BASE}${caminho}`, {
        ...opcoesFetchComuns,
        credentials: 'omit',
      });
    } catch (erroRede) {
      if (
        erroRede instanceof DOMException &&
        erroRede.name === 'AbortError'
      ) {
        throw erroRede;
      }
      resposta = await fetch(caminho, {
        ...opcoesFetchComuns,
        credentials: 'same-origin',
      });
    }
  } else {
    resposta = await fetch(caminho, {
      ...opcoesFetchComuns,
      credentials: 'same-origin',
    });
  }

  if (
    resposta.status === 401 &&
    opcoes.token &&
    !jaTentouRenovar &&
    !caminho.startsWith('/api/autenticacao/entrar') &&
    !caminho.startsWith('/api/autenticacao/cadastro') &&
    !caminho.startsWith('/api/autenticacao/renovar') &&
    !caminho.startsWith('/api/autenticacao/sair')
  ) {
    const renovada = await executarRenovacaoUnica();
    if (renovada) {
      return requisitar<T>(
        caminho,
        { ...opcoes, token: renovada.token },
        true,
      );
    }
    manipuladoresSessao.aoEncerrar?.();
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
    throw new ErroApi(
      dados.erro ?? 'Não foi possível concluir a operação. Tente novamente.',
      resposta.status,
      dados.codigo,
      dados.detalhes,
    );
  }

  return dados as T;
}

export function cadastrarUsuario(dados: {
  nomeCompleto: string;
  email: string;
  cpf: string;
  dataNascimento: string;
  senha: string;
  codigoIndicacao?: string;
}): Promise<{
  token: string;
  usuario: UsuarioPublico;
  chaveRecuperacao?: string;
}> {
  return requisitar('/api/autenticacao/cadastro', {
    metodo: 'POST',
    corpo: dados,
  });
}

export function recuperarSenhaUsuario(dados: {
  email: string;
  cpf: string;
  codigoRecuperacao: string;
  novaSenha: string;
}): Promise<{
  mensagem: string;
  novaChaveRecuperacao: string;
}> {
  return requisitar('/api/autenticacao/recuperar-senha', {
    metodo: 'POST',
    corpo: dados,
  });
}

export function gerarChaveRecuperacaoUsuario(
  token: string,
  senhaAtual: string,
): Promise<{
  chaveRecuperacao: string;
  usuario: UsuarioPublico;
}> {
  return requisitar('/api/autenticacao/chave-recuperacao/gerar', {
    metodo: 'POST',
    token,
    corpo: { senhaAtual },
  });
}

export function alterarSenhaUsuario(
  token: string,
  dados: { senhaAtual: string; novaSenha: string },
): Promise<{
  token: string;
  usuario: UsuarioPublico;
}> {
  return requisitar('/api/autenticacao/alterar-senha', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function obterConfiguracaoIndicacaoPublica(): Promise<{
  configuracao: ConfiguracaoIndicacaoPublica;
}> {
  return requisitar('/api/indicacoes/configuracao');
}

export function obterMeuResumoIndicacoes(
  token: string,
): Promise<ResumoIndicacoesUsuario> {
  return requisitar('/api/indicacoes/meu-resumo', { token });
}

export function entrarUsuario(dados: {
  email: string;
  senha: string;
}): Promise<{ token: string; usuario: UsuarioPublico }> {
  return requisitar('/api/autenticacao/entrar', {
    metodo: 'POST',
    corpo: dados,
  });
}

export function obterPerfil(
  token: string,
): Promise<{ usuario: UsuarioPublico }> {
  return requisitar('/api/autenticacao/perfil', { token });
}

export function atualizarPreferenciasAudio(
  token: string,
  preferencias: Partial<PreferenciasAudioUsuario>,
): Promise<{
  preferenciasAudio: PreferenciasAudioUsuario;
  usuario: UsuarioPublico;
}> {
  return requisitar('/api/autenticacao/preferencias-audio', {
    metodo: 'PATCH',
    token,
    corpo: preferencias,
  });
}

export function obterSaldo(token: string): Promise<ResumoSaldo> {
  return requisitar('/api/carteira/saldo', { token });
}

export function gerarDepositoPix(
  token: string,
  dados: { valor: number; chaveIdempotencia?: string },
): Promise<{ deposito: DepositoPix; idempotente: boolean }> {
  return requisitar('/api/carteira/depositos/pix', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function verificarDepositoPix(
  token: string,
  depositoId: string,
  dados?: { orderNsu?: string; transactionNsu?: string; slug?: string },
): Promise<{
  acao: string;
  deposito: DepositoPix;
  saldo?: ResumoSaldo | null;
}> {
  return requisitar(`/api/carteira/depositos/${encodeURIComponent(depositoId)}/verificar`, {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarDepositos(
  token: string,
  pagina = 1,
  limite = 20,
): Promise<ResultadoPaginado<DepositoPix>> {
  return requisitar(`/api/carteira/depositos?pagina=${pagina}&limite=${limite}`, {
    token,
  });
}

export function listarExtrato(
  token: string,
  pagina = 1,
  limite = 20,
): Promise<ResultadoPaginado<LancamentoLedger>> {
  return requisitar(`/api/carteira/extrato?pagina=${pagina}&limite=${limite}`, {
    token,
  });
}

export function solicitarSaque(
  token: string,
  dados: {
    valor: number;
    tipoChavePix: TipoChavePix;
    chavePix: string;
    nomeTitular: string;
    cpfTitular?: string;
    chaveIdempotencia?: string;
  },
): Promise<{ solicitacao: SolicitacaoSaque; saldo: ResumoSaldo }> {
  return requisitar('/api/carteira/saques', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarSaques(
  token: string,
  pagina = 1,
  limite = 20,
): Promise<ResultadoPaginado<SolicitacaoSaque>> {
  return requisitar(`/api/carteira/saques?pagina=${pagina}&limite=${limite}`, {
    token,
  });
}

export function cancelarSaque(
  token: string,
  saqueId: string,
): Promise<{ solicitacao: SolicitacaoSaque; saldo: ResumoSaldo }> {
  return requisitar(`/api/carteira/saques/${saqueId}/cancelar`, {
    metodo: 'POST',
    token,
  });
}

export function obterRegrasRoleta(): Promise<RegrasRoletaEuropeia> {
  return requisitar('/api/jogos/roleta-europeia/regras');
}

export function apostarRoleta(
  token: string,
  dados: {
    tipoAposta: TipoApostaRoleta;
    valorApostado: number;
    numero?: number;
    duzia?: 1 | 2 | 3;
    coluna?: 1 | 2 | 3;
    chaveIdempotencia?: string;
  },
): Promise<{
  rodada: RodadaRoletaRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}> {
  return requisitar('/api/jogos/roleta-europeia/apostar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoRoleta(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaRoletaRegistro>> {
  return requisitar(
    `/api/jogos/roleta-europeia/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

export function obterRegrasDado(): Promise<RegrasDadoJusto> {
  return requisitar('/api/jogos/dado-justo/regras');
}

export function apostarDado(
  token: string,
  dados: {
    direcao: DirecaoDado;
    alvo: number;
    valorApostado: number;
    chaveIdempotencia?: string;
  },
): Promise<{
  rodada: RodadaDadoJustoRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}> {
  return requisitar('/api/jogos/dado-justo/apostar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoDado(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaDadoJustoRegistro>> {
  return requisitar(
    `/api/jogos/dado-justo/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

export function obterRegrasCacaNiquel(): Promise<RegrasCacaNiquel> {
  return requisitar('/api/jogos/caca-niquel/regras');
}

export function girarCacaNiquel(
  token: string,
  dados: {
    valorApostado: number;
    chaveIdempotencia?: string;
  },
): Promise<{
  rodada: RodadaCacaNiquelRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}> {
  return requisitar('/api/jogos/caca-niquel/girar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoCacaNiquel(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaCacaNiquelRegistro>> {
  return requisitar(
    `/api/jogos/caca-niquel/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

export function obterRegrasTigre(): Promise<RegrasTigreDaSorte> {
  return requisitar('/api/jogos/tigre-da-sorte/regras');
}

export function girarTigre(
  token: string,
  dados: {
    valorApostado: number;
    chaveIdempotencia?: string;
  },
): Promise<{
  rodada: RodadaTigreDaSorteRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}> {
  return requisitar('/api/jogos/tigre-da-sorte/girar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoTigre(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaTigreDaSorteRegistro>> {
  return requisitar(
    `/api/jogos/tigre-da-sorte/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

export function obterRegrasCampoMinado(): Promise<RegrasCampoMinado> {
  return requisitar('/api/jogos/campo-minado/regras');
}

export function obterPartidaAtivaCampoMinado(
  token: string,
): Promise<{ partida: PartidaCampoMinadoPublica | null }> {
  return requisitar('/api/jogos/campo-minado/ativa', { token });
}

export function iniciarCampoMinado(
  token: string,
  dados: {
    valorApostado: number;
    quantidadeMinas: number;
    chaveIdempotencia?: string;
  },
): Promise<{
  partida: PartidaCampoMinadoPublica;
  rodada: RodadaCampoMinadoRegistro | null;
  saldo: ResumoSaldo;
  idempotente?: boolean;
}> {
  return requisitar('/api/jogos/campo-minado/iniciar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function revelarCelulaCampoMinado(
  token: string,
  dados: {
    partidaId?: string;
    posicao: number;
  },
): Promise<{
  partida: PartidaCampoMinadoPublica;
  rodada: RodadaCampoMinadoRegistro | null;
  saldo: ResumoSaldo;
}> {
  return requisitar('/api/jogos/campo-minado/revelar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function sacarCampoMinado(
  token: string,
  dados: {
    partidaId?: string;
  } = {},
): Promise<{
  partida: PartidaCampoMinadoPublica;
  rodada: RodadaCampoMinadoRegistro | null;
  saldo: ResumoSaldo;
}> {
  return requisitar('/api/jogos/campo-minado/sacar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoCampoMinado(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaCampoMinadoRegistro>> {
  return requisitar(
    `/api/jogos/campo-minado/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

export function obterRegrasCrash(): Promise<RegrasCrashFoguete> {
  return requisitar('/api/jogos/crash/regras');
}

export function obterPartidaAtivaCrash(
  token: string,
  signal?: AbortSignal,
): Promise<{
  partida: PartidaCrashPublica | null;
  rodada: RodadaCrashRegistro | null;
  saldo: ResumoSaldo;
  servidorAgoraIso: string;
}> {
  return requisitar('/api/jogos/crash/ativa', { token, signal });
}

export function iniciarCrash(
  token: string,
  dados: {
    valorApostado: number;
    autoCashout?: number | null;
    chaveIdempotencia?: string;
  },
): Promise<{
  partida: PartidaCrashPublica;
  rodada: RodadaCrashRegistro | null;
  saldo: ResumoSaldo;
  servidorAgoraIso: string;
  idempotente?: boolean;
}> {
  return requisitar('/api/jogos/crash/iniciar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function sacarCrash(
  token: string,
  dados: {
    partidaId?: string;
  } = {},
): Promise<{
  partida: PartidaCrashPublica;
  rodada: RodadaCrashRegistro | null;
  saldo: ResumoSaldo;
  servidorAgoraIso: string;
}> {
  return requisitar('/api/jogos/crash/sacar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoCrash(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaCrashRegistro>> {
  return requisitar(
    `/api/jogos/crash/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

export type LinhasPlinko = 8 | 12 | 16;
export type RiscoPlinko = 'BAIXO' | 'MEDIO' | 'ALTO';
export type PassoPlinko = 'E' | 'D';

export interface RegrasPlinko {
  jogo: string;
  nomeExibicao: string;
  descricaoRegras: string;
  limitesAposta: {
    minima: number;
    maxima: number;
    moeda: 'BRL';
  };
  linhasPermitidas: LinhasPlinko[];
  riscosPermitidos: RiscoPlinko[];
  tabelas: Record<
    string,
    Record<
      RiscoPlinko,
      {
        multiplicadores: number[];
      }
    >
  >;
}

export interface RodadaPlinkoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'PLINKO';
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
  caminho: PassoPlinko[];
  indiceSlot: number;
  multiplicadorAplicado: number;
  valorApostado: number;
  valorPremio: number;
  lucroLiquido: number;
  ganhou: boolean;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoRodadaPlinko {
  rodada: RodadaPlinkoRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export function obterRegrasPlinko(): Promise<RegrasPlinko> {
  return requisitar('/api/jogos/plinko/regras');
}

export function apostarPlinko(
  token: string,
  entrada: {
    linhas: LinhasPlinko;
    risco: RiscoPlinko;
    valorApostado: number;
    chaveIdempotencia?: string;
  },
): Promise<ResultadoRodadaPlinko> {
  return requisitar('/api/jogos/plinko/apostar', {
    metodo: 'POST',
    token,
    corpo: entrada,
  });
}

export function listarHistoricoPlinko(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaPlinkoRegistro>> {
  return requisitar(
    `/api/jogos/plinko/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

export type DificuldadeTorre = 'FACIL' | 'MEDIO' | 'DIFICIL' | 'EXTREMO';
export type StatusPartidaTorre =
  | 'EM_ANDAMENTO'
  | 'CASHOUT'
  | 'VITORIA_COMPLETA'
  | 'DERROTA_ARMADILHA';

export interface TabelaDificuldadeTorre {
  dificuldade: DificuldadeTorre;
  portas: number;
  armadilhas: number;
  seguras: number;
  multiplicadores: number[];
}

export interface RegrasTorre {
  jogo: 'TORRE_MICO';
  nomeExibicao: string;
  descricaoRegras: string;
  totalAndares: number;
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  dificuldades: TabelaDificuldadeTorre[];
}

export interface PartidaTorrePublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaTorre;
  dificuldade: DificuldadeTorre;
  portas: number;
  valorApostado: number;
  escolhas: number[];
  andarAtual: number;
  portaArmadilhaAtingida: number | null;
  armadilhas: number[][] | null;
  sementeVerificacao: string | null;
  hashTorre: string;
  multiplicadorAtual: number;
  proximoMultiplicador: number | null;
  valorPremioAtual: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaTorreRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'TORRE_MICO';
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  entradaAposta: {
    valorApostado: number;
    dificuldade: DificuldadeTorre;
  };
  resultadoSorteio: {
    ganhou: boolean;
    status: Exclude<StatusPartidaTorre, 'EM_ANDAMENTO'>;
    dificuldade: DificuldadeTorre;
    andaresSuperados: number;
    escolhas: number[];
    armadilhas: number[][];
    portaArmadilhaAtingida: number | null;
    hashTorre: string;
    sementeVerificacao: string;
  };
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoAcaoTorre {
  partida: PartidaTorrePublica;
  rodada: RodadaTorreRegistro | null;
  saldo: ResumoSaldo;
  idempotente?: boolean;
}

export function obterRegrasTorre(): Promise<RegrasTorre> {
  return requisitar('/api/jogos/torre/regras');
}

export function obterPartidaAtivaTorre(
  token: string,
): Promise<{ partida: PartidaTorrePublica | null }> {
  return requisitar('/api/jogos/torre/ativa', { token });
}

export function iniciarTorre(
  token: string,
  dados: {
    valorApostado: number;
    dificuldade: DificuldadeTorre;
    chaveIdempotencia?: string;
  },
): Promise<ResultadoAcaoTorre> {
  return requisitar('/api/jogos/torre/iniciar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function escolherPortaTorre(
  token: string,
  dados: {
    partidaId?: string;
    porta: number;
  },
): Promise<ResultadoAcaoTorre> {
  return requisitar('/api/jogos/torre/escolher', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function sacarTorre(
  token: string,
  dados: {
    partidaId?: string;
  } = {},
): Promise<ResultadoAcaoTorre> {
  return requisitar('/api/jogos/torre/sacar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoTorre(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaTorreRegistro>> {
  return requisitar(
    `/api/jogos/torre/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

// ============================================================================
// Roda do Mico (10, 20 ou 30 fatias • Risco Baixo, Médio ou Alto)
// ============================================================================

export type SegmentosRoda = 10 | 20 | 30;
export type RiscoRoda = 'BAIXO' | 'MEDIO' | 'ALTO';
export type CorSegmentoRoda = 'CINZA' | 'AZUL' | 'VERDE' | 'ROXO' | 'OURO';

export interface FatiaRoda {
  indice: number;
  multiplicador: number;
  cor: CorSegmentoRoda;
}

export interface FaixaMultiplicadorRoda {
  multiplicador: number;
  cor: CorSegmentoRoda;
  quantidadeFatias: number;
}

export interface RegrasRoda {
  jogo: 'RODA_MICO';
  nomeExibicao: string;
  descricaoRegras: string;
  limitesAposta: {
    minima: number;
    maxima: number;
    moeda: 'BRL';
  };
  segmentosPermitidos: SegmentosRoda[];
  riscosPermitidos: RiscoRoda[];
  tabelas: Record<
    SegmentosRoda,
    Record<
      RiscoRoda,
      {
        fatias: FatiaRoda[];
        faixas: FaixaMultiplicadorRoda[];
        rtpTeoricoPercentual: number;
      }
    >
  >;
}

export interface RodadaRodaRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'RODA_MICO';
  segmentos: SegmentosRoda;
  risco: RiscoRoda;
  indiceSegmento: number;
  corSegmento: CorSegmentoRoda;
  multiplicadorAplicado: number;
  valorApostado: number;
  valorPremio: number;
  lucroLiquido: number;
  ganhou: boolean;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoRodadaRoda {
  rodada: RodadaRodaRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export function obterRegrasRoda(): Promise<RegrasRoda> {
  return requisitar('/api/jogos/roda/regras');
}

export function apostarRoda(
  token: string,
  dados: {
    segmentos: SegmentosRoda;
    risco: RiscoRoda;
    valorApostado: number;
    chaveIdempotencia?: string;
  },
): Promise<ResultadoRodadaRoda> {
  return requisitar('/api/jogos/roda/apostar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoRoda(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaRodaRegistro>> {
  return requisitar(
    `/api/jogos/roda/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

// ============================================================================
// Pênalti do Mico (5 cobranças • 5 cantos • 3 níveis de dificuldade)
// ============================================================================

export type DificuldadePenalti = 'FACIL' | 'MEDIO' | 'DIFICIL';
export type StatusPartidaPenalti =
  | 'EM_ANDAMENTO'
  | 'CASHOUT'
  | 'VITORIA_COMPLETA'
  | 'DERROTA_DEFESA';

export interface TabelaDificuldadePenalti {
  dificuldade: DificuldadePenalti;
  alvos: number;
  defesas: number;
  gols: number;
  multiplicadores: number[];
}

export interface RegrasPenalti {
  jogo: 'PENALTI_MICO';
  nomeExibicao: string;
  descricaoRegras: string;
  totalChutes: number;
  totalAlvos: number;
  alvosRotulos: string[];
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  dificuldades: TabelaDificuldadePenalti[];
}

export interface PartidaPenaltiPublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaPenalti;
  dificuldade: DificuldadePenalti;
  alvos: number;
  valorApostado: number;
  chutes: number[];
  golsMarcados: number;
  alvoDefendido: number | null;
  defesasReveladas: number[][];
  defesas: number[][] | null;
  sementeVerificacao: string | null;
  hashPartida: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  proximoMultiplicador: number | null;
  valorPremioAtual: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaPenaltiRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'PENALTI_MICO';
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  entradaAposta: {
    valorApostado: number;
    dificuldade: DificuldadePenalti;
  };
  resultadoSorteio: {
    ganhou: boolean;
    status: Exclude<StatusPartidaPenalti, 'EM_ANDAMENTO'>;
    dificuldade: DificuldadePenalti;
    golsMarcados: number;
    chutes: number[];
    defesas: number[][];
    alvoDefendido: number | null;
    hashPartida: string;
    sementeVerificacao: string;
  };
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoAcaoPenalti {
  partida: PartidaPenaltiPublica;
  rodada: RodadaPenaltiRegistro | null;
  saldo: ResumoSaldo;
  idempotente?: boolean;
}

export function obterRegrasPenalti(): Promise<RegrasPenalti> {
  return requisitar('/api/jogos/penalti/regras');
}

export function obterPartidaAtivaPenalti(
  token: string,
): Promise<{ partida: PartidaPenaltiPublica | null }> {
  return requisitar('/api/jogos/penalti/ativa', { token });
}

export function iniciarPenalti(
  token: string,
  dados: {
    valorApostado: number;
    dificuldade: DificuldadePenalti;
    chaveIdempotencia?: string;
  },
): Promise<ResultadoAcaoPenalti> {
  return requisitar('/api/jogos/penalti/iniciar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function chutarPenalti(
  token: string,
  dados: {
    partidaId?: string;
    alvo: number;
  },
): Promise<ResultadoAcaoPenalti> {
  return requisitar('/api/jogos/penalti/chutar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function sacarPenalti(
  token: string,
  dados: {
    partidaId?: string;
  } = {},
): Promise<ResultadoAcaoPenalti> {
  return requisitar('/api/jogos/penalti/sacar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoPenalti(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaPenaltiRegistro>> {
  return requisitar(
    `/api/jogos/penalti/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

// ============================================================================
// Keno do Mico (36 pedras • 1 a 10 escolhas • 10 sorteadas • 3 níveis de risco)
// ============================================================================

export type RiscoKeno = 'BAIXO' | 'MEDIO' | 'ALTO';
export type QuantidadeEscolhasKeno = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface TabelaKenoPorRisco {
  multiplicadores: number[];
  probabilidadesPercentuais: number[];
  rtpTeoricoPercentual: number;
}

export interface RegrasKeno {
  jogo: 'KENO_MICO';
  nomeExibicao: string;
  descricaoRegras: string;
  totalNumeros: number;
  quantidadeSorteada: number;
  maximoEscolhas: number;
  rtpTeoricoAlvoPercentual: number;
  margemCasaAlvoPercentual: number;
  limitesAposta: {
    minima: number;
    maxima: number;
    moeda: 'BRL';
  };
  riscosPermitidos: RiscoKeno[];
  tabelas: Record<QuantidadeEscolhasKeno, Record<RiscoKeno, TabelaKenoPorRisco>>;
}

export interface RodadaKenoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'KENO_MICO';
  risco: RiscoKeno;
  numerosEscolhidos: number[];
  numerosSorteados: number[];
  numerosAcertados: number[];
  quantidadeAcertos: number;
  multiplicadorAplicado: number;
  valorApostado: number;
  valorPremio: number;
  lucroLiquido: number;
  ganhou: boolean;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoRodadaKeno {
  rodada: RodadaKenoRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export function obterRegrasKeno(): Promise<RegrasKeno> {
  return requisitar('/api/jogos/keno/regras');
}

export function apostarKeno(
  token: string,
  dados: {
    numerosEscolhidos: number[];
    risco: RiscoKeno;
    valorApostado: number;
    chaveIdempotencia?: string;
  },
): Promise<ResultadoRodadaKeno> {
  return requisitar('/api/jogos/keno/apostar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoKeno(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaKenoRegistro>> {
  return requisitar(
    `/api/jogos/keno/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

// ============================================================================
// Raspadinha do Mico (cartela 3x3 • 3 níveis • 90% RTP)
// ============================================================================

export type RiscoRaspadinha = 'BAIXO' | 'MEDIO' | 'ALTO';
export type SimboloRaspadinha =
  | 'BANANA'
  | 'MOEDA'
  | 'TREVO'
  | 'RUBI'
  | 'DIAMANTE'
  | 'COROA'
  | 'MICO_OURO';

export interface FaixaRaspadinha {
  simbolo: SimboloRaspadinha;
  multiplicador: number;
  peso: number;
  probabilidadePercentual: number;
}

export interface TabelaRaspadinhaPorRisco {
  faixas: FaixaRaspadinha[];
  chanceVitoriaPercentual: number;
  multiplicadorMaximo: number;
  rtpTeoricoPercentual: number;
}

export interface RegrasRaspadinha {
  jogo: 'RASPADINHA_MICO';
  nomeExibicao: string;
  descricaoRegras: string;
  totalCasas: number;
  rtpTeoricoAlvoPercentual: number;
  margemCasaAlvoPercentual: number;
  limitesAposta: {
    minima: number;
    maxima: number;
    moeda: 'BRL';
  };
  riscosPermitidos: RiscoRaspadinha[];
  simbolos: SimboloRaspadinha[];
  tabelas: Record<RiscoRaspadinha, TabelaRaspadinhaPorRisco>;
}

export interface RodadaRaspadinhaRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'RASPADINHA_MICO';
  risco: RiscoRaspadinha;
  simboloVencedor: SimboloRaspadinha | null;
  grade: SimboloRaspadinha[];
  posicoesVencedoras: number[];
  multiplicadorAplicado: number;
  valorApostado: number;
  valorPremio: number;
  lucroLiquido: number;
  ganhou: boolean;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoRodadaRaspadinha {
  rodada: RodadaRaspadinhaRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export function obterRegrasRaspadinha(): Promise<RegrasRaspadinha> {
  return requisitar('/api/jogos/raspadinha/regras');
}

export function apostarRaspadinha(
  token: string,
  dados: {
    risco: RiscoRaspadinha;
    valorApostado: number;
    chaveIdempotencia?: string;
  },
): Promise<ResultadoRodadaRaspadinha> {
  return requisitar('/api/jogos/raspadinha/apostar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoRaspadinha(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaRaspadinhaRegistro>> {
  return requisitar(
    `/api/jogos/raspadinha/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

// ============================================================================
// Hi-Lo do Mico (cartas maior/menor • 10 acertos • 3 pulos • SHA-256)
// ============================================================================

export type NaipeCartaHiLo = 'ESPADAS' | 'COPAS' | 'OUROS' | 'PAUS';
export type PalpiteHiLo = 'MAIOR' | 'MENOR';
export type StatusPartidaHiLo =
  | 'EM_ANDAMENTO'
  | 'CASHOUT'
  | 'VITORIA_COMPLETA'
  | 'DERROTA_PALPITE';

export interface CartaHiLo {
  codigo: number;
  valor: number;
  rotulo: string;
  naipe: NaipeCartaHiLo;
  cor: 'VERMELHA' | 'PRETA';
}

export interface OpcaoPalpiteHiLo {
  palpite: PalpiteHiLo;
  rotulo: string;
  casosFavoraveis: number;
  probabilidadePercentual: number;
  proximoMultiplicador: number;
}

export interface JogadaHiLoRegistro {
  indicePasso: number;
  tipo: PalpiteHiLo | 'PULAR';
  cartaAnterior: number;
  cartaNova: number;
  acertou: boolean;
  probabilidadePasso: number;
  multiplicadorApos: number;
}

export interface PartidaHiLoPublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaHiLo;
  valorApostado: number;
  cartaAtual: CartaHiLo;
  cartasReveladas: CartaHiLo[];
  jogadas: JogadaHiLoRegistro[];
  acertos: number;
  maxAcertos: number;
  pulosUsados: number;
  pulosRestantes: number;
  opcoesPalpite: {
    maior: OpcaoPalpiteHiLo;
    menor: OpcaoPalpiteHiLo;
  } | null;
  cartas: CartaHiLo[] | null;
  sementeVerificacao: string | null;
  hashPartida: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  valorPremioAtual: number;
  podeSacar: boolean;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}

export interface ReferenciaCartaHiLo {
  valor: number;
  rotulo: string;
  maior: Omit<OpcaoPalpiteHiLo, 'palpite'>;
  menor: Omit<OpcaoPalpiteHiLo, 'palpite'>;
}

export interface RegrasHiLo {
  jogo: 'HILO_MICO';
  nomeExibicao: string;
  descricaoRegras: string;
  maxAcertos: number;
  maxPulos: number;
  multiplicadorMaximo: number;
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  tabelaCartas: ReferenciaCartaHiLo[];
}

export interface RodadaHiLoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'HILO_MICO';
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  entradaAposta: {
    valorApostado?: number;
  } | null;
  resultadoSorteio: {
    ganhou?: boolean;
    status?: StatusPartidaHiLo;
    acertos?: number;
    pulosUsados?: number;
    hashPartida?: string;
    sementeVerificacao?: string;
  } | null;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoAcaoHiLo {
  partida: PartidaHiLoPublica;
  rodada: RodadaHiLoRegistro | null;
  saldo: ResumoSaldo;
  idempotente?: boolean;
}

export function obterRegrasHiLo(): Promise<RegrasHiLo> {
  return requisitar('/api/jogos/hilo/regras');
}

export type SimboloCodigo = 'sol' | 'lua' | 'folha' | 'gema';
export type CombinacaoCodigo = [SimboloCodigo, SimboloCodigo, SimboloCodigo];

export interface RegrasCodigo {
  simbolos: SimboloCodigo[];
  rtpTeoricoPercentual: number;
  limitesAposta: { minima: number; maxima: number };
  multiplicadores: number[];
  probabilidades: number[];
}

export interface RodadaCodigo {
  id: string;
  palpite: CombinacaoCodigo;
  codigo: CombinacaoCodigo;
  acertos: number;
  valorApostado: number;
  valorPremio: number;
  lucroLiquido: number;
}

const API_CODIGO = '/api/jogos/codigo-do-mico';

export function obterRegrasCodigo(signal?: AbortSignal): Promise<RegrasCodigo> {
  return requisitar(`${API_CODIGO}/regras`, { signal });
}

export function apostarCodigo(
  token: string,
  corpo: { palpite: CombinacaoCodigo; valorApostado: number; chaveIdempotencia: string },
): Promise<{ rodada: RodadaCodigo; saldo: ResumoSaldo }> {
  return requisitar(`${API_CODIGO}/apostar`, { token, metodo: 'POST', corpo });
}

export function listarHistoricoCodigo(token: string, signal?: AbortSignal): Promise<ResultadoPaginado<RodadaCodigo>> {
  return requisitar(`${API_CODIGO}/historico?limite=5`, { token, signal });
}

export type SimboloCofre = 'moeda' | 'chave' | 'esmeralda' | 'coroa' | 'estrela';
export type CombinacaoCofre = 'trio' | 'tesouro' | 'par';
type MultiplicadoresCofre = Record<CombinacaoCofre, number>;

export interface RegrasCofre {
  limitesAposta: { minima: number; maxima: number };
  multiplicadores: MultiplicadoresCofre;
  rtpTeoricoPercentual: number;
}

export interface PartidaCofre {
  id: string;
  simbolos: SimboloCofre[];
  valorApostado: number;
  rtpTeoricoPercentual: number;
  multiplicadores: MultiplicadoresCofre;
}

export interface RodadaCofre {
  id: string;
  simbolos: SimboloCofre[];
  combinacao: CombinacaoCofre | null;
  valorApostado: number;
  valorPremio: number;
  lucroLiquido: number;
  multiplicadorAplicado: number;
}

const API_COFRE = '/api/jogos/cofre-do-mico';

export type CompetidorCorrida = 'brasa' | 'raio' | 'nevoa' | 'folha';

export interface RegrasCorrida {
  nomeExibicao: string;
  competidores: { id: CompetidorCorrida; nome: string }[];
  chanceVitoriaPercentual: number;
  multiplicadorVitoria: number;
  rtpTeoricoPercentual: number;
  limitesAposta: { minima: number; maxima: number };
}

export interface RodadaCorrida {
  id: string;
  competidor: CompetidorCorrida;
  ordemChegada: CompetidorCorrida[];
  ganhou: boolean;
  valorApostado: number;
  valorPremio: number;
  lucroLiquido: number;
  multiplicadorAplicado: number;
  criadoEm: string;
}

const API_CORRIDA = '/api/jogos/corrida-do-mico';

export function obterRegrasCorrida(signal?: AbortSignal): Promise<RegrasCorrida> {
  return requisitar(`${API_CORRIDA}/regras`, { signal });
}

export function apostarCorrida(
  token: string,
  corpo: { competidor: CompetidorCorrida; valorApostado: number; chaveIdempotencia: string },
): Promise<{ rodada: RodadaCorrida; saldo: ResumoSaldo }> {
  return requisitar(`${API_CORRIDA}/apostar`, { token, metodo: 'POST', corpo });
}

export function listarHistoricoCorrida(token: string, signal?: AbortSignal): Promise<ResultadoPaginado<RodadaCorrida>> {
  return requisitar(`${API_CORRIDA}/historico?limite=5`, { token, signal });
}

export function obterRegrasCofre(signal?: AbortSignal): Promise<RegrasCofre> {
  return requisitar(`${API_COFRE}/regras`, { signal });
}

export function obterPartidaCofre(token: string, signal?: AbortSignal): Promise<{ partida: PartidaCofre | null }> {
  return requisitar(`${API_COFRE}/ativa`, { token, signal });
}

export function obterHistoricoCofre(token: string, signal?: AbortSignal): Promise<ResultadoPaginado<RodadaCofre>> {
  return requisitar(`${API_COFRE}/historico?limite=5`, { token, signal });
}

export function iniciarPartidaCofre(
  token: string, valorApostado: number, chaveIdempotencia: string,
): Promise<{ partida: PartidaCofre; rodada: RodadaCofre | null; saldo: ResumoSaldo }> {
  return requisitar(`${API_COFRE}/iniciar`, { token, metodo: 'POST', corpo: { valorApostado, chaveIdempotencia } });
}

export function concluirPartidaCofre(
  token: string, partidaId: string, guardados: boolean[],
): Promise<{ rodada: RodadaCofre; saldo: ResumoSaldo }> {
  return requisitar(`${API_COFRE}/concluir`, { token, metodo: 'POST', corpo: { partidaId, guardados } });
}

export function obterPartidaAtivaHiLo(
  token: string,
): Promise<{ partida: PartidaHiLoPublica | null }> {
  return requisitar('/api/jogos/hilo/ativa', { token });
}

export function iniciarPartidaHiLo(
  token: string,
  dados: {
    valorApostado: number;
    chaveIdempotencia?: string;
  },
): Promise<ResultadoAcaoHiLo> {
  return requisitar('/api/jogos/hilo/iniciar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function palpitarHiLo(
  token: string,
  dados: {
    partidaId?: string;
    palpite: PalpiteHiLo;
  },
): Promise<ResultadoAcaoHiLo> {
  return requisitar('/api/jogos/hilo/palpite', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function pularCartaHiLo(
  token: string,
  dados: {
    partidaId?: string;
  } = {},
): Promise<ResultadoAcaoHiLo> {
  return requisitar('/api/jogos/hilo/pular', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function sacarHiLo(
  token: string,
  dados: {
    partidaId?: string;
  } = {},
): Promise<ResultadoAcaoHiLo> {
  return requisitar('/api/jogos/hilo/sacar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoHiLo(
  token: string,
  pagina = 1,
  limite = 10,
): Promise<ResultadoPaginado<RodadaHiLoRegistro>> {
  return requisitar(
    `/api/jogos/hilo/historico?pagina=${pagina}&limite=${limite}`,
    { token },
  );
}

// ============================================================================
// Mico Olimpo (Slot 6x5 Scatter Pays • Cascatas • Multiplicadores • Free Spins)
// ============================================================================

export type SimboloPagadorOlimpo =
  | 'COROA_SOLAR'
  | 'AMPULHETA_ASTRAL'
  | 'ANEL_TROVAO'
  | 'CALICE_ESMERALDA'
  | 'GEMA_RUBI'
  | 'GEMA_AMETISTA'
  | 'GEMA_SAFIRA'
  | 'GEMA_ESMERALDA'
  | 'GEMA_AMBAR';

export type SimboloMicoOlimpo =
  | SimboloPagadorOlimpo
  | 'SCATTER_MICO_REI'
  | 'MULTIPLICADOR';

export type ModoGiroMicoOlimpo = 'BASE' | 'BONUS';
export type ModoHistoricoMicoOlimpo = 'TODOS' | ModoGiroMicoOlimpo;

export interface CelulaMicoOlimpo {
  simbolo: SimboloMicoOlimpo;
  multiplicador?: number;
}

export interface CombinacaoOlimpo {
  simbolo: SimboloPagadorOlimpo;
  quantidade: number;
  posicoes: number[];
  multiplicadorAposta: number;
  premioCentavos: number;
}

export interface EtapaCascataOlimpo {
  indiceEtapa: number;
  gradeAntes: CelulaMicoOlimpo[];
  combinacoes: CombinacaoOlimpo[];
  posicoesEliminadas: number[];
  ganhoEtapaCentavos: number;
  novasCelulasPorColuna: CelulaMicoOlimpo[][];
}

export interface OrbeMultiplicadorOlimpo {
  posicao: number;
  valor: number;
}

export interface ResultadoGiroMotorOlimpo {
  modo: ModoGiroMicoOlimpo;
  valorApostaBaseCentavos: number;
  gradeInicial: CelulaMicoOlimpo[];
  gradeFinal: CelulaMicoOlimpo[];
  etapas: EtapaCascataOlimpo[];
  totalCascatas: number;
  ganhoCascatasCentavos: number;
  orbesMultiplicadores: OrbeMultiplicadorOlimpo[];
  somaOrbesGiro: number;
  multiplicadorBonusAnterior: number;
  multiplicadorBonusAtual: number;
  multiplicadorAplicado: number;
  ganhoAposMultiplicadorCentavos: number;
  scattersPosicoes: number[];
  quantidadeScatters: number;
  premioScatterCentavos: number;
  ativouRodadasGratis: boolean;
  rodadasGratisConcedidas: number;
  ganhoTotalCentavos: number;
  multiplicadorEfetivo: number;
  limitadoAoTeto: boolean;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export interface GiroBonusResumoOlimpo {
  numeroGiro: number;
  totalCascatas: number;
  ganhoCascatasCentavos: number;
  somaOrbesGiro: number;
  multiplicadorAcumuladoApos: number;
  ganhoTotalCentavos: number;
  retriggerRodadas: number;
  criadoEm: string;
}

export interface SessaoBonusMicoOlimpoPublica {
  id: string;
  usuarioId: string;
  status: 'ATIVO' | 'CONCLUIDO';
  valorApostaBase: number;
  rodadasTotais: number;
  rodadasRestantes: number;
  rodadasExecutadas: number;
  multiplicadorAcumulado: number;
  ganhoTotalAcumulado: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rodadaOrigemId: string;
  girosBonus: GiroBonusResumoOlimpo[];
  criadoEm: string;
  encerradaEm: string | null;
}

export interface LinhaTabelaPagamentoOlimpo {
  simbolo: SimboloPagadorOlimpo;
  rotulo: string;
  tier: 'PREMIUM' | 'GEMA';
  pesoBase: number;
  pesoBonus: number;
  multiplicador8a9: number;
  multiplicador10a11: number;
  multiplicador12Mais: number;
}

export interface RegrasMicoOlimpo {
  jogo: 'MICO_OLIMPO';
  nomeExibicao: string;
  descricaoRegras: string;
  colunas: number;
  linhas: number;
  minimoSimbolosCombinacao: number;
  multiplicadorMaximo: number;
  volatilidade: string;
  moeda: 'BRL';
  limitesAposta: {
    minima: number;
    maxima: number;
  };
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rng: string;
  rodadasGratis: {
    scattersAtivacao: number;
    rodadasIniciais: number;
    scattersRetrigger: number;
    rodadasRetrigger: number;
    pagamentosScatter: {
      quatro: number;
      cinco: number;
      seisOuMais: number;
    };
  };
  valoresOrbesMultiplicadores: number[];
  tabelaPagamentos: LinhaTabelaPagamentoOlimpo[];
}

export interface RodadaMicoOlimpoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'MICO_OLIMPO';
  modo: ModoGiroMicoOlimpo;
  valorApostado: number;
  valorApostaBase: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  resultado: ResultadoGiroMotorOlimpo;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoGiroMicoOlimpo {
  rodada: RodadaMicoOlimpoRegistro;
  sessaoBonus: SessaoBonusMicoOlimpoPublica | null;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export function obterRegrasMicoOlimpo(): Promise<RegrasMicoOlimpo> {
  return requisitar('/api/jogos/mico-olimpo/regras');
}

export function obterEstadoMicoOlimpo(token: string): Promise<{
  sessaoBonusAtiva: SessaoBonusMicoOlimpoPublica | null;
}> {
  return requisitar('/api/jogos/mico-olimpo/estado', { token });
}

export function girarMicoOlimpo(
  token: string,
  dados: {
    valorApostado: number;
    chaveIdempotencia?: string;
  },
): Promise<ResultadoGiroMicoOlimpo> {
  return requisitar('/api/jogos/mico-olimpo/girar', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function girarBonusMicoOlimpo(
  token: string,
  dados: {
    sessaoBonusId?: string;
    chaveIdempotencia?: string;
  } = {},
): Promise<ResultadoGiroMicoOlimpo> {
  return requisitar('/api/jogos/mico-olimpo/girar-bonus', {
    metodo: 'POST',
    token,
    corpo: dados,
  });
}

export function listarHistoricoMicoOlimpo(
  token: string,
  pagina = 1,
  limite = 10,
  modo: ModoHistoricoMicoOlimpo = 'TODOS',
): Promise<ResultadoPaginado<RodadaMicoOlimpoRegistro>> {
  return requisitar(
    `/api/jogos/mico-olimpo/historico?pagina=${pagina}&limite=${limite}&modo=${modo}`,
    { token },
  );
}
