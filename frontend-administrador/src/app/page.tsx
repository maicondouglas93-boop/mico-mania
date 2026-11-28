'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpRight,
  Gamepad2,
  RefreshCw,
  Sliders,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  obterResumoAuditoria,
  ResumoAuditoriaPlataforma,
} from '@/servicos/apiAdmin';
import { formatarBrl } from '@/servicos/formatacao';
import {
  ESTILOS_STATUS_SAQUE,
  ROTULOS_JOGO,
  ROTULOS_STATUS_SAQUE,
} from '@/servicos/rotulosAdmin';

export default function PaginaVisaoGeralAdmin() {
  const { token } = useAutenticacaoAdmin();
  const [resumo, setResumo] = useState<ResumoAuditoriaPlataforma | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregarResumo = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);

    try {
      const dados = await obterResumoAuditoria(token);
      setResumo(dados);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao carregar resumo de auditoria.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregarResumo();
  }, [carregarResumo]);

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Dashboard Executivo — Mico Mania
          </h1>
          <p className="text-sm text-stone-400">
            Receita bruta de jogo (GGR), fluxo Pix, passivo em carteiras e RTP
            observado vs. teórico por modalidade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/financeiro"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-300"
          >
            Centro Financeiro
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => void carregarResumo()}
            disabled={carregando}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-4 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50"
          >
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
            Atualizar Painel
          </button>
        </div>
      </div>

      {erro && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {erro}
        </div>
      )}

      {resumo && (
        <>
          {/* Alerta de saques aguardando atendimento */}
          {resumo.quantidadeSaquesPendentes > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-5 py-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-300" />
                <div>
                  <p className="text-sm font-bold text-amber-200">
                    {resumo.quantidadeSaquesPendentes} saque(s) manual(is) aguardando
                    processamento ({formatarBrl(resumo.valorSaquesPendentes)})
                  </p>
                  <p className="text-xs text-amber-100/80">
                    Acesse a fila de saques para validar o titular, realizar o Pix e
                    liquidar.
                  </p>
                </div>
              </div>
              <Link
                href="/saques"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-300"
              >
                Ir para Fila de Saques
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}

          {/* 4 KPIs Financeiros Principais */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-amber-500/30 bg-[#151218] p-5">
              <div className="flex items-center justify-between text-xs text-amber-300">
                <span className="font-semibold uppercase tracking-wider">
                  GGR Total (Casa)
                </span>
                <TrendingUp className="h-4 w-4" />
              </div>
              <p
                className={`tabular-nums mt-2 font-mono text-2xl font-bold ${
                  resumo.ggrTotal >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatarBrl(resumo.ggrTotal)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-stone-400">
                Apostado {formatarBrl(resumo.totalApostadoGlobal)} − Prêmios{' '}
                {formatarBrl(resumo.totalPremiosGlobal)}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-[#121916] p-5">
              <div className="flex items-center justify-between text-xs text-emerald-300">
                <span className="font-semibold uppercase tracking-wider">
                  Depósitos Pix
                </span>
                <Wallet className="h-4 w-4" />
              </div>
              <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-emerald-400">
                {formatarBrl(resumo.totalDepositadoConfirmado)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-stone-400">
                {resumo.quantidadeDepositosConfirmados} depósito(s) confirmado(s)
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-[#141218] p-5">
              <div className="flex items-center justify-between text-xs text-stone-300">
                <span className="font-semibold uppercase tracking-wider">
                  Saques Pagos &amp; Caixa
                </span>
                <ArrowDownToLine className="h-4 w-4 text-sky-400" />
              </div>
              <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-white">
                {formatarBrl(resumo.totalSacadoPago)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-stone-400">
                Caixa líquido Pix:{' '}
                <strong
                  className={
                    resumo.fluxoCaixaLiquido >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }
                >
                  {formatarBrl(resumo.fluxoCaixaLiquido)}
                </strong>
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-[#141218] p-5">
              <div className="flex items-center justify-between text-xs text-stone-300">
                <span className="font-semibold uppercase tracking-wider">
                  Passivo em Carteiras
                </span>
                <Wallet className="h-4 w-4 text-amber-400" />
              </div>
              <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-amber-300">
                {formatarBrl(resumo.saldoTotalDisponivel)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-stone-400">
                Bloqueado em saques: {formatarBrl(resumo.saldoTotalBloqueado)}
              </p>
            </div>
          </div>

          {/* 4 KPIs Secundários + Atalhos */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span>Contas Cadastradas</span>
                <Users className="h-4 w-4 text-amber-400" />
              </div>
              <p className="tabular-nums mt-1 font-mono text-xl font-bold text-white">
                {resumo.totalUsuarios}
              </p>
              <p className="tabular-nums text-[11px] text-stone-400">
                {resumo.usuariosAtivos} ativas • {resumo.usuariosBloqueados}{' '}
                bloqueada(s)
              </p>
            </div>

            <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span>Fila Pendente</span>
                <ArrowDownToLine className="h-4 w-4 text-amber-400" />
              </div>
              <p className="tabular-nums mt-1 font-mono text-xl font-bold text-amber-300">
                {resumo.quantidadeSaquesPendentes}
              </p>
              <p className="tabular-nums text-[11px] text-stone-400">
                Total reservado: {formatarBrl(resumo.valorSaquesPendentes)}
              </p>
            </div>

            <Link
              href="/rodadas"
              className="group flex flex-col justify-between rounded-2xl border border-stone-800 bg-[#141218]/90 p-4 transition hover:border-amber-400/50"
            >
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span>Monitor de Rodadas</span>
                <Gamepad2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-1 text-sm font-bold text-white group-hover:text-amber-300">
                Auditar Apostas ao Vivo →
              </p>
              <p className="text-[11px] text-stone-400">
                Filtre por jogo, jogador e prêmios
              </p>
            </Link>

            <Link
              href="/configuracoes"
              className="group flex flex-col justify-between rounded-2xl border border-stone-800 bg-[#141218]/90 p-4 transition hover:border-amber-400/50"
            >
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span>Calibragem de Jogos</span>
                <Sliders className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-1 text-sm font-bold text-white group-hover:text-amber-300">
                Ajustar RTP &amp; Limites →
              </p>
              <p className="text-[11px] text-stone-400">
                Versionamento e rollback imediato
              </p>
            </Link>
          </div>

          {/* Gráfico Visual: RTP Observado vs Teórico por Jogo */}
          <section className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Comparativo Visual: RTP Observado vs. RTP Teórico
                </h2>
                <p className="text-xs text-stone-400">
                  Acompanhe o retorno real entregue aos jogadores em comparação ao
                  alvo configurado em cada modalidade.
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] text-stone-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                  RTP Observado
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                  RTP Teórico Alvo
                </span>
              </div>
            </div>

            {resumo.estatisticasJogos.length === 0 ? (
              <p className="mt-4 text-sm text-stone-400">
                Nenhuma rodada executada até o momento para gerar o comparativo.
              </p>
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {resumo.estatisticasJogos.map((jogo) => {
                  const desvio = Number(
                    (
                      jogo.rtpObservadoPercentual - jogo.rtpTeoricoMedioPercentual
                    ).toFixed(2),
                  );
                  const larguraObs = Math.min(100, Math.max(0, jogo.rtpObservadoPercentual));
                  const larguraTeo = Math.min(100, Math.max(0, jogo.rtpTeoricoMedioPercentual));

                  return (
                    <div
                      key={jogo.tipoJogo}
                      className="rounded-xl border border-stone-800 bg-[#0d0c10] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">
                          {ROTULOS_JOGO[jogo.tipoJogo]}
                        </span>
                        <span
                          className={`tabular-nums rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                            Math.abs(desvio) <= 10
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          Δ {desvio > 0 ? '+' : ''}
                          {desvio}%
                        </span>
                      </div>

                      <div className="mt-3 space-y-2 text-xs">
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-stone-400">
                            <span>Observado ({jogo.totalRodadas} rodadas)</span>
                            <span className="tabular-nums font-mono font-bold text-amber-300">
                              {jogo.rtpObservadoPercentual}%
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-stone-800">
                            <div
                              className="h-full rounded-full bg-amber-400 transition-all"
                              style={{ width: `${larguraObs}%` }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-stone-400">
                            <span>Teórico Alvo</span>
                            <span className="tabular-nums font-mono font-bold text-emerald-400">
                              {jogo.rtpTeoricoMedioPercentual}%
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-stone-800">
                            <div
                              className="h-full rounded-full bg-emerald-400 transition-all"
                              style={{ width: `${larguraTeo}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Saques por status */}
          <section className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
            <h2 className="text-lg font-semibold text-white">
              Solicitações de Saque por Status
            </h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {resumo.saquesPorStatus.length === 0 ? (
                <p className="text-sm text-stone-400">
                  Nenhum saque registrado ainda.
                </p>
              ) : (
                resumo.saquesPorStatus.map((item) => (
                  <div
                    key={item.status}
                    className="rounded-xl border border-stone-800 bg-[#0c0b0e] p-4"
                  >
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${ESTILOS_STATUS_SAQUE[item.status]}`}
                    >
                      {ROTULOS_STATUS_SAQUE[item.status]}
                    </span>
                    <p className="tabular-nums mt-2 font-mono text-xl font-bold text-white">
                      {item.quantidade}
                    </p>
                    <p className="tabular-nums font-mono text-xs text-stone-300">
                      {formatarBrl(item.valorTotal)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Tabela detalhada dos jogos */}
          <section className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
            <h2 className="text-lg font-semibold text-white">
              Desempenho Financeiro Detalhado por Jogo
            </h2>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-800 text-stone-400">
                    <th className="py-2.5 pr-4">Jogo</th>
                    <th className="py-2.5 pr-4 text-right">Rodadas</th>
                    <th className="py-2.5 pr-4 text-right">Apostado</th>
                    <th className="py-2.5 pr-4 text-right">Prêmios</th>
                    <th className="py-2.5 pr-4 text-right">Resultado Casa</th>
                    <th className="py-2.5 pr-4 text-right">RTP Observado</th>
                    <th className="py-2.5 text-right">RTP Teórico Médio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/70">
                  {resumo.estatisticasJogos.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-4 text-center text-stone-400">
                        Nenhuma rodada executada até o momento.
                      </td>
                    </tr>
                  ) : (
                    resumo.estatisticasJogos.map((jogo) => (
                      <tr key={jogo.tipoJogo}>
                        <td className="py-3 pr-4 font-semibold text-white">
                          {ROTULOS_JOGO[jogo.tipoJogo]}
                        </td>
                        <td className="tabular-nums py-3 pr-4 text-right font-mono text-stone-200">
                          {jogo.totalRodadas}
                        </td>
                        <td className="tabular-nums py-3 pr-4 text-right font-mono text-stone-200">
                          {formatarBrl(jogo.totalApostado)}
                        </td>
                        <td className="tabular-nums py-3 pr-4 text-right font-mono text-stone-200">
                          {formatarBrl(jogo.totalPremios)}
                        </td>
                        <td
                          className={`tabular-nums py-3 pr-4 text-right font-mono font-semibold ${
                            jogo.resultadoLiquidoCasa >= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatarBrl(jogo.resultadoLiquidoCasa)}
                        </td>
                        <td className="tabular-nums py-3 pr-4 text-right font-mono text-amber-300">
                          {jogo.rtpObservadoPercentual}%
                        </td>
                        <td className="tabular-nums py-3 text-right font-mono text-emerald-400">
                          {jogo.rtpTeoricoMedioPercentual}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
