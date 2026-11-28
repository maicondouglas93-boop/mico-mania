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

export interface DepositoPix {
  id: string;
  usuarioId: string;
  asaasCobrancaId: string;
  valor: number;
  status: StatusDepositoPix;
  pixCopiaECola: string | null;
  qrCodeBase64: string | null;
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

async function requisitar<T>(
  caminho: string,
  opcoes: {
    metodo?: string;
    token?: string | null;
    corpo?: unknown;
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
}): Promise<{ token: string; usuario: UsuarioPublico }> {
  return requisitar('/api/autenticacao/cadastro', {
    metodo: 'POST',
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

export function obterPartidaAtivaCrash(token: string): Promise<{
  partida: PartidaCrashPublica | null;
  rodada: RodadaCrashRegistro | null;
  saldo: ResumoSaldo;
  servidorAgoraIso: string;
}> {
  return requisitar('/api/jogos/crash/ativa', { token });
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
