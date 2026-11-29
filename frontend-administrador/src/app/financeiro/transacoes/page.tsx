'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  LancamentoLedger,
  listarLedgerAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  exportarParaCsv,
  ROTULOS_TIPO_LANCAMENTO,
} from '@/servicos/rotulosAdmin';

type TipoLancamento = LancamentoLedger['tipo'];

const LIMITE_PAGINA = 30;
const TIPOS_DISPONIVEIS: TipoLancamento[] = [
  'DEPOSITO_PIX',
  'SAQUE_BLOQUEIO',
  'SAQUE_CONCLUIDO',
  'SAQUE_ESTORNADO',
  'APOSTA_DEBITADA',
  'PREMIO_CREDITADO',
  'ESTORNO_RODADA',
  'BONUS_CREDITO',
  'AJUSTE_ADMINISTRATIVO',
];

export default function PaginaTransacoesFinanceiro() {
  const { token } = useAutenticacaoAdmin();
  const [itens, setItens] = useState<LancamentoLedger[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [tipo, setTipo] = useState<TipoLancamento | ''>('');
  const [usuarioIdFiltro, setUsuarioIdFiltro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await listarLedgerAdmin(token, {
        pagina,
        limite: LIMITE_PAGINA,
        tipo: tipo || undefined,
        usuarioId: usuarioIdFiltro.trim() || undefined,
      });
      setItens(res.itens);
      setTotal(res.total);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível carregar o ledger financeiro.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, pagina, tipo, usuarioIdFiltro]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800/90 bg-[#131117] px-3.5 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={tipo}
            onChange={(e) => {
              setTipo(e.target.value as TipoLancamento | '');
              setPagina(1);
            }}
            className="rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-1.5 text-xs text-stone-200 outline-none focus:border-amber-400/50"
          >
            <option value="">Todos os tipos de lançamento</option>
            {TIPOS_DISPONIVEIS.map((t) => (
              <option key={t} value={t}>
                {ROTULOS_TIPO_LANCAMENTO[t]}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-500" />
            <input
              type="text"
              value={usuarioIdFiltro}
              onChange={(e) => {
                setUsuarioIdFiltro(e.target.value);
                setPagina(1);
              }}
              placeholder="Filtrar por UUID do usuário"
              className="w-64 rounded-md border border-stone-800 bg-[#0e0c11] py-1.5 pl-8 pr-3 font-mono text-xs text-stone-200 outline-none focus:border-amber-400/50"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              exportarParaCsv(
                `transacoes-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
                [
                  'ID',
                  'Data',
                  'Usuário',
                  'Tipo',
                  'Valor',
                  'Saldo Anterior',
                  'Saldo Posterior',
                  'Descrição',
                ],
                itens.map((i) => [
                  i.id,
                  i.criadoEm,
                  i.usuarioId,
                  ROTULOS_TIPO_LANCAMENTO[i.tipo],
                  i.valor.toFixed(2),
                  i.saldoAnterior.toFixed(2),
                  i.saldoPosterior.toFixed(2),
                  i.descricao,
                ]),
              );
            }}
            disabled={itens.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs font-medium text-stone-300 transition hover:border-stone-700 hover:text-white disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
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
        </div>
      </div>

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Ledger Imutável de Transações"
        subtitulo={`${total} registros contabilizados com trilha de saldo anterior e posterior`}
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data / Hora</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Usuário</th>
                <th className="px-4 py-3 font-medium">Descrição</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
                <th className="px-4 py-3 font-medium text-right">
                  Saldo Posterior
                </th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {carregando && itens.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    Carregando transações...
                  </td>
                </tr>
              )}
              {!carregando && itens.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    Nenhuma transação encontrada para os filtros atuais.
                  </td>
                </tr>
              )}
              {itens.map((item) => {
                const entrada =
                  item.saldoPosterior >= item.saldoAnterior &&
                  item.tipo !== 'SAQUE_CONCLUIDO';
                return (
                  <tr
                    key={item.id}
                    className="transition hover:bg-stone-900/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(item.criadoEm)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded border border-stone-800 bg-[#0e0c11] px-2 py-0.5 text-[11px] font-medium text-stone-200">
                        {ROTULOS_TIPO_LANCAMENTO[item.tipo]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/usuarios/${item.usuarioId}`}
                        className="font-mono text-[11px] text-amber-300/90 hover:text-amber-200 hover:underline"
                      >
                        {item.usuarioId.slice(0, 8)}...
                      </Link>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-stone-300">
                      {item.descricao}
                    </td>
                    <td
                      className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                        entrada ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatarBrl(item.valor)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                      {formatarBrl(item.saldoPosterior)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/financeiro/transacoes/${item.id}`}
                        className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-300 transition hover:border-amber-400/40 hover:text-amber-300"
                      >
                        Detalhes
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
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
