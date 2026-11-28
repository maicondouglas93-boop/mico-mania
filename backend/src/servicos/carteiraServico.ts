import { randomUUID } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  LancamentoLedgerRegistro,
  PaginacaoEntrada,
  RepositorioCarteira,
  ResultadoCreditoManual,
  ResultadoPaginado,
  ResumoSaldo,
} from '../modelos/carteiraModelo';
import {
  FiltroSaques,
  RepositorioSaque,
  ResultadoOperacaoSaque,
  SolicitacaoSaqueRegistro,
  TipoChavePixSistema,
} from '../modelos/saqueModelo';
import { paraCentavos } from '../utilitarios/moeda';
import { normalizarCpf, validarCpf } from '../utilitarios/validacoesBrasil';

export const VALOR_MINIMO_SAQUE_CENTAVOS = 3_000; // R$ 30,00

export interface DependenciasCarteiraServico {
  repositorioCarteira: RepositorioCarteira;
  repositorioSaque: RepositorioSaque;
}

export interface EntradaSolicitarSaque {
  valor: number;
  tipoChavePix: TipoChavePixSistema;
  chavePix: string;
  nomeTitular: string;
  cpfTitular?: string;
  chaveIdempotencia?: string;
}

export interface EntradaCreditoManualAdmin {
  usuarioId: string;
  valor: number;
  tipo: 'BONUS_CREDITO' | 'AJUSTE_ADMINISTRATIVO';
  descricao: string;
  chaveIdempotencia?: string;
}

export interface EntradaAprovarSaqueAdmin {
  identificadorPix?: string;
  comprovanteUrl?: string;
  observacaoAdmin?: string;
}

export interface EntradaRejeitarSaqueAdmin {
  motivoRejeicao: string;
  observacaoAdmin?: string;
}

export interface CarteiraServico {
  obterSaldo(usuarioId: string): Promise<ResumoSaldo>;
  listarExtrato(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<LancamentoLedgerRegistro>>;
  solicitarSaque(
    usuarioId: string,
    entrada: EntradaSolicitarSaque,
  ): Promise<ResultadoOperacaoSaque>;
  listarSaquesJogador(
    usuarioId: string,
    filtro: FiltroSaques,
  ): Promise<ResultadoPaginado<SolicitacaoSaqueRegistro>>;
  cancelarSaqueJogador(
    saqueId: string,
    usuarioId: string,
  ): Promise<ResultadoOperacaoSaque>;
  creditarManualmente(
    adminId: string,
    entrada: EntradaCreditoManualAdmin,
  ): Promise<ResultadoCreditoManual>;
  listarSaquesAdmin(
    filtro: FiltroSaques,
  ): Promise<ResultadoPaginado<SolicitacaoSaqueRegistro>>;
  iniciarAnaliseSaque(
    saqueId: string,
    adminId: string,
  ): Promise<SolicitacaoSaqueRegistro>;
  aprovarSaqueManual(
    saqueId: string,
    adminId: string,
    entrada: EntradaAprovarSaqueAdmin,
  ): Promise<ResultadoOperacaoSaque>;
  rejeitarSaqueManual(
    saqueId: string,
    adminId: string,
    entrada: EntradaRejeitarSaqueAdmin,
  ): Promise<ResultadoOperacaoSaque>;
}

function validarENormalizarChavePix(
  tipo: TipoChavePixSistema,
  chaveOriginal: string,
): string {
  const chave = chaveOriginal.trim();

  switch (tipo) {
    case 'CPF': {
      const cpf = normalizarCpf(chave);
      if (!validarCpf(cpf)) {
        throw new ErroAplicacao(
          'Chave Pix do tipo CPF é inválida.',
          400,
          'CHAVE_PIX_INVALIDA',
        );
      }
      return cpf;
    }
    case 'CNPJ': {
      const cnpj = chave.replace(/\D/g, '');
      if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) {
        throw new ErroAplicacao(
          'Chave Pix do tipo CNPJ é inválida.',
          400,
          'CHAVE_PIX_INVALIDA',
        );
      }
      return cnpj;
    }
    case 'EMAIL': {
      const email = chave.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ErroAplicacao(
          'Chave Pix do tipo EMAIL é inválida.',
          400,
          'CHAVE_PIX_INVALIDA',
        );
      }
      return email;
    }
    case 'TELEFONE': {
      const digitos = chave.replace(/\D/g, '');
      if (digitos.length < 10 || digitos.length > 13) {
        throw new ErroAplicacao(
          'Chave Pix do tipo TELEFONE é inválida.',
          400,
          'CHAVE_PIX_INVALIDA',
        );
      }
      return chave;
    }
    case 'ALEATORIA': {
      if (chave.length < 16 || chave.length > 77) {
        throw new ErroAplicacao(
          'Chave Pix aleatória (EVP) é inválida.',
          400,
          'CHAVE_PIX_INVALIDA',
        );
      }
      return chave;
    }
  }
}

