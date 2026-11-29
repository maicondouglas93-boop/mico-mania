import {
  CategoriaLancamentoCaixaEmpresa,
  Prisma,
  PrismaClient,
  TipoLancamentoCaixaEmpresa,
} from '@prisma/client';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { TipoJogoSistema } from './auditoriaModelo';

export type TipoLancamentoCaixaSistema = 'ENTRADA' | 'SAIDA' | 'RETIRADA_LUCRO';

export type CategoriaLancamentoCaixaSistema =
  | 'APORTE_CAIXA'
  | 'RECEITA_EXTRA'
  | 'MARKETING'
  | 'INFRAESTRUTURA'
  | 'TAXAS_GATEWAY'
  | 'EQUIPE'
  | 'IMPOSTOS'
  | 'RETIRADA_SOCIO'
  | 'OUTROS';

export interface LancamentoCaixaEmpresaRegistro {
  id: string;
  tipo: TipoLancamentoCaixaSistema;
  categoria: CategoriaLancamentoCaixaSistema;
  valor: number;
  descricao: string;
  dataReferencia: string;
  observacao: string | null;
  criadoPorId: string | null;
  criadoPorNome: string | null;
  criadoEm: string;
}

export interface ComandoCriarLancamentoCaixa {
  tipo: TipoLancamentoCaixaSistema;
  categoria: CategoriaLancamentoCaixaSistema;
  valorCentavos: number;
  descricao: string;
  dataReferencia: Date;
  observacao?: string | null;
  criadoPorId: string;
}

export interface FiltroPeriodoFinanceiro {
  dataInicio?: Date;
  dataFim?: Date;
  dataInicioIso?: string | null;
  dataFimIso?: string | null;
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
  categoria: CategoriaLancamentoCaixaSistema;
  valor: number;
  quantidade: number;
}

export interface LucroPorJogoFinanceiro {
  tipoJogo: TipoJogoSistema;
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
  lancamentosEmpresa: LancamentoCaixaEmpresaRegistro[];
}

export interface RepositorioFinanceiro {
  obterResumoFinanceiro(
    filtro: FiltroPeriodoFinanceiro,
  ): Promise<ResumoFinanceiroCompleto>;
  criarLancamentoCaixa(
    comando: ComandoCriarLancamentoCaixa,
  ): Promise<LancamentoCaixaEmpresaRegistro>;
  excluirLancamentoCaixa(id: string): Promise<boolean>;
}

export interface EntradaConsolidacaoFinanceira {
  periodo: { dataInicio: string | null; dataFim: string | null };
  depositosPeriodo: {
    id: string;
    valorCentavos: number;
    status: string;
    provedor: string;
    dataEvento: Date;
    usuarioNome: string | null;
  }[];
  saquesPeriodo: {
    id: string;
    valorCentavos: number;
    status: string;
    dataEvento: Date;
    nomeTitular: string;
  }[];
  rodadasPeriodo: {
    tipoJogo: TipoJogoSistema;
    valorApostadoCentavos: number;
    valorPremioCentavos: number;
    criadoEm: Date;
  }[];
  ledgerIncentivosPeriodo: {
    tipo: 'BONUS_CREDITO' | 'AJUSTE_ADMINISTRATIVO';
    valorCentavos: number;
    criadoEm: Date;
  }[];
  lancamentosEmpresaPeriodo: LancamentoCaixaEmpresaRegistro[];
  passivoCarteirasDisponivelCentavos: number;
  passivoCarteirasBloqueadoCentavos: number;
  caixaAcumuladoHistorico: {
    depositosConfirmadosCentavos: number;
    aportesManuaisCentavos: number;
    saquesPagosCentavos: number;
    despesasOperacionaisCentavos: number;
    retiradasLucroCentavos: number;
  };
}

const formatadorDiaBr = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function formatarDiaCivilBrasil(data: Date): string {
  return formatadorDiaBr.format(data);
}

interface AcumuladorDiaCentavos {
  entradasPix: number;
  aportes: number;
  saidasSaques: number;
  despesas: number;
  retiradas: number;
  apostado: number;
  premios: number;
  incentivos: number;
}

