'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Gift, RefreshCw, Save } from 'lucide-react';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  atualizarConfiguracaoIndicacaoAdmin,
  ErroApiAdmin,
  GatilhoBonusIndicacao,
  IndicacaoAdminRegistro,
  listarIndicacoesAdmin,
  obterConfiguracaoIndicacaoAdmin,
  ResumoIndicacoesAdmin,
  StatusIndicacao,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';

function normalizarNumeroDecimal(texto: string): number {
  return Number(texto.trim().replace(',', '.'));
}

const BADGE_STATUS_INDICACAO: Record<StatusIndicacao, string> = {
  CREDITADO: 'bg-emerald-500/15 text-emerald-300',
  PENDENTE: 'bg-amber-500/15 text-amber-300',
  CANCELADO: 'bg-rose-500/15 text-rose-300',
};

const ROTULOS_STATUS_INDICACAO: Record<StatusIndicacao, string> = {
  CREDITADO: 'Creditado',
  PENDENTE: 'Pendente',
  CANCELADO: 'Cancelado',
};

export default function PaginaIndicacoesAdmin() {
  const { token } = useAutenticacaoAdmin();

  const [ativa, setAtiva] = useState(true);
  const [valorBonusIndicador, setValorBonusIndicador] = useState('10');
  const [valorBonusIndicado, setValorBonusIndicado] = useState('0');
  const [depositoMinimo, setDepositoMinimo] = useState('20');
  const [gatilho, setGatilho] =
    useState<GatilhoBonusIndicacao>('PRIMEIRO_DEPOSITO');

  const [resumo, setResumo] = useState<ResumoIndicacoesAdmin | null>(null);
  const [indicacoes, setIndicacoes] = useState<IndicacaoAdminRegistro[]>([]);
  const [filtroStatus, setFiltroStatus] = useState<StatusIndicacao | ''>('');

  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const carregarDados = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [respConfig, respLista] = await Promise.all([
        obterConfiguracaoIndicacaoAdmin(token),
        listarIndicacoesAdmin(token, {
          status: filtroStatus || undefined,
          pagina: 1,
          limite: 40,
        }),
      ]);
      const cfg = respConfig.configuracao;
      setAtiva(cfg.ativa);
      setValorBonusIndicador(String(cfg.valorBonusIndicador));
      setValorBonusIndicado(String(cfg.valorBonusIndicado));
      setDepositoMinimo(String(cfg.depositoMinimo));
      setGatilho(cfg.gatilho);
      setResumo(respLista.resumo);
      setIndicacoes(respLista.indicacoes.itens);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao carregar configurações de indicação.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, filtroStatus]);

  useEffect(() => {
    void carregarDados();
  }, [carregarDados]);

  async function lidarComSalvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token || salvando) return;
    setErro(null);
    setMensagem(null);

    const bonusIndicadorNum = normalizarNumeroDecimal(valorBonusIndicador);
    const bonusIndicadoNum = normalizarNumeroDecimal(valorBonusIndicado);
    const depMinNum = normalizarNumeroDecimal(depositoMinimo);

    if (
      !Number.isFinite(bonusIndicadorNum) ||
      bonusIndicadorNum < 0 ||
      bonusIndicadorNum > 1000
    ) {
      setErro('Informe um bônus válido para quem indica (R$ 0,00 a R$ 1.000,00).');
      return;
    }

    if (
      !Number.isFinite(bonusIndicadoNum) ||
      bonusIndicadoNum < 0 ||
      bonusIndicadoNum > 1000
    ) {
      setErro('Informe um bônus válido para o indicado (R$ 0,00 a R$ 1.000,00).');
      return;
    }

    if (!Number.isFinite(depMinNum) || depMinNum < 0 || depMinNum > 5000) {
      setErro('Informe um depósito mínimo válido (R$ 0,00 a R$ 5.000,00).');
      return;
    }

    if (ativa && bonusIndicadorNum === 0 && bonusIndicadoNum === 0) {
      setErro(
        'Defina um valor maior que R$ 0,00 enquanto o programa estiver ativo.',
      );
      return;
    }

    setSalvando(true);
    try {
      const resp = await atualizarConfiguracaoIndicacaoAdmin(token, {
        ativa,
        valorBonusIndicador: Number(bonusIndicadorNum.toFixed(2)),
        valorBonusIndicado: Number(bonusIndicadoNum.toFixed(2)),
        depositoMinimo: Number(depMinNum.toFixed(2)),
        gatilho,
      });

      setMensagem(
        resp.configuracao.ativa
          ? `Configuração salva! Bônus do indicador atualizado para ${formatarBrl(resp.configuracao.valorBonusIndicador)}.`
          : 'Configuração salva! O programa de bônus por indicação foi pausado.',
      );
      await carregarDados();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao atualizar configuração de indicação.',
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <Gift className="h-6 w-6 text-amber-400" />
            Bônus por Indicação
          </h1>
          <p className="text-sm text-stone-400">
            Configure o valor do bônus pago por cada amigo indicado e acompanhe
            os créditos liberados automaticamente no ledger.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void carregarDados()}
          disabled={carregando}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-700 px-4 py-2 text-xs font-medium text-stone-200 hover:bg-stone-800"
        >
          <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-800 bg-[#141218] p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Total de Indicações
          </span>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-white">
            {resumo?.totalIndicacoes ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-800 bg-[#141218] p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Bônus Creditados
          </span>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-emerald-400">
            {resumo?.totalCreditadas ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-800 bg-[#141218] p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Aguardando Depósito
          </span>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-amber-300">
            {resumo?.totalPendentes ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-800 bg-[#141218] p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Total Pago em Bônus
          </span>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-amber-300">
            {formatarBrl(resumo?.totalPagoGeral ?? 0)}
          </p>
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

      {/* Formulário de Configuração */}
      <form
        onSubmit={lidarComSalvar}
        className="space-y-5 rounded-2xl border border-stone-800 bg-[#141218]/90 p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-white">
              Regra Ativa de Bônus por Indicação
            </h2>
            <p className="text-xs text-stone-400">
              As alterações passam a valer imediatamente para novos cadastros e
              liberações pendentes.
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-stone-700 bg-[#0b0a0d] px-3.5 py-2 text-xs font-semibold text-white">
            <input
              type="checkbox"
              checked={ativa}
              onChange={(e) => setAtiva(e.target.checked)}
              className="accent-amber-400"
            />
            Programa {ativa ? 'Ativo' : 'Pausado'}
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="valorBonusIndicador"
              className="mb-1 block text-xs font-medium text-stone-300"
            >
              Bônus para quem indica (R$)
            </label>
            <input
              id="valorBonusIndicador"
              type="text"
              inputMode="decimal"
              required
              value={valorBonusIndicador}
              onChange={(e) => setValorBonusIndicador(e.target.value)}
              className="tabular-nums w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 font-mono text-sm text-white"
            />
          </div>

          <div>
            <label
              htmlFor="valorBonusIndicado"
              className="mb-1 block text-xs font-medium text-stone-300"
            >
              Bônus para o amigo indicado (R$)
            </label>
            <input
              id="valorBonusIndicado"
              type="text"
              inputMode="decimal"
              required
              value={valorBonusIndicado}
              onChange={(e) => setValorBonusIndicado(e.target.value)}
              className="tabular-nums w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 font-mono text-sm text-white"
            />
          </div>

          <div>
            <label
              htmlFor="gatilhoIndicacao"
              className="mb-1 block text-xs font-medium text-stone-300"
            >
              Quando liberar o bônus
            </label>
            <select
              id="gatilhoIndicacao"
              value={gatilho}
              onChange={(e) =>
                setGatilho(e.target.value as GatilhoBonusIndicacao)
              }
              className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 text-xs text-white"
            >
              <option value="PRIMEIRO_DEPOSITO">
                Após 1º depósito Pix confirmado
              </option>
              <option value="CADASTRO">Imediatamente ao cadastrar</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="depositoMinimoIndicacao"
              className="mb-1 block text-xs font-medium text-stone-300"
            >
              Depósito mínimo do amigo (R$)
            </label>
            <input
              id="depositoMinimoIndicacao"
              type="text"
              inputMode="decimal"
              disabled={gatilho !== 'PRIMEIRO_DEPOSITO'}
              required
              value={depositoMinimo}
              onChange={(e) => setDepositoMinimo(e.target.value)}
              className="tabular-nums w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 font-mono text-sm text-white disabled:opacity-45"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={salvando}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {salvando ? 'Salvando...' : 'Salvar Configuração'}
          </button>
        </div>
      </form>

      {/* Histórico */}
      <div className="space-y-4 rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Indicações Registradas
            </h2>
            <p className="text-xs text-stone-400">
              Auditoria de convites, códigos utilizados e valores creditados.
            </p>
          </div>

          <div className="flex gap-1.5 rounded-xl border border-stone-800 bg-[#0b0a0d] p-1 text-xs">
            {(
              [
                { valor: '', rotulo: 'Todas' },
                { valor: 'PENDENTE', rotulo: 'Pendentes' },
                { valor: 'CREDITADO', rotulo: 'Creditadas' },
              ] as const
            ).map((aba) => (
              <button
                key={aba.rotulo}
                type="button"
                onClick={() => setFiltroStatus(aba.valor)}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  filtroStatus === aba.valor
                    ? 'bg-amber-400 text-stone-950'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                {aba.rotulo}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-800 text-stone-400">
                <th className="py-2.5 pr-3">Data</th>
                <th className="py-2.5 pr-3">Quem Indicou</th>
                <th className="py-2.5 pr-3">Amigo Indicado</th>
                <th className="py-2.5 pr-3">Código</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 pr-3 text-right">Bônus Indicador</th>
                <th className="py-2.5 text-right">Bônus Indicado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {indicacoes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-stone-400">
                    Nenhuma indicação registrada para este filtro.
                  </td>
                </tr>
              ) : (
                indicacoes.map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-stone-400">
                      {formatarDataHora(item.criadoEm)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-white">
                        {item.nomeIndicador}
                      </p>
                      <p className="text-[11px] text-stone-400">
                        {item.emailIndicador}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-white">
                        {item.nomeIndicado}
                      </p>
                      <p className="text-[11px] text-stone-400">
                        {item.emailIndicado}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-amber-300">
                      {item.codigoUtilizado}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          BADGE_STATUS_INDICACAO[item.status]
                        }`}
                      >
                        {ROTULOS_STATUS_INDICACAO[item.status]}
                      </span>
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-right font-mono font-semibold text-emerald-400">
                      {formatarBrl(item.valorBonusIndicador)}
                    </td>
                    <td className="tabular-nums py-2.5 text-right font-mono text-stone-200">
                      {formatarBrl(item.valorBonusIndicado)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
