'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Save } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  atualizarConfiguracaoIndicacaoAdmin,
  ConfiguracaoIndicacaoAdmin,
  ErroApiAdmin,
  GatilhoBonusIndicacao,
  listarIndicacoesAdmin,
  obterConfiguracaoIndicacaoAdmin,
  ResumoIndicacoesAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';

export default function PaginaCampanhasBonus() {
  const { token } = useAutenticacaoAdmin();
  const [config, setConfig] = useState<ConfiguracaoIndicacaoAdmin | null>(null);
  const [resumo, setResumo] = useState<ResumoIndicacoesAdmin | null>(null);

  const [ativa, setAtiva] = useState(true);
  const [gatilho, setGatilho] =
    useState<GatilhoBonusIndicacao>('PRIMEIRO_DEPOSITO');
  const [valorBonusIndicador, setValorBonusIndicador] = useState('10');
  const [valorBonusIndicado, setValorBonusIndicado] = useState('5');
  const [depositoMinimo, setDepositoMinimo] = useState('20');

  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [cfgRes, indRes] = await Promise.all([
        obterConfiguracaoIndicacaoAdmin(token),
        listarIndicacoesAdmin(token, { pagina: 1, limite: 1 }),
      ]);
      const c = cfgRes.configuracao;
      setConfig(c);
      setResumo(indRes.resumo);
      setAtiva(c.ativa);
      setGatilho(c.gatilho);
      setValorBonusIndicador(String(c.valorBonusIndicador));
      setValorBonusIndicado(String(c.valorBonusIndicado));
      setDepositoMinimo(String(c.depositoMinimo));
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível carregar as campanhas de indicação.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function salvarCampanha(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    const indNum = Number(valorBonusIndicador.replace(',', '.'));
    const convNum = Number(valorBonusIndicado.replace(',', '.'));
    const depNum = Number(depositoMinimo.replace(',', '.'));

    if (
      !Number.isFinite(indNum) ||
      indNum < 0 ||
      !Number.isFinite(convNum) ||
      convNum < 0 ||
      !Number.isFinite(depNum) ||
      depNum < 0
    ) {
      setErro('Informe valores numéricos não negativos válidos.');
      return;
    }

    setSalvando(true);
    setErro(null);
    setSucesso(null);
    try {
      const resp = await atualizarConfiguracaoIndicacaoAdmin(token, {
        ativa,
        gatilho,
        valorBonusIndicador: indNum,
        valorBonusIndicado: convNum,
        depositoMinimo: depNum,
      });
      setConfig(resp.configuracao);
      setSucesso('Regras da campanha Indique e Ganhe atualizadas.');
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao salvar configuração da campanha.',
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-5">
      {resumo && (
        <BarraMetricas
          colunas={4}
          itens={[
            {
              rotulo: 'Indicações Totais',
              valor: resumo.totalIndicacoes,
            },
            {
              rotulo: 'Creditadas',
              valor: resumo.totalCreditadas,
              tom: 'positivo',
            },
            {
              rotulo: 'Pendentes',
              valor: resumo.totalPendentes,
              tom: resumo.totalPendentes > 0 ? 'destaque' : 'padrao',
            },
            {
              rotulo: 'Total Pago em Bônus',
              valor: formatarBrl(resumo.totalPagoGeral),
              subtexto: `Indicadores ${formatarBrl(resumo.totalPagoIndicadores)} | Indicados ${formatarBrl(resumo.totalPagoIndicados)}`,
              tom: 'positivo',
            },
          ]}
        />
      )}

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

      <PainelSecao
        titulo="Configuração da Campanha Indique e Ganhe"
        subtitulo={
          config
            ? `Última atualização em ${formatarDataHora(config.atualizadoEm)}`
            : 'Carregando configuração...'
        }
        acoes={
          <button
            type="button"
            onClick={() => void carregar()}
            disabled={carregando}
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 px-2.5 py-1 text-xs text-stone-300 hover:border-amber-400/40 hover:text-amber-300"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
            />
            Recarregar
          </button>
        }
      >
        <form
          onSubmit={(e) => void salvarCampanha(e)}
          className="grid gap-4 text-xs sm:grid-cols-2"
        >
          <div className="flex items-center justify-between rounded-md border border-stone-800 bg-[#0e0c11] px-3.5 py-2.5 sm:col-span-2">
            <div>
              <p className="font-semibold text-white">Status da Campanha</p>
              <p className="text-[11px] text-stone-400">
                Quando desativada, novos cadastros com código não geram bônus
                automático.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-stone-200">
              <input
                type="checkbox"
                checked={ativa}
                onChange={(e) => setAtiva(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              {ativa ? 'Campanha Ativa' : 'Campanha Pausada'}
            </label>
          </div>

          <div>
            <label className="mb-1 block font-medium text-stone-300">
              Gatilho de Liberação
            </label>
            <select
              value={gatilho}
              onChange={(e) =>
                setGatilho(e.target.value as GatilhoBonusIndicacao)
              }
              className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
            >
              <option value="PRIMEIRO_DEPOSITO">
                Ao confirmar 1º depósito mínimo
              </option>
              <option value="CADASTRO">Imediato no cadastro</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-stone-300">
              Depósito Mínimo Qualificador (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={depositoMinimo}
              onChange={(e) => setDepositoMinimo(e.target.value)}
              className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-stone-300">
              Bônus para quem Indica (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={valorBonusIndicador}
              onChange={(e) => setValorBonusIndicador(e.target.value)}
              className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-stone-300">
              Bônus para o Indicado (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={valorBonusIndicado}
              onChange={(e) => setValorBonusIndicado(e.target.value)}
              className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={salvando}
              className="inline-flex items-center gap-2 rounded-md bg-amber-400 px-4 py-2 font-semibold text-stone-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {salvando ? 'Salvando...' : 'Salvar Regras da Campanha'}
            </button>
          </div>
        </form>
      </PainelSecao>
    </div>
  );
}
