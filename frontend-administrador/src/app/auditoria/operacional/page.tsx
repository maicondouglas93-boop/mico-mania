'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  LancamentoCaixaEmpresa,
  listarSaquesAdmin,
  obterResumoAuditoria,
  obterResumoFinanceiroAdmin,
  ResumoAuditoriaPlataforma,
  SolicitacaoSaque,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ESTILOS_TIPO_CAIXA,
  ROTULOS_CATEGORIA_CAIXA,
  ROTULOS_CHAVE_PIX,
  ROTULOS_TIPO_CAIXA,
} from '@/servicos/rotulosAdmin';

export default function PaginaRegistrosOperacionaisAuditoria() {
  const { token } = useAutenticacaoAdmin();
  const [resumo, setResumo] = useState<ResumoAuditoriaPlataforma | null>(null);
  const [saquesPagos, setSaquesPagos] = useState<SolicitacaoSaque[]>([]);
  const [lancamentosCaixa, setLancamentosCaixa] = useState<
    LancamentoCaixaEmpresa[]
  >([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [aud, saq, fin] = await Promise.all([
        obterResumoAuditoria(token),
        listarSaquesAdmin(token, { status: 'PAGO', pagina: 1, limite: 15 }),
        obterResumoFinanceiroAdmin(token),
      ]);
      setResumo(aud);
      setSaquesPagos(saq.itens);
      setLancamentosCaixa(fin.lancamentosEmpresa.slice(0, 15));
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar registros operacionais.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void carregar()}
          disabled={carregando}
          className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
          />
          Atualizar
        </button>
      </div>

      {resumo && (
        <BarraMetricas
          colunas={4}
          itens={[
            {
              rotulo: 'Depósitos Confirmados',
              valor: formatarBrl(resumo.totalDepositadoConfirmado),
              subtexto: `${resumo.quantidadeDepositosConfirmados} confirmações`,
              tom: 'positivo',
            },
            {
              rotulo: 'Saques Liquidados',
              valor: formatarBrl(resumo.totalSacadoPago),
            },
            {
              rotulo: 'Apostado Global',
              valor: formatarBrl(resumo.totalApostadoGlobal),
            },
            {
              rotulo: 'Fluxo de Caixa Líquido',
              valor: formatarBrl(resumo.fluxoCaixaLiquido),
              tom: resumo.fluxoCaixaLiquido >= 0 ? 'destaque' : 'negativo',
            },
          ]}
        />
      )}

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <PainelSecao
          titulo="Últimos Saques Aprovados / Liquidados"
          subtitulo="Decisões operacionais recentes com identificador E2E"
          semPadding
        >
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
              <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Data Pagamento</th>
                  <th className="px-4 py-3 font-medium">Titular / Chave</th>
                  <th className="px-4 py-3 font-medium text-right">Valor</th>
                  <th className="px-4 py-3 font-medium text-right">Detalhe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/60">
                {saquesPagos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-6 text-center text-stone-500"
                    >
                      Nenhum saque liquidado registrado.
                    </td>
                  </tr>
                ) : (
                  saquesPagos.map((s) => (
                    <tr key={s.id} className="hover:bg-stone-900/40">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                        {formatarDataHora(s.pagoEm ?? s.atualizadoEm)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-stone-100">
                          {s.nomeTitular}
                        </p>
                        <p className="font-mono text-[10px] text-stone-500">
                          {ROTULOS_CHAVE_PIX[s.tipoChavePix]}: {s.chavePix}
                        </p>
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-emerald-400">
                        {formatarBrl(s.valor)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/financeiro/saques/${s.id}`}
                          className="inline-flex items-center gap-1 text-stone-300 hover:text-amber-300"
                        >
                          Abrir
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

        <PainelSecao
          titulo="Últimos Registros no Livro Caixa Empresa"
          subtitulo="Despesas, aportes e retiradas registrados pelos administradores"
          semPadding
          acoes={
            <Link
              href="/financeiro/conciliacao"
              className="text-xs font-medium text-amber-300 hover:underline"
            >
              Gerenciar Caixa
            </Link>
          }
        >
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
              <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Registro</th>
                  <th className="px-4 py-3 font-medium">Tipo</th>
                  <th className="px-4 py-3 font-medium">Descrição</th>
                  <th className="px-4 py-3 font-medium text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/60">
                {lancamentosCaixa.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-6 text-center text-stone-500"
                    >
                      Nenhum lançamento de caixa encontrado.
                    </td>
                  </tr>
                ) : (
                  lancamentosCaixa.map((l) => (
                    <tr key={l.id} className="hover:bg-stone-900/40">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                        {formatarDataHora(l.criadoEm)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${ESTILOS_TIPO_CAIXA[l.tipo]}`}
                        >
                          {ROTULOS_TIPO_CAIXA[l.tipo]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-stone-100">
                          {l.descricao}
                        </p>
                        <p className="text-[10px] text-stone-500">
                          {ROTULOS_CATEGORIA_CAIXA[l.categoria]}
                          {l.criadoPorNome ? ` | ${l.criadoPorNome}` : ''}
                        </p>
                      </td>
                      <td
                        className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                          l.tipo === 'ENTRADA'
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {formatarBrl(l.valor)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </PainelSecao>
      </div>
    </div>
  );
}
