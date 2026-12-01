import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../../src/intermediarios/tratadorErros';
import {
  ConfiguracaoJogoRegistro,
  EstatisticasJogoAuditoria,
  RepositorioAuditoria,
  ResumoSaquesPorStatus,
  RodadaJogoAdminRegistro,
  TipoJogoSistema,
} from '../../src/modelos/auditoriaModelo';
import {
  RepositorioCacaNiquel,
  RodadaCacaNiquelRegistro,
} from '../../src/modelos/cacaNiquelModelo';
import {
  construirPartidaCampoMinadoPublica,
  RepositorioCampoMinado,
  ResultadoAcaoCampoMinado,
  RodadaCampoMinadoRegistro,
  StatusPartidaCampoMinadoSistema,
} from '../../src/modelos/campoMinadoModelo';
import {
  LancamentoLedgerRegistro,
  RepositorioCarteira,
} from '../../src/modelos/carteiraModelo';
import {
  construirPartidaCrashPublica,
  RepositorioCrashFoguete,
  ResultadoAcaoCrash,
  RodadaCrashRegistro,
  StatusPartidaCrashSistema,
} from '../../src/modelos/crashFogueteModelo';
import {
  RepositorioDadoJusto,
  RodadaDadoJustoRegistro,
} from '../../src/modelos/dadoJustoModelo';
import {
  RepositorioPlinko,
  RodadaPlinkoRegistro,
} from '../../src/modelos/plinkoModelo';
import {
  RepositorioRoda,
  RodadaRodaRegistro,
} from '../../src/modelos/rodaMicoModelo';
import {
  RepositorioKeno,
  RodadaKenoRegistro,
} from '../../src/modelos/kenoMicoModelo';
import {
  RepositorioRaspadinha,
  RodadaRaspadinhaRegistro,
} from '../../src/modelos/raspadinhaMicoModelo';
import {
  construirPartidaTorrePublica,
  RepositorioTorre,
  ResultadoAcaoTorre,
  RodadaTorreRegistro,
  StatusPartidaTorreSistema,
} from '../../src/modelos/torreMicoModelo';
import {
  construirPartidaPenaltiPublica,
  RepositorioPenalti,
  ResultadoAcaoPenalti,
  RodadaPenaltiRegistro,
  StatusPartidaPenaltiSistema,
} from '../../src/modelos/penaltiMicoModelo';
import {
  construirPartidaHiLoPublica,
  RepositorioHiLo,
  ResultadoAcaoHiLo,
  RodadaHiLoRegistro,
  StatusPartidaHiLoSistema,
} from '../../src/modelos/hiloMicoModelo';
import {
  GiroBonusResumo,
  RepositorioMicoOlimpo,
  RodadaMicoOlimpoRegistro,
  SessaoBonusMicoOlimpoPublica,
} from '../../src/modelos/micoOlimpoModelo';
import {
  DepositoPixRegistro,
  RepositorioDeposito,
} from '../../src/modelos/depositoModelo';
import {
  consolidarResumoFinanceiro,
  LancamentoCaixaEmpresaRegistro,
  RepositorioFinanceiro,
} from '../../src/modelos/financeiroModelo';
import {
  ConfiguracaoIndicacaoRegistro,
  GatilhoBonusIndicacaoSistema,
  IndicacaoRegistro,
  RepositorioIndicacao,
  StatusIndicacaoSistema,
} from '../../src/modelos/indicacaoModelo';
import {
  RepositorioRoleta,
  RodadaRoletaRegistro,
} from '../../src/modelos/roletaModelo';
import {
  RepositorioSaque,
  SolicitacaoSaqueRegistro,
  StatusSaqueSistema,
} from '../../src/modelos/saqueModelo';
import {
  RepositorioTigreDaSorte,
  RodadaTigreRegistro,
} from '../../src/modelos/tigreDaSorteModelo';
import {
  normalizarPreferenciasAudio,
  PapelUsuarioSistema,
  paraUsuarioPublico,
  PREFERENCIAS_AUDIO_PADRAO,
  RepositorioUsuario,
  UsuarioRegistro,
} from '../../src/modelos/usuarioModelo';
import { RepositoriosApi } from '../../src/rotas/indiceRotas';
import {
  calcularMultiplicadorCampoMinado,
  calcularValorPremioCampoMinadoCentavos,
  TOTAL_CELULAS_CAMPO_MINADO,
} from '../../src/utilitarios/campoMinado';
import {
  calcularMultiplicadorTorre,
  calcularValorPremioTorreCentavos,
  DificuldadeTorreSistema,
  TOTAL_ANDARES_TORRE,
  validarPortaTorre,
} from '../../src/utilitarios/torreMico';
import {
  calcularMultiplicadorPenalti,
  calcularValorPremioPenaltiCentavos,
  DificuldadePenaltiSistema,
  TOTAL_CHUTES_PENALTI,
  validarAlvoPenalti,
} from '../../src/utilitarios/penaltiMico';
import {
  avaliarPalpiteHiLo,
  calcularMultiplicadorHiLo,
  calcularValorPremioHiLoCentavos,
  decodificarCartaHiLo,
  JogadaHiLoRegistro,
  MAX_ACERTOS_HILO,
  MAX_PULOS_HILO,
  MULTIPLICADOR_MAXIMO_HILO,
  validarPalpiteHiLo,
} from '../../src/utilitarios/hiloMico';
import {
  calcularDuracaoParaMultiplicadorMs,
  calcularMultiplicadorNoInstante,
  calcularValorPremioCrashCentavos,
  MULTIPLICADOR_MINIMO_SAQUE_CRASH,
} from '../../src/utilitarios/crashFoguete';
import {
  DEPOSITO_MINIMO_INDICACAO_PADRAO_CENTAVOS,
  gerarCodigoIndicacao,
  normalizarCodigoIndicacao,
  VALOR_BONUS_INDICADO_PADRAO_CENTAVOS,
  VALOR_BONUS_INDICADOR_PADRAO_CENTAVOS,
} from '../../src/utilitarios/indicacao';
import { deCentavos } from '../../src/utilitarios/moeda';

export type RodadaGenericaRegistro =
  | RodadaRoletaRegistro
  | RodadaDadoJustoRegistro
  | RodadaPlinkoRegistro
  | RodadaCacaNiquelRegistro
  | RodadaTigreRegistro
  | RodadaCampoMinadoRegistro
  | RodadaTorreRegistro
  | RodadaRodaRegistro
  | RodadaKenoRegistro
  | RodadaRaspadinhaRegistro
  | RodadaPenaltiRegistro
  | RodadaHiLoRegistro
  | RodadaMicoOlimpoRegistro
  | RodadaCrashRegistro;

export interface BancoMemoriaTeste {
  usuarios: Map<string, UsuarioRegistro>;
  lancamentos: LancamentoLedgerRegistro[];
  saques: Map<string, SolicitacaoSaqueRegistro>;
  rodadas: RodadaGenericaRegistro[];
  configuracoesJogos: ConfiguracaoJogoRegistro[];
  depositos: Map<string, DepositoPixRegistro>;
  repositorios: RepositoriosApi;
  inserirUsuario(dados: {
    id?: string;
    nomeCompleto: string;
    email: string;
    cpf?: string | null;
    dataNascimento?: Date | null;
    senhaHash: string;
    papel?: PapelUsuarioSistema;
    ativo?: boolean;
    codigoIndicacao?: string;
    indicadoPorId?: string | null;
    saldoDisponivelCentavos?: number;
    saldoBloqueadoCentavos?: number;
  }): UsuarioRegistro;
}

/**
 * Cria repositórios em memória com comportamento transacional, idempotência e bloqueio de saldo
 * equivalentes aos repositórios Prisma/PostgreSQL para uso nos testes automatizados.
 */
