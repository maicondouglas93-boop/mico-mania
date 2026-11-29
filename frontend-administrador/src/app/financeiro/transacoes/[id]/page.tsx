'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, User } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { VisualizadorJsonAuditoria } from '@/componentes/sistema/VisualizadorJsonAuditoria';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  DetalhesLancamentoAdmin,
  ErroApiAdmin,
  obterDetalhesLancamentoAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_TIPO_LANCAMENTO } from '@/servicos/rotulosAdmin';

export default function PaginaDetalheTransacao() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAutenticacaoAdmin();
  const [detalhes, setDetalhes] = useState<DetalhesLancamentoAdmin | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token || !id) return;
    setCarregando(true);
    setErro(null);
    try {
      const dados = await obterDetalhesLancamentoAdmin(token, id);
      setDetalhes(dados);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível carregar os detalhes da transação.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, id]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const lanc = detalhes?.lancamento;

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={[
          { rotulo: 'Início', href: '/' },
          { rotulo: 'Financeiro', href: '/financeiro' },
          { rotulo: 'Transações', href: '/financeiro/transacoes' },
          { rotulo: `#${id.slice(0, 8)}` },
        ]}
        titulo="Detalhe de Transação no Ledger"
        descricao={`Registro contábil imutável ${id}`}
        acoes={
          <>
            <Link
              href="/financeiro/transacoes"
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para Transações
            </Link>
            <button
              type="button"
              onClick={() => void carregar()}
              disabled={carregando}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
              />
              Atualizar
            </button>
          </>
        }
      />

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      {lanc && (
        <>
          <BarraMetricas
            colunas={4}
            itens={[
              {
                rotulo: 'Valor Movimentado',
                valor: formatarBrl(lanc.valor),
                subtexto: ROTULOS_TIPO_LANCAMENTO[lanc.tipo],
                tom:
                  lanc.saldoPosterior >= lanc.saldoAnterior
                    ? 'positivo'
                    : 'negativo',
              },
              {
                rotulo: 'Saldo Anterior',
                valor: formatarBrl(lanc.saldoAnterior),
              },
              {
                rotulo: 'Saldo Posterior',
                valor: formatarBrl(lanc.saldoPosterior),
                tom: 'destaque',
              },
              {
                rotulo: 'Data Contábil',
                valor: formatarDataHora(lanc.criadoEm),
              },
            ]}
          />

          <div className="grid gap-5 lg:grid-cols-2">
            <PainelSecao
              titulo="Dados do Lançamento"
              subtitulo="Identificadores técnicos e trilha de idempotência"
            >
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">ID do Lançamento</dt>
                  <dd className="font-mono text-stone-200">{lanc.id}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Tipo Operacional</dt>
                  <dd className="font-semibold text-amber-300">
                    {ROTULOS_TIPO_LANCAMENTO[lanc.tipo]}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Descrição</dt>
                  <dd className="text-right text-white">{lanc.descricao}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Referência</dt>
                  <dd className="font-mono text-stone-300">
                    {lanc.referenciaId ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-stone-400">Chave de Idempotência</dt>
                  <dd className="max-w-xs break-all text-right font-mono text-stone-400">
                    {lanc.chaveIdempotencia}
                  </dd>
                </div>
              </dl>
            </PainelSecao>

            <PainelSecao
              titulo="Titular da Conta"
              subtitulo="Vínculo completo do lançamento no sistema"
            >
              {detalhes.usuario ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-stone-800/70 pb-2">
                    <span className="text-stone-400">Nome</span>
                    <span className="font-medium text-white">
                      {detalhes.usuario.nomeCompleto}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-stone-800/70 pb-2">
                    <span className="text-stone-400">E-mail</span>
                    <span className="text-stone-300">
                      {detalhes.usuario.email}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-stone-400">UUID</span>
                    <span className="font-mono text-stone-400">
                      {detalhes.usuario.id}
                    </span>
                  </div>
                  <div className="pt-2">
                    <Link
                      href={`/usuarios/${detalhes.usuario.id}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20"
                    >
                      <User className="h-3.5 w-3.5" />
                      Abrir Perfil Completo
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-stone-500">
                  Usuário não localizado.
                </p>
              )}
            </PainelSecao>
          </div>

          <VisualizadorJsonAuditoria
            titulo="Metadados da Transação (JSON)"
            dados={lanc.metadados ?? null}
          />

          <PainelSecao
            titulo={`Lançamentos Correlatos (${detalhes.relacionados.length})`}
            subtitulo="Outros movimentos que compartilham o mesmo identificador de referência"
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
                    <th className="px-4 py-3 font-medium text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60">
                  {detalhes.relacionados.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-stone-500"
                      >
                        Nenhum lançamento correlato encontrado.
                      </td>
                    </tr>
                  ) : (
                    detalhes.relacionados.map((rel) => (
                      <tr key={rel.id} className="hover:bg-stone-900/40">
                        <td className="px-4 py-3 font-mono text-[11px] text-stone-400">
                          {formatarDataHora(rel.criadoEm)}
                        </td>
                        <td className="px-4 py-3 text-stone-200">
                          {ROTULOS_TIPO_LANCAMENTO[rel.tipo]}
                        </td>
                        <td className="px-4 py-3 text-stone-300">
                          {rel.descricao}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-white">
                          {formatarBrl(rel.valor)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/financeiro/transacoes/${rel.id}`}
                            className="text-amber-300 hover:underline"
                          >
                            Ver
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </PainelSecao>
        </>
      )}
    </div>
  );
}
