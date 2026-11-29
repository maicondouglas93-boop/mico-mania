'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { useUsuarioDetalhe } from '@/componentes/modulos/ContextoUsuarioDetalhe';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ESTILOS_STATUS_SAQUE,
  ROTULOS_CHAVE_PIX,
  ROTULOS_STATUS_SAQUE,
} from '@/servicos/rotulosAdmin';

export default function PaginaSaquesUsuario() {
  const { detalhes, carregando } = useUsuarioDetalhe();

  if (carregando && !detalhes) {
    return (
      <div className="rounded-lg border border-stone-800/80 bg-[#131117] p-6 text-xs text-stone-400">
        Carregando saques do usuário...
      </div>
    );
  }

  if (!detalhes) return null;

  const { metricas, ultimosSaques } = detalhes;

  return (
    <div className="space-y-5">
      <BarraMetricas
        colunas={2}
        itens={[
          {
            rotulo: 'Total Sacado (Pago)',
            valor: formatarBrl(metricas.totalSacado),
            tom: 'destaque',
          },
          {
            rotulo: 'Últimos Saques Listados',
            valor: ultimosSaques.length,
          },
        ]}
      />

      <PainelSecao
        titulo="Solicitações de Saque PIX"
        subtitulo="Pedidos recentes registrados pelo usuário"
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Tipo de Chave</th>
                <th className="px-4 py-3 font-medium">Chave PIX</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {ultimosSaques.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    Nenhuma solicitação de saque registrada.
                  </td>
                </tr>
              ) : (
                ultimosSaques.map((s) => (
                  <tr key={s.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(s.criadoEm)}
                    </td>
                    <td className="px-4 py-3 text-stone-300">
                      {ROTULOS_CHAVE_PIX[s.tipoChavePix]}
                    </td>
                    <td className="px-4 py-3 font-mono text-stone-200">
                      {s.chavePix}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-white">
                      {formatarBrl(s.valor)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${ESTILOS_STATUS_SAQUE[s.status]}`}
                      >
                        {ROTULOS_STATUS_SAQUE[s.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/financeiro/saques/${s.id}`}
                        className="inline-flex items-center gap-1 text-stone-300 hover:text-amber-300"
                      >
                        Analisar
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