export function criarBancoMemoriaTeste(
  opcoes: { obterAgoraMsCrash?: () => number } = {},
): BancoMemoriaTeste {
  const obterAgoraMsCrash = opcoes.obterAgoraMsCrash ?? (() => Date.now());
  const usuarios = new Map<string, UsuarioRegistro>();
  const lancamentos: LancamentoLedgerRegistro[] = [];
  const saques = new Map<string, SolicitacaoSaqueRegistro>();
  const rodadas: RodadaGenericaRegistro[] = [];
  const configuracoesJogos: ConfiguracaoJogoRegistro[] = [];
  const depositos = new Map<string, DepositoPixRegistro>();
  const indicacoes: IndicacaoRegistro[] = [];
  let configIndicacao: ConfiguracaoIndicacaoRegistro = {
    id: 'padrao',
    ativa: true,
    valorBonusIndicador: deCentavos(VALOR_BONUS_INDICADOR_PADRAO_CENTAVOS),
    valorBonusIndicado: deCentavos(VALOR_BONUS_INDICADO_PADRAO_CENTAVOS),
    depositoMinimo: deCentavos(DEPOSITO_MINIMO_INDICACAO_PADRAO_CENTAVOS),
    gatilho: 'PRIMEIRO_DEPOSITO',
    atualizadoPorId: null,
    atualizadoEm: new Date().toISOString(),
  };
  const partidasCampoMinado: Array<{
    id: string;
    usuarioId: string;
    status: StatusPartidaCampoMinadoSistema;
    valorApostadoCentavos: number;
    quantidadeMinas: number;
    posicoesMinas: number[];
    celulasReveladas: number[];
    celulaMinaAtingida: number | null;
    sementeVerificacao: string;
    hashTabuleiro: string;
    rtpTeoricoPercentual: number;
    margemCasaPercentual: number;
    multiplicadorAtual: number;
    valorPremioCentavos: number;
    chaveIdempotencia: string;
    rodadaJogoId: string | null;
    criadoEm: string;
    encerradaEm: string | null;
  }> = [];
  const partidasTorre: Array<{
    id: string;
    usuarioId: string;
    status: StatusPartidaTorreSistema;
    dificuldade: DificuldadeTorreSistema;
    valorApostadoCentavos: number;
    armadilhas: number[][];
    escolhas: number[];
    portaArmadilhaAtingida: number | null;
    sementeVerificacao: string;
    hashTorre: string;
    rtpTeoricoPercentual: number;
    margemCasaPercentual: number;
    multiplicadorAtual: number;
    valorPremioCentavos: number;
    chaveIdempotencia: string;
    rodadaJogoId: string | null;
    criadoEm: string;
    encerradaEm: string | null;
  }> = [];
  const partidasPenalti: Array<{
    id: string;
    usuarioId: string;
    status: StatusPartidaPenaltiSistema;
    dificuldade: DificuldadePenaltiSistema;
    valorApostadoCentavos: number;
    defesas: number[][];
    chutes: number[];
    alvoDefendido: number | null;
    sementeVerificacao: string;
    hashPartida: string;
    rtpTeoricoPercentual: number;
    margemCasaPercentual: number;
    multiplicadorAtual: number;
    valorPremioCentavos: number;
    chaveIdempotencia: string;
    rodadaJogoId: string | null;
    criadoEm: string;
    encerradaEm: string | null;
  }> = [];
  const partidasHiLo: Array<{
    id: string;
    usuarioId: string;
    status: StatusPartidaHiLoSistema;
    valorApostadoCentavos: number;
    cartas: number[];
    jogadas: JogadaHiLoRegistro[];
    indiceCartaAtual: number;
    acertos: number;
    pulosUsados: number;
    probabilidadeAcumulada: number;
    sementeVerificacao: string;
    hashPartida: string;
    rtpTeoricoPercentual: number;
    margemCasaPercentual: number;
    multiplicadorAtual: number;
    valorPremioCentavos: number;
    chaveIdempotencia: string;
    rodadaJogoId: string | null;
    criadoEm: string;
    encerradaEm: string | null;
  }> = [];
  const partidasCrash: Array<{
    id: string;
    usuarioId: string;
    status: StatusPartidaCrashSistema;
    valorApostadoCentavos: number;
    autoCashout: number | null;
    pontoCrash: number;
    multiplicadorSaque: number | null;
    valorPremioCentavos: number;
    sementeVerificacao: string;
    hashRodada: string;
    rtpTeoricoPercentual: number;
    margemCasaPercentual: number;
    chaveIdempotencia: string;
    rodadaJogoId: string | null;
    iniciadoEm: string;
    encerradaEm: string | null;
  }> = [];
  const sessoesBonusMicoOlimpo: SessaoBonusMicoOlimpoPublica[] = [];
  const filasTravaOlimpo = new Map<string, Promise<void>>();
  const executarComTravaOlimpo = async <T>(
    usuarioId: string,
    fn: () => Promise<T> | T,
  ): Promise<T> => {
    const anterior = filasTravaOlimpo.get(usuarioId) ?? Promise.resolve();
    let liberar!: () => void;
    const atual = new Promise<void>((res) => {
      liberar = res;
    });
    filasTravaOlimpo.set(
      usuarioId,
      anterior.then(() => atual),
    );
    await anterior;
    try {
      return await fn();
    } finally {
      liberar();
    }
  };
  let contadorTempoMs = Date.now();
  const lancamentosCaixaEmpresa: LancamentoCaixaEmpresaRegistro[] = [];

  const proximoTimestamp = (): string => {
    contadorTempoMs += 1;
    return new Date(contadorTempoMs).toISOString();
  };

  const gerarCodigoUnicoMemoria = (): string => {
    let codigo = gerarCodigoIndicacao();
    const usados = new Set(Array.from(usuarios.values()).map((u) => u.codigoIndicacao));
    while (usados.has(codigo)) {
      codigo = gerarCodigoIndicacao();
    }
    return codigo;
  };

  const repositorioUsuario: RepositorioUsuario = {
    async buscarPorId(id) {
      return usuarios.get(id) ?? null;
    },
    async buscarPorEmail(email) {
      for (const u of usuarios.values()) {
        if (u.email === email) {
          return u;
        }
      }
      return null;
    },
    async buscarPorCpf(cpf) {
      for (const u of usuarios.values()) {
        if (u.cpf === cpf) {
          return u;
        }
      }
      return null;
    },
    async buscarPorCodigoIndicacao(codigoIndicacao) {
      const normalizado = normalizarCodigoIndicacao(codigoIndicacao);
      if (!normalizado) return null;
      for (const u of usuarios.values()) {
        if (u.codigoIndicacao === normalizado) {
          return u;
        }
      }
      return null;
    },
    async criar(dados) {
      const agora = new Date(proximoTimestamp());
      const usuario: UsuarioRegistro = {
        id: randomUUID(),
        nomeCompleto: dados.nomeCompleto,
        email: dados.email,
        cpf: dados.cpf,
        dataNascimento: dados.dataNascimento,
        senhaHash: dados.senhaHash,
        papel: dados.papel ?? 'JOGADOR',
        ativo: true,
        asaasClienteId: null,
        codigoIndicacao: dados.codigoIndicacao
          ? normalizarCodigoIndicacao(dados.codigoIndicacao)
          : gerarCodigoUnicoMemoria(),
        indicadoPorId: dados.indicadoPorId ?? null,
        saldoDisponivelCentavos: dados.saldoInicialCentavos ?? 0,
        saldoBloqueadoCentavos: 0,
        preferenciasAudio: { ...PREFERENCIAS_AUDIO_PADRAO },
        chaveRecuperacaoHash: dados.chaveRecuperacaoHash ?? null,
        chaveRecuperacaoGeradaEm: dados.chaveRecuperacaoGeradaEm ?? null,
        criadoEm: agora,
        atualizadoEm: agora,
      };
      usuarios.set(usuario.id, usuario);
      return usuario;
    },
    async atualizarPreferenciasAudio(usuarioId, preferencias) {
      const usuario = usuarios.get(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      usuario.preferenciasAudio = normalizarPreferenciasAudio(preferencias);
      usuario.atualizadoEm = new Date(proximoTimestamp());
      return usuario;
    },
    async atualizarSenhaEChaveRecuperacao(usuarioId, dados) {
      const usuario = usuarios.get(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (dados.senhaHash !== undefined) {
        usuario.senhaHash = dados.senhaHash;
      }
      if (dados.chaveRecuperacaoHash !== undefined) {
        usuario.chaveRecuperacaoHash = dados.chaveRecuperacaoHash;
      }
      if (dados.chaveRecuperacaoGeradaEm !== undefined) {
        usuario.chaveRecuperacaoGeradaEm = dados.chaveRecuperacaoGeradaEm;
      }
      usuario.atualizadoEm = new Date(proximoTimestamp());
      return usuario;
    },
  };

  const repositorioCarteira: RepositorioCarteira = {
    async obterSaldo(usuarioId) {
      const usuario = usuarios.get(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      return {
        saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
        saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
        moeda: 'BRL',
      };
    },

    async listarExtrato(usuarioId, paginacao) {
      const filtrados = lancamentos
        .filter((l) => l.usuarioId === usuarioId)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtrados.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtrados.length,
      };
    },

    async creditarManualmente(comando) {
      const existente = lancamentos.find(
        (l) => l.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada para outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId);
        if (!usuarioAtual) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }
        return {
          lancamento: existente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }

      const saldoAnterior = usuario.saldoDisponivelCentavos;
      const saldoPosterior = saldoAnterior + comando.valorCentavos;
      usuario.saldoDisponivelCentavos = saldoPosterior;

      const lancamento: LancamentoLedgerRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: comando.tipo,
        valor: deCentavos(comando.valorCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(saldoPosterior),
        referenciaId: null,
        chaveIdempotencia: comando.chaveIdempotencia,
        descricao: comando.descricao,
        metadados: comando.metadados ?? null,
        criadoEm: proximoTimestamp(),
      };
      lancamentos.push(lancamento);

      return {
        lancamento,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },
  };

  const repositorioSaque: RepositorioSaque = {
    async solicitarSaque(comando) {
      const lancamentoExistente = lancamentos.find(
        (l) => l.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (lancamentoExistente) {
        if (lancamentoExistente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada para outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        if (lancamentoExistente.referenciaId) {
          const saqueExistente = saques.get(lancamentoExistente.referenciaId);
          const usuarioAtual = usuarios.get(comando.usuarioId);
          if (saqueExistente && usuarioAtual) {
            return {
              solicitacao: saqueExistente,
              saldo: {
                saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
                saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
                moeda: 'BRL',
              },
            };
          }
        }
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (usuario.saldoDisponivelCentavos < comando.valorCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para solicitar o saque.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const saldoAnterior = usuario.saldoDisponivelCentavos;
      const saldoPosterior = saldoAnterior - comando.valorCentavos;
      usuario.saldoDisponivelCentavos = saldoPosterior;
      usuario.saldoBloqueadoCentavos += comando.valorCentavos;

      const agora = proximoTimestamp();
      const solicitacao: SolicitacaoSaqueRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        valor: deCentavos(comando.valorCentavos),
        tipoChavePix: comando.tipoChavePix,
        chavePix: comando.chavePix,
        nomeTitular: comando.nomeTitular,
        cpfTitular: comando.cpfTitular ?? null,
        status: 'PENDENTE',
        avaliadoPorId: null,
        avaliadoEm: null,
        pagoEm: null,
        identificadorPix: null,
        comprovanteUrl: null,
        observacaoAdmin: null,
        motivoRejeicao: null,
        criadoEm: agora,
        atualizadoEm: agora,
      };
      saques.set(solicitacao.id, solicitacao);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'SAQUE_BLOQUEIO',
        valor: deCentavos(-comando.valorCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(saldoPosterior),
        referenciaId: solicitacao.id,
        chaveIdempotencia: comando.chaveIdempotencia,
        descricao: `Reserva de saldo para saque manual via Pix (${comando.tipoChavePix})`,
        metadados: { solicitacaoSaqueId: solicitacao.id },
        criadoEm: proximoTimestamp(),
      });

      return {
        solicitacao,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },

    async listarPorUsuario(usuarioId, filtro) {
      const filtrados = Array.from(saques.values())
        .filter((s) => s.usuarioId === usuarioId && (!filtro.status || s.status === filtro.status))
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (filtro.pagina - 1) * filtro.limite;
      return {
        itens: filtrados.slice(inicio, inicio + filtro.limite),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total: filtrados.length,
      };
    },

    async listarTodos(filtro) {
      const filtrados = Array.from(saques.values())
        .filter((s) => !filtro.status || s.status === filtro.status)
        .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));

      const inicio = (filtro.pagina - 1) * filtro.limite;
      return {
        itens: filtrados.slice(inicio, inicio + filtro.limite),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total: filtrados.length,
      };
    },

    async marcarEmAnalise(saqueId, adminId) {
      const saque = saques.get(saqueId);
      if (!saque) {
        throw new ErroAplicacao('Solicitação de saque não encontrada.', 404, 'SAQUE_NAO_ENCONTRADO');
      }
      if (saque.status !== 'PENDENTE') {
        throw new ErroAplicacao(
          `Somente saques PENDENTE podem entrar em análise (status atual: ${saque.status}).`,
          409,
          'TRANSICAO_SAQUE_INVALIDA',
        );
      }
      const agora = proximoTimestamp();
      saque.status = 'EM_ANALISE';
      saque.avaliadoPorId = adminId;
      saque.avaliadoEm = agora;
      saque.atualizadoEm = agora;
      return saque;
    },

    async cancelarPeloJogador(saqueId, usuarioId) {
      const saque = saques.get(saqueId);
      if (!saque) {
        throw new ErroAplicacao('Solicitação de saque não encontrada.', 404, 'SAQUE_NAO_ENCONTRADO');
      }
      if (saque.usuarioId !== usuarioId) {
        throw new ErroAplicacao(
          'Você não tem permissão para cancelar esta solicitação de saque.',
          403,
          'ACESSO_NEGADO',
        );
      }
      if (saque.status !== 'PENDENTE') {
        throw new ErroAplicacao(
          `Não é possível cancelar um saque com status ${saque.status}.`,
          409,
          'TRANSICAO_SAQUE_INVALIDA',
        );
      }
      const usuario = usuarios.get(usuarioId)!;
      const valorCentavos = Math.round(saque.valor * 100);
      const saldoAnterior = usuario.saldoDisponivelCentavos;
      usuario.saldoDisponivelCentavos += valorCentavos;
      usuario.saldoBloqueadoCentavos -= valorCentavos;
      saque.status = 'CANCELADO';
      saque.atualizadoEm = proximoTimestamp();

      lancamentos.push({
        id: randomUUID(),
        usuarioId,
        tipo: 'SAQUE_ESTORNADO',
        valor: deCentavos(valorCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(usuario.saldoDisponivelCentavos),
        referenciaId: saque.id,
        chaveIdempotencia: `saque:cancelamento:${saque.id}`,
        descricao: 'Estorno de saque cancelado pelo jogador',
        metadados: { solicitacaoSaqueId: saque.id },
        criadoEm: proximoTimestamp(),
      });

      return {
        solicitacao: saque,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },

    async aprovarPagamentoManual(comando) {
      const saque = saques.get(comando.saqueId);
      if (!saque) {
        throw new ErroAplicacao('Solicitação de saque não encontrada.', 404, 'SAQUE_NAO_ENCONTRADO');
      }
      if (saque.status !== 'PENDENTE' && saque.status !== 'EM_ANALISE') {
        throw new ErroAplicacao(
          `Saque não pode ser aprovado no status atual (${saque.status}).`,
          409,
          'TRANSICAO_SAQUE_INVALIDA',
        );
      }

      const usuario = usuarios.get(saque.usuarioId)!;
      const valorCentavos = Math.round(saque.valor * 100);
      usuario.saldoBloqueadoCentavos -= valorCentavos;

      const agora = proximoTimestamp();
      saque.status = 'PAGO';
      saque.avaliadoPorId = comando.adminId;
      saque.avaliadoEm = saque.avaliadoEm ?? agora;
      saque.pagoEm = agora;
      saque.identificadorPix = comando.identificadorPix ?? null;
      saque.comprovanteUrl = comando.comprovanteUrl ?? null;
      saque.observacaoAdmin = comando.observacaoAdmin ?? null;
      saque.atualizadoEm = agora;

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'SAQUE_CONCLUIDO',
        valor: 0,
        saldoAnterior: deCentavos(usuario.saldoDisponivelCentavos),
        saldoPosterior: deCentavos(usuario.saldoDisponivelCentavos),
        referenciaId: saque.id,
        chaveIdempotencia: `saque:conclusao:${saque.id}`,
        descricao: `Saque manual via Pix liquidado (R$ ${saque.valor.toFixed(2)})`,
        metadados: { solicitacaoSaqueId: saque.id },
        criadoEm: proximoTimestamp(),
      });

      return {
        solicitacao: saque,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },

    async rejeitarSaque(comando) {
      const saque = saques.get(comando.saqueId);
      if (!saque) {
        throw new ErroAplicacao('Solicitação de saque não encontrada.', 404, 'SAQUE_NAO_ENCONTRADO');
      }
      if (saque.status !== 'PENDENTE' && saque.status !== 'EM_ANALISE') {
        throw new ErroAplicacao(
          `Saque não pode ser rejeitado no status atual (${saque.status}).`,
          409,
          'TRANSICAO_SAQUE_INVALIDA',
        );
      }

      const usuario = usuarios.get(saque.usuarioId)!;
      const valorCentavos = Math.round(saque.valor * 100);
      const saldoAnterior = usuario.saldoDisponivelCentavos;
      usuario.saldoBloqueadoCentavos -= valorCentavos;
      usuario.saldoDisponivelCentavos += valorCentavos;

      const agora = proximoTimestamp();
      saque.status = 'REJEITADO';
      saque.avaliadoPorId = comando.adminId;
      saque.avaliadoEm = saque.avaliadoEm ?? agora;
      saque.motivoRejeicao = comando.motivoRejeicao;
      saque.observacaoAdmin = comando.observacaoAdmin ?? null;
      saque.atualizadoEm = agora;

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'SAQUE_ESTORNADO',
        valor: deCentavos(valorCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(usuario.saldoDisponivelCentavos),
        referenciaId: saque.id,
        chaveIdempotencia: `saque:rejeicao:${saque.id}`,
        descricao: `Estorno de saque rejeitado: ${comando.motivoRejeicao}`,
        metadados: { solicitacaoSaqueId: saque.id },
        criadoEm: proximoTimestamp(),
      });

      return {
        solicitacao: saque,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },
  };

  const repositorioRoleta: RepositorioRoleta = {
    async executarRodada(comando) {
      const existente = rodadas.find(
        (r) => r.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        return {
          rodada: existente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para realizar esta aposta.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const avaliacao = comando.avaliarRodada();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
      const saldoFinal = saldoAposDebito + avaliacao.valorPremioCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const rodada: RodadaRoletaRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        tipoJogo: 'ROLETA_EUROPEIA',
        valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
        multiplicadorAplicado: avaliacao.multiplicadorAplicado,
        valorPremio: deCentavos(avaliacao.valorPremioCentavos),
        lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
        rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
        margemCasaPercentual: avaliacao.margemCasaPercentual,
        entradaAposta: comando.entradaAposta,
        resultadoSorteio: {
          ganhou: avaliacao.ganhou,
          numeroSorteado: avaliacao.numeroSorteado,
          corSorteada: avaliacao.corSorteada,
        },
        chaveIdempotencia: comando.chaveIdempotencia,
        criadoEm: proximoTimestamp(),
      };
      rodadas.push(rodada);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-avaliacao.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoAposDebito),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:aposta:${rodada.id}`,
        descricao: 'Débito de aposta na Roleta Europeia',
        metadados: { rodadaId: rodada.id },
        criadoEm: proximoTimestamp(),
      });

      if (avaliacao.valorPremioCentavos > 0) {
        lancamentos.push({
          id: randomUUID(),
          usuarioId: usuario.id,
          tipo: 'PREMIO_CREDITADO',
          valor: deCentavos(avaliacao.valorPremioCentavos),
          saldoAnterior: deCentavos(saldoAposDebito),
          saldoPosterior: deCentavos(saldoFinal),
          referenciaId: rodada.id,
          chaveIdempotencia: `rodada:premio:${rodada.id}`,
          descricao: `Prêmio da Roleta Europeia (número ${avaliacao.numeroSorteado})`,
          metadados: { rodadaId: rodada.id },
          criadoEm: proximoTimestamp(),
        });
      }

      return {
        rodada,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaRoletaRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'ROLETA_EUROPEIA',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  const repositorioPlinko: RepositorioPlinko = {
    async executarRodada(comando) {
      const existente = rodadas.find(
        (r): r is RodadaPlinkoRegistro =>
          r.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'CONFLITO_IDEMPOTENCIA',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        return {
          rodada: existente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para realizar esta aposta.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const avaliacao = comando.avaliarRodada();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
      const saldoFinal = saldoAposDebito + avaliacao.valorPremioCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const rodada: RodadaPlinkoRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        tipoJogo: 'PLINKO',
        linhas: avaliacao.linhas,
        risco: avaliacao.risco,
        caminho: avaliacao.caminho,
        indiceSlot: avaliacao.indiceSlot,
        multiplicadorAplicado: avaliacao.multiplicadorAplicado,
        valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
        valorPremio: deCentavos(avaliacao.valorPremioCentavos),
        lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
        ganhou: avaliacao.ganhou,
        rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
        margemCasaPercentual: avaliacao.margemCasaPercentual,
        chaveIdempotencia: comando.chaveIdempotencia,
        criadoEm: proximoTimestamp(),
      };
      rodadas.push(rodada);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-avaliacao.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoAposDebito),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:aposta:${rodada.id}`,
        descricao: `Débito de aposta no Plinko Mico (${avaliacao.linhas} linhas, ${avaliacao.risco})`,
        metadados: { rodadaId: rodada.id },
        criadoEm: proximoTimestamp(),
      });

      if (avaliacao.valorPremioCentavos > 0) {
        lancamentos.push({
          id: randomUUID(),
          usuarioId: usuario.id,
          tipo: 'PREMIO_CREDITADO',
          valor: deCentavos(avaliacao.valorPremioCentavos),
          saldoAnterior: deCentavos(saldoAposDebito),
          saldoPosterior: deCentavos(saldoFinal),
          referenciaId: rodada.id,
          chaveIdempotencia: `rodada:premio:${rodada.id}`,
          descricao: `Prêmio do Plinko Mico (${avaliacao.multiplicadorAplicado.toFixed(2)}x no slot ${avaliacao.indiceSlot + 1})`,
          metadados: { rodadaId: rodada.id },
          criadoEm: proximoTimestamp(),
        });
      }

      return {
        rodada,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaPlinkoRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'PLINKO',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  const repositorioRoda: RepositorioRoda = {
    async executarRodada(comando) {
      const existente = rodadas.find(
        (r): r is RodadaRodaRegistro =>
          r.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'CONFLITO_IDEMPOTENCIA',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        return {
          rodada: existente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para realizar esta aposta.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const avaliacao = comando.avaliarRodada();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
      const saldoFinal = saldoAposDebito + avaliacao.valorPremioCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const rodada: RodadaRodaRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        tipoJogo: 'RODA_MICO',
        segmentos: avaliacao.segmentos,
        risco: avaliacao.risco,
        indiceSegmento: avaliacao.indiceSegmento,
        corSegmento: avaliacao.corSegmento,
        multiplicadorAplicado: avaliacao.multiplicadorAplicado,
        valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
        valorPremio: deCentavos(avaliacao.valorPremioCentavos),
        lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
        ganhou: avaliacao.ganhou,
        rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
        margemCasaPercentual: avaliacao.margemCasaPercentual,
        chaveIdempotencia: comando.chaveIdempotencia,
        criadoEm: proximoTimestamp(),
      };
      rodadas.push(rodada);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-avaliacao.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoAposDebito),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:aposta:${rodada.id}`,
        descricao: `Débito de aposta na Roda do Mico (${avaliacao.segmentos} fatias, ${avaliacao.risco})`,
        metadados: { rodadaId: rodada.id },
        criadoEm: proximoTimestamp(),
      });

      if (avaliacao.valorPremioCentavos > 0) {
        lancamentos.push({
          id: randomUUID(),
          usuarioId: usuario.id,
          tipo: 'PREMIO_CREDITADO',
          valor: deCentavos(avaliacao.valorPremioCentavos),
          saldoAnterior: deCentavos(saldoAposDebito),
          saldoPosterior: deCentavos(saldoFinal),
          referenciaId: rodada.id,
          chaveIdempotencia: `rodada:premio:${rodada.id}`,
          descricao: `Prêmio da Roda do Mico (${avaliacao.multiplicadorAplicado.toFixed(2)}x na fatia ${avaliacao.indiceSegmento + 1})`,
          metadados: { rodadaId: rodada.id },
          criadoEm: proximoTimestamp(),
        });
      }

      return {
        rodada,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaRodaRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'RODA_MICO',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  const repositorioKeno: RepositorioKeno = {
    async executarRodada(comando) {
      const existente = rodadas.find(
        (r): r is RodadaKenoRegistro =>
          r.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'CONFLITO_IDEMPOTENCIA',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        return {
          rodada: existente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para realizar esta aposta.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const avaliacao = comando.avaliarRodada();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
      const saldoFinal = saldoAposDebito + avaliacao.valorPremioCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const rodada: RodadaKenoRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        tipoJogo: 'KENO_MICO',
        risco: avaliacao.risco,
        numerosEscolhidos: avaliacao.numerosEscolhidos,
        numerosSorteados: avaliacao.numerosSorteados,
        numerosAcertados: avaliacao.numerosAcertados,
        quantidadeAcertos: avaliacao.quantidadeAcertos,
        multiplicadorAplicado: avaliacao.multiplicadorAplicado,
        valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
        valorPremio: deCentavos(avaliacao.valorPremioCentavos),
        lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
        ganhou: avaliacao.ganhou,
        rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
        margemCasaPercentual: avaliacao.margemCasaPercentual,
        chaveIdempotencia: comando.chaveIdempotencia,
        criadoEm: proximoTimestamp(),
      };
      rodadas.push(rodada);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-avaliacao.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoAposDebito),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:aposta:${rodada.id}`,
        descricao: `Débito de aposta no Keno do Mico (${avaliacao.numerosEscolhidos.length} números, risco ${avaliacao.risco})`,
        metadados: { rodadaId: rodada.id },
        criadoEm: proximoTimestamp(),
      });

      if (avaliacao.valorPremioCentavos > 0) {
        lancamentos.push({
          id: randomUUID(),
          usuarioId: usuario.id,
          tipo: 'PREMIO_CREDITADO',
          valor: deCentavos(avaliacao.valorPremioCentavos),
          saldoAnterior: deCentavos(saldoAposDebito),
          saldoPosterior: deCentavos(saldoFinal),
          referenciaId: rodada.id,
          chaveIdempotencia: `rodada:premio:${rodada.id}`,
          descricao: `Prêmio do Keno do Mico (${avaliacao.quantidadeAcertos}/${avaliacao.numerosEscolhidos.length} acertos, ${avaliacao.multiplicadorAplicado.toFixed(2)}x)`,
          metadados: { rodadaId: rodada.id },
          criadoEm: proximoTimestamp(),
        });
      }

      return {
        rodada,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaKenoRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'KENO_MICO',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  const repositorioRaspadinha: RepositorioRaspadinha = {
    async executarRodada(comando) {
      const existente = rodadas.find(
        (r): r is RodadaRaspadinhaRegistro =>
          r.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'CONFLITO_IDEMPOTENCIA',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        return {
          rodada: existente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para comprar esta cartela.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const avaliacao = comando.avaliarRodada();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
      const saldoFinal = saldoAposDebito + avaliacao.valorPremioCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const rodada: RodadaRaspadinhaRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        tipoJogo: 'RASPADINHA_MICO',
        risco: avaliacao.risco,
        simboloVencedor: avaliacao.simboloVencedor,
        grade: avaliacao.grade,
        posicoesVencedoras: avaliacao.posicoesVencedoras,
        multiplicadorAplicado: avaliacao.multiplicadorAplicado,
        valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
        valorPremio: deCentavos(avaliacao.valorPremioCentavos),
        lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
        ganhou: avaliacao.ganhou,
        rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
        margemCasaPercentual: avaliacao.margemCasaPercentual,
        chaveIdempotencia: comando.chaveIdempotencia,
        criadoEm: proximoTimestamp(),
      };
      rodadas.push(rodada);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-avaliacao.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoAposDebito),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:aposta:${rodada.id}`,
        descricao: `Débito de compra da Raspadinha do Mico (cartela ${avaliacao.risco})`,
        metadados: { rodadaId: rodada.id },
        criadoEm: proximoTimestamp(),
      });

      if (avaliacao.valorPremioCentavos > 0) {
        lancamentos.push({
          id: randomUUID(),
          usuarioId: usuario.id,
          tipo: 'PREMIO_CREDITADO',
          valor: deCentavos(avaliacao.valorPremioCentavos),
          saldoAnterior: deCentavos(saldoAposDebito),
          saldoPosterior: deCentavos(saldoFinal),
          referenciaId: rodada.id,
          chaveIdempotencia: `rodada:premio:${rodada.id}`,
          descricao: `Prêmio da Raspadinha do Mico (${avaliacao.simboloVencedor ?? 'SEM_TRINCA'}, ${avaliacao.multiplicadorAplicado.toFixed(2)}x)`,
          metadados: { rodadaId: rodada.id },
          criadoEm: proximoTimestamp(),
        });
      }

      return {
        rodada,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaRaspadinhaRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'RASPADINHA_MICO',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  const repositorioDadoJusto: RepositorioDadoJusto = {
    async executarRodada(comando) {
      const existente = rodadas.find(
        (r): r is RodadaDadoJustoRegistro =>
          r.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        return {
          rodada: existente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para realizar esta aposta.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const avaliacao = comando.avaliarRodada();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
      const saldoFinal = saldoAposDebito + avaliacao.valorPremioCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const rodada: RodadaDadoJustoRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        tipoJogo: 'DADO_JUSTO',
        valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
        multiplicadorAplicado: avaliacao.multiplicadorAplicado,
        valorPremio: deCentavos(avaliacao.valorPremioCentavos),
        lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
        rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
        margemCasaPercentual: avaliacao.margemCasaPercentual,
        entradaAposta: comando.entradaAposta,
        resultadoSorteio: {
          ganhou: avaliacao.ganhou,
          numeroSorteado: avaliacao.numeroSorteado,
          direcao: avaliacao.direcao,
          alvo: avaliacao.alvo,
          probabilidadeVitoria: avaliacao.probabilidadeVitoria,
        },
        chaveIdempotencia: comando.chaveIdempotencia,
        criadoEm: proximoTimestamp(),
      };
      rodadas.push(rodada);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-avaliacao.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoAposDebito),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:aposta:${rodada.id}`,
        descricao: 'Débito de aposta no Dado Justo',
        metadados: { rodadaId: rodada.id },
        criadoEm: proximoTimestamp(),
      });

      if (avaliacao.valorPremioCentavos > 0) {
        lancamentos.push({
          id: randomUUID(),
          usuarioId: usuario.id,
          tipo: 'PREMIO_CREDITADO',
          valor: deCentavos(avaliacao.valorPremioCentavos),
          saldoAnterior: deCentavos(saldoAposDebito),
          saldoPosterior: deCentavos(saldoFinal),
          referenciaId: rodada.id,
          chaveIdempotencia: `rodada:premio:${rodada.id}`,
          descricao: `Prêmio do Dado Justo (sorteio ${avaliacao.numeroSorteado.toFixed(2)})`,
          metadados: { rodadaId: rodada.id },
          criadoEm: proximoTimestamp(),
        });
      }

      return {
        rodada,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaDadoJustoRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'DADO_JUSTO',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  const repositorioAuditoria: RepositorioAuditoria = {
    async obterResumoPlataforma() {
      let saldoTotalDisponivelCentavos = 0;
      let saldoTotalBloqueadoCentavos = 0;
      let usuariosAtivos = 0;
      for (const u of usuarios.values()) {
        saldoTotalDisponivelCentavos += u.saldoDisponivelCentavos;
        saldoTotalBloqueadoCentavos += u.saldoBloqueadoCentavos;
        if (u.ativo) {
          usuariosAtivos += 1;
        }
      }

      const mapaSaques = new Map<
        StatusSaqueSistema,
        { quantidade: number; valorTotalCentavos: number }
      >();
      let totalSacadoPagoCentavos = 0;
      let quantidadeSaquesPendentes = 0;
      let valorSaquesPendentesCentavos = 0;

      for (const s of saques.values()) {
        const atual = mapaSaques.get(s.status) ?? {
          quantidade: 0,
          valorTotalCentavos: 0,
        };
        const valorCent = Math.round(s.valor * 100);
        atual.quantidade += 1;
        atual.valorTotalCentavos += valorCent;
        mapaSaques.set(s.status, atual);

        if (s.status === 'PAGO') {
          totalSacadoPagoCentavos += valorCent;
        }
        if (s.status === 'PENDENTE' || s.status === 'EM_ANALISE') {
          quantidadeSaquesPendentes += 1;
          valorSaquesPendentesCentavos += valorCent;
        }
      }

      const saquesPorStatus: ResumoSaquesPorStatus[] = Array.from(
        mapaSaques.entries(),
      ).map(([status, dados]) => ({
        status,
        quantidade: dados.quantidade,
        valorTotal: deCentavos(dados.valorTotalCentavos),
      }));

      let totalDepositadoCentavos = 0;
      let quantidadeDepositosConfirmados = 0;
      for (const d of depositos.values()) {
        if (d.status === 'CONFIRMADO') {
          totalDepositadoCentavos += Math.round(d.valor * 100);
          quantidadeDepositosConfirmados += 1;
        }
      }

      const mapaJogos = new Map<
        TipoJogoSistema,
        {
          totalRodadas: number;
          totalApostadoCentavos: number;
          totalPremiosCentavos: number;
          somaRtpTeorico: number;
        }
      >();
      let totalApostadoGlobalCentavos = 0;
      let totalPremiosGlobalCentavos = 0;

      for (const r of rodadas) {
        const atual = mapaJogos.get(r.tipoJogo) ?? {
          totalRodadas: 0,
          totalApostadoCentavos: 0,
          totalPremiosCentavos: 0,
          somaRtpTeorico: 0,
        };
        const apostadoCent = Math.round(r.valorApostado * 100);
        const premioCent = Math.round(r.valorPremio * 100);
        atual.totalRodadas += 1;
        atual.totalApostadoCentavos += apostadoCent;
        atual.totalPremiosCentavos += premioCent;
        atual.somaRtpTeorico += r.rtpTeoricoPercentual;
        mapaJogos.set(r.tipoJogo, atual);

        totalApostadoGlobalCentavos += apostadoCent;
        totalPremiosGlobalCentavos += premioCent;
      }

      const estatisticasJogos: EstatisticasJogoAuditoria[] = Array.from(
        mapaJogos.entries(),
      ).map(([tipoJogo, dados]) => ({
        tipoJogo,
        totalRodadas: dados.totalRodadas,
        totalApostado: deCentavos(dados.totalApostadoCentavos),
        totalPremios: deCentavos(dados.totalPremiosCentavos),
        resultadoLiquidoCasa: deCentavos(
          dados.totalApostadoCentavos - dados.totalPremiosCentavos,
        ),
        rtpObservadoPercentual:
          dados.totalApostadoCentavos > 0
            ? Number(
                (
                  (dados.totalPremiosCentavos / dados.totalApostadoCentavos) *
                  100
                ).toFixed(4),
              )
            : 0,
        rtpTeoricoMedioPercentual: Number(
          (dados.somaRtpTeorico / dados.totalRodadas).toFixed(4),
        ),
      }));

      return {
        totalUsuarios: usuarios.size,
        usuariosAtivos,
        usuariosBloqueados: usuarios.size - usuariosAtivos,
        saldoTotalDisponivel: deCentavos(saldoTotalDisponivelCentavos),
        saldoTotalBloqueado: deCentavos(saldoTotalBloqueadoCentavos),
        totalDepositadoConfirmado: deCentavos(totalDepositadoCentavos),
        quantidadeDepositosConfirmados,
        totalSacadoPago: deCentavos(totalSacadoPagoCentavos),
        quantidadeSaquesPendentes,
        valorSaquesPendentes: deCentavos(valorSaquesPendentesCentavos),
        totalApostadoGlobal: deCentavos(totalApostadoGlobalCentavos),
        totalPremiosGlobal: deCentavos(totalPremiosGlobalCentavos),
        ggrTotal: deCentavos(
          totalApostadoGlobalCentavos - totalPremiosGlobalCentavos,
        ),
        fluxoCaixaLiquido: deCentavos(
          totalDepositadoCentavos - totalSacadoPagoCentavos,
        ),
        moeda: 'BRL',
        saquesPorStatus,
        estatisticasJogos,
      };
    },

    async listarLedgerGlobal(filtro) {
      const filtrados = lancamentos
        .filter(
          (l) =>
            (!filtro.usuarioId || l.usuarioId === filtro.usuarioId) &&
            (!filtro.tipo || l.tipo === filtro.tipo),
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (filtro.pagina - 1) * filtro.limite;
      return {
        itens: filtrados.slice(inicio, inicio + filtro.limite),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total: filtrados.length,
      };
    },

    async listarUsuarios(filtro) {
      const termo = filtro.busca?.trim().toLowerCase();
      const filtrados = Array.from(usuarios.values())
        .filter(
          (u) =>
            (!filtro.papel || u.papel === filtro.papel) &&
            (filtro.ativo === undefined || u.ativo === filtro.ativo) &&
            (!termo ||
              u.nomeCompleto.toLowerCase().includes(termo) ||
              u.email.toLowerCase().includes(termo) ||
              (u.cpf ?? '').includes(termo)),
        )
        .sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime());

      const inicio = (filtro.pagina - 1) * filtro.limite;
      return {
        itens: filtrados.slice(inicio, inicio + filtro.limite).map(paraUsuarioPublico),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total: filtrados.length,
      };
    },

    async obterDetalhesUsuario(usuarioId) {
      const u = usuarios.get(usuarioId);
      if (!u) return null;

      let totalDepositadoCent = 0;
      const depsUsuario = Array.from(depositos.values())
        .filter((d) => d.usuarioId === usuarioId)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      for (const d of depsUsuario) {
        if (d.status === 'CONFIRMADO') {
          totalDepositadoCent += Math.round(d.valor * 100);
        }
      }

      let totalSacadoCent = 0;
      const saquesUsuario = Array.from(saques.values())
        .filter((s) => s.usuarioId === usuarioId)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      for (const s of saquesUsuario) {
        if (s.status === 'PAGO') {
          totalSacadoCent += Math.round(s.valor * 100);
        }
      }

      let totalApostadoCent = 0;
      let totalPremiosCent = 0;
      const rodadasUsuario = rodadas
        .filter((r) => r.usuarioId === usuarioId)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      for (const r of rodadasUsuario) {
        totalApostadoCent += Math.round(r.valorApostado * 100);
        totalPremiosCent += Math.round(r.valorPremio * 100);
      }

      const lancsUsuario = lancamentos
        .filter((l) => l.usuarioId === usuarioId)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      return {
        usuario: paraUsuarioPublico(u),
        metricas: {
          totalDepositado: deCentavos(totalDepositadoCent),
          totalSacado: deCentavos(totalSacadoCent),
          totalApostado: deCentavos(totalApostadoCent),
          totalPremios: deCentavos(totalPremiosCent),
          resultadoLiquidoCasa: deCentavos(totalApostadoCent - totalPremiosCent),
          totalRodadas: rodadasUsuario.length,
        },
        ultimosSaques: saquesUsuario.slice(0, 10).map((s) => ({
          id: s.id,
          valor: s.valor,
          status: s.status,
          chavePix: s.chavePix,
          tipoChavePix: s.tipoChavePix,
          criadoEm: s.criadoEm,
        })),
        ultimosDepositos: depsUsuario.slice(0, 10).map((d) => ({
          id: d.id,
          valor: d.valor,
          status: d.status,
          criadoEm: d.criadoEm,
        })),
        ultimasRodadas: rodadasUsuario.slice(0, 10).map((r) => ({
          id: r.id,
          usuarioId: r.usuarioId,
          nomeUsuario: u.nomeCompleto,
          emailUsuario: u.email,
          tipoJogo: r.tipoJogo,
          valorApostado: r.valorApostado,
          multiplicadorAplicado: r.multiplicadorAplicado,
          valorPremio: r.valorPremio,
          lucroLiquido: r.lucroLiquido,
          rtpTeoricoPercentual: r.rtpTeoricoPercentual,
          margemCasaPercentual: r.margemCasaPercentual,
          criadoEm: r.criadoEm,
        })),
        ultimosLancamentos: lancsUsuario.slice(0, 15),
      };
    },

    async atualizarStatusUsuario(usuarioId, ativo) {
      const u = usuarios.get(usuarioId);
      if (!u) return null;
      u.ativo = ativo;
      u.atualizadoEm = new Date(proximoTimestamp());
      return paraUsuarioPublico(u);
    },

    async listarRodadasGlobal(filtro) {
      const filtradas: RodadaJogoAdminRegistro[] = rodadas
        .filter(
          (r) =>
            (!filtro.tipoJogo || r.tipoJogo === filtro.tipoJogo) &&
            (!filtro.usuarioId || r.usuarioId === filtro.usuarioId) &&
            (!filtro.apenasPremiadas || r.valorPremio > 0),
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
        .map((r) => {
          const u = usuarios.get(r.usuarioId);
          return {
            id: r.id,
            usuarioId: r.usuarioId,
            nomeUsuario: u?.nomeCompleto ?? 'Usuário',
            emailUsuario: u?.email ?? '-',
            tipoJogo: r.tipoJogo,
            valorApostado: r.valorApostado,
            multiplicadorAplicado: r.multiplicadorAplicado,
            valorPremio: r.valorPremio,
            lucroLiquido: r.lucroLiquido,
            rtpTeoricoPercentual: r.rtpTeoricoPercentual,
            margemCasaPercentual: r.margemCasaPercentual,
            criadoEm: r.criadoEm,
          };
        });

      const inicio = (filtro.pagina - 1) * filtro.limite;
      return {
        itens: filtradas.slice(inicio, inicio + filtro.limite),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total: filtradas.length,
      };
    },

    async listarConfiguracoesJogos(filtro) {
      return configuracoesJogos
        .filter(
          (c) =>
            (!filtro.tipoJogo || c.tipoJogo === filtro.tipoJogo) &&
            (!filtro.apenasAtivas || c.ativa),
        )
        .sort(
          (a, b) =>
            a.tipoJogo.localeCompare(b.tipoJogo) || b.versao - a.versao,
        );
    },

    async criarNovaVersaoConfiguracao(comando) {
      const existentes = configuracoesJogos.filter(
        (c) => c.tipoJogo === comando.tipoJogo,
      );
      const ultimaVersao = existentes.reduce(
        (maior, c) => (c.versao > maior ? c.versao : maior),
        0,
      );

      if (comando.ativa) {
        for (const c of configuracoesJogos) {
          if (c.tipoJogo === comando.tipoJogo) {
            c.ativa = false;
          }
        }
      }

      const nova: ConfiguracaoJogoRegistro = {
        id: randomUUID(),
        tipoJogo: comando.tipoJogo,
        versao: ultimaVersao + 1,
        nomeExibicao: comando.nomeExibicao,
        descricaoRegras: comando.descricaoRegras,
        rtpTeoricoPercentual: comando.rtpTeoricoPercentual,
        margemCasaPercentual: comando.margemCasaPercentual,
        apostaMinima: deCentavos(comando.apostaMinimaCentavos),
        apostaMaxima: deCentavos(comando.apostaMaximaCentavos),
        parametros: comando.parametros,
        ativa: comando.ativa,
        criadoPorId: comando.criadoPorId,
        criadoEm: proximoTimestamp(),
      };
      configuracoesJogos.push(nova);
      return nova;
    },

    async ativarVersaoConfiguracao(configuracaoId) {
      const alvo = configuracoesJogos.find((c) => c.id === configuracaoId);
      if (!alvo) return null;

      for (const c of configuracoesJogos) {
        if (c.tipoJogo === alvo.tipoJogo) {
          c.ativa = c.id === configuracaoId;
        }
      }

      return alvo;
    },

    async obterDetalhesRodada(rodadaId) {
      const registro = rodadas.find((r) => r.id === rodadaId);
      if (!registro) return null;
      const u = usuarios.get(registro.usuarioId);
      const lancs = lancamentos.filter(
        (l) =>
          l.usuarioId === registro.usuarioId &&
          (l.referenciaId === registro.id ||
            l.referenciaId === registro.chaveIdempotencia),
      );
      const rExtras = registro as unknown as {
        entradaAposta?: unknown;
        resultadoSorteio?: unknown;
      };
      return {
        rodada: {
          id: registro.id,
          usuarioId: registro.usuarioId,
          nomeUsuario: u?.nomeCompleto ?? 'Desconhecido',
          emailUsuario: u?.email ?? '-',
          tipoJogo: registro.tipoJogo,
          valorApostado: registro.valorApostado,
          multiplicadorAplicado: registro.multiplicadorAplicado,
          valorPremio: registro.valorPremio,
          lucroLiquido: registro.lucroLiquido,
          rtpTeoricoPercentual: registro.rtpTeoricoPercentual,
          margemCasaPercentual: registro.margemCasaPercentual,
          entradaAposta: rExtras.entradaAposta ?? {},
          resultadoSorteio: rExtras.resultadoSorteio ?? {},
          chaveIdempotencia: registro.chaveIdempotencia,
          criadoEm: registro.criadoEm,
        },
        lancamentosRelacionados: lancs,
      };
    },

    async obterDetalhesLancamento(lancamentoId) {
      const lanc = lancamentos.find((l) => l.id === lancamentoId);
      if (!lanc) return null;
      const u = usuarios.get(lanc.usuarioId);
      const relacionados = lanc.referenciaId
        ? lancamentos.filter(
            (l) => l.referenciaId === lanc.referenciaId && l.id !== lanc.id,
          )
        : [];
      return {
        lancamento: lanc,
        usuario: {
          id: lanc.usuarioId,
          nomeCompleto: u?.nomeCompleto ?? 'Desconhecido',
          email: u?.email ?? '-',
        },
        relacionados,
      };
    },

    async obterDetalhesSaque(saqueId) {
      const s = saques.get(saqueId);
      if (!s) return null;
      const u = usuarios.get(s.usuarioId);
      const aval = s.avaliadoPorId ? usuarios.get(s.avaliadoPorId) : null;
      const lancs = lancamentos.filter((l) => l.referenciaId === s.id);
      return {
        saque: {
          id: s.id,
          usuarioId: s.usuarioId,
          valor: s.valor,
          tipoChavePix: s.tipoChavePix,
          chavePix: s.chavePix,
          nomeTitular: s.nomeTitular,
          cpfTitular: s.cpfTitular,
          status: s.status,
          avaliadoPorId: s.avaliadoPorId,
          avaliadoEm: s.avaliadoEm,
          pagoEm: s.pagoEm,
          identificadorPix: s.identificadorPix,
          comprovanteUrl: s.comprovanteUrl,
          observacaoAdmin: s.observacaoAdmin,
          motivoRejeicao: s.motivoRejeicao,
          criadoEm: s.criadoEm,
          atualizadoEm: s.atualizadoEm,
        },
        usuario: {
          id: s.usuarioId,
          nomeCompleto: u?.nomeCompleto ?? 'Desconhecido',
          email: u?.email ?? '-',
          cpf: u?.cpf ?? null,
        },
        avaliadoPor: aval
          ? {
              id: aval.id,
              nomeCompleto: aval.nomeCompleto,
              email: aval.email,
            }
          : null,
        lancamentosRelacionados: lancs,
      };
    },

    async obterDetalhesDeposito(depositoId) {
      const d = depositos.get(depositoId);
      if (!d) return null;
      const u = usuarios.get(d.usuarioId);
      const lancs = lancamentos.filter((l) => l.referenciaId === d.id);
      return {
        deposito: {
          id: d.id,
          usuarioId: d.usuarioId,
          provedor: d.provedor,
          provedorPagamentoId: d.provedorPagamentoId,
          asaasCobrancaId: d.asaasCobrancaId,
          asaasClienteId: d.asaasClienteId,
          valor: d.valor,
          status: d.status,
          ticketUrl: d.ticketUrl,
          expiraEm: d.expiraEm,
          confirmadoEm: d.confirmadoEm,
          chaveIdempotencia: d.chaveIdempotencia,
          metadadosWebhook: null,
          criadoEm: d.criadoEm,
          atualizadoEm: d.atualizadoEm,
        },
        usuario: {
          id: d.usuarioId,
          nomeCompleto: u?.nomeCompleto ?? 'Desconhecido',
          email: u?.email ?? '-',
          cpf: u?.cpf ?? null,
        },
        lancamentosRelacionados: lancs,
      };
    },
  };

  const repositorioDeposito: RepositorioDeposito = {
    async buscarPorId(id) {
      return depositos.get(id) ?? null;
    },

    async buscarPorChaveIdempotencia(chaveIdempotencia) {
      for (const d of depositos.values()) {
        if (d.chaveIdempotencia === chaveIdempotencia) {
          return d;
        }
      }
      return null;
    },

    async buscarPorAsaasCobrancaId(asaasCobrancaId) {
      for (const d of depositos.values()) {
        if (d.asaasCobrancaId === asaasCobrancaId) {
          return d;
        }
      }
      return null;
    },

    async buscarPorSlugInfinitePay(slug) {
      const slugLimpo = slug.trim();
      if (!slugLimpo) return null;
      const candidatos = Array.from(depositos.values())
        .filter(
          (d) =>
            d.provedor === 'INFINITEPAY' &&
            d.asaasClienteId === slugLimpo,
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      return candidatos[0] ?? null;
    },

    async atualizarAsaasClienteIdUsuario(usuarioId, asaasClienteId) {
      const usuario = usuarios.get(usuarioId);
      if (usuario) {
        usuario.asaasClienteId = asaasClienteId;
      }
    },

    async criarDepositoPendente(comando) {
      const agora = proximoTimestamp();
      const provedor = comando.provedor ?? 'ASAAS';
      const registro: DepositoPixRegistro = {
        id: randomUUID(),
        usuarioId: comando.usuarioId,
        provedor,
        provedorPagamentoId: comando.asaasCobrancaId,
        asaasCobrancaId: comando.asaasCobrancaId,
        asaasClienteId: comando.asaasClienteId,
        valor: deCentavos(comando.valorCentavos),
        status: 'PENDENTE',
        pixCopiaECola: comando.pixCopiaECola,
        qrCodeBase64: comando.qrCodeBase64,
        ticketUrl: comando.ticketUrl ?? null,
        expiraEm: comando.expiraEm ? comando.expiraEm.toISOString() : null,
        confirmadoEm: null,
        chaveIdempotencia: comando.chaveIdempotencia,
        criadoEm: agora,
        atualizadoEm: agora,
      };
      depositos.set(registro.id, registro);
      return registro;
    },

    async confirmarDepositoECreditarSaldo({ asaasCobrancaId }) {
      let deposito: DepositoPixRegistro | undefined;
      for (const d of depositos.values()) {
        if (d.asaasCobrancaId === asaasCobrancaId) {
          deposito = d;
          break;
        }
      }

      if (!deposito) {
        return {
          encontrado: false,
          jaConfirmado: false,
          deposito: null,
          saldo: null,
        };
      }

      const usuario = usuarios.get(deposito.usuarioId)!;
      if (deposito.status === 'CONFIRMADO') {
        return {
          encontrado: true,
          jaConfirmado: true,
          deposito,
          saldo: {
            saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
        };
      }

      if (deposito.status !== 'PENDENTE') {
        throw new ErroAplicacao(
          `Depósito não pode ser confirmado no status atual (${deposito.status}).`,
          409,
          'TRANSICAO_DEPOSITO_INVALIDA',
        );
      }

      const valorCentavos = Math.round(deposito.valor * 100);
      const saldoAnterior = usuario.saldoDisponivelCentavos;
      usuario.saldoDisponivelCentavos += valorCentavos;

      const agora = proximoTimestamp();
      deposito.status = 'CONFIRMADO';
      deposito.confirmadoEm = agora;
      deposito.atualizadoEm = agora;

      const prefixo =
        deposito.provedor === 'MERCADOPAGO'
          ? 'mercadopago'
          : deposito.provedor === 'INFINITEPAY'
            ? 'infinitepay'
            : 'asaas';

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'DEPOSITO_PIX',
        valor: deCentavos(valorCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(usuario.saldoDisponivelCentavos),
        referenciaId: deposito.id,
        chaveIdempotencia: `deposito:${prefixo}:${asaasCobrancaId}`,
        descricao: `Depósito Pix confirmado (R$ ${deposito.valor.toFixed(2)})`,
        metadados: {
          depositoId: deposito.id,
          provedor: deposito.provedor,
          asaasCobrancaId,
        },
        criadoEm: proximoTimestamp(),
      });

      return {
        encontrado: true,
        jaConfirmado: false,
        deposito,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },

    async atualizarStatusSemCredito(asaasCobrancaId, novoStatus) {
      for (const d of depositos.values()) {
        if (d.asaasCobrancaId === asaasCobrancaId) {
          if (d.status === 'PENDENTE') {
            d.status = novoStatus;
            d.atualizadoEm = proximoTimestamp();
          }
          return d;
        }
      }
      return null;
    },

    async listarPorUsuario(usuarioId, filtro) {
      const filtrados = Array.from(depositos.values())
        .filter(
          (d) =>
            d.usuarioId === usuarioId &&
            (!filtro.status || d.status === filtro.status),
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (filtro.pagina - 1) * filtro.limite;
      return {
        itens: filtrados.slice(inicio, inicio + filtro.limite),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total: filtrados.length,
      };
    },

    async listarTodos(filtro) {
      const filtrados = Array.from(depositos.values())
        .filter((d) => !filtro.status || d.status === filtro.status)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (filtro.pagina - 1) * filtro.limite;
      return {
        itens: filtrados.slice(inicio, inicio + filtro.limite),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total: filtrados.length,
      };
    },
  };

  const repositorioCacaNiquel: RepositorioCacaNiquel = {
    async executarGiro(comando) {
      const existente = rodadas.find(
        (r): r is RodadaCacaNiquelRegistro =>
          r.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        return {
          rodada: existente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para girar.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const avaliacao = comando.avaliarGiro();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
      const saldoFinal = saldoAposDebito + avaliacao.valorPremioCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const rodada: RodadaCacaNiquelRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        tipoJogo: 'CACA_NIQUEL',
        valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
        multiplicadorAplicado: avaliacao.multiplicadorAplicado,
        valorPremio: deCentavos(avaliacao.valorPremioCentavos),
        lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
        rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
        margemCasaPercentual: avaliacao.margemCasaPercentual,
        entradaAposta: comando.entradaAposta,
        resultadoSorteio: {
          ganhou: avaliacao.ganhou,
          rolos: avaliacao.rolos,
          combinacao: avaliacao.combinacao,
          descricaoCombinacao: avaliacao.descricaoCombinacao,
        },
        chaveIdempotencia: comando.chaveIdempotencia,
        criadoEm: proximoTimestamp(),
      };
      rodadas.push(rodada);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-avaliacao.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoAposDebito),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:aposta:${rodada.id}`,
        descricao: 'Débito de giro no Caça-Níquel Mico Mania 777',
        metadados: { rodadaId: rodada.id },
        criadoEm: proximoTimestamp(),
      });

      if (avaliacao.valorPremioCentavos > 0) {
        lancamentos.push({
          id: randomUUID(),
          usuarioId: usuario.id,
          tipo: 'PREMIO_CREDITADO',
          valor: deCentavos(avaliacao.valorPremioCentavos),
          saldoAnterior: deCentavos(saldoAposDebito),
          saldoPosterior: deCentavos(saldoFinal),
          referenciaId: rodada.id,
          chaveIdempotencia: `rodada:premio:${rodada.id}`,
          descricao: `Prêmio Caça-Níquel (${avaliacao.descricaoCombinacao})`,
          metadados: { rodadaId: rodada.id },
          criadoEm: proximoTimestamp(),
        });
      }

      return {
        rodada,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaCacaNiquelRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'CACA_NIQUEL',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  const repositorioTigreDaSorte: RepositorioTigreDaSorte = {
    async executarGiro(comando) {
      const existente = rodadas.find(
        (r): r is RodadaTigreRegistro =>
          r.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        return {
          rodada: existente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para girar.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const avaliacao = comando.avaliarGiro();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
      const saldoFinal = saldoAposDebito + avaliacao.valorPremioCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const rodada: RodadaTigreRegistro = {
        id: randomUUID(),
        usuarioId: usuario.id,
        tipoJogo: 'TIGRE_DA_SORTE',
        valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
        multiplicadorAplicado: avaliacao.multiplicadorTotal,
        valorPremio: deCentavos(avaliacao.valorPremioCentavos),
        lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
        rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
        margemCasaPercentual: avaliacao.margemCasaPercentual,
        entradaAposta: comando.entradaAposta,
        resultadoSorteio: {
          ganhou: avaliacao.ganhou,
          grade: avaliacao.grade,
          linhasVencedoras: avaliacao.linhasVencedoras,
          bonusTelaCheia10x: avaliacao.bonusTelaCheia10x,
          multiplicadorBaseLinhas: avaliacao.multiplicadorBaseLinhas,
        },
        chaveIdempotencia: comando.chaveIdempotencia,
        criadoEm: proximoTimestamp(),
      };
      rodadas.push(rodada);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-avaliacao.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoAposDebito),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:aposta:${rodada.id}`,
        descricao: 'Débito de giro no Tigre da Sorte 3x3',
        metadados: { rodadaId: rodada.id },
        criadoEm: proximoTimestamp(),
      });

      if (avaliacao.valorPremioCentavos > 0) {
        lancamentos.push({
          id: randomUUID(),
          usuarioId: usuario.id,
          tipo: 'PREMIO_CREDITADO',
          valor: deCentavos(avaliacao.valorPremioCentavos),
          saldoAnterior: deCentavos(saldoAposDebito),
          saldoPosterior: deCentavos(saldoFinal),
          referenciaId: rodada.id,
          chaveIdempotencia: `rodada:premio:${rodada.id}`,
          descricao: `Prêmio Tigre da Sorte (${avaliacao.multiplicadorTotal}x)`,
          metadados: { rodadaId: rodada.id },
          criadoEm: proximoTimestamp(),
        });
      }

      return {
        rodada,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaTigreRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'TIGRE_DA_SORTE',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  function mapearPartidaMemoria(p: (typeof partidasCampoMinado)[number]) {
    return construirPartidaCampoMinadoPublica({
      id: p.id,
      usuarioId: p.usuarioId,
      status: p.status,
      valorApostadoCentavos: p.valorApostadoCentavos,
      quantidadeMinas: p.quantidadeMinas,
      posicoesMinas: p.posicoesMinas,
      celulasReveladas: p.celulasReveladas,
      celulaMinaAtingida: p.celulaMinaAtingida,
      sementeVerificacao: p.sementeVerificacao,
      hashTabuleiro: p.hashTabuleiro,
      rtpTeoricoPercentual: p.rtpTeoricoPercentual,
      margemCasaPercentual: p.margemCasaPercentual,
      multiplicadorAtual: p.multiplicadorAtual,
      valorPremioCentavos: p.valorPremioCentavos,
      chaveIdempotencia: p.chaveIdempotencia,
      criadoEm: p.criadoEm,
      encerradaEm: p.encerradaEm,
    });
  }

  function buscarPartidaMemoria(usuarioId: string, partidaId?: string) {
    const partida = partidaId
      ? partidasCampoMinado.find((p) => p.id === partidaId)
      : [...partidasCampoMinado]
          .reverse()
          .find((p) => p.usuarioId === usuarioId && p.status === 'EM_ANDAMENTO');

    if (!partida) {
      throw new ErroAplicacao(
        'Nenhuma partida de Campo Minado em andamento encontrada.',
        404,
        'PARTIDA_NAO_ENCONTRADA',
      );
    }
    if (partida.usuarioId !== usuarioId) {
      throw new ErroAplicacao(
        'Você não tem permissão para acessar esta partida.',
        403,
        'ACESSO_NEGADO',
      );
    }
    if (partida.status !== 'EM_ANDAMENTO') {
      throw new ErroAplicacao(
        'Esta partida de Campo Minado já foi encerrada.',
        409,
        'PARTIDA_JA_ENCERRADA',
      );
    }
    return partida;
  }

  function finalizarComPremioMemoria(
    partida: (typeof partidasCampoMinado)[number],
    usuario: UsuarioRegistro,
    statusFinal: 'CASHOUT' | 'VITORIA_COMPLETA',
    multiplicadorFinal: number,
  ): ResultadoAcaoCampoMinado {
    const valorPremioCentavos = calcularValorPremioCampoMinadoCentavos(
      partida.valorApostadoCentavos,
      multiplicadorFinal,
    );
    const saldoAnterior = usuario.saldoDisponivelCentavos;
    const saldoFinal = saldoAnterior + valorPremioCentavos;
    usuario.saldoDisponivelCentavos = saldoFinal;

    const rodada: RodadaCampoMinadoRegistro = {
      id: randomUUID(),
      usuarioId: usuario.id,
      tipoJogo: 'CAMPO_MINADO',
      valorApostado: deCentavos(partida.valorApostadoCentavos),
      multiplicadorAplicado: multiplicadorFinal,
      valorPremio: deCentavos(valorPremioCentavos),
      lucroLiquido: deCentavos(valorPremioCentavos - partida.valorApostadoCentavos),
      rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
      margemCasaPercentual: partida.margemCasaPercentual,
      entradaAposta: {
        valorApostado: deCentavos(partida.valorApostadoCentavos),
        quantidadeMinas: partida.quantidadeMinas,
      },
      resultadoSorteio: {
        ganhou: true,
        status: statusFinal,
        quantidadeMinas: partida.quantidadeMinas,
        gemasReveladas: partida.celulasReveladas.length,
        celulasReveladas: [...partida.celulasReveladas],
        posicoesMinas: [...partida.posicoesMinas],
        celulaMinaAtingida: null,
        hashTabuleiro: partida.hashTabuleiro,
        sementeVerificacao: partida.sementeVerificacao,
      },
      chaveIdempotencia: `campo-minado:rodada:${partida.id}`,
      criadoEm: proximoTimestamp(),
    };
    rodadas.push(rodada);

    partida.status = statusFinal;
    partida.multiplicadorAtual = multiplicadorFinal;
    partida.valorPremioCentavos = valorPremioCentavos;
    partida.rodadaJogoId = rodada.id;
    partida.encerradaEm = proximoTimestamp();

    if (valorPremioCentavos > 0) {
      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'PREMIO_CREDITADO',
        valor: deCentavos(valorPremioCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(saldoFinal),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:premio:${rodada.id}`,
        descricao: `Prêmio Campo Minado (${multiplicadorFinal}x)`,
        metadados: { rodadaId: rodada.id, partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });
    }

    return {
      partida: mapearPartidaMemoria(partida),
      rodada,
      saldo: {
        saldoDisponivel: deCentavos(saldoFinal),
        saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
        moeda: 'BRL',
      },
    };
  }

  const repositorioCampoMinado: RepositorioCampoMinado = {
    async obterPartidaAtiva(usuarioId) {
      const ativa = [...partidasCampoMinado]
        .reverse()
        .find((p) => p.usuarioId === usuarioId && p.status === 'EM_ANDAMENTO');
      return ativa ? mapearPartidaMemoria(ativa) : null;
    },

    async iniciarPartida(comando) {
      const existente = partidasCampoMinado.find(
        (p) => p.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        const rodadaExistente = existente.rodadaJogoId
          ? ((rodadas.find((r) => r.id === existente.rodadaJogoId) as RodadaCampoMinadoRegistro | undefined) ?? null)
          : null;
        return {
          partida: mapearPartidaMemoria(existente),
          rodada: rodadaExistente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      const ativa = partidasCampoMinado.find(
        (p) => p.usuarioId === comando.usuarioId && p.status === 'EM_ANDAMENTO',
      );
      if (ativa) {
        throw new ErroAplicacao(
          'Você já possui uma partida de Campo Minado em andamento. Conclua ou faça cashout antes de iniciar outra.',
          409,
          'PARTIDA_EM_ANDAMENTO',
        );
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para iniciar o Campo Minado.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const tabuleiro = comando.gerarTabuleiro();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoFinal = saldoInicial - comando.valorApostadoCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const partida: (typeof partidasCampoMinado)[number] = {
        id: randomUUID(),
        usuarioId: usuario.id,
        status: 'EM_ANDAMENTO',
        valorApostadoCentavos: comando.valorApostadoCentavos,
        quantidadeMinas: comando.quantidadeMinas,
        posicoesMinas: tabuleiro.posicoesMinas,
        celulasReveladas: [],
        celulaMinaAtingida: null,
        sementeVerificacao: tabuleiro.sementeVerificacao,
        hashTabuleiro: tabuleiro.hashTabuleiro,
        rtpTeoricoPercentual: tabuleiro.rtpTeoricoPercentual,
        margemCasaPercentual: tabuleiro.margemCasaPercentual,
        multiplicadorAtual: 1,
        valorPremioCentavos: 0,
        chaveIdempotencia: comando.chaveIdempotencia,
        rodadaJogoId: null,
        criadoEm: proximoTimestamp(),
        encerradaEm: null,
      };
      partidasCampoMinado.push(partida);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-comando.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoFinal),
        referenciaId: partida.id,
        chaveIdempotencia: `campo-minado:aposta:${partida.id}`,
        descricao: `Débito de aposta no Campo Minado 5x5 (${comando.quantidadeMinas} mina(s))`,
        metadados: { partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });

      return {
        partida: mapearPartidaMemoria(partida),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async revelarCelula(comando) {
      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const partida = buscarPartidaMemoria(comando.usuarioId, comando.partidaId);
      if (partida.celulasReveladas.includes(comando.posicao)) {
        throw new ErroAplicacao(
          'Esta casa do tabuleiro já foi revelada.',
          409,
          'CELULA_JA_REVELADA',
        );
      }

      if (partida.posicoesMinas.includes(comando.posicao)) {
        const rodada: RodadaCampoMinadoRegistro = {
          id: randomUUID(),
          usuarioId: usuario.id,
          tipoJogo: 'CAMPO_MINADO',
          valorApostado: deCentavos(partida.valorApostadoCentavos),
          multiplicadorAplicado: 0,
          valorPremio: 0,
          lucroLiquido: deCentavos(-partida.valorApostadoCentavos),
          rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
          margemCasaPercentual: partida.margemCasaPercentual,
          entradaAposta: {
            valorApostado: deCentavos(partida.valorApostadoCentavos),
            quantidadeMinas: partida.quantidadeMinas,
          },
          resultadoSorteio: {
            ganhou: false,
            status: 'DERROTA_MINA',
            quantidadeMinas: partida.quantidadeMinas,
            gemasReveladas: partida.celulasReveladas.length,
            celulasReveladas: [...partida.celulasReveladas],
            posicoesMinas: [...partida.posicoesMinas],
            celulaMinaAtingida: comando.posicao,
            hashTabuleiro: partida.hashTabuleiro,
            sementeVerificacao: partida.sementeVerificacao,
          },
          chaveIdempotencia: `campo-minado:rodada:${partida.id}`,
          criadoEm: proximoTimestamp(),
        };
        rodadas.push(rodada);

        partida.status = 'DERROTA_MINA';
        partida.celulaMinaAtingida = comando.posicao;
        partida.multiplicadorAtual = 0;
        partida.valorPremioCentavos = 0;
        partida.rodadaJogoId = rodada.id;
        partida.encerradaEm = proximoTimestamp();

        return {
          partida: mapearPartidaMemoria(partida),
          rodada,
          saldo: {
            saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
        };
      }

      partida.celulasReveladas.push(comando.posicao);
      const novoMult = calcularMultiplicadorCampoMinado(
        partida.quantidadeMinas,
        partida.celulasReveladas.length,
        partida.rtpTeoricoPercentual,
      );
      partida.multiplicadorAtual = novoMult;

      if (
        partida.celulasReveladas.length >=
        TOTAL_CELULAS_CAMPO_MINADO - partida.quantidadeMinas
      ) {
        return finalizarComPremioMemoria(
          partida,
          usuario,
          'VITORIA_COMPLETA',
          novoMult,
        );
      }

      return {
        partida: mapearPartidaMemoria(partida),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },

    async realizarCashout(comando) {
      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const partida = buscarPartidaMemoria(comando.usuarioId, comando.partidaId);
      if (partida.celulasReveladas.length < 1) {
        throw new ErroAplicacao(
          'Revele ao menos 1 casa segura antes de realizar o cashout.',
          422,
          'NENHUMA_CELULA_REVELADA',
        );
      }

      const multFinal = calcularMultiplicadorCampoMinado(
        partida.quantidadeMinas,
        partida.celulasReveladas.length,
        partida.rtpTeoricoPercentual,
      );

      return finalizarComPremioMemoria(partida, usuario, 'CASHOUT', multFinal);
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaCampoMinadoRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'CAMPO_MINADO',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  function mapearPartidaTorreMemoria(p: (typeof partidasTorre)[number]) {
    return construirPartidaTorrePublica({
      id: p.id,
      usuarioId: p.usuarioId,
      status: p.status,
      dificuldade: p.dificuldade,
      valorApostadoCentavos: p.valorApostadoCentavos,
      armadilhas: p.armadilhas,
      escolhas: p.escolhas,
      portaArmadilhaAtingida: p.portaArmadilhaAtingida,
      sementeVerificacao: p.sementeVerificacao,
      hashTorre: p.hashTorre,
      rtpTeoricoPercentual: p.rtpTeoricoPercentual,
      margemCasaPercentual: p.margemCasaPercentual,
      multiplicadorAtual: p.multiplicadorAtual,
      valorPremioCentavos: p.valorPremioCentavos,
      chaveIdempotencia: p.chaveIdempotencia,
      criadoEm: p.criadoEm,
      encerradaEm: p.encerradaEm,
    });
  }

  function buscarPartidaTorreMemoria(usuarioId: string, partidaId?: string) {
    const partida = partidaId
      ? partidasTorre.find((p) => p.id === partidaId)
      : [...partidasTorre]
          .reverse()
          .find((p) => p.usuarioId === usuarioId && p.status === 'EM_ANDAMENTO');

    if (!partida) {
      throw new ErroAplicacao(
        'Nenhuma partida de Mico Tower em andamento encontrada.',
        404,
        'PARTIDA_NAO_ENCONTRADA',
      );
    }
    if (partida.usuarioId !== usuarioId) {
      throw new ErroAplicacao(
        'Você não tem permissão para acessar esta partida.',
        403,
        'ACESSO_NEGADO',
      );
    }
    if (partida.status !== 'EM_ANDAMENTO') {
      throw new ErroAplicacao(
        'Esta partida de Mico Tower já foi encerrada.',
        409,
        'PARTIDA_JA_ENCERRADA',
      );
    }
    return partida;
  }

  function finalizarTorreComPremioMemoria(
    partida: (typeof partidasTorre)[number],
    usuario: UsuarioRegistro,
    statusFinal: 'CASHOUT' | 'VITORIA_COMPLETA',
    multiplicadorFinal: number,
  ): ResultadoAcaoTorre {
    const valorPremioCentavos = calcularValorPremioTorreCentavos(
      partida.valorApostadoCentavos,
      multiplicadorFinal,
    );
    const saldoAnterior = usuario.saldoDisponivelCentavos;
    const saldoFinal = saldoAnterior + valorPremioCentavos;
    usuario.saldoDisponivelCentavos = saldoFinal;

    const rodada: RodadaTorreRegistro = {
      id: randomUUID(),
      usuarioId: usuario.id,
      tipoJogo: 'TORRE_MICO',
      valorApostado: deCentavos(partida.valorApostadoCentavos),
      multiplicadorAplicado: multiplicadorFinal,
      valorPremio: deCentavos(valorPremioCentavos),
      lucroLiquido: deCentavos(valorPremioCentavos - partida.valorApostadoCentavos),
      rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
      margemCasaPercentual: partida.margemCasaPercentual,
      entradaAposta: {
        valorApostado: deCentavos(partida.valorApostadoCentavos),
        dificuldade: partida.dificuldade,
      },
      resultadoSorteio: {
        ganhou: true,
        status: statusFinal,
        dificuldade: partida.dificuldade,
        andaresSuperados: partida.escolhas.length,
        escolhas: [...partida.escolhas],
        armadilhas: partida.armadilhas.map((a) => [...a]),
        portaArmadilhaAtingida: null,
        hashTorre: partida.hashTorre,
        sementeVerificacao: partida.sementeVerificacao,
      },
      chaveIdempotencia: `torre-mico:rodada:${partida.id}`,
      criadoEm: proximoTimestamp(),
    };
    rodadas.push(rodada);

    partida.status = statusFinal;
    partida.multiplicadorAtual = multiplicadorFinal;
    partida.valorPremioCentavos = valorPremioCentavos;
    partida.rodadaJogoId = rodada.id;
    partida.encerradaEm = proximoTimestamp();

    if (valorPremioCentavos > 0) {
      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'PREMIO_CREDITADO',
        valor: deCentavos(valorPremioCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(saldoFinal),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:premio:${rodada.id}`,
        descricao: `Prêmio Mico Tower (${multiplicadorFinal}x)`,
        metadados: { rodadaId: rodada.id, partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });
    }

    return {
      partida: mapearPartidaTorreMemoria(partida),
      rodada,
      saldo: {
        saldoDisponivel: deCentavos(saldoFinal),
        saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
        moeda: 'BRL',
      },
    };
  }

  const repositorioTorre: RepositorioTorre = {
    async obterPartidaAtiva(usuarioId) {
      const ativa = [...partidasTorre]
        .reverse()
        .find((p) => p.usuarioId === usuarioId && p.status === 'EM_ANDAMENTO');
      return ativa ? mapearPartidaTorreMemoria(ativa) : null;
    },

    async iniciarPartida(comando) {
      const existente = partidasTorre.find(
        (p) => p.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        const rodadaExistente = existente.rodadaJogoId
          ? ((rodadas.find((r) => r.id === existente.rodadaJogoId) as RodadaTorreRegistro | undefined) ?? null)
          : null;
        return {
          partida: mapearPartidaTorreMemoria(existente),
          rodada: rodadaExistente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      const ativa = partidasTorre.find(
        (p) => p.usuarioId === comando.usuarioId && p.status === 'EM_ANDAMENTO',
      );
      if (ativa) {
        throw new ErroAplicacao(
          'Você já possui uma partida de Mico Tower em andamento. Conclua ou faça cashout antes de iniciar outra.',
          409,
          'PARTIDA_EM_ANDAMENTO',
        );
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para iniciar o Mico Tower.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const torre = comando.gerarTorre();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoFinal = saldoInicial - comando.valorApostadoCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const partida: (typeof partidasTorre)[number] = {
        id: randomUUID(),
        usuarioId: usuario.id,
        status: 'EM_ANDAMENTO',
        dificuldade: comando.dificuldade,
        valorApostadoCentavos: comando.valorApostadoCentavos,
        armadilhas: torre.armadilhas,
        escolhas: [],
        portaArmadilhaAtingida: null,
        sementeVerificacao: torre.sementeVerificacao,
        hashTorre: torre.hashTorre,
        rtpTeoricoPercentual: torre.rtpTeoricoPercentual,
        margemCasaPercentual: torre.margemCasaPercentual,
        multiplicadorAtual: 1,
        valorPremioCentavos: 0,
        chaveIdempotencia: comando.chaveIdempotencia,
        rodadaJogoId: null,
        criadoEm: proximoTimestamp(),
        encerradaEm: null,
      };
      partidasTorre.push(partida);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-comando.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoFinal),
        referenciaId: partida.id,
        chaveIdempotencia: `torre-mico:aposta:${partida.id}`,
        descricao: `Débito de aposta no Mico Tower (${comando.dificuldade})`,
        metadados: { partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });

      return {
        partida: mapearPartidaTorreMemoria(partida),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async escolherPorta(comando) {
      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const partida = buscarPartidaTorreMemoria(comando.usuarioId, comando.partidaId);
      validarPortaTorre(partida.dificuldade, comando.porta);

      const andarIndice = partida.escolhas.length;
      if (andarIndice >= TOTAL_ANDARES_TORRE) {
        throw new ErroAplicacao(
          'Todos os andares desta partida já foram concluídos.',
          409,
          'PARTIDA_JA_ENCERRADA',
        );
      }

      const armadilhasAndar = partida.armadilhas[andarIndice] ?? [];
      if (armadilhasAndar.includes(comando.porta)) {
        const rodada: RodadaTorreRegistro = {
          id: randomUUID(),
          usuarioId: usuario.id,
          tipoJogo: 'TORRE_MICO',
          valorApostado: deCentavos(partida.valorApostadoCentavos),
          multiplicadorAplicado: 0,
          valorPremio: 0,
          lucroLiquido: deCentavos(-partida.valorApostadoCentavos),
          rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
          margemCasaPercentual: partida.margemCasaPercentual,
          entradaAposta: {
            valorApostado: deCentavos(partida.valorApostadoCentavos),
            dificuldade: partida.dificuldade,
          },
          resultadoSorteio: {
            ganhou: false,
            status: 'DERROTA_ARMADILHA',
            dificuldade: partida.dificuldade,
            andaresSuperados: partida.escolhas.length,
            escolhas: [...partida.escolhas],
            armadilhas: partida.armadilhas.map((a) => [...a]),
            portaArmadilhaAtingida: comando.porta,
            hashTorre: partida.hashTorre,
            sementeVerificacao: partida.sementeVerificacao,
          },
          chaveIdempotencia: `torre-mico:rodada:${partida.id}`,
          criadoEm: proximoTimestamp(),
        };
        rodadas.push(rodada);

        partida.status = 'DERROTA_ARMADILHA';
        partida.portaArmadilhaAtingida = comando.porta;
        partida.multiplicadorAtual = 0;
        partida.valorPremioCentavos = 0;
        partida.rodadaJogoId = rodada.id;
        partida.encerradaEm = proximoTimestamp();

        return {
          partida: mapearPartidaTorreMemoria(partida),
          rodada,
          saldo: {
            saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
        };
      }

      partida.escolhas.push(comando.porta);
      const novoMult = calcularMultiplicadorTorre(
        partida.dificuldade,
        partida.escolhas.length,
        partida.rtpTeoricoPercentual,
      );
      partida.multiplicadorAtual = novoMult;

      if (partida.escolhas.length >= TOTAL_ANDARES_TORRE) {
        return finalizarTorreComPremioMemoria(
          partida,
          usuario,
          'VITORIA_COMPLETA',
          novoMult,
        );
      }

      return {
        partida: mapearPartidaTorreMemoria(partida),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },

    async realizarCashout(comando) {
      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const partida = buscarPartidaTorreMemoria(comando.usuarioId, comando.partidaId);
      if (partida.escolhas.length < 1) {
        throw new ErroAplicacao(
          'Avance ao menos 1 andar antes de sacar.',
          409,
          'CASHOUT_INDISPONIVEL',
        );
      }

      const multFinal = calcularMultiplicadorTorre(
        partida.dificuldade,
        partida.escolhas.length,
        partida.rtpTeoricoPercentual,
      );

      return finalizarTorreComPremioMemoria(partida, usuario, 'CASHOUT', multFinal);
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaTorreRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'TORRE_MICO',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  function mapearPartidaPenaltiMemoria(p: (typeof partidasPenalti)[number]) {
    return construirPartidaPenaltiPublica({
      id: p.id,
      usuarioId: p.usuarioId,
      status: p.status,
      dificuldade: p.dificuldade,
      valorApostadoCentavos: p.valorApostadoCentavos,
      defesas: p.defesas,
      chutes: p.chutes,
      alvoDefendido: p.alvoDefendido,
      sementeVerificacao: p.sementeVerificacao,
      hashPartida: p.hashPartida,
      rtpTeoricoPercentual: p.rtpTeoricoPercentual,
      margemCasaPercentual: p.margemCasaPercentual,
      multiplicadorAtual: p.multiplicadorAtual,
      valorPremioCentavos: p.valorPremioCentavos,
      chaveIdempotencia: p.chaveIdempotencia,
      criadoEm: p.criadoEm,
      encerradaEm: p.encerradaEm,
    });
  }

  function buscarPartidaPenaltiMemoria(usuarioId: string, partidaId?: string) {
    const partida = partidaId
      ? partidasPenalti.find((p) => p.id === partidaId)
      : [...partidasPenalti]
          .reverse()
          .find((p) => p.usuarioId === usuarioId && p.status === 'EM_ANDAMENTO');

    if (!partida) {
      throw new ErroAplicacao(
        'Nenhuma partida de Pênalti do Mico em andamento encontrada.',
        404,
        'PARTIDA_NAO_ENCONTRADA',
      );
    }
    if (partida.usuarioId !== usuarioId) {
      throw new ErroAplicacao(
        'Você não tem permissão para acessar esta partida.',
        403,
        'ACESSO_NEGADO',
      );
    }
    if (partida.status !== 'EM_ANDAMENTO') {
      throw new ErroAplicacao(
        'Esta partida de Pênalti do Mico já foi encerrada.',
        409,
        'PARTIDA_JA_ENCERRADA',
      );
    }
    return partida;
  }

  function finalizarPenaltiComPremioMemoria(
    partida: (typeof partidasPenalti)[number],
    usuario: UsuarioRegistro,
    statusFinal: 'CASHOUT' | 'VITORIA_COMPLETA',
    multiplicadorFinal: number,
  ): ResultadoAcaoPenalti {
    const valorPremioCentavos = calcularValorPremioPenaltiCentavos(
      partida.valorApostadoCentavos,
      multiplicadorFinal,
    );
    const saldoAnterior = usuario.saldoDisponivelCentavos;
    const saldoFinal = saldoAnterior + valorPremioCentavos;
    usuario.saldoDisponivelCentavos = saldoFinal;

    const rodada: RodadaPenaltiRegistro = {
      id: randomUUID(),
      usuarioId: usuario.id,
      tipoJogo: 'PENALTI_MICO',
      valorApostado: deCentavos(partida.valorApostadoCentavos),
      multiplicadorAplicado: multiplicadorFinal,
      valorPremio: deCentavos(valorPremioCentavos),
      lucroLiquido: deCentavos(valorPremioCentavos - partida.valorApostadoCentavos),
      rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
      margemCasaPercentual: partida.margemCasaPercentual,
      entradaAposta: {
        valorApostado: deCentavos(partida.valorApostadoCentavos),
        dificuldade: partida.dificuldade,
      },
      resultadoSorteio: {
        ganhou: true,
        status: statusFinal,
        dificuldade: partida.dificuldade,
        golsMarcados: partida.chutes.length,
        chutes: [...partida.chutes],
        defesas: partida.defesas.map((d) => [...d]),
        alvoDefendido: null,
        hashPartida: partida.hashPartida,
        sementeVerificacao: partida.sementeVerificacao,
      },
      chaveIdempotencia: `penalti-mico:rodada:${partida.id}`,
      criadoEm: proximoTimestamp(),
    };
    rodadas.push(rodada);

    partida.status = statusFinal;
    partida.multiplicadorAtual = multiplicadorFinal;
    partida.valorPremioCentavos = valorPremioCentavos;
    partida.rodadaJogoId = rodada.id;
    partida.encerradaEm = proximoTimestamp();

    if (valorPremioCentavos > 0) {
      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'PREMIO_CREDITADO',
        valor: deCentavos(valorPremioCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(saldoFinal),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:premio:${rodada.id}`,
        descricao: `Prêmio Pênalti do Mico (${multiplicadorFinal}x)`,
        metadados: { rodadaId: rodada.id, partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });
    }

    return {
      partida: mapearPartidaPenaltiMemoria(partida),
      rodada,
      saldo: {
        saldoDisponivel: deCentavos(saldoFinal),
        saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
        moeda: 'BRL',
      },
    };
  }

  const repositorioPenalti: RepositorioPenalti = {
    async obterPartidaAtiva(usuarioId) {
      const ativa = [...partidasPenalti]
        .reverse()
        .find((p) => p.usuarioId === usuarioId && p.status === 'EM_ANDAMENTO');
      return ativa ? mapearPartidaPenaltiMemoria(ativa) : null;
    },

    async iniciarPartida(comando) {
      const existente = partidasPenalti.find(
        (p) => p.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        const rodadaExistente = existente.rodadaJogoId
          ? ((rodadas.find((r) => r.id === existente.rodadaJogoId) as RodadaPenaltiRegistro | undefined) ?? null)
          : null;
        return {
          partida: mapearPartidaPenaltiMemoria(existente),
          rodada: rodadaExistente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      const ativa = partidasPenalti.find(
        (p) => p.usuarioId === comando.usuarioId && p.status === 'EM_ANDAMENTO',
      );
      if (ativa) {
        throw new ErroAplicacao(
          'Você já possui uma disputa de Pênalti do Mico em andamento. Conclua ou saque antes de iniciar outra.',
          409,
          'PARTIDA_EM_ANDAMENTO',
        );
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para iniciar o Pênalti do Mico.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const gerada = comando.gerarPartida();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoFinal = saldoInicial - comando.valorApostadoCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const partida: (typeof partidasPenalti)[number] = {
        id: randomUUID(),
        usuarioId: usuario.id,
        status: 'EM_ANDAMENTO',
        dificuldade: comando.dificuldade,
        valorApostadoCentavos: comando.valorApostadoCentavos,
        defesas: gerada.defesas,
        chutes: [],
        alvoDefendido: null,
        sementeVerificacao: gerada.sementeVerificacao,
        hashPartida: gerada.hashPartida,
        rtpTeoricoPercentual: gerada.rtpTeoricoPercentual,
        margemCasaPercentual: gerada.margemCasaPercentual,
        multiplicadorAtual: 1,
        valorPremioCentavos: 0,
        chaveIdempotencia: comando.chaveIdempotencia,
        rodadaJogoId: null,
        criadoEm: proximoTimestamp(),
        encerradaEm: null,
      };
      partidasPenalti.push(partida);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-comando.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoFinal),
        referenciaId: partida.id,
        chaveIdempotencia: `penalti-mico:aposta:${partida.id}`,
        descricao: `Débito de aposta no Pênalti do Mico (${comando.dificuldade})`,
        metadados: { partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });

      return {
        partida: mapearPartidaPenaltiMemoria(partida),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async chutar(comando) {
      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const partida = buscarPartidaPenaltiMemoria(comando.usuarioId, comando.partidaId);
      validarAlvoPenalti(comando.alvo);

      const chuteIndice = partida.chutes.length;
      if (chuteIndice >= TOTAL_CHUTES_PENALTI) {
        throw new ErroAplicacao(
          'Todas as cobranças desta disputa já foram concluídas.',
          409,
          'PARTIDA_JA_ENCERRADA',
        );
      }

      const defesasCobranca = partida.defesas[chuteIndice] ?? [];
      if (defesasCobranca.includes(comando.alvo)) {
        const rodada: RodadaPenaltiRegistro = {
          id: randomUUID(),
          usuarioId: usuario.id,
          tipoJogo: 'PENALTI_MICO',
          valorApostado: deCentavos(partida.valorApostadoCentavos),
          multiplicadorAplicado: 0,
          valorPremio: 0,
          lucroLiquido: deCentavos(-partida.valorApostadoCentavos),
          rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
          margemCasaPercentual: partida.margemCasaPercentual,
          entradaAposta: {
            valorApostado: deCentavos(partida.valorApostadoCentavos),
            dificuldade: partida.dificuldade,
          },
          resultadoSorteio: {
            ganhou: false,
            status: 'DERROTA_DEFESA',
            dificuldade: partida.dificuldade,
            golsMarcados: partida.chutes.length,
            chutes: [...partida.chutes],
            defesas: partida.defesas.map((d) => [...d]),
            alvoDefendido: comando.alvo,
            hashPartida: partida.hashPartida,
            sementeVerificacao: partida.sementeVerificacao,
          },
          chaveIdempotencia: `penalti-mico:rodada:${partida.id}`,
          criadoEm: proximoTimestamp(),
        };
        rodadas.push(rodada);

        partida.status = 'DERROTA_DEFESA';
        partida.alvoDefendido = comando.alvo;
        partida.multiplicadorAtual = 0;
        partida.valorPremioCentavos = 0;
        partida.rodadaJogoId = rodada.id;
        partida.encerradaEm = proximoTimestamp();

        return {
          partida: mapearPartidaPenaltiMemoria(partida),
          rodada,
          saldo: {
            saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
        };
      }

      partida.chutes.push(comando.alvo);
      const novoMult = calcularMultiplicadorPenalti(
        partida.dificuldade,
        partida.chutes.length,
        partida.rtpTeoricoPercentual,
      );
      partida.multiplicadorAtual = novoMult;

      if (partida.chutes.length >= TOTAL_CHUTES_PENALTI) {
        return finalizarPenaltiComPremioMemoria(
          partida,
          usuario,
          'VITORIA_COMPLETA',
          novoMult,
        );
      }

      return {
        partida: mapearPartidaPenaltiMemoria(partida),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },

    async realizarCashout(comando) {
      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const partida = buscarPartidaPenaltiMemoria(comando.usuarioId, comando.partidaId);
      if (partida.chutes.length < 1) {
        throw new ErroAplicacao(
          'Marque ao menos 1 gol antes de sacar.',
          409,
          'CASHOUT_INDISPONIVEL',
        );
      }

      const multFinal = calcularMultiplicadorPenalti(
        partida.dificuldade,
        partida.chutes.length,
        partida.rtpTeoricoPercentual,
      );

      return finalizarPenaltiComPremioMemoria(partida, usuario, 'CASHOUT', multFinal);
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaPenaltiRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'PENALTI_MICO',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  function mapearPartidaHiLoMemoria(p: (typeof partidasHiLo)[number]) {
    return construirPartidaHiLoPublica({
      id: p.id,
      usuarioId: p.usuarioId,
      status: p.status,
      valorApostadoCentavos: p.valorApostadoCentavos,
      cartas: p.cartas,
      jogadas: p.jogadas,
      indiceCartaAtual: p.indiceCartaAtual,
      acertos: p.acertos,
      pulosUsados: p.pulosUsados,
      probabilidadeAcumulada: p.probabilidadeAcumulada,
      sementeVerificacao: p.sementeVerificacao,
      hashPartida: p.hashPartida,
      rtpTeoricoPercentual: p.rtpTeoricoPercentual,
      margemCasaPercentual: p.margemCasaPercentual,
      multiplicadorAtual: p.multiplicadorAtual,
      valorPremioCentavos: p.valorPremioCentavos,
      chaveIdempotencia: p.chaveIdempotencia,
      criadoEm: p.criadoEm,
      encerradaEm: p.encerradaEm,
    });
  }

  function buscarPartidaHiLoMemoria(usuarioId: string, partidaId?: string) {
    const partida = partidaId
      ? partidasHiLo.find((p) => p.id === partidaId)
      : [...partidasHiLo]
          .reverse()
          .find((p) => p.usuarioId === usuarioId && p.status === 'EM_ANDAMENTO');

    if (!partida) {
      throw new ErroAplicacao(
        'Nenhuma partida de Hi-Lo do Mico em andamento encontrada.',
        404,
        'PARTIDA_NAO_ENCONTRADA',
      );
    }
    if (partida.usuarioId !== usuarioId) {
      throw new ErroAplicacao(
        'Você não tem permissão para acessar esta partida.',
        403,
        'ACESSO_NEGADO',
      );
    }
    if (partida.status !== 'EM_ANDAMENTO') {
      throw new ErroAplicacao(
        'Esta partida de Hi-Lo do Mico já foi encerrada.',
        409,
        'PARTIDA_JA_ENCERRADA',
      );
    }
    return partida;
  }

  function finalizarHiLoComPremioMemoria(
    partida: (typeof partidasHiLo)[number],
    usuario: UsuarioRegistro,
    statusFinal: 'CASHOUT' | 'VITORIA_COMPLETA',
    multiplicadorFinal: number,
  ): ResultadoAcaoHiLo {
    const valorPremioCentavos = calcularValorPremioHiLoCentavos(
      partida.valorApostadoCentavos,
      multiplicadorFinal,
    );
    const saldoAnterior = usuario.saldoDisponivelCentavos;
    const saldoFinal = saldoAnterior + valorPremioCentavos;
    usuario.saldoDisponivelCentavos = saldoFinal;

    const rodada: RodadaHiLoRegistro = {
      id: randomUUID(),
      usuarioId: usuario.id,
      tipoJogo: 'HILO_MICO',
      valorApostado: deCentavos(partida.valorApostadoCentavos),
      multiplicadorAplicado: multiplicadorFinal,
      valorPremio: deCentavos(valorPremioCentavos),
      lucroLiquido: deCentavos(valorPremioCentavos - partida.valorApostadoCentavos),
      rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
      margemCasaPercentual: partida.margemCasaPercentual,
      entradaAposta: {
        valorApostado: deCentavos(partida.valorApostadoCentavos),
      },
      resultadoSorteio: {
        ganhou: true,
        status: statusFinal,
        acertos: partida.acertos,
        pulosUsados: partida.pulosUsados,
        jogadas: [...partida.jogadas],
        cartas: [...partida.cartas],
        hashPartida: partida.hashPartida,
        sementeVerificacao: partida.sementeVerificacao,
      },
      chaveIdempotencia: `hilo-mico:rodada:${partida.id}`,
      criadoEm: proximoTimestamp(),
    };
    rodadas.push(rodada);

    partida.status = statusFinal;
    partida.multiplicadorAtual = multiplicadorFinal;
    partida.valorPremioCentavos = valorPremioCentavos;
    partida.rodadaJogoId = rodada.id;
    partida.encerradaEm = proximoTimestamp();

    if (valorPremioCentavos > 0) {
      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'PREMIO_CREDITADO',
        valor: deCentavos(valorPremioCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(saldoFinal),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:premio:${rodada.id}`,
        descricao: `Prêmio Hi-Lo do Mico (${multiplicadorFinal}x)`,
        metadados: { rodadaId: rodada.id, partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });
    }

    return {
      partida: mapearPartidaHiLoMemoria(partida),
      rodada,
      saldo: {
        saldoDisponivel: deCentavos(saldoFinal),
        saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
        moeda: 'BRL',
      },
    };
  }

  const repositorioHiLo: RepositorioHiLo = {
    async obterPartidaAtiva(usuarioId) {
      const ativa = [...partidasHiLo]
        .reverse()
        .find((p) => p.usuarioId === usuarioId && p.status === 'EM_ANDAMENTO');
      return ativa ? mapearPartidaHiLoMemoria(ativa) : null;
    },

    async iniciarPartida(comando) {
      const existente = partidasHiLo.find(
        (p) => p.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        const rodadaExistente = existente.rodadaJogoId
          ? ((rodadas.find((r) => r.id === existente.rodadaJogoId) as RodadaHiLoRegistro | undefined) ?? null)
          : null;
        return {
          partida: mapearPartidaHiLoMemoria(existente),
          rodada: rodadaExistente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      const ativa = partidasHiLo.find(
        (p) => p.usuarioId === comando.usuarioId && p.status === 'EM_ANDAMENTO',
      );
      if (ativa) {
        throw new ErroAplicacao(
          'Você já possui uma partida de Hi-Lo do Mico em andamento. Conclua ou saque antes de iniciar outra.',
          409,
          'PARTIDA_EM_ANDAMENTO',
        );
      }
      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para iniciar o Hi-Lo do Mico.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const gerada = comando.gerarPartida();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoFinal = saldoInicial - comando.valorApostadoCentavos;
      usuario.saldoDisponivelCentavos = saldoFinal;

      const partida: (typeof partidasHiLo)[number] = {
        id: randomUUID(),
        usuarioId: usuario.id,
        status: 'EM_ANDAMENTO',
        valorApostadoCentavos: comando.valorApostadoCentavos,
        cartas: gerada.cartas,
        jogadas: [],
        indiceCartaAtual: 0,
        acertos: 0,
        pulosUsados: 0,
        probabilidadeAcumulada: 1,
        sementeVerificacao: gerada.sementeVerificacao,
        hashPartida: gerada.hashPartida,
        rtpTeoricoPercentual: gerada.rtpTeoricoPercentual,
        margemCasaPercentual: gerada.margemCasaPercentual,
        multiplicadorAtual: 1,
        valorPremioCentavos: 0,
        chaveIdempotencia: comando.chaveIdempotencia,
        rodadaJogoId: null,
        criadoEm: proximoTimestamp(),
        encerradaEm: null,
      };
      partidasHiLo.push(partida);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-comando.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoFinal),
        referenciaId: partida.id,
        chaveIdempotencia: `hilo-mico:aposta:${partida.id}`,
        descricao: 'Débito de aposta no Hi-Lo do Mico',
        metadados: { partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });

      return {
        partida: mapearPartidaHiLoMemoria(partida),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(saldoFinal),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async palpitar(comando) {
      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      validarPalpiteHiLo(comando.palpite);
      const partida = buscarPartidaHiLoMemoria(comando.usuarioId, comando.partidaId);

      if (
        partida.acertos >= MAX_ACERTOS_HILO ||
        partida.indiceCartaAtual + 1 >= partida.cartas.length
      ) {
        throw new ErroAplicacao(
          'Todas as jogadas desta partida já foram concluídas.',
          409,
          'PARTIDA_JA_ENCERRADA',
        );
      }

      const codigoAtual = partida.cartas[partida.indiceCartaAtual]!;
      const codigoProximo = partida.cartas[partida.indiceCartaAtual + 1]!;
      const cartaAtual = decodificarCartaHiLo(codigoAtual);
      const cartaNova = decodificarCartaHiLo(codigoProximo);
      const avaliacao = avaliarPalpiteHiLo(
        cartaAtual.valor,
        cartaNova.valor,
        comando.palpite,
      );

      if (!avaliacao.acertou) {
        partida.indiceCartaAtual += 1;
        partida.jogadas.push({
          indicePasso: partida.jogadas.length + 1,
          tipo: comando.palpite,
          cartaAnterior: codigoAtual,
          cartaNova: codigoProximo,
          acertou: false,
          probabilidadePasso: avaliacao.probabilidadePasso,
          multiplicadorApos: 0,
        });

        const rodada: RodadaHiLoRegistro = {
          id: randomUUID(),
          usuarioId: usuario.id,
          tipoJogo: 'HILO_MICO',
          valorApostado: deCentavos(partida.valorApostadoCentavos),
          multiplicadorAplicado: 0,
          valorPremio: 0,
          lucroLiquido: deCentavos(-partida.valorApostadoCentavos),
          rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
          margemCasaPercentual: partida.margemCasaPercentual,
          entradaAposta: {
            valorApostado: deCentavos(partida.valorApostadoCentavos),
          },
          resultadoSorteio: {
            ganhou: false,
            status: 'DERROTA_PALPITE',
            acertos: partida.acertos,
            pulosUsados: partida.pulosUsados,
            jogadas: [...partida.jogadas],
            cartas: [...partida.cartas],
            hashPartida: partida.hashPartida,
            sementeVerificacao: partida.sementeVerificacao,
          },
          chaveIdempotencia: `hilo-mico:rodada:${partida.id}`,
          criadoEm: proximoTimestamp(),
        };
        rodadas.push(rodada);

        partida.status = 'DERROTA_PALPITE';
        partida.multiplicadorAtual = 0;
        partida.valorPremioCentavos = 0;
        partida.rodadaJogoId = rodada.id;
        partida.encerradaEm = proximoTimestamp();

        return {
          partida: mapearPartidaHiLoMemoria(partida),
          rodada,
          saldo: {
            saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
        };
      }

      partida.indiceCartaAtual += 1;
      partida.acertos += 1;
      partida.probabilidadeAcumulada = Number(
        (partida.probabilidadeAcumulada * avaliacao.probabilidadePasso).toFixed(
          10,
        ),
      );
      const novoMult = calcularMultiplicadorHiLo(
        partida.probabilidadeAcumulada,
        partida.acertos,
        partida.rtpTeoricoPercentual,
      );
      partida.multiplicadorAtual = novoMult;
      partida.valorPremioCentavos = calcularValorPremioHiLoCentavos(
        partida.valorApostadoCentavos,
        novoMult,
      );
      partida.jogadas.push({
        indicePasso: partida.jogadas.length + 1,
        tipo: comando.palpite,
        cartaAnterior: codigoAtual,
        cartaNova: codigoProximo,
        acertou: true,
        probabilidadePasso: avaliacao.probabilidadePasso,
        multiplicadorApos: novoMult,
      });

      if (
        partida.acertos >= MAX_ACERTOS_HILO ||
        novoMult >= MULTIPLICADOR_MAXIMO_HILO
      ) {
        return finalizarHiLoComPremioMemoria(
          partida,
          usuario,
          'VITORIA_COMPLETA',
          novoMult,
        );
      }

      return {
        partida: mapearPartidaHiLoMemoria(partida),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },

    async pular(comando) {
      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const partida = buscarPartidaHiLoMemoria(comando.usuarioId, comando.partidaId);
      if (partida.pulosUsados >= MAX_PULOS_HILO) {
        throw new ErroAplicacao(
          `Você já atingiu o limite de ${MAX_PULOS_HILO} pulos nesta partida.`,
          400,
          'LIMITE_PULOS_ATINGIDO',
        );
      }
      if (partida.indiceCartaAtual + 1 >= partida.cartas.length) {
        throw new ErroAplicacao(
          'Não há mais cartas disponíveis nesta sequência.',
          409,
          'PARTIDA_JA_ENCERRADA',
        );
      }

      const codigoAtual = partida.cartas[partida.indiceCartaAtual]!;
      const codigoProximo = partida.cartas[partida.indiceCartaAtual + 1]!;
      partida.indiceCartaAtual += 1;
      partida.pulosUsados += 1;
      partida.jogadas.push({
        indicePasso: partida.jogadas.length + 1,
        tipo: 'PULAR',
        cartaAnterior: codigoAtual,
        cartaNova: codigoProximo,
        acertou: true,
        probabilidadePasso: 1,
        multiplicadorApos: partida.multiplicadorAtual,
      });

      return {
        partida: mapearPartidaHiLoMemoria(partida),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
      };
    },

    async realizarCashout(comando) {
      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const partida = buscarPartidaHiLoMemoria(comando.usuarioId, comando.partidaId);
      if (partida.acertos < 1) {
        throw new ErroAplicacao(
          'Faça ao menos 1 acerto antes de sacar.',
          400,
          'SEM_ACERTOS_PARA_SAQUE',
        );
      }

      const multFinal = calcularMultiplicadorHiLo(
        partida.probabilidadeAcumulada,
        partida.acertos,
        partida.rtpTeoricoPercentual,
      );

      return finalizarHiLoComPremioMemoria(partida, usuario, 'CASHOUT', multFinal);
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaHiLoRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'HILO_MICO',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  const repositorioMicoOlimpo: RepositorioMicoOlimpo = {
    async obterBonusAtivo(usuarioId) {
      const ativa = [...sessoesBonusMicoOlimpo]
        .reverse()
        .find((s) => s.usuarioId === usuarioId && s.status === 'ATIVO');
      return ativa
        ? {
            ...ativa,
            girosBonus: [...ativa.girosBonus],
          }
        : null;
    },

    async executarGiroBase(comando) {
      return executarComTravaOlimpo(comando.usuarioId, () => {
        const existente = rodadas.find(
          (r): r is RodadaMicoOlimpoRegistro =>
            r.chaveIdempotencia === comando.chaveIdempotencia,
        );
        if (existente) {
          if (
            existente.usuarioId !== comando.usuarioId ||
            existente.tipoJogo !== 'MICO_OLIMPO'
          ) {
            throw new ErroAplicacao(
              'Chave de idempotência já utilizada por outra operação.',
              409,
              'CONFLITO_IDEMPOTENCIA',
            );
          }
          const usuarioAtual = usuarios.get(comando.usuarioId)!;
          const sessaoVinculada =
            sessoesBonusMicoOlimpo.find((s) => s.rodadaOrigemId === existente.id) ??
            sessoesBonusMicoOlimpo.find(
              (s) => s.usuarioId === comando.usuarioId && s.status === 'ATIVO',
            ) ??
            null;
          return {
            rodada: existente,
            sessaoBonus: sessaoVinculada,
            saldo: {
              saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
              saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
              moeda: 'BRL',
            },
            idempotente: true,
          };
        }

        const usuario = usuarios.get(comando.usuarioId);
        if (!usuario) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }
        if (!usuario.ativo) {
          throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
        }

        const bonusAtivo = sessoesBonusMicoOlimpo.find(
          (s) => s.usuarioId === comando.usuarioId && s.status === 'ATIVO',
        );
        if (bonusAtivo) {
          throw new ErroAplicacao(
            'Você possui Rodadas Grátis ativas no Mico Olimpo. Conclua o bônus antes de realizar novos giros pagos.',
            409,
            'BONUS_ATIVO_EM_ANDAMENTO',
          );
        }

        if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
          throw new ErroAplicacao(
            'Saldo disponível insuficiente para girar no Mico Olimpo.',
            422,
            'SALDO_INSUFICIENTE',
          );
        }

        const resultado = comando.avaliarGiro();
        const saldoInicial = usuario.saldoDisponivelCentavos;
        const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
        const saldoFinal = saldoAposDebito + resultado.ganhoTotalCentavos;
        usuario.saldoDisponivelCentavos = saldoFinal;

        const rodadaId = randomUUID();
        const agora = proximoTimestamp();
        const rodada: RodadaMicoOlimpoRegistro = {
          id: rodadaId,
          usuarioId: usuario.id,
          tipoJogo: 'MICO_OLIMPO',
          modo: 'BASE',
          valorApostado: deCentavos(comando.valorApostadoCentavos),
          valorApostaBase: deCentavos(comando.valorApostadoCentavos),
          multiplicadorAplicado: resultado.multiplicadorEfetivo,
          valorPremio: deCentavos(resultado.ganhoTotalCentavos),
          lucroLiquido: deCentavos(
            resultado.ganhoTotalCentavos - comando.valorApostadoCentavos,
          ),
          rtpTeoricoPercentual: resultado.rtpTeoricoPercentual,
          margemCasaPercentual: resultado.margemCasaPercentual,
          resultado,
          chaveIdempotencia: comando.chaveIdempotencia,
          criadoEm: agora,
        };
        rodadas.push(rodada);

        lancamentos.push({
          id: randomUUID(),
          usuarioId: usuario.id,
          tipo: 'APOSTA_DEBITADA',
          valor: deCentavos(-comando.valorApostadoCentavos),
          saldoAnterior: deCentavos(saldoInicial),
          saldoPosterior: deCentavos(saldoAposDebito),
          referenciaId: rodadaId,
          chaveIdempotencia: `mico-olimpo:aposta:${rodadaId}`,
          descricao: 'Débito de giro no Mico Olimpo',
          metadados: { rodadaId, tipoJogo: 'MICO_OLIMPO', modo: 'BASE' },
          criadoEm: agora,
        });

        if (resultado.ganhoTotalCentavos > 0) {
          lancamentos.push({
            id: randomUUID(),
            usuarioId: usuario.id,
            tipo: 'PREMIO_CREDITADO',
            valor: deCentavos(resultado.ganhoTotalCentavos),
            saldoAnterior: deCentavos(saldoAposDebito),
            saldoPosterior: deCentavos(saldoFinal),
            referenciaId: rodadaId,
            chaveIdempotencia: `rodada:premio:${rodadaId}`,
            descricao: `Prêmio Mico Olimpo (${resultado.multiplicadorEfetivo.toFixed(2)}x)`,
            metadados: { rodadaId, tipoJogo: 'MICO_OLIMPO', modo: 'BASE' },
            criadoEm: agora,
          });
        }

        let sessaoBonus: SessaoBonusMicoOlimpoPublica | null = null;
        if (resultado.ativouRodadasGratis) {
          sessaoBonus = {
            id: randomUUID(),
            usuarioId: usuario.id,
            status: 'ATIVO',
            valorApostaBase: deCentavos(comando.valorApostadoCentavos),
            rodadasTotais: resultado.rodadasGratisConcedidas,
            rodadasRestantes: resultado.rodadasGratisConcedidas,
            rodadasExecutadas: 0,
            multiplicadorAcumulado: 0,
            ganhoTotalAcumulado: deCentavos(resultado.ganhoTotalCentavos),
            rtpTeoricoPercentual: resultado.rtpTeoricoPercentual,
            margemCasaPercentual: resultado.margemCasaPercentual,
            rodadaOrigemId: rodadaId,
            girosBonus: [],
            criadoEm: agora,
            encerradaEm: null,
          };
          sessoesBonusMicoOlimpo.push(sessaoBonus);
        }

        return {
          rodada,
          sessaoBonus: sessaoBonus
            ? { ...sessaoBonus, girosBonus: [...sessaoBonus.girosBonus] }
            : null,
          saldo: {
            saldoDisponivel: deCentavos(saldoFinal),
            saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: false,
        };
      });
    },

    async executarGiroBonus(comando) {
      return executarComTravaOlimpo(comando.usuarioId, () => {
        const existente = rodadas.find(
          (r): r is RodadaMicoOlimpoRegistro =>
            r.chaveIdempotencia === comando.chaveIdempotencia,
        );
        if (existente) {
          if (
            existente.usuarioId !== comando.usuarioId ||
            existente.tipoJogo !== 'MICO_OLIMPO'
          ) {
            throw new ErroAplicacao(
              'Chave de idempotência já utilizada por outra operação.',
              409,
              'CONFLITO_IDEMPOTENCIA',
            );
          }
          const usuarioAtual = usuarios.get(comando.usuarioId)!;
          const sessaoExistente =
            sessoesBonusMicoOlimpo.find(
              (s) => s.usuarioId === comando.usuarioId,
            ) ?? null;
          return {
            rodada: existente,
            sessaoBonus: sessaoExistente
              ? {
                  ...sessaoExistente,
                  girosBonus: [...sessaoExistente.girosBonus],
                }
              : null,
            saldo: {
              saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
              saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
              moeda: 'BRL',
            },
            idempotente: true,
          };
        }

        const usuario = usuarios.get(comando.usuarioId);
        if (!usuario) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }
        if (!usuario.ativo) {
          throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
        }

        const sessao = comando.sessaoBonusId
          ? sessoesBonusMicoOlimpo.find((s) => s.id === comando.sessaoBonusId)
          : [...sessoesBonusMicoOlimpo]
              .reverse()
              .find((s) => s.usuarioId === comando.usuarioId && s.status === 'ATIVO');

        if (!sessao) {
          throw new ErroAplicacao(
            'Nenhuma sessão ativa de Rodadas Grátis do Mico Olimpo encontrada.',
            404,
            'BONUS_NAO_ENCONTRADO',
          );
        }
        if (sessao.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Você não tem permissão para acessar esta sessão bônus.',
            403,
            'ACESSO_NEGADO',
          );
        }
        if (sessao.status !== 'ATIVO' || sessao.rodadasRestantes <= 0) {
          throw new ErroAplicacao(
            'Esta sessão de Rodadas Grátis já foi encerrada.',
            409,
            'BONUS_JA_ENCERRADO',
          );
        }

        const valorApostaBaseCentavos = Math.round(sessao.valorApostaBase * 100);
        const resultado = comando.avaliarGiro({
          valorApostaBaseCentavos,
          multiplicadorBonusAtual: sessao.multiplicadorAcumulado,
          rtpTeoricoPercentual: sessao.rtpTeoricoPercentual,
        });

        const saldoAnterior = usuario.saldoDisponivelCentavos;
        const saldoFinal = saldoAnterior + resultado.ganhoTotalCentavos;
        usuario.saldoDisponivelCentavos = saldoFinal;

        const rodadaId = randomUUID();
        const numeroGiroBonus = sessao.rodadasExecutadas + 1;
        const agora = proximoTimestamp();

        const rodada: RodadaMicoOlimpoRegistro = {
          id: rodadaId,
          usuarioId: usuario.id,
          tipoJogo: 'MICO_OLIMPO',
          modo: 'BONUS',
          valorApostado: 0,
          valorApostaBase: sessao.valorApostaBase,
          multiplicadorAplicado: resultado.multiplicadorEfetivo,
          valorPremio: deCentavos(resultado.ganhoTotalCentavos),
          lucroLiquido: deCentavos(resultado.ganhoTotalCentavos),
          rtpTeoricoPercentual: resultado.rtpTeoricoPercentual,
          margemCasaPercentual: resultado.margemCasaPercentual,
          resultado,
          chaveIdempotencia: comando.chaveIdempotencia,
          criadoEm: agora,
        };
        rodadas.push(rodada);

        if (resultado.ganhoTotalCentavos > 0) {
          lancamentos.push({
            id: randomUUID(),
            usuarioId: usuario.id,
            tipo: 'PREMIO_CREDITADO',
            valor: deCentavos(resultado.ganhoTotalCentavos),
            saldoAnterior: deCentavos(saldoAnterior),
            saldoPosterior: deCentavos(saldoFinal),
            referenciaId: rodadaId,
            chaveIdempotencia: `rodada:premio:${rodadaId}`,
            descricao: `Prêmio Bônus Mico Olimpo (#${numeroGiroBonus} — ${resultado.multiplicadorEfetivo.toFixed(2)}x)`,
            metadados: {
              rodadaId,
              sessaoBonusId: sessao.id,
              numeroGiroBonus,
              tipoJogo: 'MICO_OLIMPO',
              modo: 'BONUS',
            },
            criadoEm: agora,
          });
        }

        const retrigger = resultado.ativouRodadasGratis
          ? resultado.rodadasGratisConcedidas
          : 0;
        sessao.rodadasTotais += retrigger;
        sessao.rodadasRestantes = Math.max(
          0,
          sessao.rodadasRestantes - 1 + retrigger,
        );
        sessao.rodadasExecutadas = numeroGiroBonus;
        sessao.multiplicadorAcumulado = resultado.multiplicadorBonusAtual;
        sessao.ganhoTotalAcumulado = deCentavos(
          Math.round(sessao.ganhoTotalAcumulado * 100) +
            resultado.ganhoTotalCentavos,
        );
        const giroResumo: GiroBonusResumo = {
          numeroGiro: numeroGiroBonus,
          totalCascatas: resultado.totalCascatas,
          ganhoCascatasCentavos: resultado.ganhoCascatasCentavos,
          somaOrbesGiro: resultado.somaOrbesGiro,
          multiplicadorAcumuladoApos: resultado.multiplicadorBonusAtual,
          ganhoTotalCentavos: resultado.ganhoTotalCentavos,
          retriggerRodadas: retrigger,
          criadoEm: agora,
        };
        sessao.girosBonus.push(giroResumo);

        if (sessao.rodadasRestantes <= 0) {
          sessao.status = 'CONCLUIDO';
          sessao.encerradaEm = agora;
        }

        return {
          rodada,
          sessaoBonus: {
            ...sessao,
            girosBonus: [...sessao.girosBonus],
          },
          saldo: {
            saldoDisponivel: deCentavos(saldoFinal),
            saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: false,
        };
      });
    },

    async listarHistoricoUsuario(usuarioId, paginacao, filtro) {
      const modoFiltro = filtro?.modo ?? 'TODOS';
      const filtradas = rodadas
        .filter(
          (r): r is RodadaMicoOlimpoRegistro =>
            r.usuarioId === usuarioId &&
            r.tipoJogo === 'MICO_OLIMPO' &&
            (modoFiltro === 'TODOS' || r.modo === modoFiltro),
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  function encerrarCrashMemoria(
    partida: (typeof partidasCrash)[number],
    usuario: UsuarioRegistro,
    statusFinal: 'CASHOUT' | 'CRASH',
    multiplicadorSaque: number | null,
    agoraMs: number,
  ): {
    partida: ReturnType<typeof construirPartidaCrashPublica>;
    rodada: RodadaCrashRegistro;
    saldo: { saldoDisponivel: number; saldoBloqueado: number; moeda: 'BRL' };
    encerrada: true;
  } {
    const multAplicado =
      statusFinal === 'CASHOUT' && multiplicadorSaque !== null
        ? multiplicadorSaque
        : 0;
    const valorPremioCentavos =
      statusFinal === 'CASHOUT' && multiplicadorSaque !== null
        ? calcularValorPremioCrashCentavos(
            partida.valorApostadoCentavos,
            multiplicadorSaque,
          )
        : 0;
    const saldoAnterior = usuario.saldoDisponivelCentavos;
    const saldoFinal = saldoAnterior + valorPremioCentavos;
    usuario.saldoDisponivelCentavos = saldoFinal;

    const rodada: RodadaCrashRegistro = {
      id: randomUUID(),
      usuarioId: usuario.id,
      tipoJogo: 'CRASH_FOGUETE',
      valorApostado: deCentavos(partida.valorApostadoCentavos),
      multiplicadorAplicado: multAplicado,
      valorPremio: deCentavos(valorPremioCentavos),
      lucroLiquido: deCentavos(valorPremioCentavos - partida.valorApostadoCentavos),
      rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
      margemCasaPercentual: partida.margemCasaPercentual,
      entradaAposta: {
        valorApostado: deCentavos(partida.valorApostadoCentavos),
        autoCashout: partida.autoCashout,
      },
      resultadoSorteio: {
        ganhou: statusFinal === 'CASHOUT',
        status: statusFinal,
        pontoCrash: partida.pontoCrash,
        multiplicadorSaque,
        autoCashout: partida.autoCashout,
        hashRodada: partida.hashRodada,
        sementeVerificacao: partida.sementeVerificacao,
      },
      chaveIdempotencia: `crash:rodada:${partida.id}`,
      criadoEm: new Date(agoraMs).toISOString(),
    };
    rodadas.push(rodada);

    partida.status = statusFinal;
    partida.multiplicadorSaque = multiplicadorSaque;
    partida.valorPremioCentavos = valorPremioCentavos;
    partida.rodadaJogoId = rodada.id;
    partida.encerradaEm = new Date(agoraMs).toISOString();

    if (valorPremioCentavos > 0) {
      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'PREMIO_CREDITADO',
        valor: deCentavos(valorPremioCentavos),
        saldoAnterior: deCentavos(saldoAnterior),
        saldoPosterior: deCentavos(saldoFinal),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:premio:${rodada.id}`,
        descricao: `Prêmio Crash Foguete (${multAplicado.toFixed(2)}x)`,
        metadados: { rodadaId: rodada.id, partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });
    }

    return {
      partida: construirPartidaCrashPublica(partida, agoraMs),
      rodada,
      saldo: {
        saldoDisponivel: deCentavos(saldoFinal),
        saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
        moeda: 'BRL',
      },
      encerrada: true,
    };
  }

  function tentarLiquidarCrashMemoria(
    partida: (typeof partidasCrash)[number],
    usuario: UsuarioRegistro,
    agoraMs: number,
  ) {
    const decorridoMs = agoraMs - new Date(partida.iniciadoEm).getTime();
    const multAtual = calcularMultiplicadorNoInstante(decorridoMs);

    if (
      partida.autoCashout !== null &&
      partida.pontoCrash >= partida.autoCashout &&
      multAtual >= partida.autoCashout
    ) {
      const momentoSaqueMs =
        new Date(partida.iniciadoEm).getTime() +
        calcularDuracaoParaMultiplicadorMs(partida.autoCashout);
      return encerrarCrashMemoria(
        partida,
        usuario,
        'CASHOUT',
        partida.autoCashout,
        Math.min(agoraMs, momentoSaqueMs),
      );
    }

    if (multAtual >= partida.pontoCrash) {
      return encerrarCrashMemoria(partida, usuario, 'CRASH', null, agoraMs);
    }

    return {
      partida: construirPartidaCrashPublica(partida, agoraMs),
      rodada: null as RodadaCrashRegistro | null,
      saldo: {
        saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
        saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
        moeda: 'BRL' as const,
      },
      encerrada: false,
      multAtual,
    };
  }

  const repositorioCrashFoguete: RepositorioCrashFoguete = {
    async obterEstadoAtivo(usuarioId) {
      const agoraMs = obterAgoraMsCrash();
      const servidorAgoraIso = new Date(agoraMs).toISOString();
      const usuario = usuarios.get(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }

      const ativa = [...partidasCrash]
        .reverse()
        .find((p) => p.usuarioId === usuarioId && p.status === 'EM_VOO');

      if (!ativa) {
        return {
          partida: null,
          rodada: null,
          saldo: {
            saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          servidorAgoraIso,
        };
      }

      const liq = tentarLiquidarCrashMemoria(ativa, usuario, agoraMs);
      return {
        partida: liq.partida,
        rodada: liq.rodada,
        saldo: liq.saldo,
        servidorAgoraIso,
      };
    },

    async iniciarPartida(comando): Promise<ResultadoAcaoCrash> {
      const agoraMs = obterAgoraMsCrash();
      const servidorAgoraIso = new Date(agoraMs).toISOString();

      const existente = partidasCrash.find(
        (p) => p.chaveIdempotencia === comando.chaveIdempotencia,
      );
      if (existente) {
        if (existente.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }
        const usuarioAtual = usuarios.get(comando.usuarioId)!;
        const rodadaExistente = existente.rodadaJogoId
          ? ((rodadas.find((r) => r.id === existente.rodadaJogoId) as RodadaCrashRegistro | undefined) ?? null)
          : null;
        return {
          partida: construirPartidaCrashPublica(existente, agoraMs),
          rodada: rodadaExistente,
          saldo: {
            saldoDisponivel: deCentavos(usuarioAtual.saldoDisponivelCentavos),
            saldoBloqueado: deCentavos(usuarioAtual.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          servidorAgoraIso,
          idempotente: true,
        };
      }

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const ativa = [...partidasCrash]
        .reverse()
        .find((p) => p.usuarioId === comando.usuarioId && p.status === 'EM_VOO');
      if (ativa) {
        const liq = tentarLiquidarCrashMemoria(ativa, usuario, agoraMs);
        if (!liq.encerrada) {
          throw new ErroAplicacao(
            'Você já possui um voo em andamento. Aguarde ou retire antes de lançar novamente.',
            409,
            'PARTIDA_EM_ANDAMENTO',
          );
        }
      }

      if (usuario.saldoDisponivelCentavos < comando.valorApostadoCentavos) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para lançar o foguete.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const voo = comando.gerarVoo();
      const saldoInicial = usuario.saldoDisponivelCentavos;
      const saldoAposDebito = saldoInicial - comando.valorApostadoCentavos;
      usuario.saldoDisponivelCentavos = saldoAposDebito;

      const crashInstantaneo = voo.pontoCrash <= 1;
      const partida: (typeof partidasCrash)[number] = {
        id: randomUUID(),
        usuarioId: usuario.id,
        status: crashInstantaneo ? 'CRASH' : 'EM_VOO',
        valorApostadoCentavos: comando.valorApostadoCentavos,
        autoCashout: comando.autoCashout,
        pontoCrash: voo.pontoCrash,
        multiplicadorSaque: null,
        valorPremioCentavos: 0,
        sementeVerificacao: voo.sementeVerificacao,
        hashRodada: voo.hashRodada,
        rtpTeoricoPercentual: voo.rtpTeoricoPercentual,
        margemCasaPercentual: voo.margemCasaPercentual,
        chaveIdempotencia: comando.chaveIdempotencia,
        rodadaJogoId: null,
        iniciadoEm: servidorAgoraIso,
        encerradaEm: crashInstantaneo ? servidorAgoraIso : null,
      };
      partidasCrash.push(partida);

      lancamentos.push({
        id: randomUUID(),
        usuarioId: usuario.id,
        tipo: 'APOSTA_DEBITADA',
        valor: deCentavos(-comando.valorApostadoCentavos),
        saldoAnterior: deCentavos(saldoInicial),
        saldoPosterior: deCentavos(saldoAposDebito),
        referenciaId: partida.id,
        chaveIdempotencia: `crash:aposta:${partida.id}`,
        descricao: 'Débito de aposta no Crash Foguete',
        metadados: { partidaId: partida.id },
        criadoEm: proximoTimestamp(),
      });

      if (crashInstantaneo) {
        const rodada: RodadaCrashRegistro = {
          id: randomUUID(),
          usuarioId: usuario.id,
          tipoJogo: 'CRASH_FOGUETE',
          valorApostado: deCentavos(comando.valorApostadoCentavos),
          multiplicadorAplicado: 0,
          valorPremio: 0,
          lucroLiquido: deCentavos(-comando.valorApostadoCentavos),
          rtpTeoricoPercentual: voo.rtpTeoricoPercentual,
          margemCasaPercentual: voo.margemCasaPercentual,
          entradaAposta: {
            valorApostado: deCentavos(comando.valorApostadoCentavos),
            autoCashout: comando.autoCashout,
          },
          resultadoSorteio: {
            ganhou: false,
            status: 'CRASH',
            pontoCrash: voo.pontoCrash,
            multiplicadorSaque: null,
            autoCashout: comando.autoCashout,
            hashRodada: voo.hashRodada,
            sementeVerificacao: voo.sementeVerificacao,
          },
          chaveIdempotencia: `crash:rodada:${partida.id}`,
          criadoEm: servidorAgoraIso,
        };
        rodadas.push(rodada);
        partida.rodadaJogoId = rodada.id;

        return {
          partida: construirPartidaCrashPublica(partida, agoraMs),
          rodada,
          saldo: {
            saldoDisponivel: deCentavos(saldoAposDebito),
            saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          servidorAgoraIso,
          idempotente: false,
        };
      }

      return {
        partida: construirPartidaCrashPublica(partida, agoraMs),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(saldoAposDebito),
          saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
          moeda: 'BRL',
        },
        servidorAgoraIso,
        idempotente: false,
      };
    },

    async realizarCashout(comando) {
      const agoraMs = obterAgoraMsCrash();
      const servidorAgoraIso = new Date(agoraMs).toISOString();

      const usuario = usuarios.get(comando.usuarioId);
      if (!usuario) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }

      const partida = comando.partidaId
        ? partidasCrash.find((p) => p.id === comando.partidaId)
        : [...partidasCrash]
            .reverse()
            .find((p) => p.usuarioId === comando.usuarioId && p.status === 'EM_VOO');

      if (!partida) {
        throw new ErroAplicacao(
          'Nenhuma partida do Crash Foguete em voo encontrada.',
          404,
          'PARTIDA_NAO_ENCONTRADA',
        );
      }
      if (partida.usuarioId !== comando.usuarioId) {
        throw new ErroAplicacao(
          'Você não tem permissão para acessar esta partida.',
          403,
          'ACESSO_NEGADO',
        );
      }
      if (partida.status !== 'EM_VOO') {
        throw new ErroAplicacao(
          'Esta partida do Crash Foguete já foi encerrada.',
          409,
          'PARTIDA_JA_ENCERRADA',
        );
      }

      const liq = tentarLiquidarCrashMemoria(partida, usuario, agoraMs);
      if (liq.encerrada) {
        return {
          partida: liq.partida,
          rodada: liq.rodada,
          saldo: liq.saldo,
          servidorAgoraIso,
        };
      }

      if (liq.multAtual < MULTIPLICADOR_MINIMO_SAQUE_CRASH) {
        throw new ErroAplicacao(
          `Aguarde o foguete atingir ${MULTIPLICADOR_MINIMO_SAQUE_CRASH.toFixed(2)}x para realizar o saque.`,
          422,
          'MULTIPLICADOR_MINIMO_NAO_ATINGIDO',
        );
      }

      const saque = encerrarCrashMemoria(
        partida,
        usuario,
        'CASHOUT',
        liq.multAtual,
        agoraMs,
      );

      return {
        partida: saque.partida,
        rodada: saque.rodada,
        saldo: saque.saldo,
        servidorAgoraIso,
      };
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const filtradas = rodadas
        .filter(
          (r): r is RodadaCrashRegistro =>
            r.usuarioId === usuarioId && r.tipoJogo === 'CRASH_FOGUETE',
        )
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const inicio = (paginacao.pagina - 1) * paginacao.limite;
      return {
        itens: filtradas.slice(inicio, inicio + paginacao.limite),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total: filtradas.length,
      };
    },
  };

  const abreviarNome = (nomeCompleto: string): string => {
    const partes = nomeCompleto.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'Jogador';
    if (partes.length === 1) return partes[0]!;
    return `${partes[0]} ${partes[partes.length - 1]![0]!.toUpperCase()}.`;
  };

  const repositorioIndicacao: RepositorioIndicacao = {
    async obterConfiguracao() {
      return { ...configIndicacao };
    },

    async atualizarConfiguracao(dados) {
      configIndicacao = {
        id: 'padrao',
        ativa: dados.ativa,
        valorBonusIndicador: deCentavos(dados.valorBonusIndicadorCentavos),
        valorBonusIndicado: deCentavos(dados.valorBonusIndicadoCentavos),
        depositoMinimo: deCentavos(dados.depositoMinimoCentavos),
        gatilho: dados.gatilho,
        atualizadoPorId: dados.atualizadoPorId,
        atualizadoEm: proximoTimestamp(),
      };
      return { ...configIndicacao };
    },

    async registrarIndicacao(dados) {
      const indicador = usuarios.get(dados.indicadorId);
      const indicado = usuarios.get(dados.indicadoId);
      if (!indicador || !indicado) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }

      const registro: IndicacaoRegistro = {
        id: randomUUID(),
        indicadorId: indicador.id,
        nomeIndicador: indicador.nomeCompleto,
        emailIndicador: indicador.email,
        indicadoId: indicado.id,
        nomeIndicado: indicado.nomeCompleto,
        emailIndicado: indicado.email,
        codigoUtilizado: dados.codigoUtilizado,
        status: 'PENDENTE',
        gatilhoAplicado: null,
        valorBonusIndicador: 0,
        valorBonusIndicado: 0,
        depositoQualificadorId: null,
        creditadoEm: null,
        criadoEm: proximoTimestamp(),
      };
      indicacoes.push(registro);
      return { ...registro };
    },

    async liquidarIndicacaoSeElegivel(dados) {
      if (!configIndicacao.ativa || configIndicacao.gatilho !== dados.gatilho) {
        return { liquidada: false, indicacao: null };
      }

      const depMinCent = Math.round(configIndicacao.depositoMinimo * 100);
      if (
        dados.gatilho === 'PRIMEIRO_DEPOSITO' &&
        (dados.valorDepositoCentavos ?? 0) < depMinCent
      ) {
        return { liquidada: false, indicacao: null };
      }

      const registro = indicacoes.find((i) => i.indicadoId === dados.indicadoId);
      if (
        !registro ||
        registro.status !== 'PENDENTE' ||
        registro.indicadorId === registro.indicadoId
      ) {
        return { liquidada: false, indicacao: null };
      }

      const bonusIndicadorCent = Math.round(configIndicacao.valorBonusIndicador * 100);
      const bonusIndicadoCent = Math.round(configIndicacao.valorBonusIndicado * 100);
      if (bonusIndicadorCent <= 0 && bonusIndicadoCent <= 0) {
        return { liquidada: false, indicacao: null };
      }

      const indicador = usuarios.get(registro.indicadorId);
      const indicado = usuarios.get(registro.indicadoId);

      let creditadoIndicadorCent = 0;
      let creditadoIndicadoCent = 0;

      if (bonusIndicadorCent > 0 && indicador?.ativo) {
        const ant = indicador.saldoDisponivelCentavos;
        const pos = ant + bonusIndicadorCent;
        indicador.saldoDisponivelCentavos = pos;
        lancamentos.push({
          id: randomUUID(),
          usuarioId: indicador.id,
          tipo: 'BONUS_CREDITO',
          valor: deCentavos(bonusIndicadorCent),
          saldoAnterior: deCentavos(ant),
          saldoPosterior: deCentavos(pos),
          referenciaId: registro.id,
          chaveIdempotencia: `indicacao:bonus-indicador:${registro.id}`,
          descricao: `Bônus por indicação (${abreviarNome(indicado?.nomeCompleto ?? registro.nomeIndicado)})`,
          metadados: {
            indicacaoId: registro.id,
            indicadoId: registro.indicadoId,
            papel: 'INDICADOR',
            gatilho: dados.gatilho,
          },
          criadoEm: proximoTimestamp(),
        });
        creditadoIndicadorCent = bonusIndicadorCent;
      }

      if (bonusIndicadoCent > 0 && indicado?.ativo) {
        const ant = indicado.saldoDisponivelCentavos;
        const pos = ant + bonusIndicadoCent;
        indicado.saldoDisponivelCentavos = pos;
        lancamentos.push({
          id: randomUUID(),
          usuarioId: indicado.id,
          tipo: 'BONUS_CREDITO',
          valor: deCentavos(bonusIndicadoCent),
          saldoAnterior: deCentavos(ant),
          saldoPosterior: deCentavos(pos),
          referenciaId: registro.id,
          chaveIdempotencia: `indicacao:bonus-indicado:${registro.id}`,
          descricao: 'Bônus de boas-vindas por indicação',
          metadados: {
            indicacaoId: registro.id,
            indicadorId: registro.indicadorId,
            papel: 'INDICADO',
            gatilho: dados.gatilho,
          },
          criadoEm: proximoTimestamp(),
        });
        creditadoIndicadoCent = bonusIndicadoCent;
      }

      registro.status = 'CREDITADO';
      registro.gatilhoAplicado = dados.gatilho;
      registro.valorBonusIndicador = deCentavos(creditadoIndicadorCent);
      registro.valorBonusIndicado = deCentavos(creditadoIndicadoCent);
      registro.depositoQualificadorId = dados.depositoQualificadorId ?? null;
      registro.creditadoEm = proximoTimestamp();

      return { liquidada: true, indicacao: { ...registro } };
    },

    async obterResumoUsuario(usuarioId) {
      const usuario = usuarios.get(usuarioId);
      const minhas = indicacoes
        .filter((i) => i.indicadorId === usuarioId)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const creditadas = minhas.filter((i) => i.status === 'CREDITADO');
      const pendentes = minhas.filter((i) => i.status === 'PENDENTE');
      const totalBonusCent = creditadas.reduce(
        (acc, i) => acc + Math.round(i.valorBonusIndicador * 100),
        0,
      );

      return {
        codigoIndicacao: usuario?.codigoIndicacao ?? '',
        configuracao: {
          ativa: configIndicacao.ativa,
          valorBonusIndicador: configIndicacao.valorBonusIndicador,
          valorBonusIndicado: configIndicacao.valorBonusIndicado,
          depositoMinimo: configIndicacao.depositoMinimo,
          gatilho: configIndicacao.gatilho,
        },
        totalIndicados: minhas.length,
        indicadosCreditados: creditadas.length,
        indicadosPendentes: pendentes.length,
        totalBonusRecebido: deCentavos(totalBonusCent),
        indicacoes: minhas.slice(0, 50).map((i) => ({
          id: i.id,
          nomeIndicado: abreviarNome(i.nomeIndicado),
          status: i.status,
          valorBonusRecebido: i.valorBonusIndicador,
          criadoEm: i.criadoEm,
          creditadoEm: i.creditadoEm,
        })),
      };
    },

    async listarTodasAdmin(filtro) {
      const filtradas = indicacoes
        .filter((i) => !filtro.status || i.status === filtro.status)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

      const creditadas = indicacoes.filter((i) => i.status === 'CREDITADO');
      const pendentes = indicacoes.filter((i) => i.status === 'PENDENTE');
      const pagoIndicadoresCent = creditadas.reduce(
        (acc, i) => acc + Math.round(i.valorBonusIndicador * 100),
        0,
      );
      const pagoIndicadosCent = creditadas.reduce(
        (acc, i) => acc + Math.round(i.valorBonusIndicado * 100),
        0,
      );

      const inicio = (filtro.pagina - 1) * filtro.limite;
      return {
        resumo: {
          totalIndicacoes: indicacoes.length,
          totalCreditadas: creditadas.length,
          totalPendentes: pendentes.length,
          totalPagoIndicadores: deCentavos(pagoIndicadoresCent),
          totalPagoIndicados: deCentavos(pagoIndicadosCent),
          totalPagoGeral: deCentavos(pagoIndicadoresCent + pagoIndicadosCent),
        },
        indicacoes: {
          itens: filtradas.slice(inicio, inicio + filtro.limite).map((i) => ({ ...i })),
          pagina: filtro.pagina,
          limite: filtro.limite,
          total: filtradas.length,
        },
      };
    },
  };

  const dentroPeriodo = (data: Date, inicio?: Date, fim?: Date): boolean => {
    const ms = data.getTime();
    if (inicio && ms < inicio.getTime()) return false;
    if (fim && ms > fim.getTime()) return false;
    return true;
  };

  const repositorioFinanceiro: RepositorioFinanceiro = {
    async obterResumoFinanceiro(filtro) {
      const depositosLista = Array.from(depositos.values());
      const saquesLista = Array.from(saques.values());

      let passivoDisp = 0;
      let passivoBloq = 0;
      for (const u of usuarios.values()) {
        passivoDisp += u.saldoDisponivelCentavos;
        passivoBloq += u.saldoBloqueadoCentavos;
      }

      let depositosHistCent = 0;
      for (const d of depositosLista) {
        if (d.status === 'CONFIRMADO') {
          depositosHistCent += Math.round(d.valor * 100);
        }
      }
      let saquesHistCent = 0;
      for (const s of saquesLista) {
        if (s.status === 'PAGO') {
          saquesHistCent += Math.round(s.valor * 100);
        }
      }
      let aportesHistCent = 0;
      let despesasHistCent = 0;
      let retiradasHistCent = 0;
      for (const cx of lancamentosCaixaEmpresa) {
        const cent = Math.round(cx.valor * 100);
        if (cx.tipo === 'ENTRADA') aportesHistCent += cent;
        else if (cx.tipo === 'SAIDA') despesasHistCent += cent;
        else if (cx.tipo === 'RETIRADA_LUCRO') retiradasHistCent += cent;
      }

      return consolidarResumoFinanceiro({
        periodo: {
          dataInicio: filtro.dataInicioIso ?? null,
          dataFim: filtro.dataFimIso ?? null,
        },
        depositosPeriodo: depositosLista
          .filter((d) => {
            if (d.status === 'CONFIRMADO') {
              const dt = new Date(d.confirmadoEm ?? d.criadoEm);
              return dentroPeriodo(dt, filtro.dataInicio, filtro.dataFim);
            }
            if (d.status === 'PENDENTE') {
              return dentroPeriodo(
                new Date(d.criadoEm),
                filtro.dataInicio,
                filtro.dataFim,
              );
            }
            return false;
          })
          .map((d) => ({
            id: d.id,
            valorCentavos: Math.round(d.valor * 100),
            status: d.status,
            provedor: d.provedor,
            dataEvento: new Date(d.confirmadoEm ?? d.criadoEm),
            usuarioNome: usuarios.get(d.usuarioId)?.nomeCompleto ?? null,
          })),
        saquesPeriodo: saquesLista
          .filter((s) => {
            if (s.status === 'PAGO') {
              return dentroPeriodo(
                new Date(s.pagoEm ?? s.criadoEm),
                filtro.dataInicio,
                filtro.dataFim,
              );
            }
            if (s.status === 'PENDENTE' || s.status === 'EM_ANALISE') {
              return dentroPeriodo(
                new Date(s.criadoEm),
                filtro.dataInicio,
                filtro.dataFim,
              );
            }
            return false;
          })
          .map((s) => ({
            id: s.id,
            valorCentavos: Math.round(s.valor * 100),
            status: s.status,
            dataEvento: new Date(s.pagoEm ?? s.criadoEm),
            nomeTitular: s.nomeTitular,
          })),
        rodadasPeriodo: rodadas
          .filter((r) =>
            dentroPeriodo(new Date(r.criadoEm), filtro.dataInicio, filtro.dataFim),
          )
          .map((r) => ({
            tipoJogo: r.tipoJogo,
            valorApostadoCentavos: Math.round(r.valorApostado * 100),
            valorPremioCentavos: Math.round(r.valorPremio * 100),
            criadoEm: new Date(r.criadoEm),
          })),
        ledgerIncentivosPeriodo: lancamentos
          .filter(
            (l) =>
              (l.tipo === 'BONUS_CREDITO' || l.tipo === 'AJUSTE_ADMINISTRATIVO') &&
              dentroPeriodo(new Date(l.criadoEm), filtro.dataInicio, filtro.dataFim),
          )
          .map((l) => ({
            tipo: l.tipo as 'BONUS_CREDITO' | 'AJUSTE_ADMINISTRATIVO',
            valorCentavos: Math.round(l.valor * 100),
            criadoEm: new Date(l.criadoEm),
          })),
        lancamentosEmpresaPeriodo: lancamentosCaixaEmpresa
          .filter((cx) =>
            dentroPeriodo(
              new Date(cx.dataReferencia),
              filtro.dataInicio,
              filtro.dataFim,
            ),
          )
          .map((cx) => ({ ...cx })),
        passivoCarteirasDisponivelCentavos: passivoDisp,
        passivoCarteirasBloqueadoCentavos: passivoBloq,
        caixaAcumuladoHistorico: {
          depositosConfirmadosCentavos: depositosHistCent,
          aportesManuaisCentavos: aportesHistCent,
          saquesPagosCentavos: saquesHistCent,
          despesasOperacionaisCentavos: despesasHistCent,
          retiradasLucroCentavos: retiradasHistCent,
        },
      });
    },

    async criarLancamentoCaixa(comando) {
      const admin = usuarios.get(comando.criadoPorId);
      const registro: LancamentoCaixaEmpresaRegistro = {
        id: randomUUID(),
        tipo: comando.tipo,
        categoria: comando.categoria,
        valor: deCentavos(comando.valorCentavos),
        descricao: comando.descricao,
        dataReferencia: comando.dataReferencia.toISOString(),
        observacao: comando.observacao ?? null,
        criadoPorId: comando.criadoPorId,
        criadoPorNome: admin?.nomeCompleto ?? null,
        criadoEm: proximoTimestamp(),
      };
      lancamentosCaixaEmpresa.push(registro);
      return { ...registro };
    },

    async excluirLancamentoCaixa(id) {
      const idx = lancamentosCaixaEmpresa.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      lancamentosCaixaEmpresa.splice(idx, 1);
      return true;
    },
  };

  return {
    usuarios,
    lancamentos,
    saques,
    rodadas,
    configuracoesJogos,
    depositos,
    repositorios: {
      usuario: repositorioUsuario,
      carteira: repositorioCarteira,
      saque: repositorioSaque,
      roleta: repositorioRoleta,
      dadoJusto: repositorioDadoJusto,
      cacaNiquel: repositorioCacaNiquel,
      tigreDaSorte: repositorioTigreDaSorte,
      campoMinado: repositorioCampoMinado,
      crashFoguete: repositorioCrashFoguete,
      plinko: repositorioPlinko,
      torre: repositorioTorre,
      roda: repositorioRoda,
      penalti: repositorioPenalti,
      keno: repositorioKeno,
      raspadinha: repositorioRaspadinha,
      hilo: repositorioHiLo,
      micoOlimpo: repositorioMicoOlimpo,
      auditoria: repositorioAuditoria,
      deposito: repositorioDeposito,
      financeiro: repositorioFinanceiro,
      indicacao: repositorioIndicacao,
    },
    inserirUsuario(dados) {
      const agora = new Date(proximoTimestamp());
      const usuario: UsuarioRegistro = {
        id: dados.id ?? randomUUID(),
        nomeCompleto: dados.nomeCompleto,
        email: dados.email.toLowerCase(),
        cpf: dados.cpf ?? null,
        dataNascimento: dados.dataNascimento ?? new Date('1995-05-10T00:00:00.000Z'),
        senhaHash: dados.senhaHash,
        papel: dados.papel ?? 'JOGADOR',
        ativo: dados.ativo ?? true,
        asaasClienteId: null,
        codigoIndicacao: dados.codigoIndicacao
          ? normalizarCodigoIndicacao(dados.codigoIndicacao)
          : gerarCodigoUnicoMemoria(),
        indicadoPorId: dados.indicadoPorId ?? null,
        saldoDisponivelCentavos: dados.saldoDisponivelCentavos ?? 0,
        saldoBloqueadoCentavos: dados.saldoBloqueadoCentavos ?? 0,
        preferenciasAudio: { ...PREFERENCIAS_AUDIO_PADRAO },
        criadoEm: agora,
        atualizadoEm: agora,
      };
      usuarios.set(usuario.id, usuario);
      return usuario;
    },
  };
}
