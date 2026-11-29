'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { useUsuarioDetalhe } from '@/componentes/modulos/ContextoUsuarioDetalhe';
import { FormularioCreditoManual } from '@/componentes/modulos/FormularioCreditoManual';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_TIPO_LANCAMENTO } from '@/servicos/rotulosAdmin';

export default function PaginaFinanceiroUsuario() {
  const { usuarioId, detalhes, carregando, recarregar } = useUsuarioDetalhe();

  if (carregando && !detalhes) {
    return (
      <div className="rounded-lg border border-stone-800/80 bg-[#131117] p-6 text-xs text-stone-400">
        Carregando dados financeiros...
      </div>
    );
  }

  if (!detalhes) return null;

  const { usuario: u, metricas, ultimosLancamentos } = detalhes;

  return (
    <div className="space-y-5">
      <BarraMetricas
        colunas={4}
        itens={[
          {
            rotulo: 'Disponível na Carteira',
            valor: formatarBrl(u.saldoDisponivel),
            tom: 'positivo',
          },
          {
            rotulo: 'Retido em Saque',
            valor: formatarBrl(u.saldoBloqueado),
            tom: u.saldoBloqueado > 0 ? 'destaque' : 'padrao',
          },
          {
            rotulo: 'Depósitos Confirmados',
            valor: formatarBrl(metricas.totalDepositado),
          },
          {
            rotulo: 'Resultado Casa (GGR)',
            valor: formatarBrl(metricas.resultadoLiquidoCasa),
            tom:
              metricas.resultadoLiquidoCasa >= 0 ? 'positivo' : 'negativo',
          },
        ]}
      />

      <FormularioCreditoManual
        usuarioIdFixo={usuarioId}
        titulo={`Creditar Carteira de ${u.nomeCompleto}`}
        subtitulo="Ajuste administrativo ou concessão de bônus direto na conta do titular"
        aoConcluir={() => void recarregar()}
      />

      <PainelSecao
        titulo="Últimos Lançamentos do Ledger"
        subtitulo="Movimentações recentes na carteira do usuário"
        semPadding
        acoes={
          <Link
            href={`/usuarios/${usuarioId}/historico`}
            className="text-xs font-medium text-amber-300 hover:underline"
          >
            Ver histórico completo
          </Link>
        }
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
                  Saldo Posterior
                </th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {ultimosLancamentos.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-6 text-center text-stone-500"
                  >
                    Nenhum lançamento encontrado.
                  </td>
                </tr>
              ) : (
                ultimosLancamentos.map((l) => (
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
      </PainelSecao>
    </div>
  );
}