function obterOuCriarDia(
  mapa: Map<string, AcumuladorDiaCentavos>,
  dia: string,
): AcumuladorDiaCentavos {
  let item = mapa.get(dia);
  if (!item) {
    item = {
      entradasPix: 0,
      aportes: 0,
      saidasSaques: 0,
      despesas: 0,
      retiradas: 0,
      apostado: 0,
      premios: 0,
      incentivos: 0,
    };
    mapa.set(dia, item);
  }
  return item;
}

/**
 * Consolida todos os KPIs, DRE, série diária e livro caixa em centavos exatos.
 */
export function consolidarResumoFinanceiro(
  entrada: EntradaConsolidacaoFinanceira,
): ResumoFinanceiroCompleto {
  const mapaDias = new Map<string, AcumuladorDiaCentavos>();
  const movimentacoes: MovimentacaoCaixaConsolidada[] = [];

  let depositosConfirmadosCent = 0;
  let depositosConfirmadosQtd = 0;
  let depositosPendentesCent = 0;
  let depositosPendentesQtd = 0;

  for (const dep of entrada.depositosPeriodo) {
    if (dep.status === 'CONFIRMADO') {
      depositosConfirmadosCent += dep.valorCentavos;
      depositosConfirmadosQtd += 1;
      const dia = formatarDiaCivilBrasil(dep.dataEvento);
      obterOuCriarDia(mapaDias, dia).entradasPix += dep.valorCentavos;
      movimentacoes.push({
        id: `dep:${dep.id}`,
        data: dep.dataEvento.toISOString(),
        direcao: 'ENTRADA',
        origem: 'DEPOSITO_PIX',
        categoria:
          dep.provedor === 'MERCADOPAGO'
            ? 'Mercado Pago Pix'
            : dep.provedor === 'INFINITEPAY'
              ? 'InfinitePay Checkout'
              : 'Asaas Pix',
        descricao: 'Depósito Pix confirmado',
        valor: deCentavos(dep.valorCentavos),
        usuarioNome: dep.usuarioNome,
      });
    } else if (dep.status === 'PENDENTE') {
      depositosPendentesCent += dep.valorCentavos;
      depositosPendentesQtd += 1;
    }
  }

  let saquesPagosCent = 0;
  let saquesPagosQtd = 0;
  let saquesPendentesCent = 0;
  let saquesPendentesQtd = 0;

  for (const saq of entrada.saquesPeriodo) {
    if (saq.status === 'PAGO') {
      saquesPagosCent += saq.valorCentavos;
      saquesPagosQtd += 1;
      const dia = formatarDiaCivilBrasil(saq.dataEvento);
      obterOuCriarDia(mapaDias, dia).saidasSaques += saq.valorCentavos;
      movimentacoes.push({
        id: `saq:${saq.id}`,
        data: saq.dataEvento.toISOString(),
        direcao: 'SAIDA',
        origem: 'SAQUE_PAGO',
        categoria: 'Saque Pix',
        descricao: 'Saque pago ao jogador',
        valor: deCentavos(saq.valorCentavos),
        usuarioNome: saq.nomeTitular,
      });
    } else if (saq.status === 'PENDENTE' || saq.status === 'EM_ANALISE') {
      saquesPendentesCent += saq.valorCentavos;
      saquesPendentesQtd += 1;
    }
  }

  let aportesManuaisCent = 0;
  let aportesManuaisQtd = 0;
  let despesasOperacionaisCent = 0;
  let despesasOperacionaisQtd = 0;
  let retiradasLucroCent = 0;
  let retiradasLucroQtd = 0;
  const mapaDespesasCategoria = new Map<
    CategoriaLancamentoCaixaSistema,
    { valorCentavos: number; quantidade: number }
  >();

  for (const lanc of entrada.lancamentosEmpresaPeriodo) {
    const valorCent = paraCentavos(lanc.valor);
    const dia = formatarDiaCivilBrasil(new Date(lanc.dataReferencia));
    const acum = obterOuCriarDia(mapaDias, dia);

    if (lanc.tipo === 'ENTRADA') {
      aportesManuaisCent += valorCent;
      aportesManuaisQtd += 1;
      acum.aportes += valorCent;
      movimentacoes.push({
        id: `cx:${lanc.id}`,
        data: lanc.dataReferencia,
        direcao: 'ENTRADA',
        origem: 'APORTE_EMPRESA',
        categoria: lanc.categoria,
        descricao: lanc.descricao,
        valor: lanc.valor,
        usuarioNome: lanc.criadoPorNome,
      });
    } else if (lanc.tipo === 'SAIDA') {
      despesasOperacionaisCent += valorCent;
      despesasOperacionaisQtd += 1;
      acum.despesas += valorCent;
      const atualCat = mapaDespesasCategoria.get(lanc.categoria) ?? {
        valorCentavos: 0,
        quantidade: 0,
      };
      atualCat.valorCentavos += valorCent;
      atualCat.quantidade += 1;
      mapaDespesasCategoria.set(lanc.categoria, atualCat);
      movimentacoes.push({
        id: `cx:${lanc.id}`,
        data: lanc.dataReferencia,
        direcao: 'SAIDA',
        origem: 'DESPESA_EMPRESA',
        categoria: lanc.categoria,
        descricao: lanc.descricao,
        valor: lanc.valor,
        usuarioNome: lanc.criadoPorNome,
      });
    } else {
      retiradasLucroCent += valorCent;
      retiradasLucroQtd += 1;
      acum.retiradas += valorCent;
      movimentacoes.push({
        id: `cx:${lanc.id}`,
        data: lanc.dataReferencia,
        direcao: 'SAIDA',
        origem: 'RETIRADA_LUCRO',
        categoria: lanc.categoria,
        descricao: lanc.descricao,
        valor: lanc.valor,
        usuarioNome: lanc.criadoPorNome,
      });
    }
  }

  let totalApostadoCent = 0;
  let totalPremiosCent = 0;
  const mapaJogos = new Map<
    TipoJogoSistema,
    { rodadas: number; apostadoCent: number; premiosCent: number }
  >();

  for (const rod of entrada.rodadasPeriodo) {
    totalApostadoCent += rod.valorApostadoCentavos;
    totalPremiosCent += rod.valorPremioCentavos;
    const dia = formatarDiaCivilBrasil(rod.criadoEm);
    const acum = obterOuCriarDia(mapaDias, dia);
    acum.apostado += rod.valorApostadoCentavos;
    acum.premios += rod.valorPremioCentavos;

    const j = mapaJogos.get(rod.tipoJogo) ?? {
      rodadas: 0,
      apostadoCent: 0,
      premiosCent: 0,
    };
    j.rodadas += 1;
    j.apostadoCent += rod.valorApostadoCentavos;
    j.premiosCent += rod.valorPremioCentavos;
    mapaJogos.set(rod.tipoJogo, j);
  }

  let bonusConcedidosCent = 0;
  let ajustesManuaisCent = 0;
  for (const led of entrada.ledgerIncentivosPeriodo) {
    const dia = formatarDiaCivilBrasil(led.criadoEm);
    obterOuCriarDia(mapaDias, dia).incentivos += led.valorCentavos;
    if (led.tipo === 'BONUS_CREDITO') {
      bonusConcedidosCent += led.valorCentavos;
    } else {
      ajustesManuaisCent += led.valorCentavos;
    }
  }

  const totalEntradasCaixaCent = depositosConfirmadosCent + aportesManuaisCent;
  const totalSaidasCaixaCent =
    saquesPagosCent + despesasOperacionaisCent + retiradasLucroCent;
  const fluxoCaixaOperacionalCent = depositosConfirmadosCent - saquesPagosCent;
  const saldoCaixaPeriodoCent = totalEntradasCaixaCent - totalSaidasCaixaCent;

  const ggrCent = totalApostadoCent - totalPremiosCent;
  const ngrCent = ggrCent - bonusConcedidosCent - ajustesManuaisCent;
  const lucroLiquidoOperacionalCent = ngrCent - despesasOperacionaisCent;

  const passivoTotalCent =
    entrada.passivoCarteirasDisponivelCentavos +
    entrada.passivoCarteirasBloqueadoCentavos;

  const saldoCaixaAcumuladoTotalCent =
    entrada.caixaAcumuladoHistorico.depositosConfirmadosCentavos +
    entrada.caixaAcumuladoHistorico.aportesManuaisCentavos -
    entrada.caixaAcumuladoHistorico.saquesPagosCentavos -
    entrada.caixaAcumuladoHistorico.despesasOperacionaisCentavos -
    entrada.caixaAcumuladoHistorico.retiradasLucroCentavos;

  const caixaLivreEstimadoCent = saldoCaixaAcumuladoTotalCent - passivoTotalCent;

  const lucroPorJogo: LucroPorJogoFinanceiro[] = Array.from(mapaJogos.entries())
    .map(([tipoJogo, dados]) => {
      const ggrJogoCent = dados.apostadoCent - dados.premiosCent;
      const margemPercentual =
        dados.apostadoCent > 0
          ? Number(((ggrJogoCent / dados.apostadoCent) * 100).toFixed(2))
          : 0;
      const rtpObservadoPercentual =
        dados.apostadoCent > 0
          ? Number(((dados.premiosCent / dados.apostadoCent) * 100).toFixed(2))
          : 0;
      return {
        tipoJogo,
        totalRodadas: dados.rodadas,
        totalApostado: deCentavos(dados.apostadoCent),
        totalPremios: deCentavos(dados.premiosCent),
        ggr: deCentavos(ggrJogoCent),
        margemPercentual,
        rtpObservadoPercentual,
      };
    })
    .sort((a, b) => b.ggr - a.ggr);

  const despesasPorCategoria: DespesaPorCategoriaFinanceira[] = Array.from(
    mapaDespesasCategoria.entries(),
  )
    .map(([categoria, dados]) => ({
      categoria,
      valor: deCentavos(dados.valorCentavos),
      quantidade: dados.quantidade,
    }))
    .sort((a, b) => b.valor - a.valor);

  const serieDiaria: SerieDiariaFinanceira[] = Array.from(mapaDias.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([data, d]) => {
      const fluxoDiaCent =
        d.entradasPix + d.aportes - d.saidasSaques - d.despesas - d.retiradas;
      const ggrDiaCent = d.apostado - d.premios;
      const lucroDiaCent = ggrDiaCent - d.incentivos - d.despesas;
      return {
        data,
        entradasPix: deCentavos(d.entradasPix),
        aportes: deCentavos(d.aportes),
        saidasSaques: deCentavos(d.saidasSaques),
        despesas: deCentavos(d.despesas),
        retiradas: deCentavos(d.retiradas),
        fluxoLiquido: deCentavos(fluxoDiaCent),
        ggr: deCentavos(ggrDiaCent),
        lucroLiquido: deCentavos(lucroDiaCent),
      };
    });

  movimentacoes.sort(
    (a, b) => new Date(b.data).getTime() - new Date(a.data).getTime(),
  );

  return {
    periodo: { ...entrada.periodo },
    moeda: 'BRL',
    entradas: {
      depositosConfirmadosValor: deCentavos(depositosConfirmadosCent),
      depositosConfirmadosQtd,
      ticketMedioDeposito:
        depositosConfirmadosQtd > 0
          ? deCentavos(Math.round(depositosConfirmadosCent / depositosConfirmadosQtd))
          : 0,
      depositosPendentesValor: deCentavos(depositosPendentesCent),
      depositosPendentesQtd,
      aportesManuaisValor: deCentavos(aportesManuaisCent),
      aportesManuaisQtd,
      totalEntradasCaixa: deCentavos(totalEntradasCaixaCent),
    },
    saidas: {
      saquesPagosValor: deCentavos(saquesPagosCent),
      saquesPagosQtd,
      ticketMedioSaque:
        saquesPagosQtd > 0
          ? deCentavos(Math.round(saquesPagosCent / saquesPagosQtd))
          : 0,
      saquesPendentesValor: deCentavos(saquesPendentesCent),
      saquesPendentesQtd,
      despesasOperacionaisValor: deCentavos(despesasOperacionaisCent),
      despesasOperacionaisQtd,
      retiradasLucroValor: deCentavos(retiradasLucroCent),
      retiradasLucroQtd,
      totalSaidasCaixa: deCentavos(totalSaidasCaixaCent),
    },
    jogos: {
      totalRodadas: entrada.rodadasPeriodo.length,
      totalApostado: deCentavos(totalApostadoCent),
      totalPremios: deCentavos(totalPremiosCent),
      ggr: deCentavos(ggrCent),
      margemRealPercentual:
        totalApostadoCent > 0
          ? Number(((ggrCent / totalApostadoCent) * 100).toFixed(2))
          : 0,
      bonusConcedidos: deCentavos(bonusConcedidosCent),
      ajustesManuais: deCentavos(ajustesManuaisCent),
      ngr: deCentavos(ngrCent),
    },
    lucros: {
      fluxoCaixaOperacional: deCentavos(fluxoCaixaOperacionalCent),
      saldoCaixaPeriodo: deCentavos(saldoCaixaPeriodoCent),
      lucroLiquidoOperacional: deCentavos(lucroLiquidoOperacionalCent),
      passivoCarteirasDisponivel: deCentavos(
        entrada.passivoCarteirasDisponivelCentavos,
      ),
      passivoCarteirasBloqueado: deCentavos(
        entrada.passivoCarteirasBloqueadoCentavos,
      ),
      passivoCarteirasTotal: deCentavos(passivoTotalCent),
      saldoCaixaAcumuladoTotal: deCentavos(saldoCaixaAcumuladoTotalCent),
      caixaLivreEstimado: deCentavos(caixaLivreEstimadoCent),
    },
    despesasPorCategoria,
    lucroPorJogo,
    serieDiaria,
    movimentacoesCaixa: movimentacoes.slice(0, 100),
    lancamentosEmpresa: [...entrada.lancamentosEmpresaPeriodo].sort(
      (a, b) =>
        new Date(b.dataReferencia).getTime() - new Date(a.dataReferencia).getTime(),
    ),
  };
}

