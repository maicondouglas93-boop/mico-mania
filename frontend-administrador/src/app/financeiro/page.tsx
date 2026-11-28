'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  BookOpenCheck,
  Calendar,
  CircleDollarSign,
  Download,
  Landmark,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  CategoriaLancamentoCaixa,
  criarLancamentoCaixaAdmin,
  ErroApiAdmin,
  excluirLancamentoCaixaAdmin,
  obterResumoFinanceiroAdmin,
  ResumoFinanceiroCompleto,
  TipoLancamentoCaixa,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ESTILOS_TIPO_CAIXA,
  exportarParaCsv,
  ROTULOS_CATEGORIA_CAIXA,
  ROTULOS_JOGO,
  ROTULOS_ORIGEM_FLUXO,
  ROTULOS_TIPO_CAIXA,
} from '@/servicos/rotulosAdmin';

type AbaFinanceira = 'dre' | 'fluxo' | 'caixa';
type FiltroDirecao = 'TODAS' | 'ENTRADA' | 'SAIDA';

const CATEGORIAS_POR_TIPO: Record<TipoLancamentoCaixa, CategoriaLancamentoCaixa[]> = {
  SAIDA: [
    'MARKETING',
    'INFRAESTRUTURA',
    'TAXAS_GATEWAY',
    'EQUIPE',
    'IMPOSTOS',
    'OUTROS',
  ],
  RETIRADA_LUCRO: ['RETIRADA_SOCIO', 'OUTROS'],
  ENTRADA: ['APORTE_CAIXA', 'RECEITA_EXTRA', 'OUTROS'],
};

