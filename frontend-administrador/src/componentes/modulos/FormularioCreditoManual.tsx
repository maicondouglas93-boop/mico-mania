'use client';

import React, { useState } from 'react';
import { PlusCircle } from 'lucide-react';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  creditarManualmenteAdmin,
  ErroApiAdmin,
  listarUsuariosAdmin,
  UsuarioPublico,
} from '@/servicos/apiAdmin';
import { formatarBrl } from '@/servicos/formatacao';

export function FormularioCreditoManual({
  usuarioIdFixo,
  tipoFixo,
  titulo = 'Crédito Manual ou Bônus Auditado',
  subtitulo = 'Lançado de forma idempotente diretamente no ledger imutável.',
  aoConcluir,
}: {
  usuarioIdFixo?: string;
  tipoFixo?: 'AJUSTE_ADMINISTRATIVO' | 'BONUS_CREDITO';
  titulo?: string;
  subtitulo?: string;
  aoConcluir?: () => void;
}) {
  const { token } = useAutenticacaoAdmin();

  const [usuarioId, setUsuarioId] = useState(usuarioIdFixo ?? '');
  const [valor, setValor] = useState('50');
  const [tipo, setTipo] = useState<'AJUSTE_ADMINISTRATIVO' | 'BONUS_CREDITO'>(
    tipoFixo ?? 'AJUSTE_ADMINISTRATIVO',
  );
  const [descricao, setDescricao] = useState(
    tipoFixo === 'BONUS_CREDITO'
      ? 'Concessão manual de bônus promocional'
      : 'Crédito manual operacional',
  );
  const [sugestoes, setSugestoes] = useState<UsuarioPublico[]>([]);
  const [termoBusca, setTermoBusca] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const idEfetivo = usuarioIdFixo ?? usuarioId;
  const tipoEfetivo = tipoFixo ?? tipo;

  async function buscarRapido(termo: string) {
    setTermoBusca(termo);
    if (!token || termo.trim().length < 2) {
      setSugestoes([]);
      return;
    }
    try {
      const res = await listarUsuariosAdmin(token, {
        busca: termo.trim(),
        pagina: 1,
        limite: 5,
      });
      setSugestoes(res.itens);
    } catch {
      setSugestoes([]);
    }
  }

  async function lidarComEnvio(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token || enviando) return;
    setErro(null);
    setMensagem(null);

    if (!idEfetivo.trim()) {
      setErro('Informe o ID do usuário de destino.');
      return;
    }

    const valorNum = Number(valor.replace(',', '.'));
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErro('Informe um valor positivo válido em BRL.');
      return;
    }

    setEnviando(true);
    try {
      const resp = await creditarManualmenteAdmin(token, {
        usuarioId: idEfetivo.trim(),
        valor: valorNum,
        tipo: tipoEfetivo,
        descricao: descricao.trim(),
        chaveIdempotencia: `admin-cred-${crypto.randomUUID()}`,
      });
      setMensagem(
        `Crédito de ${formatarBrl(valorNum)} aplicado! Novo saldo disponível: ${formatarBrl(resp.saldo.saldoDisponivel)}.`,
      );
      aoConcluir?.();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin ? err.message : 'Erro ao aplicar crédito.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <PainelSecao titulo={titulo} subtitulo={subtitulo}>
      <div className="space-y-4">
        {!usuarioIdFixo && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-stone-300">
              Localizar usuário por nome ou e-mail (opcional)
            </label>
            <input
              type="text"
              placeholder="Digite ao menos 2 caracteres para preencher o UUID automaticamente..."
              value={termoBusca}
              onChange={(e) => void buscarRapido(e.target.value)}
              className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-xs text-white placeholder:text-stone-500"
            />
            {sugestoes.length > 0 && (
              <div className="divide-y divide-stone-800 rounded-md border border-stone-800 bg-[#0e0c11]">
                {sugestoes.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setUsuarioId(u.id);
                      setTermoBusca(`${u.nomeCompleto} (${u.email})`);
                      setSugestoes([]);
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-stone-800/60"
                  >
                    <span>
                      <strong className="text-white">{u.nomeCompleto}</strong>{' '}
                      <span className="text-stone-400">({u.email})</span>
                    </span>
                    <span className="font-mono text-[11px] text-emerald-400">
                      {formatarBrl(u.saldoDisponivel)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {erro && (
          <div className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {erro}
          </div>
        )}

        {mensagem && (
          <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
            {mensagem}
          </div>
        )}

        <form
          onSubmit={lidarComEnvio}
          className="grid gap-3 md:grid-cols-12"
        >
          {!usuarioIdFixo && (
            <div className="md:col-span-4">
              <label className="mb-1 block text-xs font-medium text-stone-300">
                ID do Usuário (UUID)
              </label>
              <input
                type="text"
                required
                placeholder="UUID da conta"
                value={usuarioId}
                onChange={(e) => setUsuarioId(e.target.value)}
                className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          )}

          <div className={usuarioIdFixo ? 'md:col-span-3' : 'md:col-span-2'}>
            <label className="mb-1 block text-xs font-medium text-stone-300">
              Valor (BRL)
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className="tabular-nums w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 font-mono text-xs text-white"
            />
          </div>

          {!tipoFixo && (
            <div className={usuarioIdFixo ? 'md:col-span-3' : 'md:col-span-2'}>
              <label className="mb-1 block text-xs font-medium text-stone-300">
                Natureza Contábil
              </label>
              <select
                value={tipo}
                onChange={(e) =>
                  setTipo(
                    e.target.value as 'AJUSTE_ADMINISTRATIVO' | 'BONUS_CREDITO',
                  )
                }
                className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-xs text-white"
              >
                <option value="AJUSTE_ADMINISTRATIVO">
                  Ajuste Administrativo
                </option>
                <option value="BONUS_CREDITO">Bônus Crédito</option>
              </select>
            </div>
          )}

          <div
            className={
              usuarioIdFixo
                ? tipoFixo
                  ? 'md:col-span-6'
                  : 'md:col-span-4'
                : tipoFixo
                  ? 'md:col-span-4'
                  : 'md:col-span-2'
            }
          >
            <label className="mb-1 block text-xs font-medium text-stone-300">
              Descrição Auditada
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-xs text-white"
            />
          </div>

          <div
            className={`flex items-end ${
              usuarioIdFixo && tipoFixo
                ? 'md:col-span-3'
                : usuarioIdFixo
                  ? 'md:col-span-2'
                  : 'md:col-span-2'
            }`}
          >
            <button
              type="submit"
              disabled={enviando}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-amber-400 px-3.5 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              {enviando ? 'Aplicando...' : 'Creditar Saldo'}
            </button>
          </div>
        </form>
      </div>
    </PainelSecao>
  );
}