function montarFiltroDataPrisma(
  inicio?: Date,
  fim?: Date,
): Prisma.DateTimeFilter | undefined {
  if (!inicio && !fim) return undefined;
  return {
    ...(inicio ? { gte: inicio } : {}),
    ...(fim ? { lte: fim } : {}),
  };
}

function mapearLancamentoCaixaPrisma(registro: {
  id: string;
  tipo: TipoLancamentoCaixaEmpresa;
  categoria: CategoriaLancamentoCaixaEmpresa;
  valor: Prisma.Decimal;
  descricao: string;
  dataReferencia: Date;
  observacao: string | null;
  criadoPorId: string | null;
  criadoEm: Date;
  criadoPor?: { nomeCompleto: string } | null;
}): LancamentoCaixaEmpresaRegistro {
  return {
    id: registro.id,
    tipo: registro.tipo,
    categoria: registro.categoria,
    valor: deCentavos(paraCentavos(registro.valor)),
    descricao: registro.descricao,
    dataReferencia: registro.dataReferencia.toISOString(),
    observacao: registro.observacao,
    criadoPorId: registro.criadoPorId,
    criadoPorNome: registro.criadoPor?.nomeCompleto ?? null,
    criadoEm: registro.criadoEm.toISOString(),
  };
}

/**
 * Implementação Prisma do repositório financeiro consolidado do painel administrativo.
 */
