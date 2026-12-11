'use client';

import { useSearchParams } from 'next/navigation';
import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, RotateCcw, Save } from 'lucide-react';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ativarConfiguracaoJogoAdmin,
  ConfiguracaoMatematicaJogo,
  criarConfiguracaoJogoAdmin,
  ErroApiAdmin,
  listarConfiguracoesJogosAdmin,
  TipoJogo,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_JOGO } from '@/servicos/rotulosAdmin';

const JOGOS_ORDENADOS: TipoJogo[] = [
  'TIGRE_DA_SORTE',
  'CRASH_FOGUETE',
  'PLINKO',
  'TORRE_MICO',
  'RODA_MICO',
  'PENALTI_MICO',
  'KENO_MICO',
  'RASPADINHA_MICO',
  'HILO_MICO',
  'MICO_OLIMPO',
  'COFRE_MICO',
  'CORRIDA_MICO',
  'CODIGO_MICO',
  'CAMPO_MINADO',
  'CACA_NIQUEL',
  'ROLETA_EUROPEIA',
  'DADO_JUSTO',
];

function normalizarNumeroDecimal(texto: string): number {
  return Number(texto.trim().replace(',', '.'));
}

function GerenciadorConfiguracoesInterno() {
  const { token } = useAutenticacaoAdmin();
  const searchParams = useSearchParams();
  const jogoQuery = searchParams.get('jogo') as TipoJogo | null;
  const jogoValidoQuery =
    jogoQuery && JOGOS_ORDENADOS.includes(jogoQuery) ? jogoQuery : null;

  const [configuracoes, setConfiguracoes] = useState<
    ConfiguracaoMatematicaJogo[]
  >([]);
  const [tipoJogo, setTipoJogo] = useState<TipoJogo>(
    jogoValidoQuery ?? 'TIGRE_DA_SORTE',
  );
  const [nomeExibicao, setNomeExibicao] = useState('Tigre da Sorte 3×3');
  const [descricaoRegras, setDescricaoRegras] = useState(
    'Configuração matemática auditável com RTP explícito.',
  );
  const [rtp, setRtp] = useState('96.8609');
  const [apostaMinima, setApostaMinima] = useState('1');
  const [apostaMaxima, setApostaMaxima] = useState('1000');
  const [ativa, setAtiva] = useState(true);

  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const rtpNumerico = normalizarNumeroDecimal(rtp);
  const rtpValido =
    Number.isFinite(rtpNumerico) && rtpNumerico >= 1 && rtpNumerico <= 100;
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
      const resp = await listarConfiguracoesJogosAdmin(token);
      setConfiguracoes(resp.itens);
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

  useEffect(() => {
    if (jogoValidoQuery) {
      setTipoJogo(jogoValidoQuery);
      preencherFormularioComAtiva(jogoValidoQuery, configuracoes);
    }
  }, [jogoValidoQuery, configuracoes, preencherFormularioComAtiva]);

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

    if (
      !Number.isFinite(minNum) ||
      !Number.isFinite(maxNum) ||
      minNum <= 0 ||
      minNum > maxNum
    ) {
      setErro(
        'A aposta mínima deve ser maior que zero e menor ou igual à máxima.',
      );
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
    <div className="space-y-5">
      {/* Seletor em grade enxuta das modalidades */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {JOGOS_ORDENADOS.map((jogo) => {
          const ativaAtual = ativasPorJogo.get(jogo);
          const selecionado = tipoJogo === jogo;

          return (
            <button
              key={jogo}
              type="button"
              onClick={() => lidarComTrocaJogo(jogo)}
              className={`rounded-lg border p-3 text-left transition ${
                selecionado
                  ? 'border-amber-400/70 bg-amber-400/10'
                  : 'border-stone-800 bg-[#131117] hover:border-stone-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-white">
                  {ROTULOS_JOGO[jogo]}
                </span>
                {ativaAtual && (
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    v{ativaAtual.versao}
                  </span>
                )}
              </div>
              <p className="tabular-nums mt-1.5 font-mono text-base font-semibold text-amber-300">
                {ativaAtual ? `${ativaAtual.rtpTeoricoPercentual}%` : '-'}
              </p>
              <p className="tabular-nums mt-0.5 text-[10px] text-stone-400">
                {ativaAtual
                  ? `${formatarBrl(ativaAtual.apostaMinima)} – ${formatarBrl(ativaAtual.apostaMaxima)}`
                  : 'Sem configuração'}
              </p>
            </button>
          );
        })}
      </div>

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
        titulo={`Publicar Nova Versão — ${ROTULOS_JOGO[tipoJogo]}`}
        subtitulo="As versões publicadas ficam registradas em histórico imutável com rollback instantâneo."
        acoes={
          <button
            type="button"
            onClick={() => void carregarConfiguracoes()}
            disabled={carregando}
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs font-medium text-stone-300 hover:border-amber-400/50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
            />
            Atualizar
          </button>
        }
      >
        <form onSubmit={lidarComNovaVersao} className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-300">
              Modalidade
            </label>
            <select
              value={tipoJogo}
              onChange={(e) => lidarComTrocaJogo(e.target.value as TipoJogo)}
              className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-xs text-white"
            >
              {JOGOS_ORDENADOS.map((j) => (
                <option key={j} value={j}>
                  {ROTULOS_JOGO[j]}
                </option>
              ))}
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
              className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-300">
              RTP Teórico (%) — Margem: {margemCalculada}%
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={rtp}
              onChange={(e) => setRtp(e.target.value)}
              className="tabular-nums w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 font-mono text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-300">
              Aposta Mínima (BRL)
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={apostaMinima}
              onChange={(e) => setApostaMinima(e.target.value)}
              className="tabular-nums w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 font-mono text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-300">
              Aposta Máxima (BRL)
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={apostaMaxima}
              onChange={(e) => setApostaMaxima(e.target.value)}
              className="tabular-nums w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 font-mono text-xs text-white"
            />
          </div>

          <div className="flex items-end">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-300">
              <input
                type="checkbox"
                checked={ativa}
                onChange={(e) => setAtiva(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              Publicar imediatamente como versão ativa
            </label>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-stone-300">
              Descrição Pública das Regras
            </label>
            <textarea
              rows={2}
              required
              minLength={10}
              value={descricaoRegras}
              onChange={(e) => setDescricaoRegras(e.target.value)}
              className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex justify-end md:col-span-3">
            <button
              type="submit"
              disabled={salvando || !rtpValido}
              className="inline-flex items-center gap-2 rounded-md bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {salvando ? 'Publicando...' : 'Publicar Versão Matemática'}
            </button>
          </div>
        </form>
      </PainelSecao>

      <PainelSecao
        titulo="Histórico de Versões Publicadas"
        subtitulo="Versões anteriores permanecem auditáveis e podem ser reativadas a qualquer momento."
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-800 bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
                <th className="px-4 py-2.5 font-semibold">Jogo</th>
                <th className="px-4 py-2.5 font-semibold">Versão</th>
                <th className="px-4 py-2.5 text-right font-semibold">RTP</th>
                <th className="px-4 py-2.5 text-right font-semibold">Margem</th>
                <th className="px-4 py-2.5 text-right font-semibold">
                  Limites (BRL)
                </th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Criado em</th>
                <th className="px-4 py-2.5 text-right font-semibold">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {configuracoes.map((c) => (
                <tr key={c.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5 font-medium text-white">
                    {ROTULOS_JOGO[c.tipoJogo]}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-amber-300">
                    v{c.versao}
                  </td>
                  <td className="tabular-nums px-4 py-2.5 text-right font-mono text-emerald-400">
                    {c.rtpTeoricoPercentual}%
                  </td>
                  <td className="tabular-nums px-4 py-2.5 text-right font-mono text-stone-300">
                    {c.margemCasaPercentual}%
                  </td>
                  <td className="tabular-nums px-4 py-2.5 text-right font-mono text-stone-300">
                    {formatarBrl(c.apostaMinima)} – {formatarBrl(c.apostaMaxima)}
                  </td>
                  <td className="px-4 py-2.5">
                    {c.ativa ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Ativa
                      </span>
                    ) : (
                      <span className="rounded-full bg-stone-800 px-2 py-0.5 text-[10px] font-semibold text-stone-400">
                        Inativa
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-stone-400">
                    {formatarDataHora(c.criadoEm)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {!c.ativa && (
                      <button
                        type="button"
                        onClick={() => void lidarComReativar(c.id)}
                        className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-400 hover:text-stone-950"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reativar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PainelSecao>
    </div>
  );
}

export function GerenciadorConfiguracoesJogos() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg border border-stone-800 bg-[#131117] p-6 text-xs text-stone-400">
          Carregando configurações dos jogos...
        </div>
      }
    >
      <GerenciadorConfiguracoesInterno />
    </Suspense>
  );
}
