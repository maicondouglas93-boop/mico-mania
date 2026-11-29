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
import { exportarParaCsv } from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 30;

export default function PaginaHistoricoBonus() {
  const { token } = useAutenticacaoAdmin();
  const [usuarioIdFiltro, setUsuarioIdFiltro] = useState('');
  const [itens, setItens] = useState<LancamentoLedger[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await listarLedgerAdmin(token, {
        tipo: 'BONUS_CREDITO',
        usuarioId: usuarioIdFiltro.trim() || undefined,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setItens(res.itens);
      setTotal(res.total);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar histórico de bônus.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, usuarioIdFiltro, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800/90 bg-[#131117] px-3.5 py-2.5 text-xs">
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
            className="w-64 rounded-md border border-stone-800 bg-[#0e0c11] py-1.5 pl-8 pr-3 font-mono text-white outline-none focus:border-amber-400/50"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={itens.length === 0}
            onClick={() =>
              exportarParaCsv(
                `historico-bonus-${new Date().toISOString().slice(0, 10)}.csv`,
                ['ID', 'Data', 'Usuário', 'Valor', 'Saldo Posterior', 'Descrição'],
                itens.map((i) => [
                  i.id,
                  i.criadoEm,
                  i.usuarioId,
                  i.valor.toFixed(2),
                  i.saldoPosterior.toFixed(2),
                  i.descricao,
                ]),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 font-medium text-stone-300 hover:border-stone-700 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => void carregar()}
            disabled={carregando}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 font-semibold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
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
        titulo="Histórico Completo de Bônus"
        subtitulo={`${total} créditos de bônus registrados`}
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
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
              {itens.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    {carregando
                      ? 'Carregando histórico...'
                      : 'Nenhum crédito de bônus encontrado.'}
                  </td>
                </tr>
              ) : (
                itens.map((l) => (
                  <tr key={l.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(l.criadoEm)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/usuarios/${l.usuarioId}`}
                        className="font-mono text-[11px] text-amber-300 hover:underline"
                      >
                        {l.usuarioId.slice(0, 8)}...
                      </Link>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-stone-200">
                      {l.descricao}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-emerald-400">
                      +{formatarBrl(l.valor)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                      {formatarBrl(l.saldoPosterior)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/financeiro/transacoes/${l.id}`}
                        className="inline-flex items-center gap-1 text-stone-300 hover:text-amber-300"
                      >
                        Detalhe
                        <ExternalLink className="h-3 w-3" />
                      </Link>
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