export function criarRepositorioFinanceiroPrisma(
  prisma: PrismaClient,
): RepositorioFinanceiro {
  return {
    async obterResumoFinanceiro(filtro) {
      const filtroData = montarFiltroDataPrisma(filtro.dataInicio, filtro.dataFim);

      const [
        depositos,
        saques,
        rodadas,
        ledgerIncentivos,
        lancamentosCaixa,
        agregadoCarteiras,
        depositosHist,
        saquesHist,
        caixaHist,
      ] = await Promise.all([
        prisma.depositoPix.findMany({
          where: {
            OR: [
              {
                status: 'CONFIRMADO',
                ...(filtroData ? { confirmadoEm: filtroData } : {}),
              },
              {
                status: 'PENDENTE',
                ...(filtroData ? { criadoEm: filtroData } : {}),
              },
            ],
          },
          include: { usuario: { select: { nomeCompleto: true } } },
        }),
        prisma.solicitacaoSaque.findMany({
          where: {
            OR: [
              {
                status: 'PAGO',
                ...(filtroData ? { pagoEm: filtroData } : {}),
              },
              {
                status: { in: ['PENDENTE', 'EM_ANALISE'] },
                ...(filtroData ? { criadoEm: filtroData } : {}),
              },
            ],
          },
        }),
        prisma.rodadaJogo.findMany({
          where: filtroData ? { criadoEm: filtroData } : undefined,
          select: {
            tipoJogo: true,
            valorApostado: true,
            valorPremio: true,
            criadoEm: true,
          },
        }),
        prisma.lancamentoLedger.findMany({
          where: {
            tipo: { in: ['BONUS_CREDITO', 'AJUSTE_ADMINISTRATIVO'] },
            ...(filtroData ? { criadoEm: filtroData } : {}),
          },
          select: {
            tipo: true,
            valor: true,
            criadoEm: true,
          },
        }),
        prisma.lancamentoCaixaEmpresa.findMany({
          where: filtroData ? { dataReferencia: filtroData } : undefined,
          include: { criadoPor: { select: { nomeCompleto: true } } },
          orderBy: { dataReferencia: 'desc' },
        }),
        prisma.usuario.aggregate({
          _sum: { saldoDisponivel: true, saldoBloqueado: true },
        }),
        prisma.depositoPix.aggregate({
          where: { status: 'CONFIRMADO' },
          _sum: { valor: true },
        }),
        prisma.solicitacaoSaque.aggregate({
          where: { status: 'PAGO' },
          _sum: { valor: true },
        }),
        prisma.lancamentoCaixaEmpresa.groupBy({
          by: ['tipo'],
          _sum: { valor: true },
        }),
      ]);

      let aportesHistCent = 0;
      let despesasHistCent = 0;
      let retiradasHistCent = 0;
      for (const item of caixaHist) {
        const cent = paraCentavos(item._sum.valor ?? 0);
        if (item.tipo === 'ENTRADA') aportesHistCent += cent;
        else if (item.tipo === 'SAIDA') despesasHistCent += cent;
        else if (item.tipo === 'RETIRADA_LUCRO') retiradasHistCent += cent;
      }

      return consolidarResumoFinanceiro({
        periodo: {
          dataInicio: filtro.dataInicioIso ?? null,
          dataFim: filtro.dataFimIso ?? null,
        },
        depositosPeriodo: depositos.map((d) => ({
          id: d.id,
          valorCentavos: paraCentavos(d.valor),
          status: d.status,
          provedor: d.provedor,
          dataEvento: d.confirmadoEm ?? d.criadoEm,
          usuarioNome: d.usuario.nomeCompleto,
        })),
        saquesPeriodo: saques.map((s) => ({
          id: s.id,
          valorCentavos: paraCentavos(s.valor),
          status: s.status,
          dataEvento: s.pagoEm ?? s.criadoEm,
          nomeTitular: s.nomeTitular,
        })),
        rodadasPeriodo: rodadas.map((r) => ({
          tipoJogo: r.tipoJogo,
          valorApostadoCentavos: paraCentavos(r.valorApostado),
          valorPremioCentavos: paraCentavos(r.valorPremio),
          criadoEm: r.criadoEm,
        })),
        ledgerIncentivosPeriodo: ledgerIncentivos.map((l) => ({
          tipo: l.tipo as 'BONUS_CREDITO' | 'AJUSTE_ADMINISTRATIVO',
          valorCentavos: paraCentavos(l.valor),
          criadoEm: l.criadoEm,
        })),
        lancamentosEmpresaPeriodo: lancamentosCaixa.map(mapearLancamentoCaixaPrisma),
        passivoCarteirasDisponivelCentavos: paraCentavos(
          agregadoCarteiras._sum.saldoDisponivel ?? 0,
        ),
        passivoCarteirasBloqueadoCentavos: paraCentavos(
          agregadoCarteiras._sum.saldoBloqueado ?? 0,
        ),
        caixaAcumuladoHistorico: {
          depositosConfirmadosCentavos: paraCentavos(depositosHist._sum.valor ?? 0),
          aportesManuaisCentavos: aportesHistCent,
          saquesPagosCentavos: paraCentavos(saquesHist._sum.valor ?? 0),
          despesasOperacionaisCentavos: despesasHistCent,
          retiradasLucroCentavos: retiradasHistCent,
        },
      });
    },

    async criarLancamentoCaixa(comando) {
      const criado = await prisma.lancamentoCaixaEmpresa.create({
        data: {
          tipo: comando.tipo,
          categoria: comando.categoria,
          valor: formatarDecimalBrl(comando.valorCentavos),
          descricao: comando.descricao,
          dataReferencia: comando.dataReferencia,
          observacao: comando.observacao ?? null,
          criadoPorId: comando.criadoPorId,
        },
        include: { criadoPor: { select: { nomeCompleto: true } } },
      });

      return mapearLancamentoCaixaPrisma(criado);
    },

    async excluirLancamentoCaixa(id) {
      const removido = await prisma.lancamentoCaixaEmpresa.deleteMany({
        where: { id },
      });
      return removido.count > 0;
    },
  };
}
