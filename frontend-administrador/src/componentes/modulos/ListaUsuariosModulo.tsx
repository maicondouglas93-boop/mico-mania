'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
} from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { SubmenuFiltros } from '@/componentes/sistema/SubmenuFiltros';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  alterarStatusUsuarioAdmin,
  ErroApiAdmin,
  listarUsuariosAdmin,
  UsuarioPublico,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { exportarParaCsv, ROTULOS_PAPEL } from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 25;

export function ListaUsuariosModulo({
  statusFixo,
  papelFixo,
  tituloSecao = 'Contas Registradas',
  subtituloSecao,
}: {
  statusFixo?: 'ATIVOS' | 'BLOQUEADOS';
  papelFixo?: 'JOGADOR' | 'ADMINISTRADOR';
  tituloSecao?: string;
  subtituloSecao?: string;
}) {
  const { usuario: adminLogado, token } = useAutenticacaoAdmin();

  const [usuarios, setUsuarios] = useState<UsuarioPublico[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [papelFiltro, setPapelFiltro] = useState<
    'TODOS' | 'JOGADOR' | 'ADMINISTRADOR'
  >(papelFixo ?? 'TODOS');
  const [statusFiltro, setStatusFiltro] = useState<
    'TODOS' | 'ATIVOS' | 'BLOQUEADOS'
  >(statusFixo ?? 'TODOS');
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const papelEfetivo = papelFixo ?? papelFiltro;
  const statusEfetivo = statusFixo ?? statusFiltro;

  const carregarUsuarios = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const resp = await listarUsuariosAdmin(token, {
        papel: papelEfetivo === 'TODOS' ? undefined : papelEfetivo,
        ativo:
          statusEfetivo === 'TODOS' ? undefined : statusEfetivo === 'ATIVOS',
        busca: busca.trim() || undefined,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setUsuarios(resp.itens);
      setTotal(resp.total);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin ? err.message : 'Erro ao listar usuários.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, papelEfetivo, statusEfetivo, busca, pagina]);

  useEffect(() => {
    void carregarUsuarios();
  }, [carregarUsuarios]);

  async function alternarBloqueio(usuarioAlvo: UsuarioPublico) {
    if (!token) return;
    setErro(null);
    setMensagem(null);

    try {
      const proximoAtivo = !usuarioAlvo.ativo;
      const resp = await alterarStatusUsuarioAdmin(
        token,
        usuarioAlvo.id,
        proximoAtivo,
      );
      setMensagem(
        resp.usuario.ativo
          ? `Conta ${resp.usuario.nomeCompleto} reativada.`
          : `Conta ${resp.usuario.nomeCompleto} bloqueada e sessões revogadas.`,
      );
      await carregarUsuarios();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao atualizar status da conta.',
      );
    }
  }

  function lidarComExportarCsv() {
    exportarParaCsv(
      `usuarios-mico-mania-p${pagina}.csv`,
      [
        'ID',
        'Nome',
        'E-mail',
        'CPF',
        'Papel',
        'Status',
        'Saldo Disponível',
        'Saldo Bloqueado',
        'Criado em',
      ],
      usuarios.map((u) => [
        u.id,
        u.nomeCompleto,
        u.email,
        u.cpf ?? '',
        ROTULOS_PAPEL[u.papel],
        u.ativo ? 'Ativo' : 'Bloqueado',
        u.saldoDisponivel.toFixed(2),
        u.saldoBloqueado.toFixed(2),
        formatarDataHora(u.criadoEm),
      ]),
    );
  }

  return (
    <div className="space-y-4">
      <SubmenuFiltros
        opcoes={
          !statusFixo
            ? [
                { valor: 'TODOS', rotulo: 'Todos os status' },
                { valor: 'ATIVOS', rotulo: 'Ativos' },
                { valor: 'BLOQUEADOS', rotulo: 'Bloqueados' },
              ]
            : !papelFixo
              ? [
                  { valor: 'TODOS', rotulo: 'Todos os papéis' },
                  { valor: 'JOGADOR', rotulo: 'Jogadores' },
                  { valor: 'ADMINISTRADOR', rotulo: 'Administradores' },
                ]
              : []
        }
        valorAtivo={!statusFixo ? statusFiltro : papelFiltro}
        aoSelecionar={(v) => {
          if (!statusFixo) {
            setStatusFiltro(v as 'TODOS' | 'ATIVOS' | 'BLOQUEADOS');
          } else if (!papelFixo) {
            setPapelFiltro(v as 'TODOS' | 'JOGADOR' | 'ADMINISTRADOR');
          }
          setPagina(1);
        }}
        extrasDireita={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                placeholder="Nome, e-mail ou CPF..."
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value);
                  setPagina(1);
                }}
                className="w-52 rounded-md border border-stone-800 bg-[#0e0c11] py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-stone-500 focus:border-amber-400/60 focus:outline-none"
              />
            </div>

            {!statusFixo && !papelFixo && (
              <select
                value={papelFiltro}
                onChange={(e) => {
                  setPapelFiltro(
                    e.target.value as 'TODOS' | 'JOGADOR' | 'ADMINISTRADOR',
                  );
                  setPagina(1);
                }}
                className="rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="TODOS">Todos papéis</option>
                <option value="JOGADOR">Jogadores</option>
                <option value="ADMINISTRADOR">Administradores</option>
              </select>
            )}

            <button
              type="button"
              onClick={lidarComExportarCsv}
              disabled={usuarios.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs font-medium text-stone-300 hover:border-amber-400/50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-amber-300" />
              CSV
            </button>

            <button
              type="button"
              onClick={() => void carregarUsuarios()}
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

      <PainelSecao
        titulo={`${tituloSecao} (${total})`}
        subtitulo={subtituloSecao}
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-800 bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
                <th className="px-4 py-2.5 font-semibold">Usuário</th>
                <th className="px-4 py-2.5 font-semibold">CPF</th>
                <th className="px-4 py-2.5 font-semibold">Papel</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">
                  Disponível
                </th>
                <th className="px-4 py-2.5 text-right font-semibold">
                  Bloqueado
                </th>
                <th className="px-4 py-2.5 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {usuarios.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-6 text-center text-stone-500"
                  >
                    Nenhum usuário encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                usuarios.map((u) => {
                  const ehPropriaConta = adminLogado?.id === u.id;
                  return (
                    <tr
                      key={u.id}
                      className="transition hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/usuarios/${u.id}`}
                          className="font-medium text-white hover:text-amber-300"
                        >
                          {u.nomeCompleto}
                        </Link>
                        <p className="text-[11px] text-stone-400">{u.email}</p>
                        <p className="font-mono text-[10px] text-stone-500">
                          {u.id}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-stone-300">
                        {u.cpf ?? '-'}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            u.papel === 'ADMINISTRADOR'
                              ? 'bg-amber-400/15 text-amber-300'
                              : 'bg-stone-800 text-stone-300'
                          }`}
                        >
                          {ROTULOS_PAPEL[u.papel]}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            u.ativo
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {u.ativo ? 'Ativo' : 'Bloqueado'}
                        </span>
                      </td>
                      <td className="tabular-nums px-4 py-2.5 text-right font-mono font-semibold text-emerald-400">
                        {formatarBrl(u.saldoDisponivel)}
                      </td>
                      <td className="tabular-nums px-4 py-2.5 text-right font-mono text-amber-300">
                        {formatarBrl(u.saldoBloqueado)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Link
                            href={`/usuarios/${u.id}`}
                            className="inline-flex items-center gap-1 rounded border border-stone-700 bg-[#0e0c11] px-2.5 py-1 text-[11px] font-medium text-stone-200 hover:border-amber-400/50 hover:text-amber-300"
                          >
                            Perfil
                            <ExternalLink className="h-3 w-3" />
                          </Link>

                          <button
                            type="button"
                            disabled={ehPropriaConta}
                            title={
                              ehPropriaConta
                                ? 'Não é permitido bloquear a própria conta'
                                : undefined
                            }
                            onClick={() => void alternarBloqueio(u)}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium disabled:opacity-40 ${
                              u.ativo
                                ? 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                            }`}
                          >
                            {u.ativo ? (
                              <>
                                <Ban className="h-3 w-3" />
                                Bloquear
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3 w-3" />
                                Reativar
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </PainelSecao>

      <PaginacaoAdmin
        pagina={pagina}
        limite={LIMITE_PAGINA}
        total={total}
        aoMudarPagina={setPagina}
      />
    </div>
  );
}
