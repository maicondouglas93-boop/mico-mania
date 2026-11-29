'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw, Search } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { SubmenuFiltros } from '@/componentes/sistema/SubmenuFiltros';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  LancamentoLedger,
  listarLedgerAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_TIPO_LANCAMENTO } from '@/servicos/rotulosAdmin';

type TipoFiltroAuditoria =
  | 'TODOS'
  | 'AJUSTE_ADMINISTRATIVO'
  | 'BONUS_CREDITO'
  | 'SAQUE_CONCLUIDO'
  | 'SAQUE_ESTORNADO';

const LIMITE_PAGINA = 30;

export default function PaginaLogsAuditoria() {
  const { token } = useAutenticacaoAdmin();
  const [tipoFiltro, setTipoFiltro] = useState<TipoFiltroAuditoria>(
    'AJUSTE_ADMINISTRATIVO',
  );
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
        tipo: tipoFiltro === 'TODOS' ? undefined : tipoFiltro,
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
          : 'Erro ao carregar logs administrativos.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, tipoFiltro, usuarioIdFiltro, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <SubmenuFiltros<TipoFiltroAuditoria>
        valorAtivo={tipoFiltro}
        aoSelecionar={(v) => {
          setTipoFiltro(v);
          setPagina(1);
        }}
        opcoes={[
          { valor: 'AJUSTE_ADMINISTRATIVO', rotulo: 'Ajustes Manuais' },
          { valor: 'BONUS_CREDITO', rotulo: 'Bônus' },
          { valor: 'SAQUE_CONCLUIDO', rotulo: 'Saques Aprovados' },
          { valor: 'SAQUE_ESTORNADO', rotulo: 'Saques Rejeitados' },
          { valor: 'TODOS', rotulo: 'Todos Eventos' },
        ]}
        extrasDireita={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-500" />
              <input
                type="text"
                value={usuarioIdFiltro}
                onChange={(e) => {
                  setUsuarioIdFiltro(e.target.value);
                  setPagina(1);
                }}
                placeholder="UUID do usuário..."
                className="w-48 rounded-md border border-stone-800 bg-[#0e0c11] py-1.5 pl-8 pr-2.5 font-mono text-xs text-white outline-none focus:border-amber-400/50"
              />
            </div>
            <button
              type="button"
              onClick={() => void carregar()}
              disabled={carregando}
              className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
              />
              Atualizar
            </button>
          </div>
        }
      />

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Logs Administrativos e Financeiros"
        subtitulo={`${total} ocorrências imutáveis registradas no ledger`}
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data / Hora</th>
                <th className="px-4 py-3 font-medium">Evento</th>
                <th className="px-4 py-3 font-medium">Usuário</th>
                <th className="px-4 py-3 font-medium">Descrição</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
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
                      ? 'Carregando logs...'
                      : 'Nenhum registro encontrado.'}
                  </td>
                </tr>
              ) : (
                itens.map((l) => (
                  <tr key={l.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(l.criadoEm)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded border border-stone-800 bg-[#0e0c11] px-2 py-0.5 text-[11px] text-stone-200">
                        {ROTULOS_TIPO_LANCAMENTO[l.tipo] ?? l.tipo}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/usuarios/${l.usuarioId}`}
                        className="font-mono text-[11px] text-amber-300 hover:underline"
                      >
                        {l.usuarioId.slice(0, 8)}...
                      </Link>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-stone-300">
                      {l.descricao}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-white">
                      {formatarBrl(l.valor)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/financeiro/transacoes/${l.id}`}
                        className="inline-flex items-center gap-1 text-stone-300 hover:text-amber-300"
                      >
                        Inspecionar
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
