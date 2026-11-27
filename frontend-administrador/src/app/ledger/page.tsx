'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  LancamentoLedger,
  listarLedgerAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { exportarParaCsv, ROTULOS_TIPO_LANCAMENTO } from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 30;

const TIPOS_LANCAMENTO = [
  'DEPOSITO_PIX',
  'SAQUE_BLOQUEIO',
  'SAQUE_CONCLUIDO',
  'SAQUE_ESTORNADO',
  'APOSTA_DEBITADA',
  'PREMIO_CREDITADO',
  'BONUS_CREDITO',
  'AJUSTE_ADMINISTRATIVO',
];

export default function PaginaLedgerAdmin() {
  const { token } = useAutenticacaoAdmin();

  const [itens, setItens] = useState<LancamentoLedger[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [usuarioIdFiltro, setUsuarioIdFiltro] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregarLedger = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);

    try {
      const resp = await listarLedgerAdmin(token, {
        usuarioId: usuarioIdFiltro.trim() || undefined,
        tipo: tipoFiltro || undefined,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setItens(resp.itens);
      setTotal(resp.total);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin ? err.message : 'Erro ao consultar movimentações.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, usuarioIdFiltro, tipoFiltro, pagina]);

  useEffect(() => {
    void carregarLedger();
  }, [carregarLedger]);

  function lidarComExportarCsv() {
    exportarParaCsv(
      `movimentacoes-brl-p${pagina}.csv`,
      ['Data', 'ID Usuário', 'Tipo', 'Descrição', 'Valor (BRL)', 'Saldo Posterior (BRL)'],
      itens.map((item) => [
        formatarDataHora(item.criadoEm),
        item.usuarioId,
        ROTULOS_TIPO_LANCAMENTO[item.tipo] ?? item.tipo,
        item.descricao,
        item.valor.toFixed(2),
        item.saldoPosterior.toFixed(2),
      ]),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Histórico de Movimentações
          </h1>
          <p className="text-sm text-stone-400">
            Registro completo de todas as movimentações financeiras em BRL.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={lidarComExportarCsv}
            disabled={itens.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-3.5 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50 disabled:opacity-40"
          >
            <Download className="h-4 w-4 text-amber-300" />
            Exportar CSV
          </button>

          <button
            type="button"
            onClick={() => void carregarLedger()}
            disabled={carregando}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-4 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50"
          >
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      <div className="grid gap-4 rounded-2xl border border-stone-800 bg-[#141218]/90 p-4 sm:grid-cols-2">
        <input
          type="text"
          placeholder="Filtrar por ID do usuário (opcional)"
          value={usuarioIdFiltro}
          onChange={(e) => {
            setUsuarioIdFiltro(e.target.value);
            setPagina(1);
          }}
          className="rounded-xl border border-stone-700 bg-[#0b0a0d] px-3.5 py-2 font-mono text-xs text-white"
        />
        <select
          value={tipoFiltro}
          onChange={(e) => {
            setTipoFiltro(e.target.value);
            setPagina(1);
          }}
          className="rounded-xl border border-stone-700 bg-[#0b0a0d] px-3.5 py-2 text-xs text-white"
        >
          <option value="">Todos os tipos</option>
          {TIPOS_LANCAMENTO.map((t) => (
            <option key={t} value={t}>
              {ROTULOS_TIPO_LANCAMENTO[t] ?? t}
            </option>
          ))}
        </select>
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
              <th className="py-2.5 pr-3">Data</th>
              <th className="py-2.5 pr-3">Usuário</th>
              <th className="py-2.5 pr-3">Tipo</th>
              <th className="py-2.5 pr-3">Descrição</th>
              <th className="py-2.5 pr-3 text-right">Valor</th>
              <th className="py-2.5 text-right">Saldo Posterior</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/70">
            {itens.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-4 text-center text-stone-400">
                  Nenhum lançamento encontrado.
                </td>
              </tr>
            ) : (
              itens.map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-stone-400">
                    {formatarDataHora(item.criadoEm)}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-stone-400">
                    {item.usuarioId.slice(0, 8)}...
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 font-medium text-amber-300">
                    {ROTULOS_TIPO_LANCAMENTO[item.tipo] ?? item.tipo}
                  </td>
                  <td className="py-2.5 pr-3 text-stone-200">{item.descricao}</td>
                  <td
                    className={`tabular-nums whitespace-nowrap py-2.5 pr-3 text-right font-mono font-semibold ${
                      item.valor > 0
                        ? 'text-emerald-400'
                        : item.valor < 0
                          ? 'text-rose-400'
                          : 'text-stone-400'
                    }`}
                  >
                    {item.valor > 0 ? '+' : ''}
                    {formatarBrl(item.valor)}
                  </td>
                  <td className="tabular-nums whitespace-nowrap py-2.5 text-right font-mono text-stone-200">
                    {formatarBrl(item.saldoPosterior)}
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
