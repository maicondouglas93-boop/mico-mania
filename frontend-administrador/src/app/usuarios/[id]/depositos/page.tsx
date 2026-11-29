'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { useUsuarioDetalhe } from '@/componentes/modulos/ContextoUsuarioDetalhe';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ESTILOS_STATUS_DEPOSITO,
  ROTULOS_STATUS_DEPOSITO,
} from '@/servicos/rotulosAdmin';

export default function PaginaDepositosUsuario() {
  const { detalhes, carregando } = useUsuarioDetalhe();

  if (carregando && !detalhes) {
    return (
      <div className="rounded-lg border border-stone-800/80 bg-[#131117] p-6 text-xs text-stone-400">
        Carregando depósitos do usuário...
      </div>
    );
  }

  if (!detalhes) return null;

  const { metricas, ultimosDepositos } = detalhes;

  return (
    <div className="space-y-5">
      <BarraMetricas
        colunas={2}
        itens={[
          {
            rotulo: 'Total Depositado (Confirmado)',
            valor: formatarBrl(metricas.totalDepositado),
            tom: 'positivo',
          },
          {
            rotulo: 'Últimos Depósitos Listados',
            valor: ultimosDepositos.length,
          },
        ]}
      />

      <PainelSecao
        titulo="Depósitos PIX do Usuário"
        subtitulo="Cobranças recentes geradas pela conta"
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {ultimosDepositos.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    Nenhum depósito PIX registrado para este usuário.
                  </td>
                </tr>
              ) : (
                ultimosDepositos.map((d) => (
                  <tr key={d.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(d.criadoEm)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-stone-300">
                      {d.id.slice(0, 8)}...
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-white">
                      {formatarBrl(d.valor)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${ESTILOS_STATUS_DEPOSITO[d.status]}`}
                      >
                        {ROTULOS_STATUS_DEPOSITO[d.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/financeiro/depositos/${d.id}`}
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
