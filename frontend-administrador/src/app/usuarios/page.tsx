'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  KeyRound,
  LogOut,
  PlusCircle,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  alterarStatusUsuarioAdmin,
  creditarManualmenteAdmin,
  DetalhesUsuarioAdmin,
  encerrarSessoesUsuarioAdmin,
  ErroApiAdmin,
  gerarCodigoRecuperacaoAdmin,
  listarUsuariosAdmin,
  obterDetalhesUsuarioAdmin,
  obterSessoesAtivasUsuarioAdmin,
  ResultadoCodigoRecuperacaoAdmin,
  UsuarioPublico,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  exportarParaCsv,
  ROTULOS_JOGO,
  ROTULOS_PAPEL,
  ROTULOS_STATUS_SAQUE,
  ROTULOS_TIPO_LANCAMENTO,
} from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 25;

export default function PaginaUsuariosAdmin() {
  const { usuario: adminLogado, token } = useAutenticacaoAdmin();

  const [usuarios, setUsuarios] = useState<UsuarioPublico[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [papelFiltro, setPapelFiltro] = useState<
    'TODOS' | 'JOGADOR' | 'ADMINISTRADOR'
  >('TODOS');
  const [statusFiltro, setStatusFiltro] = useState<
    'TODOS' | 'ATIVOS' | 'BLOQUEADOS'
  >('TODOS');
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(false);

  const [usuarioIdCredito, setUsuarioIdCredito] = useState('');
  const [valorCredito, setValorCredito] = useState('100');
  const [tipoCredito, setTipoCredito] = useState<
    'AJUSTE_ADMINISTRATIVO' | 'BONUS_CREDITO'
  >('AJUSTE_ADMINISTRATIVO');
  const [descricaoCredito, setDescricaoCredito] = useState(
    'Crédito manual operacional',
  );

  const [dossie, setDossie] = useState<DetalhesUsuarioAdmin | null>(null);
  const [carregandoDossie, setCarregandoDossie] = useState(false);
  const [sessoesAtivasDossie, setSessoesAtivasDossie] = useState<number | null>(
    null,
  );
  const [encerrandoSessoesId, setEncerrandoSessoesId] = useState<string | null>(
    null,
  );
  const [gerandoCodigoId, setGerandoCodigoId] = useState<string | null>(null);
  const [codigoGeradoModal, setCodigoGeradoModal] =
    useState<ResultadoCodigoRecuperacaoAdmin | null>(null);
  const [copiadoTipo, setCopiadoTipo] = useState<'codigo' | 'instrucao' | null>(
    null,
  );

  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const carregarUsuarios = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    try {
      const resp = await listarUsuariosAdmin(token, {
        papel: papelFiltro === 'TODOS' ? undefined : papelFiltro,
        ativo:
          statusFiltro === 'TODOS' ? undefined : statusFiltro === 'ATIVOS',
        busca: busca.trim() || undefined,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setUsuarios(resp.itens);
      setTotal(resp.total);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao listar usuários.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, papelFiltro, statusFiltro, busca, pagina]);

  useEffect(() => {
    void carregarUsuarios();
  }, [carregarUsuarios]);

  async function lidarComCredito(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) return;
    setErro(null);
    setMensagem(null);
    setEnviando(true);

    try {
      const resp = await creditarManualmenteAdmin(token, {
        usuarioId: usuarioIdCredito,
        valor: Number(valorCredito),
        tipo: tipoCredito,
        descricao: descricaoCredito,
        chaveIdempotencia: `admin-cred-${crypto.randomUUID()}`,
      });
      setMensagem(
        `Crédito aplicado com sucesso! Novo saldo disponível: ${formatarBrl(resp.saldo.saldoDisponivel)}.`,
      );
      await carregarUsuarios();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin ? err.message : 'Erro ao creditar saldo.',
      );
    } finally {
      setEnviando(false);
    }
  }

  async function abrirDossie(usuarioId: string) {
    if (!token) return;
    setCarregandoDossie(true);
    setSessoesAtivasDossie(null);
    setErro(null);
    try {
      const [detalhes, infoSessoes] = await Promise.all([
        obterDetalhesUsuarioAdmin(token, usuarioId),
        obterSessoesAtivasUsuarioAdmin(token, usuarioId).catch(() => ({
          sessoesAtivas: 0,
        })),
      ]);
      setDossie(detalhes);
      setSessoesAtivasDossie(infoSessoes.sessoesAtivas);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao carregar dossiê da conta.',
      );
    } finally {
      setCarregandoDossie(false);
    }
  }

  async function lidarComEncerrarSessoes(usuarioAlvo: {
    id: string;
    nomeCompleto: string;
  }) {
    if (!token) return;
    setErro(null);
    setMensagem(null);
    setEncerrandoSessoesId(usuarioAlvo.id);

    try {
      const resp = await encerrarSessoesUsuarioAdmin(token, usuarioAlvo.id);
      if (dossie && dossie.usuario.id === usuarioAlvo.id) {
        setSessoesAtivasDossie(0);
      }
      setMensagem(
        resp.sessoesEncerradas > 0
          ? `${resp.sessoesEncerradas} sessão(ões) encerrada(s) para ${usuarioAlvo.nomeCompleto}.`
          : `Nenhuma sessão ativa encontrada para ${usuarioAlvo.nomeCompleto}.`,
      );
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao encerrar sessões do usuário.',
      );
    } finally {
      setEncerrandoSessoesId(null);
    }
  }

  async function lidarComGerarCodigoRecuperacao(usuarioAlvo: {
    id: string;
    nomeCompleto: string;
  }) {
    if (!token) return;
    setErro(null);
    setMensagem(null);
    setGerandoCodigoId(usuarioAlvo.id);

    try {
      const resultado = await gerarCodigoRecuperacaoAdmin(token, usuarioAlvo.id);
      setCopiadoTipo(null);
      setCodigoGeradoModal(resultado);
      setMensagem(
        `Código temporário de recuperação emitido para ${usuarioAlvo.nomeCompleto} (válido por ${resultado.validadeMinutos} min).`,
      );
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao gerar código temporário de recuperação.',
      );
    } finally {
      setGerandoCodigoId(null);
    }
  }

  async function copiarTextoRecuperacao(
    texto: string,
    tipo: 'codigo' | 'instrucao',
  ) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoTipo(tipo);
      window.setTimeout(() => setCopiadoTipo(null), 2200);
    } catch {
      // ignora bloqueio de clipboard
    }
  }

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
        `Conta de ${resp.usuario.nomeCompleto} ${
          resp.usuario.ativo ? 'reativada' : 'bloqueada'
        } com sucesso.`,
      );
      if (dossie && dossie.usuario.id === usuarioAlvo.id) {
        setDossie({ ...dossie, usuario: resp.usuario });
        if (!resp.usuario.ativo) {
          setSessoesAtivasDossie(0);
        }
      }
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
        'Papel',
        'Status',
        'CPF',
        'Disponível (BRL)',
        'Bloqueado (BRL)',
        'Cadastro',
      ],
      usuarios.map((u) => [
        u.id,
        u.nomeCompleto,
        u.email,
        ROTULOS_PAPEL[u.papel],
        u.ativo ? 'Ativa' : 'Bloqueada',
        u.cpf ?? '',
        u.saldoDisponivel.toFixed(2),
        u.saldoBloqueado.toFixed(2),
        formatarDataHora(u.criadoEm),
      ]),
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Usuários, Dossiê 360° &amp; Créditos
          </h1>
          <p className="text-sm text-stone-400">
            Consulte contas cadastradas, bloqueie acessos suspeitos, analise
            métricas completas e aplique créditos auditados.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={lidarComExportarCsv}
            disabled={usuarios.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-3.5 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50 disabled:opacity-40"
          >
            <Download className="h-4 w-4 text-amber-300" />
            Exportar CSV
          </button>

          <button
            type="button"
            onClick={() => void carregarUsuarios()}
            disabled={carregando}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-4 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50"
          >
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {erro && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {erro}
        </div>
      )}

      {mensagem && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {mensagem}
        </div>
      )}

      {/* Formulário de Crédito Manual */}
      <form
        onSubmit={lidarComCredito}
        className="grid gap-4 rounded-2xl border border-stone-800 bg-[#141218]/90 p-6 md:grid-cols-4"
      >
        <div className="md:col-span-2">
          <label
            htmlFor="usuarioIdCredito"
            className="mb-1 block text-xs font-medium text-stone-300"
          >
            ID do Usuário
          </label>
          <input
            id="usuarioIdCredito"
            type="text"
            required
            value={usuarioIdCredito}
            onChange={(e) => setUsuarioIdCredito(e.target.value)}
            placeholder="Clique em Creditar na tabela abaixo ou cole o ID"
            className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 font-mono text-xs text-white"
          />
        </div>

        <div>
          <label
            htmlFor="valorCredito"
            className="mb-1 block text-xs font-medium text-stone-300"
          >
            Valor (BRL)
          </label>
          <input
            id="valorCredito"
            type="number"
            min={0.01}
            step="0.01"
            required
            value={valorCredito}
            onChange={(e) => setValorCredito(e.target.value)}
            className="tabular-nums w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 font-mono text-xs text-white"
          />
        </div>

        <div>
          <label
            htmlFor="tipoCredito"
            className="mb-1 block text-xs font-medium text-stone-300"
          >
            Tipo de Lançamento
          </label>
          <select
            id="tipoCredito"
            value={tipoCredito}
            onChange={(e) =>
              setTipoCredito(
                e.target.value as 'AJUSTE_ADMINISTRATIVO' | 'BONUS_CREDITO',
              )
            }
            className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 text-xs text-white"
          >
            <option value="AJUSTE_ADMINISTRATIVO">Ajuste Administrativo</option>
            <option value="BONUS_CREDITO">Crédito Bônus</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="descricaoCredito"
            className="mb-1 block text-xs font-medium text-stone-300"
          >
            Descrição Auditável
          </label>
          <input
            id="descricaoCredito"
            type="text"
            required
            minLength={3}
            value={descricaoCredito}
            onChange={(e) => setDescricaoCredito(e.target.value)}
            className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={enviando}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" />
            {enviando ? 'Creditando...' : 'Creditar Saldo'}
          </button>
        </div>
      </form>

      {/* Tabela de Usuários com Busca e Filtros */}
      <section className="space-y-4 rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-500" />
            <input
              type="text"
              placeholder="Buscar por nome, e-mail ou CPF..."
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setPagina(1);
              }}
              className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(['TODOS', 'JOGADOR', 'ADMINISTRADOR'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPapelFiltro(p);
                  setPagina(1);
                }}
                className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                  papelFiltro === p
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : 'border-stone-700 text-stone-300'
                }`}
              >
                {p === 'TODOS' ? 'Todos' : ROTULOS_PAPEL[p]}
              </button>
            ))}

            {(['TODOS', 'ATIVOS', 'BLOQUEADOS'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStatusFiltro(s);
                  setPagina(1);
                }}
                className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                  statusFiltro === s
                    ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                    : 'border-stone-700 text-stone-300'
                }`}
              >
                {s === 'TODOS'
                  ? 'Qualquer status'
                  : s === 'ATIVOS'
                    ? 'Ativas'
                    : 'Bloqueadas'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-800 text-stone-400">
                <th className="py-2.5 pr-3">Nome / E-mail</th>
                <th className="py-2.5 pr-3">Papel</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 pr-3">CPF</th>
                <th className="py-2.5 pr-3 text-right">Disponível</th>
                <th className="py-2.5 pr-3 text-right">Bloqueado</th>
                <th className="py-2.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {usuarios.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-stone-400">
                    Nenhuma conta encontrada.
                  </td>
                </tr>
              ) : (
                usuarios.map((u) => {
                  const ehProprioAdmin = adminLogado?.id === u.id;
                  return (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3">
                        <span className="block font-medium text-white">
                          {u.nomeCompleto}
                        </span>
                        <span className="text-stone-400">{u.email}</span>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-amber-300">
                        {ROTULOS_PAPEL[u.papel]}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            u.ativo
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {u.ativo ? 'Ativa' : 'Bloqueada'}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-stone-300">
                        {u.cpf ?? '-'}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-right font-mono text-emerald-400">
                        {formatarBrl(u.saldoDisponivel)}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 text-right font-mono text-amber-400">
                        {formatarBrl(u.saldoBloqueado)}
                      </td>
                      <td className="whitespace-nowrap py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void abrirDossie(u.id)}
                            disabled={carregandoDossie}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-2.5 py-1 text-[11px] text-stone-200 hover:border-amber-400"
                          >
                            <Eye className="h-3 w-3" />
                            Dossiê
                          </button>
                          <button
                            type="button"
                            onClick={() => setUsuarioIdCredito(u.id)}
                            className="rounded-lg border border-stone-700 px-2.5 py-1 text-[11px] text-stone-200 hover:border-amber-400"
                          >
                            Creditar
                          </button>
                          {u.papel === 'JOGADOR' && u.ativo && (
                            <button
                              type="button"
                              onClick={() => void lidarComGerarCodigoRecuperacao(u)}
                              disabled={gerandoCodigoId === u.id}
                              title="Gerar código temporário de recuperação de senha"
                              aria-label={`Gerar código de recuperação para ${u.nomeCompleto}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
                            >
                              <KeyRound className="h-3 w-3" />
                              {gerandoCodigoId === u.id ? 'Gerando...' : 'Senha'}
                            </button>
                          )}
                          {!ehProprioAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => void lidarComEncerrarSessoes(u)}
                                disabled={encerrandoSessoesId === u.id}
                                title="Encerrar todas as sessões"
                                aria-label={`Encerrar sessões de ${u.nomeCompleto}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-2 py-1 text-[11px] text-stone-200 hover:border-amber-400 disabled:opacity-50"
                              >
                                <LogOut className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void alternarBloqueio(u)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                                  u.ativo
                                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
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
                                    Ativar
                                  </>
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <PaginacaoAdmin
        pagina={pagina}
        limite={LIMITE_PAGINA}
        total={total}
        aoMudarPagina={setPagina}
      />

      {/* Modal Dossiê 360° da Conta */}
      {dossie && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dossiê da conta"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-3xl space-y-6 overflow-y-auto rounded-3xl border border-amber-500/30 bg-[#121016] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-stone-800 pb-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-xl font-bold text-white">
                    {dossie.usuario.nomeCompleto}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      dossie.usuario.ativo
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {dossie.usuario.ativo ? 'Ativa' : 'Bloqueada'}
                  </span>
                </div>
                <p className="text-xs text-stone-400">
                  {dossie.usuario.email} • CPF {dossie.usuario.cpf ?? '-'} • ID{' '}
                  <span className="font-mono">{dossie.usuario.id}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDossie(null)}
                aria-label="Fechar dossiê"
                className="rounded-lg border border-stone-700 p-1.5 text-stone-300 hover:border-amber-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-stone-800 bg-[#0b0a0d] p-3.5">
                <span className="text-[11px] text-stone-400">Saldo Atual</span>
                <p className="tabular-nums font-mono text-base font-bold text-emerald-400">
                  {formatarBrl(dossie.usuario.saldoDisponivel)}
                </p>
                <span className="tabular-nums text-[11px] text-amber-300">
                  Bloqueado: {formatarBrl(dossie.usuario.saldoBloqueado)}
                </span>
              </div>

              <div className="rounded-xl border border-stone-800 bg-[#0b0a0d] p-3.5">
                <span className="text-[11px] text-stone-400">
                  Pix Depositado vs. Sacado
                </span>
                <p className="tabular-nums font-mono text-sm font-bold text-white">
                  +{formatarBrl(dossie.metricas.totalDepositado)} / −
                  {formatarBrl(dossie.metricas.totalSacado)}
                </p>
                <span className="text-[11px] text-stone-400">
                  {dossie.ultimosDepositos.length} dep. •{' '}
                  {dossie.ultimosSaques.length} saques recentes
                </span>
              </div>

              <div className="rounded-xl border border-stone-800 bg-[#0b0a0d] p-3.5">
                <span className="text-[11px] text-stone-400">
                  Resultado Casa ({dossie.metricas.totalRodadas} rodadas)
                </span>
                <p
                  className={`tabular-nums font-mono text-base font-bold ${
                    dossie.metricas.resultadoLiquidoCasa >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {formatarBrl(dossie.metricas.resultadoLiquidoCasa)}
                </p>
                <span className="tabular-nums text-[11px] text-stone-400">
                  Apostou {formatarBrl(dossie.metricas.totalApostado)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-800 bg-[#0b0a0d] px-4 py-3">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Sessões e Segurança
                </span>
                <span className="text-xs text-stone-200">
                  Sessões ativas:{' '}
                  <strong className="font-mono text-amber-300">
                    {sessoesAtivasDossie ?? 0}
                  </strong>{' '}
                  • Chave pessoal:{' '}
                  <strong
                    className={
                      dossie.usuario.possuiChaveRecuperacao
                        ? 'text-emerald-400'
                        : 'text-stone-400'
                    }
                  >
                    {dossie.usuario.possuiChaveRecuperacao
                      ? 'Configurada'
                      : 'Pendente'}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {dossie.usuario.papel === 'JOGADOR' && dossie.usuario.ativo && (
                  <button
                    type="button"
                    onClick={() =>
                      void lidarComGerarCodigoRecuperacao(dossie.usuario)
                    }
                    disabled={gerandoCodigoId === dossie.usuario.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {gerandoCodigoId === dossie.usuario.id
                      ? 'Gerando código...'
                      : 'Gerar Código de Senha'}
                  </button>
                )}

                {dossie.usuario.id !== adminLogado?.id && (
                  <button
                    type="button"
                    onClick={() => void lidarComEncerrarSessoes(dossie.usuario)}
                    disabled={encerrandoSessoesId === dossie.usuario.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {encerrandoSessoesId === dossie.usuario.id
                      ? 'Encerrando...'
                      : 'Encerrar todas as sessões'}
                  </button>
                )}
              </div>
            </div>

            {/* Últimas Rodadas do Usuário */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Últimas Rodadas
              </h3>
              {dossie.ultimasRodadas.length === 0 ? (
                <p className="text-xs text-stone-400">Nenhuma rodada ainda.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-stone-800 bg-[#0b0a0d] p-3">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-stone-800 text-stone-400">
                        <th className="py-1.5 pr-2">Data</th>
                        <th className="py-1.5 pr-2">Jogo</th>
                        <th className="py-1.5 pr-2 text-right">Aposta</th>
                        <th className="py-1.5 text-right">Prêmio</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-800/60">
                      {dossie.ultimasRodadas.slice(0, 6).map((r) => (
                        <tr key={r.id}>
                          <td className="py-1.5 pr-2 text-stone-400">
                            {formatarDataHora(r.criadoEm)}
                          </td>
                          <td className="py-1.5 pr-2 text-stone-200">
                            {ROTULOS_JOGO[r.tipoJogo]}
                          </td>
                          <td className="tabular-nums py-1.5 pr-2 text-right font-mono text-stone-200">
                            {formatarBrl(r.valorApostado)}
                          </td>
                          <td className="tabular-nums py-1.5 text-right font-mono text-amber-300">
                            {formatarBrl(r.valorPremio)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Últimos Saques + Extrato */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Últimos Saques
                </h3>
                <div className="space-y-1.5">
                  {dossie.ultimosSaques.length === 0 ? (
                    <p className="text-xs text-stone-400">Nenhum saque.</p>
                  ) : (
                    dossie.ultimosSaques.slice(0, 5).map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-lg border border-stone-800 bg-[#0b0a0d] px-3 py-2 text-[11px]"
                      >
                        <span className="tabular-nums font-mono font-bold text-white">
                          {formatarBrl(s.valor)}
                        </span>
                        <span className="text-stone-400">
                          {ROTULOS_STATUS_SAQUE[s.status]}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Últimas Movimentações
                </h3>
                <div className="space-y-1.5">
                  {dossie.ultimosLancamentos.length === 0 ? (
                    <p className="text-xs text-stone-400">Sem lançamentos.</p>
                  ) : (
                    dossie.ultimosLancamentos.slice(0, 5).map((l) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between rounded-lg border border-stone-800 bg-[#0b0a0d] px-3 py-2 text-[11px]"
                      >
                        <span className="truncate pr-2 text-stone-300">
                          {ROTULOS_TIPO_LANCAMENTO[l.tipo] ?? l.tipo}
                        </span>
                        <span
                          className={`tabular-nums font-mono font-bold ${
                            l.valor >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {l.valor > 0 ? '+' : ''}
                          {formatarBrl(l.valor)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Código Temporário de Contingência (Recuperação de Senha) */}
      {codigoGeradoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Código temporário de recuperação"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md space-y-5 rounded-3xl border border-amber-500/35 bg-[#121016] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-stone-800 pb-3.5">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Código Temporário de Recuperação
                </h2>
                <p className="text-xs text-stone-400">
                  {codigoGeradoModal.usuario.nomeCompleto} (
                  {codigoGeradoModal.usuario.email})
                </p>
              </div>

              <button
                type="button"
                onClick={() => setCodigoGeradoModal(null)}
                aria-label="Fechar modal de código"
                className="rounded-lg border border-stone-700 p-1.5 text-stone-300 hover:border-amber-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-amber-400/40 bg-[#0b0a0d] p-4 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
                Uso Único • Válido até{' '}
                {formatarDataHora(codigoGeradoModal.expiraEm)}
              </span>
              <p
                data-testid="codigo-temporario-admin"
                className="mt-1.5 select-all font-mono text-2xl font-black tracking-wider text-amber-300"
              >
                {codigoGeradoModal.codigoTemporario}
              </p>
            </div>

            <p className="text-xs leading-relaxed text-stone-300">
              Envie este código apenas ao titular verificado. O cliente deverá
              acessar <strong>/recuperar-senha</strong>, informar e-mail + CPF +
              este código e definir sua nova senha. Após 1 uso ou 5 tentativas
              inválidas, o código expira automaticamente.
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  void copiarTextoRecuperacao(
                    codigoGeradoModal.codigoTemporario,
                    'codigo',
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-700 bg-[#1a1720] px-3 py-2.5 text-xs font-semibold text-white hover:border-amber-400"
              >
                {copiadoTipo === 'codigo' ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    Código Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-amber-300" />
                    Copiar Código
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  void copiarTextoRecuperacao(
                    `Olá, ${codigoGeradoModal.usuario.nomeCompleto}! Seu código temporário de recuperação Mico Mania é ${codigoGeradoModal.codigoTemporario} (válido por ${codigoGeradoModal.validadeMinutos} minutos, uso único). Acesse /recuperar-senha com seu e-mail e CPF para criar uma nova senha.`,
                    'instrucao',
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2.5 text-xs font-bold text-stone-950 hover:brightness-105"
              >
                {copiadoTipo === 'instrucao' ? (
                  <>
                    <Check className="h-4 w-4" />
                    Mensagem Copiada!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copiar Mensagem
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
