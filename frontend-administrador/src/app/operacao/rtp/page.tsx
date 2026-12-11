'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ConfiguracaoMatematicaJogo,
  ErroApiAdmin,
  listarConfiguracoesJogosAdmin,
  obterResumoAuditoria,
  ResumoAuditoriaPlataforma,
  TipoJogo,
} from '@/servicos/apiAdmin';
import { formatarBrl } from '@/servicos/formatacao';
import { ROTULOS_JOGO } from '@/servicos/rotulosAdmin';

const JOGOS_LISTA: TipoJogo[] = [
  'TIGRE_DA_SORTE',
  'CRASH_FOGUETE',
  'PLINKO',
  'TORRE_MICO',
  'RODA_MICO',
  'PENALTI_MICO',
  'KENO_MICO',
  'RASPADINHA_MICO',
  'HILO_MICO',
  'MICO_OLIMPO',
  'COFRE_MICO',
  'CORRIDA_MICO',
  'CODIGO_MICO',
  'CAMPO_MINADO',
  'CACA_NIQUEL',
  'ROLETA_EUROPEIA',
  'DADO_JUSTO',
];

export default function PaginaIndicadoresRtpOperacao() {
  const { token } = useAutenticacaoAdmin();
  const [resumo, setResumo] = useState<ResumoAuditoriaPlataforma | null>(null);
  const [configs, setConfigs] = useState<ConfiguracaoMatematicaJogo[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [aud, cfgs] = await Promise.all([
        obterResumoAuditoria(token),
        listarConfiguracoesJogosAdmin(token, { apenasAtivas: true }),
      ]);
      setResumo(aud);
      setConfigs(cfgs.itens);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar indicadores de RTP.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const rtpGlobalObs =
    resumo && resumo.totalApostadoGlobal > 0
      ? (resumo.totalPremiosGlobal / resumo.totalApostadoGlobal) * 100
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void carregar()}
          disabled={carregando}
          className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
          />
          Recalcular Indicadores
        </button>
      </div>

      {resumo && (
        <BarraMetricas
          colunas={4}
          itens={[
            {
              rotulo: 'Apostado Global',
              valor: formatarBrl(resumo.totalApostadoGlobal),
            },
            {
              rotulo: 'Prêmios Pagos Global',
              valor: formatarBrl(resumo.totalPremiosGlobal),
            },
            {
              rotulo: 'GGR Total',
              valor: formatarBrl(resumo.ggrTotal),
              tom: resumo.ggrTotal >= 0 ? 'positivo' : 'negativo',
            },
            {
              rotulo: 'RTP Global Observado',
              valor: `${rtpGlobalObs.toFixed(2)}%`,
              tom: 'destaque',
            },
          ]}
        />
      )}

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Comparativo RTP Teórico vs Observado"
        subtitulo="Acompanhamento de desvio estatístico em pontos percentuais (p.p.) por jogo"
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Jogo</th>
                <th className="px-4 py-3 font-medium text-right">
                  RTP Teórico Ativo
                </th>
                <th className="px-4 py-3 font-medium text-right">
                  RTP Observado
                </th>
                <th className="px-4 py-3 font-medium text-right">
                  Desvio (p.p.)
                </th>
                <th className="px-4 py-3 font-medium text-right">Apostado</th>
                <th className="px-4 py-3 font-medium text-right">
                  Resultado Casa
                </th>
                <th className="px-4 py-3 font-medium text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {JOGOS_LISTA.map((tipoJogo) => {
                const cfg = configs.find((c) => c.tipoJogo === tipoJogo);
                const stat = resumo?.estatisticasJogos.find(
                  (s) => s.tipoJogo === tipoJogo,
                );
                const teorico =
                  cfg?.rtpTeoricoPercentual ??
                  stat?.rtpTeoricoMedioPercentual ??
                  0;
                const observado = stat?.rtpObservadoPercentual ?? 0;
                const desvio = stat ? observado - teorico : 0;

                return (
                  <tr key={tipoJogo} className="hover:bg-stone-900/40">
                    <td className="px-4 py-3 font-medium text-white">
                      {ROTULOS_JOGO[tipoJogo]}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                      {teorico > 0 ? `${teorico.toFixed(2)}%` : '—'}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                      {stat && stat.totalRodadas > 0
                        ? `${observado.toFixed(2)}%`
                        : '—'}
                    </td>
                    <td
                      className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                        !stat || stat.totalRodadas === 0
                          ? 'text-stone-500'
                          : desvio <= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {stat && stat.totalRodadas > 0
                        ? `${desvio >= 0 ? '+' : ''}${desvio.toFixed(2)} p.p.`
                        : '—'}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
                      {formatarBrl(stat?.totalApostado ?? 0)}
                    </td>
                    <td
                      className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                        (stat?.resultadoLiquidoCasa ?? 0) >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {formatarBrl(stat?.resultadoLiquidoCasa ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/operacao/configuracoes?jogo=${tipoJogo}`}
                        className="text-amber-300 hover:underline"
                      >
                        Ajustar RTP
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </PainelSecao>
    </div>
  );
}
