import { ErroAplicacao } from '../intermediarios/tratadorErros';
import type { RepositorioSessao } from '../modelos/sessaoModelo';
import {
  ConfiguracaoJogoRegistro,
  DetalhesDepositoAdmin,
  DetalhesLancamentoAdmin,
  DetalhesRodadaAdmin,
  DetalhesSaqueAdmin,
  DetalhesUsuarioAdmin,
  FiltroConfiguracoesJogo,
  FiltroLedgerAdmin,
  FiltroRodadasAdmin,
  FiltroUsuariosAdmin,
  RepositorioAuditoria,
  ResumoAuditoriaPlataforma,
  RodadaJogoAdminRegistro,
  TipoJogoSistema,
} from '../modelos/auditoriaModelo';
import {
  LancamentoLedgerRegistro,
  ResultadoPaginado,
} from '../modelos/carteiraModelo';
import { UsuarioPublico } from '../modelos/usuarioModelo';
import { calcularMargemTeoricaCasa } from '../utilitarios/calculos';
import { paraCentavos } from '../utilitarios/moeda';

export interface DependenciasAuditoriaServico {
  repositorioAuditoria: RepositorioAuditoria;
  repositorioSessao?: RepositorioSessao;
}

export interface EntradaCriarConfiguracaoJogo {
  tipoJogo: TipoJogoSistema;
  nomeExibicao: string;
  descricaoRegras: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  apostaMinima: number;
  apostaMaxima: number;
  parametros: Record<string, unknown>;
  ativa: boolean;
}

export interface AuditoriaServico {
  obterResumoPlataforma(): Promise<ResumoAuditoriaPlataforma>;
  listarLedgerGlobal(
    filtro: FiltroLedgerAdmin,
  ): Promise<ResultadoPaginado<LancamentoLedgerRegistro>>;
  listarUsuarios(
    filtro: FiltroUsuariosAdmin,
  ): Promise<ResultadoPaginado<UsuarioPublico>>;
  obterDetalhesUsuario(usuarioId: string): Promise<DetalhesUsuarioAdmin>;
  obterDetalhesRodada(rodadaId: string): Promise<DetalhesRodadaAdmin>;
  obterDetalhesLancamento(
    lancamentoId: string,
  ): Promise<DetalhesLancamentoAdmin>;
  obterDetalhesSaque(saqueId: string): Promise<DetalhesSaqueAdmin>;
  obterDetalhesDeposito(depositoId: string): Promise<DetalhesDepositoAdmin>;
  alterarStatusUsuario(
    adminId: string,
    usuarioId: string,
    ativo: boolean,
  ): Promise<UsuarioPublico>;
  listarRodadasGlobal(
    filtro: FiltroRodadasAdmin,
  ): Promise<ResultadoPaginado<RodadaJogoAdminRegistro>>;
  listarConfiguracoesJogos(
    filtro: FiltroConfiguracoesJogo,
  ): Promise<ConfiguracaoJogoRegistro[]>;
  criarNovaVersaoConfiguracao(
    adminId: string,
    entrada: EntradaCriarConfiguracaoJogo,
  ): Promise<ConfiguracaoJogoRegistro>;
  ativarVersaoConfiguracao(
    configuracaoId: string,
  ): Promise<ConfiguracaoJogoRegistro>;
}

/**
 * Cria o serviço administrativo de auditoria financeira, usuários, rodadas e versionamento matemático.
 */
