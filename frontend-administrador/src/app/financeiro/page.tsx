'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, RefreshCw } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  obterResumoFinanceiroAdmin,
} from '@/servicos/apiAdmin';
import {
  formatarDiaCurto,
  inicioMesBr,
  obterDataHojeBr,
  subtrairDiasBr,
} from '@/servicos/datasFinanceiro';
import { formatarBrl } from '@/servicos/formatacao';
import {
  ROTULOS_CATEGORIA_CAIXA,
  ROTULOS_JOGO,
} from '@/servicos/rotulosAdmin';

type ResumoFinanceiro = Awaited<ReturnType<typeof obterResumoFinanceiroAdmin>>;

export default function PaginaFinanceiroVisaoGeral() {
  const { token } = useAutenticacaoAdmin();
  const [dataInicio, setDataInicio] = useState(subtrairDiasBr(29));
  const [dataFim, setDataFim] = useState(obterDataHojeBr());
  const [resumo, setResumo] = useState<ResumoFinanceiro | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(
    async (ini?: string, fim?: string) => {
      if (!token) return;
      setCarregando(true);
      setErro(null);
      const inicioEfetivo = ini !== undefined ? ini : dataInicio;
      const fimEfetivo = fim !== undefined ? fim : dataFim;
      try {
        const dados = await obterResumoFinanceiroAdmin(token, {
          dataInicio: inicioEfetivo || undefined,
          dataFim: fimEfetivo || undefined,
        });
        setResumo(dados);
      } catch (e) {
        setErro(
          e instanceof ErroApiAdmin
            ? e.message
            : 'Erro ao carregar o resumo financeiro.',
        );
      } finally {
        setCarregando(false);
      }
    },
    [token, dataInicio, dataFim],
  );

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function aplicarAtalho(ini: string, fim: string) {
    setDataInicio(ini);
    setDataFim(fim);
    void carregar(ini, fim);
  }

  const maiorValorSerie = useMemo(() => {
    if (!resumo || resumo.serieDiaria.length === 0) return 1;
    let max = 1;
    for (const d of resumo.serieDiaria) {
      const ent = d.entradasPix + d.aportes;
      const sai = d.saidasSaques + d.despesas + d.retiradas;
      max = Math.max(max, ent, sai, Math.abs(d.lucroLiquido));
    }
    return max;
  }, [resumo]);

  const hojeStr = obterDataHojeBr();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800/90 bg-[#131117] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-stone-400">
            <Calendar className="h-3.5 w-3.5 text-amber-400" />
            Período:
          </span>
          {[
            { rotulo: 'Hoje', ini: hojeStr, fim: hojeStr },
            { rotulo: '7 dias', ini: subtrairDiasBr(6), fim: hojeStr },
            { rotulo: '30 dias', ini: subtrairDiasBr(29), fim: hojeStr },
            { rotulo: 'Este mês', ini: inicioMesBr(), fim: hojeStr },
            { rotulo: 'Todo período', ini: '', fim: '' },
          ].map((b) => (
            <button
              key={b.rotulo}
              type="button"
              onClick={() => aplicarAtalho(b.ini, b.fim)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                dataInicio === b.ini && dataFim === b.fim
                  ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                  : 'border-stone-800 bg-[#0e0c11] text-stone-400 hover:border-stone-700 hover:text-stone-200'
              }`}
            >
              {b.rotulo}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            aria-label="Data inicial"
            className="rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1 text-xs text-white outline-none focus:border-amber-400/50"
          />
          <span className="text-stone-500">até</span>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            aria-label="Data final"
            className="rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1 text-xs text-white outline-none focus:border-amber-400/50"
          />
          <button
            type="button"
            onClick={() => void carregar()}
            disabled={carregando}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
            />
            Aplicar
          </button>
        </div>
      </div>

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      {resumo && (
        <>
          <BarraMetricas
            colunas={4}
            itens={[
              {
                rotulo: 'Entradas no Período',
                valor: formatarBrl(resumo.entradas.totalEntradasCaixa),
                subtexto: `PIX ${formatarBrl(resumo.entradas.depositosConfirmadosValor)} (${resumo.entradas.depositosConfirmadosQtd}×) | Aportes ${formatarBrl(resumo.entradas.aportesManuaisValor)}`,
                tom: 'positivo',
              },
              {
                rotulo: 'Saídas no Período',
                valor: formatarBrl(resumo.saidas.totalSaidasCaixa),
                subtexto: `Saques ${formatarBrl(resumo.saidas.saquesPagosValor)} | Desp. ${formatarBrl(resumo.saidas.despesasOperacionaisValor)}`,
                tom: 'negativo',
              },
              {
                rotulo: 'Lucro Bruto (GGR)',
                valor: formatarBrl(resumo.jogos.ggr),
                subtexto: `Margem real ${resumo.jogos.margemRealPercentual}% | ${resumo.jogos.totalRodadas} rodadas`,
                tom: resumo.jogos.ggr >= 0 ? 'positivo' : 'negativo',
              },
              {
                rotulo: 'Lucro Líquido Operacional',
                valor: formatarBrl(resumo.lucros.lucroLiquidoOperacional),
                subtexto: `NGR ${formatarBrl(resumo.jogos.ngr)} − Despesas ${formatarBrl(resumo.saidas.despesasOperacionaisValor)}`,
                tom:
                  resumo.lucros.lucroLiquidoOperacional >= 0
                    ? 'destaque'
                    : 'negativo',
              },
            ]}
          />

          <BarraMetricas
            colunas={4}
            itens={[
              {
                rotulo: 'Fluxo de Caixa no Período',
                valor: formatarBrl(resumo.lucros.saldoCaixaPeriodo),
                subtexto: `PIX líquido: ${formatarBrl(resumo.lucros.fluxoCaixaOperacional)}`,
                tom:
                  resumo.lucros.saldoCaixaPeriodo >= 0
                    ? 'positivo'
                    : 'negativo',
              },
              {
                rotulo: 'Caixa Acumulado Total',
                valor: formatarBrl(resumo.lucros.saldoCaixaAcumuladoTotal),
                subtexto: 'Histórico líquido consolidado',
              },
              {
                rotulo: 'Passivo em Carteiras',
                valor: formatarBrl(resumo.lucros.passivoCarteirasTotal),
                subtexto: `Livre ${formatarBrl(resumo.lucros.passivoCarteirasDisponivel)} | Bloq. ${formatarBrl(resumo.lucros.passivoCarteirasBloqueado)}`,
                tom: 'destaque',
              },
              {
                rotulo: 'Caixa Livre Estimado',
                valor: formatarBrl(resumo.lucros.caixaLivreEstimado),
                subtexto: 'Caixa acumulado − passivo total',
                tom:
                  resumo.lucros.caixaLivreEstimado >= 0
                    ? 'positivo'
                    : 'negativo',
              },
            ]}
          />

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <PainelSecao
                titulo="Evolução Diária (Últimos 14 dias do período)"
                subtitulo="Comparativo entre entradas PIX/aportes, saídas/despesas e lucro líquido diário"
              >
                {resumo.serieDiaria.length === 0 ? (
                  <p className="text-xs text-stone-400">
                    Nenhuma movimentação registrada neste intervalo.
                  </p>
                ) : (
                  <div className="space-y-2.5">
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
                          className="rounded-md border border-stone-800/80 bg-[#0e0c11] p-3"
                        >
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-semibold text-white">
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
                            <div className="h-1.5 overflow-hidden rounded-full bg-stone-800">
                              <div
                                className="h-full bg-emerald-400"
                                style={{ width: `${Math.min(100, wEnt)}%` }}
                              />
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-stone-800">
                              <div
                                className="h-full bg-rose-400"
                                style={{ width: `${Math.min(100, wSai)}%` }}
                              />
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-stone-800">
                              <div
                                className={`h-full ${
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
              </PainelSecao>
            </div>

            <div className="space-y-5">
              <PainelSecao
                titulo="Despesas por Categoria"
                subtitulo="Lançamentos operacionais do Livro Caixa"
                acoes={
                  <Link
                    href="/financeiro/conciliacao"
                    className="text-xs font-medium text-amber-300 hover:underline"
                  >
                    Livro Caixa
                  </Link>
                }
              >
                {resumo.despesasPorCategoria.length === 0 ? (
                  <p className="text-xs text-stone-400">
                    Nenhuma despesa operacional lançada no período.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {resumo.despesasPorCategoria.map((item) => (
                      <div
                        key={item.categoria}
                        className="flex items-center justify-between border-b border-stone-800/70 pb-2 text-xs last:border-0 last:pb-0"
                      >
                        <span className="text-stone-300">
                          {ROTULOS_CATEGORIA_CAIXA[item.categoria]} (
                          {item.quantidade}×)
                        </span>
                        <span className="tabular-nums font-mono font-semibold text-rose-300">
                          {formatarBrl(item.valor)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </PainelSecao>

              <PainelSecao
                titulo="Lucro por Jogo no Período"
                subtitulo="GGR e margem realizada"
                acoes={
                  <Link
                    href="/financeiro/relatorios"
                    className="text-xs font-medium text-amber-300 hover:underline"
                  >
                    DRE completo
                  </Link>
                }
              >
                {resumo.lucroPorJogo.length === 0 ? (
                  <p className="text-xs text-stone-400">
                    Nenhuma aposta no período selecionado.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {resumo.lucroPorJogo.map((item) => (
                      <div
                        key={item.tipoJogo}
                        className="flex items-center justify-between border-b border-stone-800/70 pb-2 text-xs last:border-0 last:pb-0"
                      >
                        <div>
                          <p className="font-medium text-stone-200">
                            {ROTULOS_JOGO[item.tipoJogo] ?? item.tipoJogo}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            Apostado {formatarBrl(item.totalApostado)}
                          </p>
                        </div>
                        <span
                          className={`tabular-nums font-mono font-semibold ${
                            item.ggr >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {formatarBrl(item.ggr)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </PainelSecao>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
