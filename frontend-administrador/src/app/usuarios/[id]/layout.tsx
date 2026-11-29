'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import {
  ProvedorUsuarioDetalhe,
  useUsuarioDetalhe,
} from '@/componentes/modulos/ContextoUsuarioDetalhe';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  alterarStatusUsuarioAdmin,
  encerrarSessoesUsuarioAdmin,
  ErroApiAdmin,
  gerarCodigoRecuperacaoAdmin,
  ResultadoCodigoRecuperacaoAdmin,
} from '@/servicos/apiAdmin';
import { formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_PAPEL } from '@/servicos/rotulosAdmin';

function CabecalhoPerfilUsuario({ children }: { children: React.ReactNode }) {
  const { usuarioId, detalhes, sessoesAtivas, carregando, erro, recarregar } =
    useUsuarioDetalhe();
  const { usuario: adminLogado, token } = useAutenticacaoAdmin();

  const [executando, setExecutando] = useState(false);
  const [avisoErro, setAvisoErro] = useState<string | null>(null);
  const [avisoSucesso, setAvisoSucesso] = useState<string | null>(null);
  const [codigoRec, setCodigoRec] =
    useState<ResultadoCodigoRecuperacaoAdmin | null>(null);
  const [copiado, setCopiado] = useState(false);

  const u = detalhes?.usuario;
  const ehPropriaConta = adminLogado?.id === usuarioId;

  async function alternarStatus() {
    if (!token || !u || ehPropriaConta) return;
    setExecutando(true);
    setAvisoErro(null);
    setAvisoSucesso(null);
    try {
      await alterarStatusUsuarioAdmin(token, usuarioId, !u.ativo);
      setAvisoSucesso(
        u.ativo
          ? 'Usuário bloqueado com sucesso.'
          : 'Usuário reativado com sucesso.',
      );
      await recarregar();
    } catch (e) {
      setAvisoErro(
        e instanceof ErroApiAdmin ? e.message : 'Erro ao alterar status.',
      );
    } finally {
      setExecutando(false);
    }
  }

  async function encerrarSessoes() {
    if (!token) return;
    setExecutando(true);
    setAvisoErro(null);
    setAvisoSucesso(null);
    try {
      const res = await encerrarSessoesUsuarioAdmin(token, usuarioId);
      setAvisoSucesso(`${res.sessoesEncerradas} sessão(ões) encerrada(s).`);
      await recarregar();
    } catch (e) {
      setAvisoErro(
        e instanceof ErroApiAdmin ? e.message : 'Erro ao encerrar sessões.',
      );
    } finally {
      setExecutando(false);
    }
  }

  async function gerarCodigoRecuperacao() {
    if (!token) return;
    setExecutando(true);
    setAvisoErro(null);
    setAvisoSucesso(null);
    try {
      const res = await gerarCodigoRecuperacaoAdmin(token, usuarioId);
      setCodigoRec(res);
      setCopiado(false);
      await recarregar();
    } catch (e) {
      setAvisoErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao gerar código de recuperação.',
      );
    } finally {
      setExecutando(false);
    }
  }

  async function copiarCodigo() {
    if (!codigoRec) return;
    try {
      await navigator.clipboard.writeText(codigoRec.codigoTemporario);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1800);
    } catch {
      // ignora erro de clipboard
    }
  }

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={[
          { rotulo: 'Início', href: '/' },
          { rotulo: 'Usuários e Créditos', href: '/usuarios' },
          { rotulo: u?.nomeCompleto ?? `#${usuarioId.slice(0, 8)}` },
        ]}
        titulo={u ? u.nomeCompleto : 'Carregando usuário...'}
        descricao={
          u
            ? `${u.email} | ${ROTULOS_PAPEL[u.papel]} | ${u.ativo ? 'Conta Ativa' : 'Conta Bloqueada'} | Sessões ativas: ${sessoesAtivas ?? 0}`
            : `UUID ${usuarioId}`
        }
        abas={[
          { rotulo: 'Informações', href: `/usuarios/${usuarioId}`, exato: true },
          { rotulo: 'Financeiro', href: `/usuarios/${usuarioId}/financeiro` },
          { rotulo: 'Apostas', href: `/usuarios/${usuarioId}/apostas` },
          { rotulo: 'Depósitos', href: `/usuarios/${usuarioId}/depositos` },
          { rotulo: 'Saques', href: `/usuarios/${usuarioId}/saques` },
          { rotulo: 'Histórico', href: `/usuarios/${usuarioId}/historico` },
        ]}
        acoes={
          <>
            <Link
              href="/usuarios"
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-stone-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lista
            </Link>

            <button
              type="button"
              onClick={() => void gerarCodigoRecuperacao()}
              disabled={executando || !u}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-amber-400/40 hover:text-amber-300 disabled:opacity-40"
            >
              <KeyRound className="h-3.5 w-3.5 text-amber-300" />
              Código Recuperação
            </button>

            <button
              type="button"
              onClick={() => void encerrarSessoes()}
              disabled={executando || !u}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-stone-700 disabled:opacity-40"
            >
              <LogOut className="h-3.5 w-3.5" />
              Encerrar Sessões ({sessoesAtivas ?? 0})
            </button>

            {u && (
              <button
                type="button"
                onClick={() => void alternarStatus()}
                disabled={executando || ehPropriaConta}
                title={
                  ehPropriaConta
                    ? 'Não é permitido bloquear a própria conta'
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold disabled:opacity-40 ${
                  u.ativo
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                }`}
              >
                {u.ativo ? (
                  <>
                    <Ban className="h-3.5 w-3.5" />
                    Bloquear
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Reativar
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => void recarregar()}
              disabled={carregando}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
              />
              Atualizar
            </button>
          </>
        }
      />

      {(erro || avisoErro) && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {avisoErro ?? erro}
        </div>
      )}

      {avisoSucesso && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
          {avisoSucesso}
        </div>
      )}

      {codigoRec && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-semibold text-amber-200">
              Código temporário de recuperação gerado para{' '}
              {codigoRec.usuario.nomeCompleto}
            </p>
            <p className="text-stone-300">
              Válido por {codigoRec.validadeMinutos} minutos (expira em{' '}
              {formatarDataHora(codigoRec.expiraEm)}). Entregue ao titular via
              canal seguro.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <code className="rounded border border-amber-400/40 bg-[#0e0c11] px-3 py-1.5 font-mono text-sm font-bold tracking-widest text-amber-300">
              {codigoRec.codigoTemporario}
            </code>
            <button
              type="button"
              onClick={() => void copiarCodigo()}
              className="inline-flex items-center gap-1 rounded border border-stone-700 bg-[#0e0c11] px-2.5 py-1.5 text-xs text-stone-200 hover:border-amber-400/50"
            >
              {copiado ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}

export default function LayoutPerfilUsuario({
  children,
}: {
  children: React.ReactNode;
}) {
  const { id } = useParams<{ id: string }>();

  return (
    <ProvedorUsuarioDetalhe usuarioId={id}>
      <CabecalhoPerfilUsuario>{children}</CabecalhoPerfilUsuario>
    </ProvedorUsuarioDetalhe>
  );
}
