'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  obterResumoFinanceiroAdmin,
} from '@/servicos/apiAdmin';
import {
  formatarDiaCurto,
  obterDataHojeBr,
  subtrairDiasBr,
} from '@/servicos/datasFinanceiro';
import { formatarBrl } from '@/servicos/formatacao';
import {
  exportarParaCsv,
  ROTULOS_CATEGORIA_CAIXA,
  ROTULOS_JOGO,
} from '@/servicos/rotulosAdmin';

type ResumoFinanceiro = Awaited<ReturnType<typeof obterResumoFinanceiroAdmin>>;

export default function PaginaRelatoriosFinanceiro() {
  const { token } = useAutenticacaoAdmin();
  const [dataInicio, setDataInicio] = useState(subtrairDiasBr(29));
  const [dataFim, setDataFim] = useState(obterDataHojeBr());
  const [resumo, setResumo] = useState<ResumoFinanceiro | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const dados = await obterResumoFinanceiroAdmin(token, {
        dataInicio: dataInicio || undefined,
        dataFim: dataFim || undefined,
      });
      setResumo(dados);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível gerar os relatórios financeiros.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, dataInicio, dataFim]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800/90 bg-[#131117] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-stone-400">Competência do relatório:</span>
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1 text-white"
          />
          <span className="text-stone-500">até</span>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1 text-white"
          />
        </div>
        <button
          type="button"
          onClick={() => void carregar()}
          disabled={carregando}
          className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1 font-semibold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
          />
          Gerar Relatórios
        </button>
      </div>

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      {resumo && (
        <div className="grid gap-5 lg:grid-cols-2">
          <PainelSecao
            titulo="DRE Gerencial do Período"
            subtitulo="Demonstrativo de resultado operacional"
            acoes={
              <button
                type="button"
                onClick={() => {
                  exportarParaCsv(
                    `dre-${dataInicio || 'inicio'}-a-${dataFim || 'hoje'}.csv`,
                    ['Linha DRE', 'Valor (BRL)'],
                    [
                      ['Volume Total Apostado', resumo.jogos.totalApostado.toFixed(2)],
                      ['(-) Prêmios Pagos', (-resumo.jogos.totalPremios).toFixed(2)],
                      ['(=) GGR', resumo.jogos.ggr.toFixed(2)],
                      ['(-) Bônus Concedidos', (-resumo.jogos.bonusConcedidos).toFixed(2)],
                      ['(-) Ajustes Manuais', (-resumo.jogos.ajustesManuais).toFixed(2)],
                      ['(=) NGR', resumo.jogos.ngr.toFixed(2)],
                      [
                        '(-) Despesas Operacionais',
                        (-resumo.saidas.despesasOperacionaisValor).toFixed(2),
                      ],
                      [
                        '(=) Lucro Líquido Operacional',
                        resumo.lucros.lucroLiquidoOperacional.toFixed(2),
                      ],
                      [
                        '(-) Retiradas de Lucro',
                        (-resumo.saidas.retiradasLucroValor).toFixed(2),
                      ],
                    ],
                  );
                }}
                className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-300 hover:border-amber-400/40 hover:text-amber-300"
              >
                <Download className="h-3 w-3" />
                Exportar DRE
              </button>
            }
          >
            <div className="divide-y divide-stone-800/80 text-xs">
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
              <div className="flex justify-between py-3 text-sm font-semibold">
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
          </PainelSecao>

          <PainelSecao
            titulo="Rentabilidade por Jogo"
            subtitulo="Receita bruta (GGR) e margem observada no período"
            semPadding
            acoes={
              <button
                type="button"
                disabled={resumo.lucroPorJogo.length === 0}
                onClick={() =>
                  exportarParaCsv(
                    `lucro-jogos-${dataInicio || 'inicio'}-a-${dataFim || 'hoje'}.csv`,
                    ['Jogo', 'Apostado', 'GGR'],
                    resumo.lucroPorJogo.map((j) => [
                      ROTULOS_JOGO[j.tipoJogo] ?? j.tipoJogo,
                      j.totalApostado.toFixed(2),
                      j.ggr.toFixed(2),
                    ]),
                  )
                }
                className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-300 hover:border-amber-400/40 hover:text-amber-300 disabled:opacity-40"
              >
                <Download className="h-3 w-3" />
                Exportar Jogos
              </button>
            }
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
                <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Jogo</th>
                    <th className="px-4 py-3 font-medium text-right">
                      Apostado
                    </th>
                    <th className="px-4 py-3 font-medium text-right">GGR</th>
                    <th className="px-4 py-3 font-medium text-right">Margem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60">
                  {resumo.lucroPorJogo.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-stone-500"
                      >
                        Sem rodadas no intervalo selecionado.
                      </td>
                    </tr>
                  ) : (
                    resumo.lucroPorJogo.map((item) => {
                      const margem =
                        item.totalApostado > 0
                          ? (item.ggr / item.totalApostado) * 100
                          : 0;
                      return (
                        <tr key={item.tipoJogo} className="hover:bg-stone-900/40">
                          <td className="px-4 py-3 font-medium text-stone-100">
                            {ROTULOS_JOGO[item.tipoJogo] ?? item.tipoJogo}
                          </td>
                          <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                            {formatarBrl(item.totalApostado)}
                          </td>
                          <td
                            className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                              item.ggr >= 0
                                ? 'text-emerald-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {formatarBrl(item.ggr)}
                          </td>
                          <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                            {margem.toFixed(2)}%
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </PainelSecao>

          <PainelSecao
            titulo="Série Diária Consolidada"
            subtitulo="Entradas PIX, aportes, saques, despesas e lucro por dia civil"
            semPadding
            acoes={
              <button
                type="button"
                disabled={resumo.serieDiaria.length === 0}
                onClick={() =>
                  exportarParaCsv(
                    `serie-diaria-${dataInicio || 'inicio'}-a-${dataFim || 'hoje'}.csv`,
                    [
                      'Data',
                      'Entradas PIX',
                      'Aportes',
                      'Saques',
                      'Despesas',
                      'Retiradas',
                      'Lucro Líquido',
                    ],
                    resumo.serieDiaria.map((d) => [
                      d.data,
                      d.entradasPix.toFixed(2),
                      d.aportes.toFixed(2),
                      d.saidasSaques.toFixed(2),
                      d.despesas.toFixed(2),
                      d.retiradas.toFixed(2),
                      d.lucroLiquido.toFixed(2),
                    ]),
                  )
                }
                className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-300 hover:border-amber-400/40 hover:text-amber-300 disabled:opacity-40"
              >
                <Download className="h-3 w-3" />
                Exportar Série
              </button>
            }
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
                <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Dia</th>
                    <th className="px-4 py-3 font-medium text-right">
                      Entradas
                    </th>
                    <th className="px-4 py-3 font-medium text-right">Saídas</th>
                    <th className="px-4 py-3 font-medium text-right">Lucro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60">
                  {resumo.serieDiaria.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-stone-500"
                      >
                        Nenhuma série diária no período.
                      </td>
                    </tr>
                  ) : (
                    resumo.serieDiaria.map((d) => (
                      <tr key={d.data} className="hover:bg-stone-900/40">
                        <td className="px-4 py-3 font-mono text-stone-200">
                          {formatarDiaCurto(d.data)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono text-emerald-400">
                          {formatarBrl(d.entradasPix + d.aportes)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono text-rose-400">
                          {formatarBrl(d.saidasSaques + d.despesas + d.retiradas)}
                        </td>
                        <td
                          className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                            d.lucroLiquido >= 0
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatarBrl(d.lucroLiquido)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </PainelSecao>

          <PainelSecao
            titulo="Distribuição de Despesas"
            subtitulo="Totais lançados por categoria operacional"
            acoes={
              <button
                type="button"
                disabled={resumo.despesasPorCategoria.length === 0}
                onClick={() =>
                  exportarParaCsv(
                    `despesas-categorias-${dataInicio || 'inicio'}-a-${dataFim || 'hoje'}.csv`,
                    ['Categoria', 'Quantidade', 'Valor (BRL)'],
                    resumo.despesasPorCategoria.map((c) => [
                      ROTULOS_CATEGORIA_CAIXA[c.categoria],
                      c.quantidade,
                      c.valor.toFixed(2),
                    ]),
                  )
                }
                className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-300 hover:border-amber-400/40 hover:text-amber-300 disabled:opacity-40"
              >
                <Download className="h-3 w-3" />
                Exportar Despesas
              </button>
            }
          >
            {resumo.despesasPorCategoria.length === 0 ? (
              <p className="text-xs text-stone-500">
                Nenhuma despesa registrada neste período.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {resumo.despesasPorCategoria.map((c) => (
                  <div
                    key={c.categoria}
                    className="flex items-center justify-between border-b border-stone-800/70 pb-2 last:border-0 last:pb-0"
                  >
                    <span className="text-stone-200">
                      {ROTULOS_CATEGORIA_CAIXA[c.categoria]} ({c.quantidade}×)
                    </span>
                    <span className="tabular-nums font-mono font-semibold text-rose-300">
                      {formatarBrl(c.valor)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </PainelSecao>
        </div>
      )}
    </div>
  );
}
