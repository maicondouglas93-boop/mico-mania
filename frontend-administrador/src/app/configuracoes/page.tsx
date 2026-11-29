'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Gift, RefreshCw, RotateCcw, Save } from 'lucide-react';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ativarConfiguracaoJogoAdmin,
  ConfiguracaoIndicacaoAdmin,
  ConfiguracaoMatematicaJogo,
  criarConfiguracaoJogoAdmin,
  ErroApiAdmin,
  listarConfiguracoesJogosAdmin,
  obterConfiguracaoIndicacaoAdmin,
  TipoJogo,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_JOGO } from '@/servicos/rotulosAdmin';

function normalizarNumeroDecimal(texto: string): number {
  const limpo = texto.trim().replace(',', '.');
  return Number(limpo);
}

export default function PaginaConfiguracoesAdmin() {
  const { token } = useAutenticacaoAdmin();

  const [configuracoes, setConfiguracoes] = useState<
    ConfiguracaoMatematicaJogo[]
  >([]);
  const [tipoJogo, setTipoJogo] = useState<TipoJogo>('DADO_JUSTO');
  const [nomeExibicao, setNomeExibicao] = useState('Dado Justo');
  const [descricaoRegras, setDescricaoRegras] = useState(
    'Configuração matemática auditável com RTP explícito.',
  );
  const [rtp, setRtp] = useState('98');
  const [apostaMinima, setApostaMinima] = useState('1');
  const [apostaMaxima, setApostaMaxima] = useState('1000');
  const [ativa, setAtiva] = useState(true);

  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [configIndicacao, setConfigIndicacao] =
    useState<ConfiguracaoIndicacaoAdmin | null>(null);

  const rtpNumerico = normalizarNumeroDecimal(rtp);
  const rtpValido = Number.isFinite(rtpNumerico) && rtpNumerico >= 1 && rtpNumerico <= 100;
  const margemCalculada = rtpValido
    ? Number((100 - rtpNumerico).toFixed(4))
    : 0;

  const ativasPorJogo = useMemo(() => {
    const mapa = new Map<TipoJogo, ConfiguracaoMatematicaJogo>();
    for (const c of configuracoes) {
      if (c.ativa && !mapa.has(c.tipoJogo)) {
        mapa.set(c.tipoJogo, c);
      }
    }
    return mapa;
  }, [configuracoes]);

  const preencherFormularioComAtiva = useCallback(
    (jogo: TipoJogo, lista: ConfiguracaoMatematicaJogo[]) => {
      const ativaJogo = lista.find((c) => c.tipoJogo === jogo && c.ativa);
      if (!ativaJogo) return;

      setNomeExibicao(ativaJogo.nomeExibicao);
      setDescricaoRegras(ativaJogo.descricaoRegras);
      setRtp(String(ativaJogo.rtpTeoricoPercentual));
      setApostaMinima(String(ativaJogo.apostaMinima));
      setApostaMaxima(String(ativaJogo.apostaMaxima));
    },
    [],
  );

  const carregarConfiguracoes = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    try {
      const [resp, respInd] = await Promise.all([
        listarConfiguracoesJogosAdmin(token),
        obterConfiguracaoIndicacaoAdmin(token).catch(() => null),
      ]);
      setConfiguracoes(resp.itens);
      if (respInd) {
        setConfigIndicacao(respInd.configuracao);
      }
      preencherFormularioComAtiva(tipoJogo, resp.itens);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao listar configurações matemáticas.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, tipoJogo, preencherFormularioComAtiva]);

  useEffect(() => {
    void carregarConfiguracoes();
  }, [carregarConfiguracoes]);

  function lidarComTrocaJogo(novoJogo: TipoJogo) {
    setTipoJogo(novoJogo);
    setErro(null);
    setMensagem(null);
    preencherFormularioComAtiva(novoJogo, configuracoes);
  }

  async function lidarComNovaVersao(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token || salvando) return;
    setErro(null);
    setMensagem(null);

    const minNum = normalizarNumeroDecimal(apostaMinima);
    const maxNum = normalizarNumeroDecimal(apostaMaxima);

    if (!rtpValido) {
      setErro('Informe um RTP válido entre 1% e 100%.');
      return;
    }

    if (!Number.isFinite(minNum) || !Number.isFinite(maxNum) || minNum <= 0 || minNum > maxNum) {
      setErro('A aposta mínima deve ser maior que zero e menor ou igual à máxima.');
      return;
    }

    setSalvando(true);
    try {
      const resp = await criarConfiguracaoJogoAdmin(token, {
        tipoJogo,
        nomeExibicao,
        descricaoRegras,
        rtpTeoricoPercentual: Number(rtpNumerico.toFixed(4)),
        margemCasaPercentual: margemCalculada,
        apostaMinima: minNum,
        apostaMaxima: maxNum,
        parametros: {},
        ativa,
      });
      setMensagem(
        `Versão v${resp.configuracao.versao} publicada para ${ROTULOS_JOGO[resp.configuracao.tipoJogo]} com RTP de ${resp.configuracao.rtpTeoricoPercentual}%!`,
      );
      await carregarConfiguracoes();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao criar versão matemática.',
      );
    } finally {
      setSalvando(false);
    }
  }

  async function lidarComReativar(configuracaoId: string) {
    if (!token) return;
    setErro(null);
    setMensagem(null);

    try {
      const resp = await ativarConfiguracaoJogoAdmin(token, configuracaoId);
      setMensagem(
        `Versão v${resp.configuracao.versao} de ${ROTULOS_JOGO[resp.configuracao.tipoJogo]} reativada (RTP ${resp.configuracao.rtpTeoricoPercentual}%).`,
      );
      await carregarConfiguracoes();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao reativar versão matemática.',
      );
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Configurações Matemáticas Versionadas
          </h1>
          <p className="text-sm text-stone-400">
            Ajuste o RTP e os limites de aposta de cada jogo. A versão ativa
            entra em vigor imediatamente nas mesas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void carregarConfiguracoes()}
          disabled={carregando}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-700 px-4 py-2 text-xs font-medium text-stone-200 hover:bg-stone-800"
        >
          <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {/* Resumo Bônus por Indicação */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/25 bg-[#141218] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
            <Gift className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">
                Bônus por Indicação
              </span>
              {configIndicacao && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    configIndicacao.ativa
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-stone-800 text-stone-400'
                  }`}
                >
                  {configIndicacao.ativa ? 'ATIVO' : 'PAUSADO'}
                </span>
              )}
            </div>
            <p className="text-xs text-stone-400">
              {configIndicacao
                ? `Indicador: ${formatarBrl(configIndicacao.valorBonusIndicador)} • Indicado: ${formatarBrl(configIndicacao.valorBonusIndicado)} • Gatilho: ${
                    configIndicacao.gatilho === 'CADASTRO'
                      ? 'No cadastro'
                      : `1º depósito Pix (${formatarBrl(configIndicacao.depositoMinimo)}+)`
                  }`
                : 'Configure valores e regra de liberação para novos convites.'}
            </p>
          </div>
        </div>

        <Link
          href="/indicacoes"
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-400 hover:text-stone-950"
        >
          Configurar Bônus por Indicação →
        </Link>
      </div>

      {/* Cartões com a configuração ativa atual de cada jogo */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(
          [
            'TIGRE_DA_SORTE',
            'CRASH_FOGUETE',
            'PLINKO',
            'TORRE_MICO',
            'RODA_MICO',
            'PENALTI_MICO',
            'CAMPO_MINADO',
            'CACA_NIQUEL',
            'ROLETA_EUROPEIA',
            'DADO_JUSTO',
          ] as TipoJogo[]
        ).map((jogo) => {
          const ativaAtual = ativasPorJogo.get(jogo);
          const selecionado = tipoJogo === jogo;

          return (
            <button
              key={jogo}
              type="button"
              onClick={() => lidarComTrocaJogo(jogo)}
              className={`rounded-2xl border p-4 text-left transition ${
                selecionado
                  ? 'border-amber-400 bg-amber-400/10'
                  : 'border-stone-800 bg-[#141218] hover:border-stone-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  {ROTULOS_JOGO[jogo]}
                </span>
                {ativaAtual && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    v{ativaAtual.versao}
                  </span>
                )}
              </div>
              <p className="tabular-nums mt-2 font-mono text-xl font-bold text-amber-300">
                {ativaAtual ? `${ativaAtual.rtpTeoricoPercentual}%` : '-'}
              </p>
              <p className="tabular-nums mt-0.5 text-[11px] text-stone-400">
                {ativaAtual
                  ? `${formatarBrl(ativaAtual.apostaMinima)} – ${formatarBrl(ativaAtual.apostaMaxima)}`
                  : 'Sem configuração'}
              </p>
            </button>
          );
        })}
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

      <form
        onSubmit={lidarComNovaVersao}
        className="grid gap-4 rounded-2xl border border-stone-800 bg-[#141218]/90 p-6 md:grid-cols-3"
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-300">
            Modalidade
          </label>
          <select
            value={tipoJogo}
            onChange={(e) => lidarComTrocaJogo(e.target.value as TipoJogo)}
            className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 text-xs text-white"
          >
            <option value="TIGRE_DA_SORTE">Tigre da Sorte 3×3</option>
            <option value="CRASH_FOGUETE">Crash Foguete</option>
            <option value="PLINKO">Plinko Mico</option>
            <option value="TORRE_MICO">Mico Tower</option>
            <option value="RODA_MICO">Roda do Mico</option>
            <option value="PENALTI_MICO">Pênalti do Mico</option>
            <option value="CAMPO_MINADO">Campo Minado 5×5</option>
            <option value="CACA_NIQUEL">Caça-Níquel 777</option>
            <option value="ROLETA_EUROPEIA">Roleta Europeia</option>
            <option value="DADO_JUSTO">Dado Justo</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-stone-300">
            Nome de Exibição
          </label>
          <input
            type="text"
            required
            value={nomeExibicao}
            onChange={(e) => setNomeExibicao(e.target.value)}
            className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 text-xs text-white"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-stone-300">
            RTP Teórico (%) — Margem calculada: {margemCalculada}%
          </label>
          <input
            type="text"
            inputMode="decimal"
            required
            value={rtp}
            onChange={(e) => setRtp(e.target.value)}
            className="tabular-nums w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 font-mono text-xs text-white"
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-medium text-stone-300">
            Descrição das Regras
          </label>
          <input
            type="text"
            required
            minLength={10}
            value={descricaoRegras}
            onChange={(e) => setDescricaoRegras(e.target.value)}
            className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-300">
              Aposta Mín. (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={apostaMinima}
              onChange={(e) => setApostaMinima(e.target.value)}
              className="tabular-nums w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 font-mono text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-300">
              Aposta Máx. (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={apostaMaxima}
              onChange={(e) => setApostaMaxima(e.target.value)}
              className="tabular-nums w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 font-mono text-xs text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-3">
          <label className="flex items-center gap-2 text-xs text-stone-300">
            <input
              type="checkbox"
              checked={ativa}
              onChange={(e) => setAtiva(e.target.checked)}
              className="accent-amber-400"
            />
            Marcar esta nova versão como ativa (desativa a versão anterior)
          </label>

          <button
            type="submit"
            disabled={salvando}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {salvando ? 'Salvando...' : 'Publicar Nova Versão'}
          </button>
        </div>
      </form>

      {/* Histórico de versões */}
      <div className="overflow-x-auto rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-stone-800 text-stone-400">
              <th className="py-2.5 pr-3">Jogo</th>
              <th className="py-2.5 pr-3">Versão</th>
              <th className="py-2.5 pr-3">Status</th>
              <th className="py-2.5 pr-3 text-right">RTP</th>
              <th className="py-2.5 pr-3 text-right">Margem</th>
              <th className="py-2.5 pr-3 text-right">Limites</th>
              <th className="py-2.5 pr-3">Criado em</th>
              <th className="py-2.5 text-right">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/70">
            {configuracoes.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-4 text-center text-stone-400">
                  Nenhuma configuração matemática registrada ainda.
                </td>
              </tr>
            ) : (
              configuracoes.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-3 font-medium text-white">
                    {ROTULOS_JOGO[c.tipoJogo]}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-stone-200">
                    v{c.versao}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        c.ativa
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {c.ativa ? 'ATIVA' : 'INATIVA'}
                    </span>
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-right font-mono text-emerald-400">
                    {c.rtpTeoricoPercentual}%
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-right font-mono text-stone-200">
                    {c.margemCasaPercentual}%
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-right font-mono text-stone-300">
                    {formatarBrl(c.apostaMinima)} - {formatarBrl(c.apostaMaxima)}
                  </td>
                  <td className="py-2.5 pr-3 text-stone-400">
                    {formatarDataHora(c.criadoEm)}
                  </td>
                  <td className="py-2.5 text-right">
                    {!c.ativa && (
                      <button
                        type="button"
                        onClick={() => void lidarComReativar(c.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reativar
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
