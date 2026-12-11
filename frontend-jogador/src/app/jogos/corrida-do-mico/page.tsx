'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Car, Flag, Trophy } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Botao, classesBotao } from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  apostarCorrida,
  listarHistoricoCorrida,
  obterRegrasCorrida,
  type CompetidorCorrida,
  type RegrasCorrida,
  type RodadaCorrida,
} from '@/servicos/api';
import { formatarBrl, formatarMultiplicador } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { tocarDerrotaSuave, tocarFicha, tocarSelecao, tocarVitoria } from '@/utilitarios/somJogo';

const CORES: Record<CompetidorCorrida, string> = {
  brasa: 'text-rose-300 bg-rose-950 border-rose-500/50',
  raio: 'text-amber-200 bg-amber-950 border-amber-500/50',
  nevoa: 'text-sky-200 bg-sky-950 border-sky-500/50',
  folha: 'text-emerald-200 bg-emerald-950 border-emerald-500/50',
};
const DURACAO_CORRIDA = 2.8;
const TEMPOS_CHEGADA = [0.76, 0.84, 0.91, 0.98];

export default function PaginaCorridaDoMico() {
  const { usuario } = useAutenticacao();
  return <CorridaDoMico key={usuario?.id ?? 'visitante'} />;
}

function CorridaDoMico() {
  const { token, carregando, atualizarSaldoLocal } = useAutenticacao();
  const reduzirMovimento = useReducedMotion();
  const [regras, setRegras] = useState<RegrasCorrida | null>(null);
  const [selecionado, setSelecionado] = useState<CompetidorCorrida | null>(null);
  const [aposta, setAposta] = useState('');
  const [historico, setHistorico] = useState<RodadaCorrida[] | null>(null);
  const [rodada, setRodada] = useState<RodadaCorrida | null>(null);
  const [animando, setAnimando] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroRegras, setErroRegras] = useState(false);
  const [tentativaRegras, setTentativaRegras] = useState(0);
  const montado = useRef(false);
  const requisicao = useRef(false);
  const pendente = useRef<{ competidor: CompetidorCorrida; valorApostado: number; chaveIdempotencia: string } | null>(null);
  const bloqueado = processando || animando;

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setErroRegras(false);
    void obterRegrasCorrida(controller.signal).then((dados) => {
      if (controller.signal.aborted) return;
      setRegras(dados);
      setAposta((atual) => atual || String(dados.limitesAposta.minima));
    }).catch(() => {
      if (!controller.signal.aborted) setErroRegras(true);
    });
    return () => controller.abort();
  }, [tentativaRegras]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void listarHistoricoCorrida(token, controller.signal).then(({ itens }) => {
      if (controller.signal.aborted) return;
      setHistorico((atual) => {
        const conhecidos = atual ?? [];
        return [...conhecidos, ...itens.filter((item) => !conhecidos.some(({ id }) => id === item.id))].slice(0, 5);
      });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    if (!animando) return;
    if (reduzirMovimento) {
      setAnimando(false);
      return;
    }
    const timer = window.setTimeout(() => setAnimando(false), DURACAO_CORRIDA * 1000);
    return () => window.clearTimeout(timer);
  }, [animando, rodada?.id, reduzirMovimento]);

  useEffect(() => {
    if (!rodada || animando) return;
    setHistorico((atual) => [rodada, ...(atual ?? []).filter(({ id }) => id !== rodada.id)].slice(0, 5));
    if (rodada.ganhou) tocarVitoria();
    else tocarDerrotaSuave();
  }, [rodada, animando]);

  async function largar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!token || !regras || !selecionado || animando || requisicao.current) return;
    requisicao.current = true;
    setProcessando(true);
    setErro(null);
    setRodada(null);
    tocarFicha();

    const valorApostado = Number(aposta);
    if (pendente.current?.competidor !== selecionado || pendente.current.valorApostado !== valorApostado) {
      pendente.current = { competidor: selecionado, valorApostado, chaveIdempotencia: crypto.randomUUID() };
    }
    try {
      const resposta = await apostarCorrida(token, pendente.current);
      if (!montado.current) return;
      pendente.current = null;
      atualizarSaldoLocal(resposta.saldo);
      setRodada(resposta.rodada);
      setAnimando(!reduzirMovimento);
    } catch (falha) {
      if (montado.current) {
        setErro(falha instanceof Error ? falha.message : 'Não foi possível abrir a corrida. Tente novamente.');
      }
    } finally {
      requisicao.current = false;
      if (montado.current) setProcessando(false);
    }
  }

  const competidores = regras?.competidores ?? [];
  const nomeCompetidor = (id: CompetidorCorrida | undefined) =>
    competidores.find((competidor) => competidor.id === id)?.nome ?? 'Competidor';
  const vencedor = rodada?.ordemChegada[0];
  const terminou = rodada !== null && !animando;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-200 hover:text-white focus-visible:outline-2 focus-visible:outline-lime-300">
        <ArrowLeft size={17} aria-hidden="true" />
        Voltar ao salão
      </Link>

      <header className="relative isolate flex min-h-40 items-end overflow-hidden rounded-3xl border border-lime-300/20 bg-[#11211a] p-5 sm:min-h-56 sm:p-8">
        <Image src="/imagens/jogo-corrida-do-mico.webp" alt="" fill sizes="(min-width: 1050px) 1024px, 100vw" className="object-cover object-[center_54%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#081711] from-10% via-[#081711]/80 to-transparent" />
        <div className="relative">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-white sm:text-5xl">Corrida do Mico</h1>
          <p className="mt-2 max-w-64 text-sm text-lime-50 sm:max-w-sm">Escolha seu kart e acompanhe a chegada.</p>
        </div>
      </header>

      {erroRegras && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-800 bg-rose-950/60 p-3">
          <p role="alert" className="text-sm text-rose-100">Não foi possível carregar a corrida.</p>
          <Botao variante="secundario" className="min-h-11" onClick={() => setTentativaRegras((atual) => atual + 1)}>Tentar novamente</Botao>
        </div>
      )}
      {!regras && !erroRegras && <p role="status" className="py-4 text-sm text-slate-300">Preparando a pista…</p>}

      {regras && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <section aria-label="Pista da corrida" className="rounded-3xl border border-slate-700 bg-[#101a1c] p-4 sm:p-6">
            <div className="mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-300">
              <span>Largada</span>
              <span className="inline-flex items-center gap-1.5"><Flag size={14} aria-hidden="true" /> Chegada</span>
            </div>
            <ul className="overflow-hidden rounded-2xl border border-slate-600/70 bg-[#20282a]">
              {competidores.map(({ id, nome }, indice) => {
                const posicao = rodada?.ordemChegada.indexOf(id) ?? -1;
                const velocidade = TEMPOS_CHEGADA[posicao] ?? 0.98;
                const distancia = posicao >= 0 ? '100%' : '0%';
                const etapa1 = [24, 35, 26, 31][indice] ?? 25;
                const etapa2 = [66, 57, 69, 60][(indice + 1) % 4] ?? 60;
                return (
                  <li key={id} className={cn('flex h-14 min-w-0 items-center gap-2 border-b border-dashed border-slate-500/50 px-2 last:border-b-0 sm:h-16 sm:gap-4 sm:px-4', terminou && id === vencedor && 'bg-lime-300/10')}>
                    <span className="w-12 shrink-0 text-xs font-bold text-white sm:w-16 sm:text-sm">
                      {nome}
                      {terminou && posicao >= 0 && <span className="ml-1 text-xs text-lime-200">{posicao + 1}º</span>}
                    </span>
                    <div aria-hidden="true" className="relative flex h-full min-w-0 flex-1 items-center pr-9 sm:pr-11">
                      <div className="absolute inset-y-0 right-3 w-3 bg-[conic-gradient(#e2e8f0_25%,#1e293b_0_50%,#e2e8f0_0_75%,#1e293b_0)] bg-[length:12px_12px] opacity-60 sm:right-4" />
                      <div className="relative w-full">
                        <motion.div
                          key={rodada?.id ?? 'largada'}
                          initial={animando ? { left: '0%' } : false}
                          animate={{ left: animando ? ['0%', `${etapa1}%`, `${etapa2}%`, distancia, distancia] : distancia }}
                          transition={animando ? { duration: DURACAO_CORRIDA, times: [0, 0.28, 0.54, velocidade, 1], ease: 'linear' } : { duration: 0 }}
                          className={cn('relative z-10 grid size-8 place-items-center rounded-lg border shadow-sm sm:size-10', CORES[id], selecionado === id && 'ring-1 ring-white')}
                        >
                          <Car aria-hidden="true" className="size-5 sm:size-6" />
                        </motion.div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-2">
              <p role="status" className={cn('inline-flex items-center gap-2 text-sm text-slate-200', terminou && 'font-semibold text-lime-200')}>
                {terminou && <Trophy size={17} aria-hidden="true" />}
                {terminou
                  ? `${nomeCompetidor(vencedor)} venceu. ${rodada.ganhou ? `Prêmio de ${formatarBrl(rodada.valorPremio)}.` : 'Rodada sem prêmio.'}`
                  : animando ? 'Corrida em andamento…' : 'O vencedor é quem cruzar a linha primeiro.'}
              </p>
              {animando && <Botao variante="fantasma" className="min-h-11" onClick={() => setAnimando(false)}>Ver resultado</Botao>}
            </div>
          </section>

          <aside className="space-y-4">
            <form onSubmit={largar} className="rounded-3xl border border-slate-700 bg-[#101a1c] p-4 sm:p-5">
              <fieldset disabled={bloqueado}>
                <legend className="mb-3 font-semibold text-white">Escolha o vencedor</legend>
                <div className="grid grid-cols-2 gap-2">
                  {competidores.map(({ id, nome }) => (
                    <label key={id} className={cn('flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-2 text-sm font-semibold has-[:checked]:ring-2 has-[:checked]:ring-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-lime-300 has-[:disabled]:cursor-default', CORES[id])}>
                      <input type="radio" name="competidor-corrida" value={id} checked={selecionado === id} onChange={() => { setSelecionado(id); tocarSelecao(); }} className="size-4 accent-lime-300" />
                      {nome}
                    </label>
                  ))}
                </div>
              </fieldset>

              <p className="mt-3 text-sm text-slate-300">{regras.chanceVitoriaPercentual}% de chance para cada kart. Retorno de {formatarMultiplicador(regras.multiplicadorVitoria, 4)} ao acertar.</p>
              {erro && <p role="alert" className="mt-3 text-sm text-rose-200">{erro}</p>}

              {token ? (
                <>
                  <label htmlFor="aposta-corrida" className="mt-4 block text-sm font-semibold text-white">Valor da aposta (R$)</label>
                  <input id="aposta-corrida" type="number" inputMode="decimal" required min={regras.limitesAposta.minima} max={regras.limitesAposta.maxima} step="0.01" disabled={bloqueado} value={aposta} onChange={(evento) => setAposta(evento.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-slate-600 bg-slate-950/70 px-3 text-white focus-visible:outline-2 focus-visible:outline-lime-300" />
                  <p className="mt-1 text-xs text-slate-300">{formatarBrl(regras.limitesAposta.minima)} a {formatarBrl(regras.limitesAposta.maxima)}</p>
                  <Botao type="submit" variante="jogo" tamanho="lg" larguraTotal className="mt-3" disabled={!selecionado || animando} carregando={processando}>
                    <Flag size={18} aria-hidden="true" /> Apostar e largar
                  </Botao>
                </>
              ) : carregando ? (
                <p role="status" className="mt-4 text-sm text-slate-300">Carregando sessão…</p>
              ) : (
                <Link href="/entrar" className={classesBotao({ tamanho: 'lg', larguraTotal: true, className: 'mt-4' })}>Entre para jogar</Link>
              )}
            </form>

            {token && historico && (
              <section className="rounded-3xl border border-slate-700 bg-[#101a1c] p-4 sm:p-5">
                <h2 className="font-semibold text-white">Corridas recentes</h2>
                {historico.length ? (
                  <ul className="mt-2 divide-y divide-slate-700">
                    {historico.map((item) => (
                      <li key={item.id} className="flex justify-between gap-2 py-2 text-sm text-slate-200">
                        <span>{nomeCompetidor(item.ordemChegada[0])} venceu</span>
                        <span className={cn('shrink-0 tabular-nums', item.ganhou && 'text-lime-200')}>{formatarBrl(item.valorPremio)}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-slate-300">Nenhuma corrida concluída.</p>}
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
