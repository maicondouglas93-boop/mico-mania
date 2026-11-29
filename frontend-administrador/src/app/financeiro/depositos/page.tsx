'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink, RefreshCw } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { SubmenuFiltros } from '@/componentes/sistema/SubmenuFiltros';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  DepositoPixAdmin,
  ErroApiAdmin,
  listarDepositosAdmin,
  StatusDepositoPix,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ESTILOS_STATUS_DEPOSITO,
  exportarParaCsv,
  ROTULOS_STATUS_DEPOSITO,
} from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 25;

export default function PaginaDepositosFinanceiro() {
  const { token } = useAutenticacaoAdmin();
  const [depositos, setDepositos] = useState<DepositoPixAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [filtroStatus, setFiltroStatus] = useState<StatusDepositoPix | 'TODOS'>(
    'TODOS',
  );
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await listarDepositosAdmin(token, {
        status: filtroStatus === 'TODOS' ? undefined : filtroStatus,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setDepositos(res.itens);
      setTotal(res.total);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível carregar os depósitos PIX.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, filtroStatus, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const somaPagina = depositos.reduce((acc, d) => acc + d.valor, 0);
  const confirmadosPagina = depositos.filter(
    (d) => d.status === 'CONFIRMADO',
  ).length;

  return (
    <div className="space-y-5">
      <SubmenuFiltros<StatusDepositoPix | 'TODOS'>
        valorAtivo={filtroStatus}
        aoSelecionar={(v) => {
          setFiltroStatus(v);
          setPagina(1);
        }}
        opcoes={[
          { valor: 'TODOS', rotulo: 'Todos' },
          { valor: 'PENDENTE', rotulo: 'Pendentes' },
          { valor: 'CONFIRMADO', rotulo: 'Confirmados' },
          { valor: 'VENCIDO', rotulo: 'Vencidos' },
          { valor: 'CANCELADO', rotulo: 'Cancelados' },
          { valor: 'ESTORNADO', rotulo: 'Estornados' },
        ]}
        extrasDireita={
          <>
            <button
              type="button"
              onClick={() => {
                exportarParaCsv(
                  `depositos-pix-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    'ID',
                    'Usuário UUID',
                    'Provedor',
                    'Cobrança Externa',
                    'Valor',
                    'Status',
                    'Criado em',
                  ],
                  depositos.map((d) => [
                    d.id,
                    d.usuarioId,
                    d.provedor ?? 'ASAAS',
                    d.provedorPagamentoId ?? d.asaasCobrancaId,
                    d.valor.toFixed(2),
                    ROTULOS_STATUS_DEPOSITO[d.status],
                    d.criadoEm,
                  ]),
                );
              }}
              disabled={depositos.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs font-medium text-stone-300 transition hover:border-stone-700 hover:text-white disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={() => void carregar()}
              disabled={carregando}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
              />
              Atualizar
            </button>
          </>
        }
      />

      <BarraMetricas
        colunas={3}
        itens={[
          {
            rotulo: 'Registros Filtrados',
            valor: total,
            subtexto: `Página ${pagina}`,
          },
          {
            rotulo: 'Volume na Página',
            valor: formatarBrl(somaPagina),
            tom: 'destaque',
          },
          {
            rotulo: 'Confirmados na Página',
            valor: confirmadosPagina,
            tom: 'positivo',
          },
        ]}
      />

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Depósitos PIX"
        subtitulo="Rastreamento de cobranças geradas via Mercado Pago, Asaas e InfinitePay"
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data / Hora</th>
                <th className="px-4 py-3 font-medium">Usuário</th>
                <th className="px-4 py-3 font-medium">Provedor</th>
                <th className="px-4 py-3 font-medium">ID Cobrança</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {carregando && depositos.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    Carregando depósitos PIX...
                  </td>
                </tr>
              )}
              {!carregando && depositos.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    Nenhum depósito encontrado para o filtro selecionado.
                  </td>
                </tr>
              )}
              {depositos.map((dep) => (
                <tr key={dep.id} className="transition hover:bg-stone-900/40">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                    {formatarDataHora(dep.criadoEm)}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/usuarios/${dep.usuarioId}`}
                      className="font-mono text-[11px] text-amber-300/90 hover:text-amber-200 hover:underline"
                    >
                      {dep.usuarioId.slice(0, 8)}...
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded border border-stone-700 bg-stone-900/80 px-2 py-0.5 font-mono text-[11px] text-stone-300">
                      {dep.provedor ?? 'ASAAS'}
                    </span>
                  </td>
                  <td className="max-w-[160px] truncate px-4 py-3 font-mono text-[11px] text-stone-400">
                    {dep.provedorPagamentoId ?? dep.asaasCobrancaId}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-white">
                    {formatarBrl(dep.valor)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${ESTILOS_STATUS_DEPOSITO[dep.status]}`}
                    >
                      {ROTULOS_STATUS_DEPOSITO[dep.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/financeiro/depositos/${dep.id}`}
                      className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-300 transition hover:border-amber-400/40 hover:text-amber-300"
                    >
                      Detalhes
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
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
