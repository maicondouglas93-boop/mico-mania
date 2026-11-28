import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  CategoriaLancamentoCaixaSistema,
  LancamentoCaixaEmpresaRegistro,
  RepositorioFinanceiro,
  ResumoFinanceiroCompleto,
  TipoLancamentoCaixaSistema,
} from '../modelos/financeiroModelo';
import { paraCentavos } from '../utilitarios/moeda';

const CATEGORIAS_POR_TIPO: Record<
  TipoLancamentoCaixaSistema,
  Set<CategoriaLancamentoCaixaSistema>
> = {
  ENTRADA: new Set(['APORTE_CAIXA', 'RECEITA_EXTRA', 'OUTROS']),
  RETIRADA_LUCRO: new Set(['RETIRADA_SOCIO', 'OUTROS']),
  SAIDA: new Set([
    'MARKETING',
    'INFRAESTRUTURA',
    'TAXAS_GATEWAY',
    'EQUIPE',
    'IMPOSTOS',
    'OUTROS',
  ]),
};

export interface EntradaFiltroPeriodo {
  dataInicio?: string;
  dataFim?: string;
}

export interface EntradaCriarLancamentoCaixa {
  tipo: TipoLancamentoCaixaSistema;
  categoria: CategoriaLancamentoCaixaSistema;
  valor: number;
  descricao: string;
  dataReferencia: string;
  observacao?: string;
}

export interface FinanceiroServico {
  obterResumo(entrada: EntradaFiltroPeriodo): Promise<ResumoFinanceiroCompleto>;
  criarLancamento(
    adminId: string,
    entrada: EntradaCriarLancamentoCaixa,
  ): Promise<LancamentoCaixaEmpresaRegistro>;
  excluirLancamento(id: string): Promise<void>;
}

function parsearInicioDiaBr(dataIso: string): Date {
  const data = new Date(`${dataIso}T00:00:00.000-03:00`);
  if (Number.isNaN(data.getTime())) {
    throw new ErroAplicacao('Data inicial inválida.', 400, 'DATA_INVALIDA');
  }
  return data;
}

function parsearFimDiaBr(dataIso: string): Date {
  const data = new Date(`${dataIso}T23:59:59.999-03:00`);
  if (Number.isNaN(data.getTime())) {
    throw new ErroAplicacao('Data final inválida.', 400, 'DATA_INVALIDA');
  }
  return data;
}

function parsearMeioDiaBr(dataIso: string): Date {
  const data = new Date(`${dataIso}T12:00:00.000-03:00`);
  if (Number.isNaN(data.getTime())) {
    throw new ErroAplicacao('Data de referência inválida.', 400, 'DATA_INVALIDA');
  }
  return data;
}

/**
 * Cria o serviço gerencial financeiro do painel administrativo.
 */
export function criarFinanceiroServico(
  repositorioFinanceiro: RepositorioFinanceiro,
): FinanceiroServico {
  return {
    obterResumo(entrada) {
      const dataInicio = entrada.dataInicio
        ? parsearInicioDiaBr(entrada.dataInicio)
        : undefined;
      const dataFim = entrada.dataFim
        ? parsearFimDiaBr(entrada.dataFim)
        : undefined;

      if (dataInicio && dataFim && dataInicio.getTime() > dataFim.getTime()) {
        throw new ErroAplicacao(
          'A data inicial não pode ser posterior à data final.',
          400,
          'PERIODO_INVALIDO',
        );
      }

      return repositorioFinanceiro.obterResumoFinanceiro({
        dataInicio,
        dataFim,
        dataInicioIso: entrada.dataInicio ?? null,
        dataFimIso: entrada.dataFim ?? null,
      });
    },

    criarLancamento(adminId, entrada) {
      const valorCentavos = paraCentavos(entrada.valor);
      if (valorCentavos <= 0 || valorCentavos > 1_000_000_000) {
        throw new ErroAplicacao(
          'O valor do lançamento deve ser maior que zero e até R$ 10.000.000,00.',
          400,
          'VALOR_LANCAMENTO_INVALIDO',
        );
      }

      const permitidas = CATEGORIAS_POR_TIPO[entrada.tipo];
      if (!permitidas.has(entrada.categoria)) {
        throw new ErroAplicacao(
          'Categoria incompatível com o tipo de lançamento selecionado.',
          400,
          'CATEGORIA_INCOMPATIVEL',
        );
      }

      const dataReferencia = parsearMeioDiaBr(entrada.dataReferencia);

      return repositorioFinanceiro.criarLancamentoCaixa({
        tipo: entrada.tipo,
        categoria: entrada.categoria,
        valorCentavos,
        descricao: entrada.descricao.trim(),
        dataReferencia,
        observacao: entrada.observacao?.trim() || null,
        criadoPorId: adminId,
      });
    },

    async excluirLancamento(id) {
      const excluido = await repositorioFinanceiro.excluirLancamentoCaixa(id);
      if (!excluido) {
        throw new ErroAplicacao(
          'Lançamento financeiro não encontrado.',
          404,
          'LANCAMENTO_NAO_ENCONTRADO',
        );
      }
    },
  };
}