export function criarAuditoriaServico(
  dependencias: DependenciasAuditoriaServico,
): AuditoriaServico {
  const { repositorioAuditoria, repositorioSessao } = dependencias;

  return {
    obterResumoPlataforma() {
      return repositorioAuditoria.obterResumoPlataforma();
    },

    listarLedgerGlobal(filtro) {
      return repositorioAuditoria.listarLedgerGlobal(filtro);
    },

    listarUsuarios(filtro) {
      return repositorioAuditoria.listarUsuarios(filtro);
    },

    async obterDetalhesUsuario(usuarioId) {
      const detalhes = await repositorioAuditoria.obterDetalhesUsuario(usuarioId);
      if (!detalhes) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }
      return detalhes;
    },

    async obterDetalhesRodada(rodadaId) {
      const detalhes = await repositorioAuditoria.obterDetalhesRodada?.(rodadaId);
      if (!detalhes) {
        throw new ErroAplicacao(
          'Rodada não encontrada.',
          404,
          'RODADA_NAO_ENCONTRADA',
        );
      }
      return detalhes;
    },

    async obterDetalhesLancamento(lancamentoId) {
      const detalhes =
        await repositorioAuditoria.obterDetalhesLancamento?.(lancamentoId);
      if (!detalhes) {
        throw new ErroAplicacao(
          'Lançamento não encontrado.',
          404,
          'LANCAMENTO_NAO_ENCONTRADO',
        );
      }
      return detalhes;
    },

    async obterDetalhesSaque(saqueId) {
      const detalhes = await repositorioAuditoria.obterDetalhesSaque?.(saqueId);
      if (!detalhes) {
        throw new ErroAplicacao(
          'Solicitação de saque não encontrada.',
          404,
          'SAQUE_NAO_ENCONTRADO',
        );
      }
      return detalhes;
    },

    async obterDetalhesDeposito(depositoId) {
      const detalhes =
        await repositorioAuditoria.obterDetalhesDeposito?.(depositoId);
      if (!detalhes) {
        throw new ErroAplicacao(
          'Depósito não encontrado.',
          404,
          'DEPOSITO_NAO_ENCONTRADO',
        );
      }
      return detalhes;
    },

    async alterarStatusUsuario(adminId, usuarioId, ativo) {
      if (adminId === usuarioId && !ativo) {
        throw new ErroAplicacao(
          'Não é permitido bloquear a própria conta administrativa.',
          400,
          'AUTO_BLOQUEIO_PROIBIDO',
        );
      }

      const atualizado = await repositorioAuditoria.atualizarStatusUsuario(
        usuarioId,
        ativo,
      );
      if (!atualizado) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }

      if (!ativo && repositorioSessao) {
        await repositorioSessao.revogarTodasDoUsuario(usuarioId);
      }

      return atualizado;
    },

    listarRodadasGlobal(filtro) {
      return repositorioAuditoria.listarRodadasGlobal(filtro);
    },

    listarConfiguracoesJogos(filtro) {
      return repositorioAuditoria.listarConfiguracoesJogos(filtro);
    },

    criarNovaVersaoConfiguracao(adminId, entrada) {
      const apostaMinimaCentavos = paraCentavos(entrada.apostaMinima);
      const apostaMaximaCentavos = paraCentavos(entrada.apostaMaxima);

      if (apostaMinimaCentavos <= 0 || apostaMinimaCentavos > apostaMaximaCentavos) {
        throw new ErroAplicacao(
          'A aposta mínima deve ser maior que zero e menor ou igual à aposta máxima.',
          400,
          'LIMITES_APOSTA_INVALIDOS',
        );
      }

      const margemEsperada = calcularMargemTeoricaCasa(
        entrada.rtpTeoricoPercentual,
      );

      if (Math.abs(margemEsperada - entrada.margemCasaPercentual) > 0.0001) {
        throw new ErroAplicacao(
          `Consistência matemática inválida: para RTP ${entrada.rtpTeoricoPercentual}%, a margem esperada é ${margemEsperada}%.`,
          400,
          'MATEMATICA_INCONSISTENTE',
        );
      }

      return repositorioAuditoria.criarNovaVersaoConfiguracao({
        tipoJogo: entrada.tipoJogo,
        nomeExibicao: entrada.nomeExibicao.trim(),
        descricaoRegras: entrada.descricaoRegras.trim(),
        rtpTeoricoPercentual: entrada.rtpTeoricoPercentual,
        margemCasaPercentual: entrada.margemCasaPercentual,
        apostaMinimaCentavos,
        apostaMaximaCentavos,
        parametros: entrada.parametros,
        ativa: entrada.ativa,
        criadoPorId: adminId,
      });
    },

    async ativarVersaoConfiguracao(configuracaoId) {
      const ativada =
        await repositorioAuditoria.ativarVersaoConfiguracao(configuracaoId);
      if (!ativada) {
        throw new ErroAplicacao(
          'Configuração matemática não encontrada.',
          404,
          'CONFIGURACAO_NAO_ENCONTRADA',
        );
      }
      return ativada;
    },
  };
}
