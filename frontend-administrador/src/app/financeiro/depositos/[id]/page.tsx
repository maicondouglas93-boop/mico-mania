'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, RefreshCw, User } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { VisualizadorJsonAuditoria } from '@/componentes/sistema/VisualizadorJsonAuditoria';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  DetalhesDepositoAdmin,
  ErroApiAdmin,
  obterDetalhesDepositoAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ESTILOS_STATUS_DEPOSITO,
  ROTULOS_STATUS_DEPOSITO,
  ROTULOS_TIPO_LANCAMENTO,
} from '@/servicos/rotulosAdmin';

export default function PaginaDetalheDeposito() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAutenticacaoAdmin();
  const [detalhes, setDetalhes] = useState<DetalhesDepositoAdmin | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token || !id) return;
    setCarregando(true);
    setErro(null);
    try {
      const dados = await obterDetalhesDepositoAdmin(token, id);
      setDetalhes(dados);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível carregar os detalhes do depósito.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, id]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const dep = detalhes?.deposito;

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={[
          { rotulo: 'Início', href: '/' },
          { rotulo: 'Financeiro', href: '/financeiro' },
          { rotulo: 'Depósitos PIX', href: '/financeiro/depositos' },
          { rotulo: `#${id.slice(0, 8)}` },
        ]}
        titulo="Detalhe de Depósito PIX"
        descricao={`Auditoria de cobrança e callback do gateway (${id})`}
        acoes={
          <>
            <Link
              href="/financeiro/depositos"
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para Depósitos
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

      {dep && (
        <>
          <BarraMetricas
            colunas={4}
            itens={[
              {
                rotulo: 'Valor do Depósito',
                valor: formatarBrl(dep.valor),
                tom: dep.status === 'CONFIRMADO' ? 'positivo' : 'destaque',
              },
              {
                rotulo: 'Status',
                valor: ROTULOS_STATUS_DEPOSITO[dep.status],
              },
              {
                rotulo: 'Gateway / Provedor',
                valor: dep.provedor ?? 'MERCADOPAGO',
              },
              {
                rotulo: 'Confirmação',
                valor: dep.confirmadoEm
                  ? formatarDataHora(dep.confirmadoEm)
                  : 'Aguardando',
              },
            ]}
          />

          <div className="grid gap-5 lg:grid-cols-2">
            <PainelSecao
              titulo="Dados da Cobrança"
              subtitulo="Identificação junto ao provedor de pagamento"
            >
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Status</dt>
                  <dd>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${ESTILOS_STATUS_DEPOSITO[dep.status]}`}
                    >
                      {ROTULOS_STATUS_DEPOSITO[dep.status]}
                    </span>
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">ID no Provedor</dt>
                  <dd className="font-mono text-stone-200">
                    {dep.provedorPagamentoId ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Chave de Idempotência</dt>
                  <dd className="break-all text-right font-mono text-stone-400">
                    {dep.chaveIdempotencia}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Criado em</dt>
                  <dd className="font-mono text-stone-300">
                    {formatarDataHora(dep.criadoEm)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-stone-400">Expira em</dt>
                  <dd className="font-mono text-stone-300">
                    {dep.expiraEm ? formatarDataHora(dep.expiraEm) : '—'}
                  </dd>
                </div>
              </dl>

              {dep.ticketUrl && (
                <div className="mt-4">
                  <a
                    href={dep.ticketUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 px-3 py-1.5 text-xs font-medium text-amber-300 hover:border-amber-400/50"
                  >
                    Abrir Comprovante / Ticket Externo
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </PainelSecao>

            <PainelSecao
              titulo="Jogador Pagador"
              subtitulo="Cadastro vinculado ao depósito"
            >
              {detalhes.usuario ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between border-b border-stone-800/70 pb-2">
                    <span className="text-stone-400">Nome</span>
                    <span className="font-medium text-white">
                      {detalhes.usuario.nomeCompleto}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-stone-800/70 pb-2">
                    <span className="text-stone-400">E-mail</span>
                    <span className="text-stone-300">
                      {detalhes.usuario.email}
                    </span>
                  </div>
                  <div className="flex justify-between pb-2">
                    <span className="text-stone-400">CPF</span>
                    <span className="font-mono text-stone-300">
                      {detalhes.usuario.cpf ?? '—'}
                    </span>
                  </div>
                  <Link
                    href={`/usuarios/${detalhes.usuario.id}/depositos`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20"
                  >
                    <User className="h-3.5 w-3.5" />
                    Histórico do Usuário
                  </Link>
                </div>
              ) : (
                <p className="text-xs text-stone-500">
                  Titular não localizado.
                </p>
              )}
            </PainelSecao>
          </div>

          <VisualizadorJsonAuditoria
            titulo="Payload Webhook Recebido (JSON)"
            dados={dep.metadadosWebhook}
          />

          <PainelSecao
            titulo={`Lançamentos no Ledger (${detalhes.lancamentosRelacionados.length})`}
            subtitulo="Créditos contabilizados pela confirmação deste depósito"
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
                  {detalhes.lancamentosRelacionados.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-stone-500"
                      >
                        Nenhum lançamento no ledger vinculado ainda.
                      </td>
                    </tr>
                  ) : (
                    detalhes.lancamentosRelacionados.map((l) => (
                      <tr key={l.id} className="hover:bg-stone-900/40">
                        <td className="px-4 py-3 font-mono text-[11px] text-stone-400">
                          {formatarDataHora(l.criadoEm)}
                        </td>
                        <td className="px-4 py-3 text-stone-200">
                          {ROTULOS_TIPO_LANCAMENTO[l.tipo]}
                        </td>
                        <td className="px-4 py-3 text-stone-300">
                          {l.descricao}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-emerald-400">
                          {formatarBrl(l.valor)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/financeiro/transacoes/${l.id}`}
                            className="text-amber-300 hover:underline"
                          >
                            Detalhe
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
