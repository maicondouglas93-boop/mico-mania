'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, Play, RefreshCw, User, X } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  aprovarSaqueAdmin,
  DetalhesSaqueAdmin,
  ErroApiAdmin,
  marcarSaqueEmAnalise,
  obterDetalhesSaqueAdmin,
  rejeitarSaqueAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ESTILOS_STATUS_SAQUE,
  ROTULOS_CHAVE_PIX,
  ROTULOS_STATUS_SAQUE,
  ROTULOS_TIPO_LANCAMENTO,
} from '@/servicos/rotulosAdmin';

export default function PaginaDetalheSaque() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAutenticacaoAdmin();
  const [detalhes, setDetalhes] = useState<DetalhesSaqueAdmin | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const [identificadorPix, setIdentificadorPix] = useState('');
  const [comprovanteUrl, setComprovanteUrl] = useState('');
  const [observacaoAdmin, setObservacaoAdmin] = useState('');
  const [motivoRejeicao, setMotivoRejeicao] = useState('');

  const carregar = useCallback(async () => {
    if (!token || !id) return;
    setCarregando(true);
    setErro(null);
    try {
      const dados = await obterDetalhesSaqueAdmin(token, id);
      setDetalhes(dados);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível carregar os detalhes do saque.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, id]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function acaoEmAnalise() {
    if (!token || !id) return;
    setProcessando(true);
    setErro(null);
    setSucesso(null);
    try {
      await marcarSaqueEmAnalise(token, id);
      setSucesso('Solicitação marcada como Em Análise.');
      await carregar();
    } catch (e) {
      setErro(e instanceof ErroApiAdmin ? e.message : 'Erro ao atualizar saque.');
    } finally {
      setProcessando(false);
    }
  }

  async function acaoAprovar(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !id) return;
    setProcessando(true);
    setErro(null);
    setSucesso(null);
    try {
      await aprovarSaqueAdmin(token, id, {
        identificadorPix: identificadorPix.trim(),
        comprovanteUrl: comprovanteUrl.trim() || undefined,
        observacaoAdmin: observacaoAdmin.trim() || undefined,
      });
      setSucesso('Saque aprovado e liquidado com sucesso.');
      await carregar();
    } catch (err) {
      setErro(err instanceof ErroApiAdmin ? err.message : 'Erro ao aprovar saque.');
    } finally {
      setProcessando(false);
    }
  }

  async function acaoRejeitar(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !id) return;
    setProcessando(true);
    setErro(null);
    setSucesso(null);
    try {
      await rejeitarSaqueAdmin(token, id, {
        motivoRejeicao: motivoRejeicao.trim(),
      });
      setSucesso('Saque rejeitado e saldo estornado para a carteira do usuário.');
      await carregar();
    } catch (err) {
      setErro(err instanceof ErroApiAdmin ? err.message : 'Erro ao rejeitar saque.');
    } finally {
      setProcessando(false);
    }
  }

  const saque = detalhes?.saque;
  const podeAvaliar =
    saque && (saque.status === 'PENDENTE' || saque.status === 'EM_ANALISE');

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={[
          { rotulo: 'Início', href: '/' },
          { rotulo: 'Financeiro', href: '/financeiro' },
          { rotulo: 'Saques', href: '/financeiro/saques' },
          { rotulo: `#${id.slice(0, 8)}` },
        ]}
        titulo="Detalhe de Solicitação de Saque"
        descricao={`Conferência de titularidade PIX, auditoria e decisão operacional (${id})`}
        acoes={
          <>
            <Link
              href="/financeiro/saques"
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para Saques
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
      {sucesso && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
          {sucesso}
        </div>
      )}

      {saque && (
        <>
          <BarraMetricas
            colunas={4}
            itens={[
              {
                rotulo: 'Valor Solicitado',
                valor: formatarBrl(saque.valor),
                tom: 'destaque',
              },
              {
                rotulo: 'Status Atual',
                valor: ROTULOS_STATUS_SAQUE[saque.status],
                tom:
                  saque.status === 'PAGO'
                    ? 'positivo'
                    : saque.status === 'REJEITADO'
                      ? 'negativo'
                      : 'padrao',
              },
              {
                rotulo: 'Tipo de Chave',
                valor: ROTULOS_CHAVE_PIX[saque.tipoChavePix],
              },
              {
                rotulo: 'Solicitado em',
                valor: formatarDataHora(saque.criadoEm),
              },
            ]}
          />

          <div className="grid gap-5 lg:grid-cols-2">
            <PainelSecao
              titulo="Dados PIX & Auditoria"
              subtitulo="Informações bancárias de destino e parecer administrativo"
            >
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Status</dt>
                  <dd>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${ESTILOS_STATUS_SAQUE[saque.status]}`}
                    >
                      {ROTULOS_STATUS_SAQUE[saque.status]}
                    </span>
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Chave PIX</dt>
                  <dd className="font-mono text-white">{saque.chavePix}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Titular Informado</dt>
                  <dd className="text-stone-200">
                    {saque.nomeTitular} ({saque.cpfTitular})
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Avaliado por</dt>
                  <dd className="text-stone-300">
                    {detalhes.avaliadoPor
                      ? `${detalhes.avaliadoPor.nomeCompleto} (${formatarDataHora(saque.avaliadoEm ?? saque.atualizadoEm)})`
                      : 'Ainda não avaliado'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Identificador PIX (E2E)</dt>
                  <dd className="font-mono text-emerald-300">
                    {saque.identificadorPix ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-stone-400">Observação / Motivo</dt>
                  <dd className="text-right text-stone-300">
                    {saque.motivoRejeicao || saque.observacaoAdmin || '—'}
                  </dd>
                </div>
              </dl>
            </PainelSecao>

            <PainelSecao
              titulo="Solicitante"
              subtitulo="Dados cadastrais do usuário na plataforma"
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
                    <span className="text-stone-400">CPF Cadastro</span>
                    <span className="font-mono text-stone-300">
                      {detalhes.usuario.cpf ?? '—'}
                    </span>
                  </div>
                  <Link
                    href={`/usuarios/${detalhes.usuario.id}/saques`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20"
                  >
                    <User className="h-3.5 w-3.5" />
                    Abrir Perfil e Saques do Usuário
                  </Link>
                </div>
              ) : (
                <p className="text-xs text-stone-500">
                  Usuário não localizado.
                </p>
              )}
            </PainelSecao>
          </div>

          {podeAvaliar && (
            <div className="grid gap-5 lg:grid-cols-2">
              <PainelSecao
                titulo="Aprovar e Confirmar Liquidação"
                subtitulo="Debita saldo bloqueado e marca o pedido como Pago"
                acoes={
                  saque.status === 'PENDENTE' && (
                    <button
                      type="button"
                      onClick={() => void acaoEmAnalise()}
                      disabled={processando}
                      className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-3 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
                    >
                      <Play className="h-3 w-3" />
                      Marcar Em Análise
                    </button>
                  )
                }
              >
                <form
                  onSubmit={(e) => void acaoAprovar(e)}
                  className="space-y-3 text-xs"
                >
                  <div>
                    <label className="mb-1 block font-medium text-stone-300">
                      Identificador PIX / End-to-End *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={identificadorPix}
                      onChange={(e) => setIdentificadorPix(e.target.value)}
                      placeholder="Ex.: E1234567820261129..."
                      className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-emerald-400/50"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-stone-300">
                      URL do Comprovante (opcional)
                    </label>
                    <input
                      type="url"
                      value={comprovanteUrl}
                      onChange={(e) => setComprovanteUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-emerald-400/50"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-stone-300">
                      Observação interna (opcional)
                    </label>
                    <input
                      type="text"
                      value={observacaoAdmin}
                      onChange={(e) => setObservacaoAdmin(e.target.value)}
                      className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-emerald-400/50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={processando}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-4 py-2 font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    Aprovar Saque
                  </button>
                </form>
              </PainelSecao>

              <PainelSecao
                titulo="Rejeitar e Estornar Saldo"
                subtitulo="Devolve o valor retido ao saldo disponível do jogador"
              >
                <form
                  onSubmit={(e) => void acaoRejeitar(e)}
                  className="space-y-3 text-xs"
                >
                  <div>
                    <label className="mb-1 block font-medium text-stone-300">
                      Motivo da rejeição *
                    </label>
                    <textarea
                      rows={4}
                      required
                      minLength={5}
                      value={motivoRejeicao}
                      onChange={(e) => setMotivoRejeicao(e.target.value)}
                      placeholder="Ex.: Titularidade da chave PIX diverge do CPF cadastrado."
                      className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-rose-400/50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={processando}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-rose-500/50 bg-rose-500/15 px-4 py-2 font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                    Rejeitar e Estornar
                  </button>
                </form>
              </PainelSecao>
            </div>
          )}

          <PainelSecao
            titulo={`Trilha no Ledger (${detalhes.lancamentosRelacionados.length})`}
            subtitulo="Bloqueio inicial, liquidação ou estorno vinculados a este saque"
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
                        Nenhum lançamento no ledger vinculado.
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
                        <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-white">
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
