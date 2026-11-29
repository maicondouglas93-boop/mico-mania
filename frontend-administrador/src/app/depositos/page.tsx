'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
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

export default function PaginaDepositosAdmin() {
  const { token } = useAutenticacaoAdmin();

  const [depositos, setDepositos] = useState<DepositoPixAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [filtroStatus, setFiltroStatus] = useState<StatusDepositoPix | 'TODOS'>(
    'TODOS',
  );
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregarDepositos = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);

    try {
      const resp = await listarDepositosAdmin(token, {
        status: filtroStatus === 'TODOS' ? undefined : filtroStatus,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setDepositos(resp.itens);
      setTotal(resp.total);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao listar depósitos Pix.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, filtroStatus, pagina]);

  useEffect(() => {
    void carregarDepositos();
  }, [carregarDepositos]);

  const totalConfirmadoPagina = depositos
    .filter((d) => d.status === 'CONFIRMADO')
    .reduce((acc, d) => acc + d.valor, 0);

  function lidarComExportarCsv() {
    exportarParaCsv(
      `depositos-pix-p${pagina}.csv`,
      [
        'Criado em',
        'Gateway',
        'ID Usuário',
        'Código Cobrança',
        'Status',
        'Valor (BRL)',
        'Confirmado em',
      ],
      depositos.map((d) => [
        formatarDataHora(d.criadoEm),
        d.provedor === 'MERCADOPAGO'
          ? 'Mercado Pago'
          : d.provedor === 'INFINITEPAY'
            ? 'InfinitePay'
            : 'Asaas',
        d.usuarioId,
        d.provedorPagamentoId ?? d.asaasCobrancaId,
        ROTULOS_STATUS_DEPOSITO[d.status],
        d.valor.toFixed(2),
        d.confirmadoEm ? formatarDataHora(d.confirmadoEm) : '',
      ]),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Depósitos Pix</h1>
          <p className="text-sm text-stone-400">
            Acompanhamento de cobranças Pix geradas e confirmadas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={lidarComExportarCsv}
            disabled={depositos.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-3.5 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50 disabled:opacity-40"
          >
            <Download className="h-4 w-4 text-amber-300" />
            Exportar CSV
          </button>

          <button
            type="button"
            onClick={() => void carregarDepositos()}
            disabled={carregando}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-4 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50"
          >
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
          <span className="text-xs text-stone-400">Registros encontrados</span>
          <p className="tabular-nums mt-1 font-mono text-xl font-bold text-white">
            {total}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
          <span className="text-xs text-stone-400">Confirmado (página atual)</span>
          <p className="tabular-nums mt-1 font-mono text-xl font-bold text-emerald-400">
            {formatarBrl(totalConfirmadoPagina)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          ['TODOS', 'PENDENTE', 'CONFIRMADO', 'VENCIDO', 'CANCELADO', 'ESTORNADO'] as const
        ).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => {
              setFiltroStatus(status);
              setPagina(1);
            }}
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
              filtroStatus === status
                ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                : 'border-stone-700 bg-[#141218] text-stone-300 hover:border-stone-500'
            }`}
          >
            {status === 'TODOS' ? 'Todos' : ROTULOS_STATUS_DEPOSITO[status]}
          </button>
        ))}
      </div>

      {erro && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {erro}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-stone-800 text-stone-400">
              <th className="py-2.5 pr-3">Criado em</th>
              <th className="py-2.5 pr-3">Gateway</th>
              <th className="py-2.5 pr-3">Usuário</th>
              <th className="py-2.5 pr-3">Código da Cobrança</th>
              <th className="py-2.5 pr-3">Status</th>
              <th className="py-2.5 pr-3 text-right">Valor</th>
              <th className="py-2.5">Confirmado em</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/70">
            {depositos.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-4 text-center text-stone-400">
                  Nenhum depósito encontrado.
                </td>
              </tr>
            ) : (
              depositos.map((d) => (
                <tr key={d.id}>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-stone-400">
                    {formatarDataHora(d.criadoEm)}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        d.provedor === 'MERCADOPAGO'
                          ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30'
                          : d.provedor === 'INFINITEPAY'
                            ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30'
                            : 'bg-stone-800 text-stone-300 ring-1 ring-stone-700'
                      }`}
                    >
                      {d.provedor === 'MERCADOPAGO'
                        ? 'Mercado Pago'
                        : d.provedor === 'INFINITEPAY'
                          ? 'InfinitePay'
                          : 'Asaas'}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-stone-300">
                    {d.usuarioId.slice(0, 8)}...
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-amber-300">
                    {d.provedorPagamentoId ?? d.asaasCobrancaId}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${ESTILOS_STATUS_DEPOSITO[d.status]}`}
                    >
                      {ROTULOS_STATUS_DEPOSITO[d.status]}
                    </span>
                  </td>
                  <td className="tabular-nums whitespace-nowrap py-2.5 pr-3 text-right font-mono font-semibold text-emerald-400">
                    {formatarBrl(d.valor)}
                  </td>
                  <td className="whitespace-nowrap py-2.5 text-stone-400">
                    {d.confirmadoEm ? formatarDataHora(d.confirmadoEm) : '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PaginacaoAdmin
        pagina={pagina}
        limite={LIMITE_PAGINA}
        total={total}
        aoMudarPagina={setPagina}
      />
    </div>
  );
}
