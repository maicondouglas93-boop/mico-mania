'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { SubmenuFiltros } from '@/componentes/sistema/SubmenuFiltros';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  IndicacaoAdminRegistro,
  listarIndicacoesAdmin,
  ResumoIndicacoesAdmin,
  StatusIndicacao,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { exportarParaCsv } from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 25;

const ROTULO_STATUS: Record<StatusIndicacao, string> = {
  PENDENTE: 'Pendente',
  CREDITADO: 'Creditado',
  CANCELADO: 'Cancelado',
};

const ESTILO_STATUS: Record<StatusIndicacao, string> = {
  PENDENTE: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  CREDITADO: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  CANCELADO: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
};

export default function PaginaIndicacoesBonus() {
  const { token } = useAutenticacaoAdmin();
  const [statusFiltro, setStatusFiltro] = useState<StatusIndicacao | 'TODOS'>(
    'TODOS',
  );
  const [resumo, setResumo] = useState<ResumoIndicacoesAdmin | null>(null);
  const [itens, setItens] = useState<IndicacaoAdminRegistro[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await listarIndicacoesAdmin(token, {
        status: statusFiltro === 'TODOS' ? undefined : statusFiltro,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setResumo(res.resumo);
      setItens(res.indicacoes.itens);
      setTotal(res.indicacoes.total);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar indicações.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, statusFiltro, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <SubmenuFiltros<StatusIndicacao | 'TODOS'>
        valorAtivo={statusFiltro}
        aoSelecionar={(v) => {
          setStatusFiltro(v);
          setPagina(1);
        }}
        opcoes={[
          { valor: 'TODOS', rotulo: 'Todas' },
          { valor: 'PENDENTE', rotulo: 'Pendentes' },
          { valor: 'CREDITADO', rotulo: 'Creditadas' },
          { valor: 'CANCELADO', rotulo: 'Canceladas' },
        ]}
        extrasDireita={
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={itens.length === 0}
              onClick={() =>
                exportarParaCsv(
                  `indicacoes-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    'ID',
                    'Data',
                    'Código',
                    'Indicador',
                    'Indicado',
                    'Bônus Indicador',
                    'Bônus Indicado',
                    'Status',
                  ],
                  itens.map((i) => [
                    i.id,
                    i.criadoEm,
                    i.codigoUtilizado,
                    i.nomeIndicador,
                    i.nomeIndicado,
                    i.valorBonusIndicador.toFixed(2),
                    i.valorBonusIndicado.toFixed(2),
                    ROTULO_STATUS[i.status],
                  ]),
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs font-medium text-stone-300 hover:border-stone-700 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => void carregar()}
              disabled={carregando}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
              />
              Atualizar
            </button>
          </div>
        }
      />

      {resumo && (
        <BarraMetricas
          colunas={4}
          itens={[
            { rotulo: 'Total Indicações', valor: resumo.totalIndicacoes },
            {
              rotulo: 'Creditadas',
              valor: resumo.totalCreditadas,
              tom: 'positivo',
            },
            {
              rotulo: 'Pendentes',
              valor: resumo.totalPendentes,
              tom: 'destaque',
            },
            {
              rotulo: 'Total Pago Geral',
              valor: formatarBrl(resumo.totalPagoGeral),
              tom: 'positivo',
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
        titulo="Registro de Indicações"
        subtitulo={`${total} vínculos de indicação encontrados`}
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Código</th>
                <th className="px-4 py-3 font-medium">Indicador</th>
                <th className="px-4 py-3 font-medium">Indicado</th>
                <th className="px-4 py-3 font-medium text-right">
                  Bônus Indicador
                </th>
                <th className="px-4 py-3 font-medium text-right">
                  Bônus Indicado
                </th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {itens.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    {carregando
                      ? 'Carregando indicações...'
                      : 'Nenhuma indicação encontrada.'}
                  </td>
                </tr>
              ) : (
                itens.map((ind) => (
                  <tr key={ind.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(ind.criadoEm)}
                    </td>
                    <td className="px-4 py-3 font-mono text-amber-300">
                      {ind.codigoUtilizado}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/usuarios/${ind.indicadorId}`}
                        className="font-medium text-stone-100 hover:text-amber-300"
                      >
                        {ind.nomeIndicador}
                      </Link>
                      <p className="text-[11px] text-stone-500">
                        {ind.emailIndicador}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/usuarios/${ind.indicadoId}`}
                        className="font-medium text-stone-100 hover:text-amber-300"
                      >
                        {ind.nomeIndicado}
                      </Link>
                      <p className="text-[11px] text-stone-500">
                        {ind.emailIndicado}
                      </p>
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-emerald-400">
                      {formatarBrl(ind.valorBonusIndicador)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                      {formatarBrl(ind.valorBonusIndicado)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${ESTILO_STATUS[ind.status]}`}
                      >
                        {ROTULO_STATUS[ind.status]}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-stone-800/80 px-4 py-3">
          <PaginacaoAdmin
            pagina={pagina}
            limite={LIMITE_PAGINA}
            total={total}
            aoMudarPagina={setPagina}
          />
        </div>
      </PainelSecao>
    </div>
  );
}
