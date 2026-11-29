'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  obterResumoAuditoria,
  obterResumoFinanceiroAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl } from '@/servicos/formatacao';
import { ROTULOS_JOGO } from '@/servicos/rotulosAdmin';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';

type ResumoAuditoria = Awaited<ReturnType<typeof obterResumoAuditoria>>;
type ResumoFinanceiro = Awaited<ReturnType<typeof obterResumoFinanceiroAdmin>>;

export default function PaginaVisaoGeralAdmin() {
  const { token, usuario } = useAutenticacaoAdmin();
  const [auditoria, setAuditoria] = useState<ResumoAuditoria | null>(null);
  const [financeiro, setFinanceiro] = useState<ResumoFinanceiro | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [aud, fin] = await Promise.all([
        obterResumoAuditoria(token),
        obterResumoFinanceiroAdmin(token),
      ]);
      setAuditoria(aud);
      setFinanceiro(fin);
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : 'Não foi possível carregar o resumo executivo.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const saquePorStatus = (status: string) =>
    auditoria?.saquesPorStatus.find((s) => s.status === status);

  const pendencias = saquePorStatus('PENDENTE');
  const emAnalise = saquePorStatus('EM_ANALISE');
  const pagos = saquePorStatus('PAGO');
  const rejeitados = saquePorStatus('REJEITADO');

  const saquesAbertosQtd =
    (pendencias?.quantidade ?? 0) + (emAnalise?.quantidade ?? 0);
  const saquesAbertosValor =
    (pendencias?.valorTotal ?? 0) + (emAnalise?.valorTotal ?? 0);

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={[{ rotulo: 'Visão Geral' }]}
        titulo="Visão Geral Executiva"
        descricao={`Painel de gestão operacional e financeira${usuario ? ` — operador ${usuario.nomeCompleto}` : ''}.`}
        acoes={
          <>
            <Link
              href="/financeiro/saques"
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-300"
            >
              <Wallet className="h-3.5 w-3.5" />
              Fila de Saques
            </Link>
            <Link
              href="/usuarios/creditos"
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-300"
            >
              Creditar Usuário
            </Link>
            <button
              type="button"
              onClick={() => void carregar()}
              disabled={carregando}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
              />
              Atualizar
            </button>
          </>
        }
      />

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      {auditoria && saquesAbertosQtd > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-100">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Existem{' '}
              <strong className="font-semibold text-amber-300">
                {saquesAbertosQtd} solicitação(ões) de saque
              </strong>{' '}
              aguardando triagem ou aprovação manual (
              {formatarBrl(saquesAbertosValor)} retidos).
            </span>
          </div>
          <Link
            href="/financeiro/saques"
            className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-400 px-3 py-1.5 text-xs font-semibold text-stone-950 transition hover:bg-amber-300"
          >
            Analisar Saques
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <BarraMetricas
        colunas={4}
        itens={[
          {
            rotulo: 'Depósitos Confirmados',
            valor: financeiro
              ? formatarBrl(financeiro.entradas.depositosConfirmadosValor)
              : '—',
            subtexto: financeiro
              ? `${financeiro.entradas.depositosConfirmadosQtd} confirmações PIX`
              : 'Carregando...',
            tom: 'positivo',
          },
          {
            rotulo: 'Saques Aprovados',
            valor: pagos ? formatarBrl(pagos.valorTotal) : '—',
            subtexto: pagos
              ? `${pagos.quantidade} liquidações concluídas`
              : 'Carregando...',
          },
          {
            rotulo: 'Passivo Disponível',
            valor: auditoria ? formatarBrl(auditoria.saldoTotalDisponivel) : '—',
            subtexto: auditoria
              ? `${auditoria.totalUsuarios} contas | Bloq: ${formatarBrl(auditoria.saldoTotalBloqueado)}`
              : 'Carregando...',
            tom: 'destaque',
          },
          {
            rotulo: 'Lucro Bruto dos Jogos (GGR)',
            valor: financeiro ? formatarBrl(financeiro.jogos.ggr) : '—',
            subtexto: financeiro
              ? `Margem real: ${financeiro.jogos.margemRealPercentual}%`
              : 'Carregando...',
            tom:
              financeiro && financeiro.jogos.ggr < 0 ? 'negativo' : 'positivo',
          },
        ]}
      />

      <BarraMetricas
        colunas={4}
        itens={[
          {
            rotulo: 'Volume Apostado',
            valor: financeiro
              ? formatarBrl(financeiro.jogos.totalApostado)
              : '—',
            subtexto: financeiro
              ? `${financeiro.jogos.totalRodadas} rodadas finalizadas`
              : '—',
          },
          {
            rotulo: 'Prêmios Pagos',
            valor: financeiro
              ? formatarBrl(financeiro.jogos.totalPremios)
              : '—',
            subtexto: 'Retorno direto aos jogadores',
          },
          {
            rotulo: 'Saques Pendentes',
            valor: pendencias ? String(pendencias.quantidade) : '—',
            subtexto: pendencias
              ? `${formatarBrl(pendencias.valorTotal)} aguardando`
              : '—',
            tom:
              pendencias && pendencias.quantidade > 0 ? 'destaque' : 'padrao',
          },
          {
            rotulo: 'Lucro Líquido Operacional',
            valor: financeiro
              ? formatarBrl(financeiro.lucros.lucroLiquidoOperacional)
              : '—',
            subtexto: financeiro
              ? `Bônus: ${formatarBrl(financeiro.jogos.bonusConcedidos)}`
              : '—',
            tom:
              financeiro && financeiro.lucros.lucroLiquidoOperacional < 0
                ? 'negativo'
                : 'positivo',
          },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PainelSecao
            titulo="Desempenho por Jogo"
            subtitulo="Volume apostado, premiação paga, resultado bruto (GGR) e retorno observado"
            semPadding
            acoes={
              <Link
                href="/operacao/rtp"
                className="text-xs font-medium text-amber-300 hover:underline"
              >
                Análise de RTP
              </Link>
            }
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
                <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Jogo</th>
                    <th className="px-4 py-3 font-medium text-right">
                      Rodadas
                    </th>
                    <th className="px-4 py-3 font-medium text-right">
                      Apostado
                    </th>
                    <th className="px-4 py-3 font-medium text-right">
                      Prêmios
                    </th>
                    <th className="px-4 py-3 font-medium text-right">GGR</th>
                    <th className="px-4 py-3 font-medium text-right">RTP</th>
                    <th className="px-4 py-3 font-medium text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60">
                  {!auditoria && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-stone-500"
                      >
                        Carregando métricas de jogos...
                      </td>
                    </tr>
                  )}
                  {auditoria && auditoria.estatisticasJogos.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-stone-500"
                      >
                        Nenhuma rodada registrada até o momento.
                      </td>
                    </tr>
                  )}
                  {auditoria?.estatisticasJogos.map((item) => {
                    const ggr = item.totalApostado - item.totalPremios;
                    return (
                      <tr
                        key={item.tipoJogo}
                        className="transition hover:bg-stone-900/40"
                      >
                        <td className="px-4 py-3 font-medium text-stone-100">
                          {ROTULOS_JOGO[item.tipoJogo] ?? item.tipoJogo}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                          {item.totalRodadas}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
                          {formatarBrl(item.totalApostado)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                          {formatarBrl(item.totalPremios)}
                        </td>
                        <td
                          className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                            ggr >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {formatarBrl(ggr)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                          {item.rtpObservadoPercentual.toFixed(2)}%
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              href={`/operacao/rodadas?jogo=${item.tipoJogo}`}
                              className="text-stone-300 transition hover:text-amber-300"
                            >
                              Rodadas
                            </Link>
                            <span className="text-stone-700">|</span>
                            <Link
                              href={`/operacao/configuracoes?jogo=${item.tipoJogo}`}
                              className="text-stone-400 transition hover:text-amber-300"
                            >
                              RTP
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </PainelSecao>
        </div>

        <div className="space-y-5">
          <PainelSecao
            titulo="Fila de Saques PIX"
            subtitulo="Distribuição atual por estágio de conferência"
            acoes={
              <Link
                href="/financeiro/saques"
                className="text-xs font-medium text-amber-300 hover:underline"
              >
                Abrir fila
              </Link>
            }
          >
            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-stone-800/70 pb-2">
                <dt className="text-stone-400">Pendentes</dt>
                <dd className="tabular-nums font-mono font-semibold text-amber-300">
                  {pendencias?.quantidade ?? 0} (
                  {formatarBrl(pendencias?.valorTotal ?? 0)})
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-stone-800/70 pb-2">
                <dt className="text-stone-400">Em Análise</dt>
                <dd className="tabular-nums font-mono font-semibold text-sky-300">
                  {emAnalise?.quantidade ?? 0} (
                  {formatarBrl(emAnalise?.valorTotal ?? 0)})
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-stone-800/70 pb-2">
                <dt className="text-stone-400">Aprovados (Pagos)</dt>
                <dd className="tabular-nums font-mono font-semibold text-emerald-400">
                  {pagos?.quantidade ?? 0} ({formatarBrl(pagos?.valorTotal ?? 0)})
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-stone-400">Rejeitados</dt>
                <dd className="tabular-nums font-mono font-semibold text-rose-400">
                  {rejeitados?.quantidade ?? 0}
                </dd>
              </div>
            </dl>
          </PainelSecao>

          <PainelSecao
            titulo="Módulos de Gestão"
            subtitulo="Navegação direta por área operacional"
          >
            <div className="grid gap-2 text-xs">
              {[
                {
                  href: '/financeiro',
                  titulo: 'Financeiro',
                  desc: 'Transações, depósitos PIX, saques, conciliação e relatórios',
                },
                {
                  href: '/usuarios',
                  titulo: 'Usuários e Créditos',
                  desc: 'Perfis individuais, bloqueios, créditos manuais e atividades',
                },
                {
                  href: '/operacao',
                  titulo: 'Operação e Jogos',
                  desc: 'Catálogo, monitoramento de rodadas, apostas e RTP',
                },
                {
                  href: '/bonus',
                  titulo: 'Bônus e Indicações',
                  desc: 'Campanhas de indicação, concessões e histórico',
                },
                {
                  href: '/auditoria',
                  titulo: 'Auditoria',
                  desc: 'Logs financeiros, alterações de RTP e trilha administrativa',
                },
                {
                  href: '/configuracoes',
                  titulo: 'Configurações',
                  desc: 'Saúde do sistema, integrações, permissões e equipe',
                },
              ].map((modulo) => (
                <Link
                  key={modulo.href}
                  href={modulo.href}
                  className="flex items-center justify-between rounded-md border border-stone-800/80 bg-[#0e0c11] px-3 py-2.5 transition hover:border-amber-400/40"
                >
                  <div>
                    <p className="font-semibold text-stone-100">
                      {modulo.titulo}
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      {modulo.desc}
                    </p>
                  </div>
                  <ShieldCheck className="h-4 w-4 shrink-0 text-stone-500" />
                </Link>
              ))}
            </div>
          </PainelSecao>
        </div>
      </div>
    </div>
  );
}
