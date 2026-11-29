'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { FormularioCreditoManual } from '@/componentes/modulos/FormularioCreditoManual';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  LancamentoLedger,
  listarLedgerAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';

export default function PaginaConcessoesBonus() {
  const { token } = useAutenticacaoAdmin();
  const [recentes, setRecentes] = useState<LancamentoLedger[]>([]);
  const [carregando, setCarregando] = useState(false);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    try {
      const res = await listarLedgerAdmin(token, {
        tipo: 'BONUS_CREDITO',
        pagina: 1,
        limite: 10,
      });
      setRecentes(res.itens);
    } catch (e) {
      if (e instanceof ErroApiAdmin) {
        // exibe apenas na listagem se necessário
      }
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <FormularioCreditoManual
        tipoFixo="BONUS_CREDITO"
        titulo="Conceder Bônus Promocional"
        subtitulo="Crédito promocional imediato registrado como BONUS_CREDITO no ledger"
        aoConcluir={() => void carregar()}
      />

      <PainelSecao
        titulo="Últimas Concessões de Bônus"
        subtitulo="10 concessões mais recentes registradas no sistema"
        semPadding
        acoes={
          <button
            type="button"
            onClick={() => void carregar()}
            disabled={carregando}
            className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-xs text-stone-300 hover:border-amber-400/40"
          >
            <RefreshCw
              className={`h-3 w-3 ${carregando ? 'animate-spin' : ''}`}
            />
            Atualizar
          </button>
        }
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Usuário</th>
                <th className="px-4 py-3 font-medium">Descrição</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {recentes.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-6 text-center text-stone-500"
                  >
                    Nenhum bônus concedido até o momento.
                  </td>
                </tr>
              ) : (
                recentes.map((l) => (
                  <tr key={l.id} className="hover:bg-stone-900/40">
                    <td className="px-4 py-3 font-mono text-[11px] text-stone-400">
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
      </PainelSecao>
    </div>
  );
}