function obterDataHojeBr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function subtrairDiasBr(dias: number): string {
  const agora = new Date(Date.now() - dias * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(agora);
}

function inicioMesBr(): string {
  const hoje = obterDataHojeBr();
  return `${hoje.slice(0, 7)}-01`;
}

function formatarDiaCurto(isoDia: string): string {
  const partes = isoDia.split('-');
  if (partes.length !== 3) return isoDia;
  return `${partes[2]}/${partes[1]}`;
}

export default function PaginaFinanceiroAdmin() {
  const { token } = useAutenticacaoAdmin();

  const [dataInicio, setDataInicio] = useState<string>(() => subtrairDiasBr(29));
  const [dataFim, setDataFim] = useState<string>(() => obterDataHojeBr());
  const [resumo, setResumo] = useState<ResumoFinanceiroCompleto | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<AbaFinanceira>('dre');
  const [filtroDirecao, setFiltroDirecao] = useState<FiltroDirecao>('TODAS');

  // Formulário do Livro Caixa da Empresa
  const [tipoNovo, setTipoNovo] = useState<TipoLancamentoCaixa>('SAIDA');
  const [categoriaNova, setCategoriaNova] =
    useState<CategoriaLancamentoCaixa>('MARKETING');
  const [valorNovo, setValorNovo] = useState('');
  const [descricaoNova, setDescricaoNova] = useState('');
  const [dataReferenciaNova, setDataReferenciaNova] = useState<string>(() =>
    obterDataHojeBr(),
  );
  const [observacaoNova, setObservacaoNova] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [avisoSucesso, setAvisoSucesso] = useState<string | null>(null);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  const carregarFinanceiro = useCallback(
    async (inicioParam?: string, fimParam?: string) => {
      if (!token) return;
      setCarregando(true);
      setErro(null);

      try {
        const dados = await obterResumoFinanceiroAdmin(token, {
          dataInicio: (inicioParam ?? dataInicio) || undefined,
          dataFim: (fimParam ?? dataFim) || undefined,
        });
        setResumo(dados);
      } catch (err) {
        setErro(
          err instanceof ErroApiAdmin
            ? err.message
            : 'Erro ao carregar dados financeiros.',
        );
      } finally {
        setCarregando(false);
      }
    },
    [token, dataInicio, dataFim],
  );

  useEffect(() => {
    void carregarFinanceiro();
  }, [carregarFinanceiro]);

  function aplicarAtalhoPeriodo(inicio: string, fim: string) {
    setDataInicio(inicio);
    setDataFim(fim);
    void carregarFinanceiro(inicio, fim);
  }

  function aoAlterarTipoLancamento(novoTipo: TipoLancamentoCaixa) {
    setTipoNovo(novoTipo);
    const opcoesValidas = CATEGORIAS_POR_TIPO[novoTipo];
    if (!opcoesValidas.includes(categoriaNova)) {
      setCategoriaNova(opcoesValidas[0]);
    }
  }

  async function lidarComCriarLancamento(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) return;

    const valorNum = Number(valorNovo.replace(',', '.'));
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErro('Informe um valor válido maior que zero.');
      return;
    }

    setSalvando(true);
    setErro(null);
    setAvisoSucesso(null);

    try {
      await criarLancamentoCaixaAdmin(token, {
        tipo: tipoNovo,
        categoria: categoriaNova,
        valor: valorNum,
        descricao: descricaoNova.trim(),
        dataReferencia: dataReferenciaNova,
        observacao: observacaoNova.trim() || undefined,
      });

      setValorNovo('');
      setDescricaoNova('');
      setObservacaoNova('');
      setAvisoSucesso('Lançamento registrado no livro caixa da empresa.');
      await carregarFinanceiro();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Não foi possível registrar o lançamento.',
      );
    } finally {
      setSalvando(false);
    }
  }

  async function lidarComExcluirLancamento(id: string) {
    if (!token) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm('Deseja realmente excluir este lançamento do livro caixa?')
    ) {
      return;
    }

    setExcluindoId(id);
    setErro(null);
    setAvisoSucesso(null);

    try {
      await excluirLancamentoCaixaAdmin(token, id);
      setAvisoSucesso('Lançamento removido do livro caixa.');
      await carregarFinanceiro();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao excluir lançamento.',
      );
    } finally {
      setExcluindoId(null);
    }
  }

  function lidarComExportarCsv() {
    if (!resumo) return;
    exportarParaCsv(
      `financeiro-mico-mania-${dataInicio || 'inicio'}-a-${dataFim || 'hoje'}.csv`,
      [
        'Data',
        'Direção',
        'Origem',
        'Categoria',
        'Descrição',
        'Titular / Responsável',
        'Valor (BRL)',
      ],
      resumo.movimentacoesCaixa.map((m) => [
        formatarDataHora(m.data),
        m.direcao === 'ENTRADA' ? 'Entrada' : 'Saída',
        ROTULOS_ORIGEM_FLUXO[m.origem] ?? m.origem,
        ROTULOS_CATEGORIA_CAIXA[m.categoria as CategoriaLancamentoCaixa] ??
          m.categoria,
        m.descricao,
        m.usuarioNome ?? '',
        (m.direcao === 'ENTRADA' ? m.valor : -m.valor).toFixed(2),
      ]),
    );
  }

  const movimentacoesFiltradas = useMemo(() => {
    if (!resumo) return [];
    if (filtroDirecao === 'TODAS') return resumo.movimentacoesCaixa;
    return resumo.movimentacoesCaixa.filter((m) => m.direcao === filtroDirecao);
  }, [resumo, filtroDirecao]);

  const totalFiltradoMovimentacoes = useMemo(() => {
    return movimentacoesFiltradas.reduce(
      (acc, m) => acc + (m.direcao === 'ENTRADA' ? m.valor : -m.valor),
      0,
    );
  }, [movimentacoesFiltradas]);

  const maiorValorSerie = useMemo(() => {
    if (!resumo || resumo.serieDiaria.length === 0) return 1;
    let max = 1;
    for (const d of resumo.serieDiaria) {
      const ent = d.entradasPix + d.aportes;
      const sai = d.saidasSaques + d.despesas + d.retiradas;
      const luc = Math.abs(d.lucroLiquido);
      max = Math.max(max, ent, sai, luc);
    }
    return max;
  }, [resumo]);

  const hojeStr = obterDataHojeBr();

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Centro Financeiro — Lucros, Entradas &amp; Saídas
          </h1>
          <p className="text-sm text-stone-400">
            Controle completo de fluxo de caixa Pix, GGR/NGR dos jogos, passivo
            em carteiras e despesas operacionais da empresa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={lidarComExportarCsv}
            disabled={!resumo || resumo.movimentacoesCaixa.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-3.5 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50 disabled:opacity-40"
          >
            <Download className="h-4 w-4 text-amber-300" />
            Exportar CSV
          </button>

          <button
            type="button"
            onClick={() => void carregarFinanceiro()}
            disabled={carregando}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-4 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50"
          >
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Filtros de Período */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-400">
            <Calendar className="h-3.5 w-3.5 text-amber-400" />
            Período:
          </span>
          <button
            type="button"
            onClick={() => aplicarAtalhoPeriodo(hojeStr, hojeStr)}
            className="rounded-lg border border-stone-700 bg-[#0d0c10] px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-amber-400/60"
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => aplicarAtalhoPeriodo(subtrairDiasBr(6), hojeStr)}
            className="rounded-lg border border-stone-700 bg-[#0d0c10] px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-amber-400/60"
          >
            7 dias
          </button>
          <button
            type="button"
            onClick={() => aplicarAtalhoPeriodo(subtrairDiasBr(29), hojeStr)}
            className="rounded-lg border border-stone-700 bg-[#0d0c10] px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-amber-400/60"
          >
            30 dias
          </button>
          <button
            type="button"
            onClick={() => aplicarAtalhoPeriodo(inicioMesBr(), hojeStr)}
            className="rounded-lg border border-stone-700 bg-[#0d0c10] px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-amber-400/60"
          >
            Este mês
          </button>
          <button
            type="button"
            onClick={() => aplicarAtalhoPeriodo('', '')}
            className="rounded-lg border border-stone-700 bg-[#0d0c10] px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-amber-400/60"
          >
            Todo período
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5 text-stone-400">
            De
            <input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="rounded-lg border border-stone-700 bg-[#0c0b0e] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-1.5 text-stone-400">
            Até
            <input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="rounded-lg border border-stone-700 bg-[#0c0b0e] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => void carregarFinanceiro()}
            className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-300"
          >
            Aplicar
          </button>
        </div>
      </div>

      {erro && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {erro}
        </div>
      )}

      {avisoSucesso && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {avisoSucesso}
        </div>
      )}

      {resumo && (
        <>
          {/* Fileira 1: Entradas, Saídas, GGR, Lucro Líquido */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-emerald-500/30 bg-[#121916] p-5">
              <div className="flex items-center justify-between text-xs text-emerald-300">
                <span className="font-semibold uppercase tracking-wider">
                  Entradas no Período
                </span>
                <ArrowDownLeft className="h-4 w-4" />
              </div>
              <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-emerald-400">
                {formatarBrl(resumo.entradas.totalEntradasCaixa)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-stone-400">
                Pix {formatarBrl(resumo.entradas.depositosConfirmadosValor)} (
                {resumo.entradas.depositosConfirmadosQtd}×) • Aportes{' '}
                {formatarBrl(resumo.entradas.aportesManuaisValor)}
              </p>
            </div>

            <div className="rounded-2xl border border-rose-500/30 bg-[#1a1215] p-5">
              <div className="flex items-center justify-between text-xs text-rose-300">
                <span className="font-semibold uppercase tracking-wider">
                  Saídas no Período
                </span>
                <ArrowUpRight className="h-4 w-4" />
              </div>
              <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-rose-400">
                {formatarBrl(resumo.saidas.totalSaidasCaixa)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-stone-400">
                Saques {formatarBrl(resumo.saidas.saquesPagosValor)} • Desp.{' '}
                {formatarBrl(resumo.saidas.despesasOperacionaisValor)} • Ret.{' '}
                {formatarBrl(resumo.saidas.retiradasLucroValor)}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-[#151218] p-5">
              <div className="flex items-center justify-between text-xs text-amber-300">
                <span className="font-semibold uppercase tracking-wider">
                  Lucro Bruto Jogos (GGR)
                </span>
                <TrendingUp className="h-4 w-4" />
              </div>
              <p
                className={`tabular-nums mt-2 font-mono text-2xl font-bold ${
                  resumo.jogos.ggr >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatarBrl(resumo.jogos.ggr)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-stone-400">
                Margem real {resumo.jogos.margemRealPercentual}% •{' '}
                {resumo.jogos.totalRodadas} rodadas
              </p>
            </div>

            <div className="rounded-2xl border border-amber-400/40 bg-[#16131a] p-5">
              <div className="flex items-center justify-between text-xs text-amber-200">
                <span className="font-semibold uppercase tracking-wider">
                  Lucro Líquido Operacional
                </span>
                <CircleDollarSign className="h-4 w-4 text-amber-400" />
              </div>
              <p
                className={`tabular-nums mt-2 font-mono text-2xl font-bold ${
                  resumo.lucros.lucroLiquidoOperacional >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {formatarBrl(resumo.lucros.lucroLiquidoOperacional)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-stone-400">
                NGR {formatarBrl(resumo.jogos.ngr)} − Despesas{' '}
                {formatarBrl(resumo.saidas.despesasOperacionaisValor)}
              </p>
            </div>
          </div>

          {/* Fileira 2: Caixa do período, Caixa acumulado, Passivo, Caixa Livre */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span>Fluxo de Caixa no Período</span>
                <BarChart3 className="h-4 w-4 text-sky-400" />
              </div>
              <p
                className={`tabular-nums mt-1 font-mono text-xl font-bold ${
                  resumo.lucros.saldoCaixaPeriodo >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {formatarBrl(resumo.lucros.saldoCaixaPeriodo)}
              </p>
              <p className="tabular-nums text-[11px] text-stone-400">
                Pix líquido: {formatarBrl(resumo.lucros.fluxoCaixaOperacional)}
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span>Caixa Acumulado (Total)</span>
                <Landmark className="h-4 w-4 text-amber-400" />
              </div>
              <p className="tabular-nums mt-1 font-mono text-xl font-bold text-white">
                {formatarBrl(resumo.lucros.saldoCaixaAcumuladoTotal)}
              </p>
              <p className="tabular-nums text-[11px] text-stone-400">
                Histórico líquido na conta
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span>Passivo em Carteiras</span>
                <Wallet className="h-4 w-4 text-amber-400" />
              </div>
              <p className="tabular-nums mt-1 font-mono text-xl font-bold text-amber-300">
                {formatarBrl(resumo.lucros.passivoCarteirasTotal)}
              </p>
              <p className="tabular-nums text-[11px] text-stone-400">
                Livre {formatarBrl(resumo.lucros.passivoCarteirasDisponivel)} • Bloq.{' '}
                {formatarBrl(resumo.lucros.passivoCarteirasBloqueado)}
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span>Caixa Livre Estimado</span>
                <CircleDollarSign className="h-4 w-4 text-emerald-400" />
              </div>
              <p
                className={`tabular-nums mt-1 font-mono text-xl font-bold ${
                  resumo.lucros.caixaLivreEstimado >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {formatarBrl(resumo.lucros.caixaLivreEstimado)}
              </p>
              <p className="tabular-nums text-[11px] text-stone-400">
                Caixa acumulado − Passivo jogadores
              </p>
            </div>
          </div>

          {/* Gráfico Visual Diário: Entradas × Saídas × Lucro */}
          <section className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Evolução Diária — Entradas × Saídas × Lucro Líquido
                </h2>
                <p className="text-xs text-stone-400">
                  Comparativo por dia civil (horário de Brasília) dentro do filtro
                  selecionado.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-stone-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                  Entradas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" />
                  Saídas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                  Lucro Líquido
                </span>
              </div>
            </div>

            {resumo.serieDiaria.length === 0 ? (
              <p className="mt-4 text-sm text-stone-400">
                Nenhuma movimentação registrada no período selecionado.
              </p>
            ) : (
              <div className="mt-5 space-y-3">
                {resumo.serieDiaria.slice(-14).map((dia) => {
                  const entDia = dia.entradasPix + dia.aportes;
                  const saiDia =
                    dia.saidasSaques + dia.despesas + dia.retiradas;
                  const wEnt = Math.round((entDia / maiorValorSerie) * 100);
                  const wSai = Math.round((saiDia / maiorValorSerie) * 100);
                  const wLuc = Math.round(
                    (Math.abs(dia.lucroLiquido) / maiorValorSerie) * 100,
                  );

                  return (
                    <div
                      key={dia.data}
                      className="rounded-xl border border-stone-800/80 bg-[#0d0c10] p-3"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-white">
                          {formatarDiaCurto(dia.data)}
                        </span>
                        <div className="tabular-nums flex flex-wrap items-center gap-3 font-mono text-[11px]">
                          <span className="text-emerald-400">
                            +{formatarBrl(entDia)}
                          </span>
                          <span className="text-rose-400">
                            −{formatarBrl(saiDia)}
                          </span>
                          <span
                            className={
                              dia.lucroLiquido >= 0
                                ? 'text-amber-300'
                                : 'text-rose-300'
                            }
                          >
                            Lucro: {formatarBrl(dia.lucroLiquido)}
                          </span>
                        </div>
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-3">
                        <div className="h-2 overflow-hidden rounded-full bg-stone-800">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${Math.min(100, wEnt)}%` }}
                          />
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-stone-800">
                          <div
                            className="h-full rounded-full bg-rose-400"
                            style={{ width: `${Math.min(100, wSai)}%` }}
                          />
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-stone-800">
                          <div
                            className={`h-full rounded-full ${
                              dia.lucroLiquido >= 0
                                ? 'bg-amber-400'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, wLuc)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Navegação por Abas */}
          <div className="flex flex-wrap gap-2 border-b border-stone-800 pb-3">
            <button
              type="button"
              onClick={() => setAbaAtiva('dre')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                abaAtiva === 'dre'
                  ? 'bg-amber-400 text-stone-950'
                  : 'border border-stone-700 bg-[#141218] text-stone-300 hover:border-amber-400/50'
              }`}
            >
              DRE &amp; Lucro por Jogo
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('fluxo')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                abaAtiva === 'fluxo'
                  ? 'bg-amber-400 text-stone-950'
                  : 'border border-stone-700 bg-[#141218] text-stone-300 hover:border-amber-400/50'
              }`}
            >
              Entradas &amp; Saídas ({resumo.movimentacoesCaixa.length})
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('caixa')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                abaAtiva === 'caixa'
                  ? 'bg-amber-400 text-stone-950'
                  : 'border border-stone-700 bg-[#141218] text-stone-300 hover:border-amber-400/50'
              }`}
            >
              Livro Caixa — Despesas &amp; Retiradas (
              {resumo.lancamentosEmpresa.length})
            </button>
          </div>

          {/* Aba 1: DRE & Lucro por Jogo */}
          {abaAtiva === 'dre' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
                <h3 className="text-base font-bold text-white">
                  DRE Gerencial do Período
                </h3>
                <div className="mt-4 divide-y divide-stone-800/80 text-xs">
                  <div className="flex justify-between py-2.5 text-stone-300">
                    <span>Volume Total Apostado</span>
                    <span className="tabular-nums font-mono font-semibold text-white">
                      {formatarBrl(resumo.jogos.totalApostado)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 text-stone-300">
                    <span>(−) Prêmios Pagos aos Jogadores</span>
                    <span className="tabular-nums font-mono text-rose-300">
                      −{formatarBrl(resumo.jogos.totalPremios)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 font-semibold text-amber-300">
                    <span>(=) Lucro Bruto de Jogos (GGR)</span>
                    <span className="tabular-nums font-mono">
                      {formatarBrl(resumo.jogos.ggr)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 text-stone-300">
                    <span>(−) Bônus &amp; Indicações Concedidos</span>
                    <span className="tabular-nums font-mono text-rose-300">
                      −{formatarBrl(resumo.jogos.bonusConcedidos)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 text-stone-300">
                    <span>(−) Ajustes Manuais em Carteiras</span>
                    <span className="tabular-nums font-mono text-rose-300">
                      −{formatarBrl(resumo.jogos.ajustesManuais)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 font-semibold text-white">
                    <span>(=) Receita Líquida de Jogos (NGR)</span>
                    <span className="tabular-nums font-mono">
                      {formatarBrl(resumo.jogos.ngr)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 text-stone-300">
                    <span>(−) Despesas Operacionais (Livro Caixa)</span>
                    <span className="tabular-nums font-mono text-rose-300">
                      −{formatarBrl(resumo.saidas.despesasOperacionaisValor)}
                    </span>
                  </div>
                  <div className="flex justify-between py-3 text-sm font-bold">
                    <span className="text-white">(=) Lucro Líquido Operacional</span>
                    <span
                      className={`tabular-nums font-mono ${
                        resumo.lucros.lucroLiquidoOperacional >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {formatarBrl(resumo.lucros.lucroLiquidoOperacional)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 text-stone-400">
                    <span>(−) Retiradas de Lucro (Sócios)</span>
                    <span className="tabular-nums font-mono text-amber-300">
                      −{formatarBrl(resumo.saidas.retiradasLucroValor)}
                    </span>
                  </div>
                </div>
              </section>

              <section className="space-y-6">
                <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
                  <h3 className="text-base font-bold text-white">
                    Despesas por Categoria
                  </h3>
                  {resumo.despesasPorCategoria.length === 0 ? (
                    <p className="mt-3 text-xs text-stone-400">
                      Nenhuma despesa operacional lançada no período.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-2.5">
                      {resumo.despesasPorCategoria.map((item) => (
                        <div
                          key={item.categoria}
                          className="flex items-center justify-between rounded-xl border border-stone-800 bg-[#0d0c10] px-4 py-2.5 text-xs"
                        >
                          <span className="text-stone-200">
                            {ROTULOS_CATEGORIA_CAIXA[item.categoria]} (
                            {item.quantidade}×)
                          </span>
                          <span className="tabular-nums font-mono font-bold text-rose-300">
                            {formatarBrl(item.valor)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
                  <h3 className="text-base font-bold text-white">
                    Lucro por Modalidade no Período
                  </h3>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-stone-800 text-stone-400">
                          <th className="py-2 pr-3">Jogo</th>
                          <th className="py-2 pr-3 text-right">Apostado</th>
                          <th className="py-2 pr-3 text-right">GGR</th>
                          <th className="py-2 text-right">Margem</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-800/70">
                        {resumo.lucroPorJogo.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-4 text-center text-stone-400"
                            >
                              Sem rodadas no período.
                            </td>
                          </tr>
                        ) : (
                          resumo.lucroPorJogo.map((jogo) => (
                            <tr key={jogo.tipoJogo}>
                              <td className="py-2.5 pr-3 font-medium text-white">
                                {ROTULOS_JOGO[jogo.tipoJogo]}
                              </td>
                              <td className="tabular-nums py-2.5 pr-3 text-right font-mono text-stone-300">
                                {formatarBrl(jogo.totalApostado)}
                              </td>
                              <td
                                className={`tabular-nums py-2.5 pr-3 text-right font-mono font-bold ${
                                  jogo.ggr >= 0
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                                }`}
                              >
                                {formatarBrl(jogo.ggr)}
                              </td>
                              <td className="tabular-nums py-2.5 text-right font-mono text-amber-300">
                                {jogo.margemPercentual}%
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* Aba 2: Entradas & Saídas */}
          {abaAtiva === 'fluxo' && (
            <section className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {(['TODAS', 'ENTRADA', 'SAIDA'] as FiltroDirecao[]).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setFiltroDirecao(dir)}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                        filtroDirecao === dir
                          ? 'bg-amber-400 text-stone-950'
                          : 'border border-stone-700 bg-[#0d0c10] text-stone-300 hover:border-amber-400/50'
                      }`}
                    >
                      {dir === 'TODAS'
                        ? 'Todas'
                        : dir === 'ENTRADA'
                          ? 'Somente Entradas'
                          : 'Somente Saídas'}
                    </button>
                  ))}
                </div>

                <p className="tabular-nums text-xs text-stone-300">
                  Saldo listado:{' '}
                  <strong
                    className={`font-mono ${
                      totalFiltradoMovimentacoes >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {formatarBrl(totalFiltradoMovimentacoes)}
                  </strong>
                </p>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-800 text-stone-400">
                      <th className="py-2.5 pr-4">Data</th>
                      <th className="py-2.5 pr-4">Origem</th>
                      <th className="py-2.5 pr-4">Categoria</th>
                      <th className="py-2.5 pr-4">Descrição</th>
                      <th className="py-2.5 pr-4">Pessoa / Admin</th>
                      <th className="py-2.5 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-800/70">
                    {movimentacoesFiltradas.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-6 text-center text-stone-400"
                        >
                          Nenhuma entrada ou saída encontrada para esse filtro.
                        </td>
                      </tr>
                    ) : (
                      movimentacoesFiltradas.map((mov) => (
                        <tr key={mov.id}>
                          <td className="tabular-nums py-3 pr-4 text-stone-400">
                            {formatarDataHora(mov.data)}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                                mov.direcao === 'ENTRADA'
                                  ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/35'
                                  : 'bg-rose-500/15 text-rose-300 ring-rose-500/35'
                              }`}
                            >
                              {ROTULOS_ORIGEM_FLUXO[mov.origem] ?? mov.origem}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-stone-300">
                            {ROTULOS_CATEGORIA_CAIXA[
                              mov.categoria as CategoriaLancamentoCaixa
                            ] ?? mov.categoria}
                          </td>
                          <td className="py-3 pr-4 text-white">{mov.descricao}</td>
                          <td className="py-3 pr-4 text-stone-400">
                            {mov.usuarioNome ?? '—'}
                          </td>
                          <td
                            className={`tabular-nums py-3 text-right font-mono font-bold ${
                              mov.direcao === 'ENTRADA'
                                ? 'text-emerald-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {mov.direcao === 'ENTRADA' ? '+' : '−'}
                            {formatarBrl(mov.valor)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Aba 3: Livro Caixa (Despesas, Aportes e Retiradas) */}
          {abaAtiva === 'caixa' && (
            <div className="grid gap-6 lg:grid-cols-5">
              <form
                onSubmit={(e) => void lidarComCriarLancamento(e)}
                className="space-y-4 rounded-2xl border border-stone-800 bg-[#141218]/90 p-6 lg:col-span-2"
              >
                <div className="flex items-center gap-2 text-base font-bold text-white">
                  <BookOpenCheck className="h-4 w-4 text-amber-400" />
                  Novo Lançamento no Caixa
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-300">
                    Tipo de movimentação
                  </label>
                  <select
                    value={tipoNovo}
                    onChange={(e) =>
                      aoAlterarTipoLancamento(e.target.value as TipoLancamentoCaixa)
                    }
                    className="w-full rounded-xl border border-stone-700 bg-[#0c0b0e] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="SAIDA">Despesa Operacional (Saída)</option>
                    <option value="RETIRADA_LUCRO">
                      Retirada de Lucro / Sócio (Saída)
                    </option>
                    <option value="ENTRADA">Aporte / Receita Extra (Entrada)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-300">
                    Categoria
                  </label>
                  <select
                    value={categoriaNova}
                    onChange={(e) =>
                      setCategoriaNova(e.target.value as CategoriaLancamentoCaixa)
                    }
                    className="w-full rounded-xl border border-stone-700 bg-[#0c0b0e] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    {CATEGORIAS_POR_TIPO[tipoNovo].map((cat) => (
                      <option key={cat} value={cat}>
                        {ROTULOS_CATEGORIA_CAIXA[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-300">
                      Valor (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="150.00"
                      value={valorNovo}
                      onChange={(e) => setValorNovo(e.target.value)}
                      className="w-full rounded-xl border border-stone-700 bg-[#0c0b0e] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-300">
                      Data de referência
                    </label>
                    <input
                      type="date"
                      required
                      value={dataReferenciaNova}
                      onChange={(e) => setDataReferenciaNova(e.target.value)}
                      className="w-full rounded-xl border border-stone-700 bg-[#0c0b0e] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-300">
                    Descrição
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={200}
                    placeholder="Ex.: Tráfego pago Meta Ads / Servidor Render"
                    value={descricaoNova}
                    onChange={(e) => setDescricaoNova(e.target.value)}
                    className="w-full rounded-xl border border-stone-700 bg-[#0c0b0e] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-300">
                    Observação (opcional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={observacaoNova}
                    onChange={(e) => setObservacaoNova(e.target.value)}
                    placeholder="Comprovante, referência ou anotação interna..."
                    className="w-full rounded-xl border border-stone-700 bg-[#0c0b0e] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={salvando}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-stone-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {salvando ? 'Salvando...' : 'Registrar no Livro Caixa'}
                </button>
              </form>

              <section className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-6 lg:col-span-3">
                <h3 className="text-base font-bold text-white">
                  Lançamentos Manuais no Período
                </h3>
                <p className="text-xs text-stone-400">
                  Despesas operacionais, aportes de capital e retiradas de lucro
                  registrados pelos administradores.
                </p>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-stone-800 text-stone-400">
                        <th className="py-2.5 pr-3">Data</th>
                        <th className="py-2.5 pr-3">Tipo</th>
                        <th className="py-2.5 pr-3">Categoria / Descrição</th>
                        <th className="py-2.5 pr-3 text-right">Valor</th>
                        <th className="py-2.5 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-800/70">
                      {resumo.lancamentosEmpresa.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-6 text-center text-stone-400"
                          >
                            Nenhum lançamento manual neste período.
                          </td>
                        </tr>
                      ) : (
                        resumo.lancamentosEmpresa.map((item) => (
                          <tr key={item.id}>
                            <td className="tabular-nums py-3 pr-3 text-stone-400">
                              {formatarDiaCurto(
                                item.dataReferencia.slice(0, 10),
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              <span
                                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${ESTILOS_TIPO_CAIXA[item.tipo]}`}
                              >
                                {ROTULOS_TIPO_CAIXA[item.tipo]}
                              </span>
                            </td>
                            <td className="py-3 pr-3">
                              <p className="font-semibold text-white">
                                {item.descricao}
                              </p>
                              <p className="text-[11px] text-stone-400">
                                {ROTULOS_CATEGORIA_CAIXA[item.categoria]}
                                {item.criadoPorNome
                                  ? ` • ${item.criadoPorNome}`
                                  : ''}
                              </p>
                            </td>
                            <td
                              className={`tabular-nums py-3 pr-3 text-right font-mono font-bold ${
                                item.tipo === 'ENTRADA'
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {item.tipo === 'ENTRADA' ? '+' : '−'}
                              {formatarBrl(item.valor)}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  void lidarComExcluirLancamento(item.id)
                                }
                                disabled={excluindoId === item.id}
                                aria-label={`Excluir lançamento ${item.descricao}`}
                                className="inline-flex items-center rounded-lg border border-stone-700 p-1.5 text-stone-400 hover:border-rose-500/60 hover:text-rose-300 disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
