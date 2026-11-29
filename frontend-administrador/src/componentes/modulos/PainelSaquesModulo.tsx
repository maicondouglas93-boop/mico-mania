'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Play,
  RefreshCw,
  X,
} from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { SubmenuFiltros } from '@/componentes/sistema/SubmenuFiltros';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  aprovarSaqueAdmin,
  ErroApiAdmin,
  listarSaquesAdmin,
  marcarSaqueEmAnalise,
  rejeitarSaqueAdmin,
  SolicitacaoSaque,
  StatusSaque,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ESTILOS_STATUS_SAQUE,
  exportarParaCsv,
  ROTULOS_CHAVE_PIX,
  ROTULOS_STATUS_SAQUE,
} from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 25;

export function PainelSaquesModulo() {
  const { token } = useAutenticacaoAdmin();

  const [saques, setSaques] = useState<SolicitacaoSaque[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [filtroStatus, setFiltroStatus] = useState<StatusSaque | 'TODOS'>(
    'PENDENTE',
  );
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  const [saqueAprovandoId, setSaqueAprovandoId] = useState<string | null>(null);
  const [identificadorPix, setIdentificadorPix] = useState('');
  const [comprovanteUrl, setComprovanteUrl] = useState('');
  const [observacaoAdmin, setObservacaoAdmin] = useState('');

  const [saqueRejeitandoId, setSaqueRejeitandoId] = useState<string | null>(
    null,
  );
  const [motivoRejeicao, setMotivoRejeicao] = useState('');

  const carregarSaques = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);

    try {
      const resp = await listarSaquesAdmin(token, {
        status: filtroStatus === 'TODOS' ? undefined : filtroStatus,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setSaques(resp.itens);
      setTotal(resp.total);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao carregar fila de saques.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, filtroStatus, pagina]);

  useEffect(() => {
    void carregarSaques();
  }, [carregarSaques]);

  async function copiarChave(saque: SolicitacaoSaque) {
    await navigator.clipboard.writeText(saque.chavePix);
    setCopiadoId(saque.id);
    window.setTimeout(() => setCopiadoId(null), 2000);
  }

  async function lidarComIniciarAnalise(saqueId: string) {
    if (!token) return;
    setErro(null);
    setMensagem(null);

    try {
      await marcarSaqueEmAnalise(token, saqueId);
      setMensagem('Saque movido para análise.');
      await carregarSaques();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin ? err.message : 'Erro ao iniciar análise.',
      );
    }
  }

  async function lidarComAprovacao(evento: React.FormEvent, saqueId: string) {
    evento.preventDefault();
    if (!token) return;
    setErro(null);
    setMensagem(null);

    try {
      await aprovarSaqueAdmin(token, saqueId, {
        identificadorPix: identificadorPix.trim() || undefined,
        comprovanteUrl: comprovanteUrl.trim() || undefined,
        observacaoAdmin: observacaoAdmin.trim() || undefined,
      });
      setSaqueAprovandoId(null);
      setIdentificadorPix('');
      setComprovanteUrl('');
      setObservacaoAdmin('');
      setMensagem('Saque marcado como pago e saldo bloqueado liquidado.');
      await carregarSaques();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin ? err.message : 'Erro ao aprovar saque.',
      );
    }
  }

  async function lidarComRejeicao(evento: React.FormEvent, saqueId: string) {
    evento.preventDefault();
    if (!token) return;
    setErro(null);
    setMensagem(null);

    try {
      await rejeitarSaqueAdmin(token, saqueId, {
        motivoRejeicao,
        observacaoAdmin: observacaoAdmin.trim() || undefined,
      });
      setSaqueRejeitandoId(null);
      setMotivoRejeicao('');
      setObservacaoAdmin('');
      setMensagem(
        'Saque rejeitado e saldo estornado automaticamente para o jogador.',
      );
      await carregarSaques();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin ? err.message : 'Erro ao rejeitar saque.',
      );
    }
  }

  function lidarComExportarCsv() {
    exportarParaCsv(
      `saques-mico-mania-p${pagina}.csv`,
      [
        'ID',
        'Data Solicitação',
        'Status',
        'Valor (BRL)',
        'Titular',
        'CPF Titular',
        'Tipo Chave Pix',
        'Chave Pix',
        'ID Pix',
        'Motivo Rejeição',
      ],
      saques.map((s) => [
        s.id,
        formatarDataHora(s.criadoEm),
        ROTULOS_STATUS_SAQUE[s.status],
        s.valor.toFixed(2),
        s.nomeTitular,
        s.cpfTitular ?? '',
        ROTULOS_CHAVE_PIX[s.tipoChavePix],
        s.chavePix,
        s.identificadorPix ?? '',
        s.motivoRejeicao ?? '',
      ]),
    );
  }

  return (
    <div className="space-y-4">
      <SubmenuFiltros
        opcoes={[
          { valor: 'PENDENTE', rotulo: 'Pendentes' },
          { valor: 'EM_ANALISE', rotulo: 'Em análise' },
          { valor: 'PAGO', rotulo: 'Pagos' },
          { valor: 'REJEITADO', rotulo: 'Rejeitados' },
          { valor: 'CANCELADO', rotulo: 'Cancelados' },
          { valor: 'TODOS', rotulo: 'Todos' },
        ]}
        valorAtivo={filtroStatus}
        aoSelecionar={(status) => {
          setFiltroStatus(status);
          setPagina(1);
        }}
        extrasDireita={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={lidarComExportarCsv}
              disabled={saques.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs font-medium text-stone-300 hover:border-amber-400/50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-amber-300" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => void carregarSaques()}
              disabled={carregando}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs font-medium text-stone-300 hover:border-amber-400/50"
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
        <div className="rounded-md border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {erro}
        </div>
      )}

      {mensagem && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {mensagem}
        </div>
      )}

      {saques.length === 0 ? (
        <PainelSecao>
          <p className="py-6 text-center text-xs text-stone-500">
            Nenhuma solicitação de saque encontrada para este filtro.
          </p>
        </PainelSecao>
      ) : (
        <div className="space-y-3">
          {saques.map((saque) => {
            const podeOperar =
              saque.status === 'PENDENTE' || saque.status === 'EM_ANALISE';
            const temComprovanteHttps = Boolean(
              saque.comprovanteUrl?.startsWith('https://'),
            );

            return (
              <PainelSecao key={saque.id}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="tabular-nums font-mono text-lg font-semibold text-white">
                        {formatarBrl(saque.valor)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${ESTILOS_STATUS_SAQUE[saque.status]}`}
                      >
                        {ROTULOS_STATUS_SAQUE[saque.status]}
                      </span>
                      <Link
                        href={`/financeiro/saques/${saque.id}`}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-300 hover:underline"
                      >
                        Abrir detalhes #{saque.id.slice(0, 8)}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>

                    <p className="text-xs text-stone-200">
                      Titular: <strong>{saque.nomeTitular}</strong>
                      {saque.cpfTitular ? ` • CPF ${saque.cpfTitular}` : ''}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-300">
                      <span>
                        Chave Pix ({ROTULOS_CHAVE_PIX[saque.tipoChavePix]}):{' '}
                        <code className="rounded bg-[#0e0c11] px-2 py-0.5 font-mono text-emerald-300">
                          {saque.chavePix}
                        </code>
                      </span>
                      <button
                        type="button"
                        onClick={() => void copiarChave(saque)}
                        className="inline-flex items-center gap-1 rounded border border-stone-700 px-2 py-0.5 text-[11px] hover:bg-stone-800"
                      >
                        <Copy className="h-3 w-3" />
                        {copiadoId === saque.id ? 'Copiada!' : 'Copiar'}
                      </button>
                    </div>

                    <p className="text-[11px] text-stone-500">
                      Solicitado em {formatarDataHora(saque.criadoEm)} • Conta{' '}
                      <Link
                        href={`/usuarios/${saque.usuarioId}`}
                        className="font-mono text-stone-300 hover:text-amber-300"
                      >
                        {saque.usuarioId.slice(0, 8)}…
                      </Link>
                    </p>

                    {saque.identificadorPix && (
                      <p className="text-xs text-emerald-400">
                        ID Pix:{' '}
                        <span className="font-mono">
                          {saque.identificadorPix}
                        </span>
                      </p>
                    )}

                    {temComprovanteHttps && saque.comprovanteUrl && (
                      <a
                        href={saque.comprovanteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 hover:underline"
                      >
                        Ver comprovante HTTPS
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    {saque.motivoRejeicao && (
                      <p className="text-xs text-rose-400">
                        Motivo rejeição: {saque.motivoRejeicao}
                      </p>
                    )}
                  </div>

                  {podeOperar && (
                    <div className="flex flex-wrap items-center gap-2">
                      {saque.status === 'PENDENTE' && (
                        <button
                          type="button"
                          onClick={() => void lidarComIniciarAnalise(saque.id)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Iniciar Análise
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSaqueRejeitandoId(null);
                          setSaqueAprovandoId(
                            saqueAprovandoId === saque.id ? null : saque.id,
                          );
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-400"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Marcar Pago
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSaqueAprovandoId(null);
                          setSaqueRejeitandoId(
                            saqueRejeitandoId === saque.id ? null : saque.id,
                          );
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                      >
                        <X className="h-3.5 w-3.5" />
                        Rejeitar
                      </button>
                    </div>
                  )}
                </div>

                {saqueAprovandoId === saque.id && (
                  <form
                    onSubmit={(e) => void lidarComAprovacao(e, saque.id)}
                    className="mt-4 grid gap-3 rounded-md border border-emerald-500/30 bg-[#0e0c11] p-3.5 sm:grid-cols-3"
                  >
                    <input
                      type="text"
                      placeholder="Identificador E2E Pix (opcional)"
                      value={identificadorPix}
                      onChange={(e) => setIdentificadorPix(e.target.value)}
                      className="rounded-md border border-stone-700 bg-[#131117] px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="url"
                      placeholder="URL HTTPS do comprovante (opcional)"
                      value={comprovanteUrl}
                      onChange={(e) => setComprovanteUrl(e.target.value)}
                      className="rounded-md border border-stone-700 bg-[#131117] px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      placeholder="Observação administrativa (opcional)"
                      value={observacaoAdmin}
                      onChange={(e) => setObservacaoAdmin(e.target.value)}
                      className="rounded-md border border-stone-700 bg-[#131117] px-3 py-2 text-xs text-white"
                    />
                    <div className="flex justify-end gap-2 sm:col-span-3">
                      <button
                        type="submit"
                        className="rounded-md bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-400"
                      >
                        Confirmar Pagamento Manual
                      </button>
                    </div>
                  </form>
                )}

                {saqueRejeitandoId === saque.id && (
                  <form
                    onSubmit={(e) => void lidarComRejeicao(e, saque.id)}
                    className="mt-4 space-y-3 rounded-md border border-rose-500/30 bg-[#0e0c11] p-3.5"
                  >
                    <input
                      type="text"
                      required
                      minLength={5}
                      placeholder="Motivo da rejeição (obrigatório, mín. 5 caracteres)"
                      value={motivoRejeicao}
                      onChange={(e) => setMotivoRejeicao(e.target.value)}
                      className="w-full rounded-md border border-stone-700 bg-[#131117] px-3 py-2 text-xs text-white"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="rounded-md bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
                      >
                        Confirmar Rejeição e Estornar Saldo
                      </button>
                    </div>
                  </form>
                )}
              </PainelSecao>
            );
          })}
        </div>
      )}

      <PaginacaoAdmin
        pagina={pagina}
        limite={LIMITE_PAGINA}
        total={total}
        aoMudarPagina={setPagina}
      />
    </div>
  );
}