/**
 * Cria o serviço da carteira BRL, ledger imutável e fluxo de saques manuais via Pix.
 */
export function criarCarteiraServico(
  dependencias: DependenciasCarteiraServico,
): CarteiraServico {
  const { repositorioCarteira, repositorioSaque } = dependencias;

  return {
    obterSaldo(usuarioId) {
      return repositorioCarteira.obterSaldo(usuarioId);
    },

    listarExtrato(usuarioId, paginacao) {
      return repositorioCarteira.listarExtrato(usuarioId, paginacao);
    },

    solicitarSaque(usuarioId, entrada) {
      const valorCentavos = paraCentavos(entrada.valor);
      if (valorCentavos < VALOR_MINIMO_SAQUE_CENTAVOS) {
        throw new ErroAplicacao(
          `O valor mínimo para solicitação de saque é R$ ${(VALOR_MINIMO_SAQUE_CENTAVOS / 100).toFixed(2)}.`,
          400,
          'VALOR_SAQUE_MINIMO',
        );
      }

      const chavePixNormalizada = validarENormalizarChavePix(
        entrada.tipoChavePix,
        entrada.chavePix,
      );

      let cpfTitularNormalizado: string | undefined;
      if (entrada.cpfTitular) {
        const cpfLimpo = normalizarCpf(entrada.cpfTitular);
        if (!validarCpf(cpfLimpo)) {
          throw new ErroAplicacao(
            'CPF do titular informado para o saque é inválido.',
            400,
            'CPF_INVALIDO',
          );
        }
        cpfTitularNormalizado = cpfLimpo;
      }

      return repositorioSaque.solicitarSaque({
        usuarioId,
        valorCentavos,
        tipoChavePix: entrada.tipoChavePix,
        chavePix: chavePixNormalizada,
        nomeTitular: entrada.nomeTitular.trim(),
        cpfTitular: cpfTitularNormalizado,
        chaveIdempotencia: entrada.chaveIdempotencia ?? `saque:solicitacao:${randomUUID()}`,
      });
    },

    listarSaquesJogador(usuarioId, filtro) {
      return repositorioSaque.listarPorUsuario(usuarioId, filtro);
    },

    cancelarSaqueJogador(saqueId, usuarioId) {
      return repositorioSaque.cancelarPeloJogador(saqueId, usuarioId);
    },

    creditarManualmente(adminId, entrada) {
      const valorCentavos = paraCentavos(entrada.valor);
      if (valorCentavos <= 0) {
        throw new ErroAplicacao(
          'O valor de crédito manual deve ser maior que zero.',
          400,
          'VALOR_CREDITO_INVALIDO',
        );
      }

      return repositorioCarteira.creditarManualmente({
        usuarioId: entrada.usuarioId,
        valorCentavos,
        tipo: entrada.tipo,
        descricao: entrada.descricao.trim(),
        chaveIdempotencia: entrada.chaveIdempotencia ?? `credito:manual:${randomUUID()}`,
        metadados: { realizadoPorAdminId: adminId },
      });
    },

    listarSaquesAdmin(filtro) {
      return repositorioSaque.listarTodos(filtro);
    },

    iniciarAnaliseSaque(saqueId, adminId) {
      return repositorioSaque.marcarEmAnalise(saqueId, adminId);
    },

    aprovarSaqueManual(saqueId, adminId, entrada) {
      return repositorioSaque.aprovarPagamentoManual({
        saqueId,
        adminId,
        identificadorPix: entrada.identificadorPix?.trim(),
        comprovanteUrl: entrada.comprovanteUrl?.trim(),
        observacaoAdmin: entrada.observacaoAdmin?.trim(),
      });
    },

    rejeitarSaqueManual(saqueId, adminId, entrada) {
      return repositorioSaque.rejeitarSaque({
        saqueId,
        adminId,
        motivoRejeicao: entrada.motivoRejeicao.trim(),
        observacaoAdmin: entrada.observacaoAdmin?.trim(),
      });
    },
  };
}
