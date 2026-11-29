'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { FormularioCreditoManual } from '@/componentes/modulos/FormularioCreditoManual';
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

const LIMITE_PAGINA = 20;

export default function PaginaCreditosUsuarios() {
  const { token } = useAutenticacaoAdmin();
  const [tipoFiltro, setTipoFiltro] = useState<
    'AJUSTE_ADMINISTRATIVO' | 'BONUS_CREDITO'
  >('AJUSTE_ADMINISTRATIVO');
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
        tipo: tipoFiltro,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setItens(res.itens);
      setTotal(res.total);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar créditos manuais.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, tipoFiltro, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <FormularioCreditoManual aoConcluir={() => void carregar()} />

      <SubmenuFiltros<'AJUSTE_ADMINISTRATIVO' | 'BONUS_CREDITO'>
        valorAtivo={tipoFiltro}
        aoSelecionar={(v) => {
          setTipoFiltro(v);
          setPagina(1);
        }}
        opcoes={[
          { valor: 'AJUSTE_ADMINISTRATIVO', rotulo: 'Ajustes Administrativos' },
          { valor: 'BONUS_CREDITO', rotulo: 'Bônus Concedidos' },
        ]}
        extrasDireita={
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
        }
      />

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo={`Histórico de ${ROTULOS_TIPO_LANCAMENTO[tipoFiltro] ?? tipoFiltro}`}
        subtitulo={`${total} concessões registradas no ledger`}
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
                      ? 'Carregando lançamentos...'
                      : 'Nenhum crédito registrado para este filtro.'}
                  </td>
                </tr>
              ) : (
                itens.map((item) => (
                  <tr key={item.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(item.criadoEm)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/usuarios/${item.usuarioId}`}
                        className="font-mono text-[11px] text-amber-300/90 hover:underline"
                      >
                        {item.usuarioId.slice(0, 8)}...
                      </Link>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-stone-200">
                      {item.descricao}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-emerald-400">
                      +{formatarBrl(item.valor)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                      {formatarBrl(item.saldoPosterior)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/financeiro/transacoes/${item.id}`}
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
