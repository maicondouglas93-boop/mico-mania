'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { useUsuarioDetalhe } from '@/componentes/modulos/ContextoUsuarioDetalhe';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  LancamentoLedger,
  listarLedgerAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_TIPO_LANCAMENTO } from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 30;
const TIPOS_LEDGER = [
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

export default function PaginaHistoricoUsuario() {
  const { usuarioId } = useUsuarioDetalhe();
  const { token } = useAutenticacaoAdmin();
  const [tipo, setTipo] = useState('');
  const [itens, setItens] = useState<LancamentoLedger[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token || !usuarioId) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await listarLedgerAdmin(token, {
        usuarioId,
        tipo: tipo || undefined,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setItens(res.itens);
      setTotal(res.total);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar histórico do usuário.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, usuarioId, tipo, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800/90 bg-[#131117] px-3.5 py-2.5 text-xs">
        <select
          value={tipo}
          onChange={(e) => {
            setTipo(e.target.value);
            setPagina(1);
          }}
          className="rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-1.5 text-stone-200 outline-none focus:border-amber-400/50"
        >
          <option value="">Todos os tipos de movimentação</option>
          {TIPOS_LEDGER.map((t) => (
            <option key={t} value={t}>
              {ROTULOS_TIPO_LANCAMENTO[t] ?? t}
            </option>
          ))}
        </select>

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

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Extrato Completo (Ledger)"
        subtitulo={`${total} registros contabilizados para esta conta`}
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Descrição</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
                <th className="px-4 py-3 font-medium text-right">
                  Saldo Anterior
                </th>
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
                    colSpan={7}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    {carregando
                      ? 'Carregando extrato...'
                      : 'Nenhum registro encontrado.'}
                  </td>
                </tr>
              ) : (
                itens.map((l) => (
                  <tr key={l.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(l.criadoEm)}
                    </td>
                    <td className="px-4 py-3 text-stone-200">
                      {ROTULOS_TIPO_LANCAMENTO[l.tipo] ?? l.tipo}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-stone-300">
                      {l.descricao}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-white">
                      {formatarBrl(l.valor)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-400">
                      {formatarBrl(l.saldoAnterior)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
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
