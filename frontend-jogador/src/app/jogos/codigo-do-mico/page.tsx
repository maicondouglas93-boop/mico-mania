'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Gem, Leaf, LockKeyhole, Moon, Plus, ScanLine, Sun } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Botao, classesBotao } from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  apostarCodigo,
  listarHistoricoCodigo,
  obterRegrasCodigo,
  type CombinacaoCodigo,
  type RegrasCodigo,
  type RodadaCodigo,
  type SimboloCodigo,
} from '@/servicos/api';
import { formatarBrl, formatarMultiplicador } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { tocarDerrotaSuave, tocarFicha, tocarSelecao, tocarVitoria } from '@/utilitarios/somJogo';

const SIMBOLOS = {
  sol: { nome: 'Sol', icone: Sun, cor: 'text-amber-200' },
  lua: { nome: 'Lua', icone: Moon, cor: 'text-sky-200' },
  folha: { nome: 'Folha', icone: Leaf, cor: 'text-emerald-200' },
  gema: { nome: 'Gema', icone: Gem, cor: 'text-fuchsia-200' },
} as const;
const POSICOES = [0, 1, 2] as const;
const formatarChance = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 4 });
type PalpiteEditavel = [SimboloCodigo | null, SimboloCodigo | null, SimboloCodigo | null];

export default function PaginaCodigoDoMico() {
  const { usuario } = useAutenticacao();
  return <CodigoDoMico key={usuario?.id ?? 'visitante'} />;
}

function CodigoDoMico() {
  const { token, carregando, atualizarSaldoLocal } = useAutenticacao();
  const reduzirMovimento = useReducedMotion();
  const [regras, setRegras] = useState<RegrasCodigo | null>(null);
  const [palpite, setPalpite] = useState<PalpiteEditavel>([null, null, null]);
  const [posicao, setPosicao] = useState<number>(0);
  const [valor, setValor] = useState('');
  const [rodada, setRodada] = useState<RodadaCodigo | null>(null);
  const [historico, setHistorico] = useState<RodadaCodigo[] | null>(null);
  const [processando, setProcessando] = useState(false);
  const [revelando, setRevelando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroRegras, setErroRegras] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const montado = useRef(false);
  const requisicao = useRef(false);
  const chavePendente = useRef<{ entrada: string; chave: string } | null>(null);
  const preenchido = palpite.every((simbolo) => simbolo !== null);
  const bloqueado = processando || revelando;

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setErroRegras(false);
    void obterRegrasCodigo(controller.signal).then((dados) => {
      if (controller.signal.aborted) return;
      setRegras(dados);
      setValor((atual) => atual || String(dados.limitesAposta.minima));
    }).catch(() => {
      if (!controller.signal.aborted) setErroRegras(true);
    });
    return () => controller.abort();
  }, [tentativa]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void listarHistoricoCodigo(token, controller.signal).then(({ itens }) => {
      if (controller.signal.aborted) return;
      setHistorico((atual) => {
        const conhecidos = atual ?? [];
        return [...conhecidos, ...itens.filter((item) => !conhecidos.some(({ id }) => id === item.id))].slice(0, 5);
      });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    if (!revelando) return;
    if (reduzirMovimento) {
      setRevelando(false);
      return;
    }
    const timer = window.setTimeout(() => setRevelando(false), 700);
    return () => window.clearTimeout(timer);
  }, [revelando, reduzirMovimento]);

  useEffect(() => {
    if (!rodada || revelando) return;
    setHistorico((atual) => [rodada, ...(atual ?? []).filter(({ id }) => id !== rodada.id)].slice(0, 5));
    if (rodada.lucroLiquido > 0) tocarVitoria(rodada.acertos === 3);
    else if (!rodada.acertos) tocarDerrotaSuave();
  }, [rodada, revelando]);

  function escolherSimbolo(simbolo: SimboloCodigo) {
    tocarSelecao();
    const proximo: PalpiteEditavel = [...palpite];
    proximo[posicao] = simbolo;
    setPalpite(proximo);
    const vazia = proximo.indexOf(null);
    if (vazia >= 0) setPosicao(vazia);
  }

  async function revelar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!token || !preenchido || !regras || revelando || requisicao.current) return;
    requisicao.current = true;
    setProcessando(true);
    setErro(null);
    setRodada(null);
    tocarFicha();

    try {
      const valorApostado = Number(valor);
      const combinacao = palpite as CombinacaoCodigo;
      const entrada = JSON.stringify([combinacao, valorApostado]);
      if (chavePendente.current?.entrada !== entrada) {
        chavePendente.current = { entrada, chave: crypto.randomUUID() };
      }
      const resposta = await apostarCodigo(token, {
        palpite: combinacao, valorApostado, chaveIdempotencia: chavePendente.current.chave,
      });
      if (!montado.current) return;
      chavePendente.current = null;
      atualizarSaldoLocal(resposta.saldo);
      setRodada(resposta.rodada);
      setRevelando(!reduzirMovimento);
    } catch (falha) {
      if (montado.current) setErro(falha instanceof Error ? falha.message : 'Não foi possível revelar o código.');
    } finally {
      requisicao.current = false;
      if (montado.current) setProcessando(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-200 hover:text-white focus-visible:outline-2 focus-visible:outline-violet-300">
        <ArrowLeft size={17} aria-hidden="true" /> Voltar ao salão
      </Link>
      <header className="relative isolate flex min-h-40 items-end overflow-hidden rounded-3xl border border-violet-400/30 bg-[#161126] p-5 sm:min-h-56 sm:p-8">
        <div className="absolute inset-y-0 right-0 w-4/5 sm:w-3/4">
          <Image src="/imagens/jogo-codigo-do-mico.webp" alt="" fill sizes="(min-width: 1050px) 768px, 80vw" className="object-cover object-[center_46%]" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#161126] from-15% via-[#161126]/90 to-transparent" />
        <div className="relative">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-white sm:text-5xl">Código do Mico</h1>
          <p className="mt-2 max-w-68 text-sm text-violet-50">Combine três símbolos e descubra quantos ficaram na posição certa.</p>
        </div>
      </header>

      {erroRegras && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-800 bg-rose-950/60 p-3">
          <p role="alert" className="text-sm text-rose-100">Não foi possível carregar o jogo.</p>
          <Botao variante="secundario" className="min-h-11" onClick={() => setTentativa((atual) => atual + 1)}>Tentar novamente</Botao>
        </div>
      )}
      {!regras && !erroRegras && <p role="status" className="py-4 text-sm text-slate-300">Carregando o jogo…</p>}

      {regras && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <section className="rounded-3xl border border-violet-400/30 bg-[#181427] p-4 sm:p-6">
            <h2 className="font-semibold text-white">Seu palpite</h2>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-4">
              {POSICOES.map((indice) => {
                const selecionado = palpite[indice];
                const simbolo = selecionado ? SIMBOLOS[selecionado] : null;
                const Icone = simbolo?.icone ?? Plus;
                return (
                  <button key={indice} type="button" aria-pressed={posicao === indice} aria-label={`Posição ${indice + 1}, ${simbolo?.nome ?? 'vazia'}`} disabled={bloqueado}
                    onClick={() => setPosicao(indice)}
                    className={cn('flex min-h-22 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border bg-slate-950/50 p-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 disabled:cursor-default', posicao === indice ? 'border-violet-300 ring-1 ring-violet-300' : 'border-slate-600 hover:border-violet-400')}>
                    <Icone aria-hidden="true" className={cn('size-6', simbolo?.cor ?? 'text-slate-300')} />
                    {simbolo?.nome ?? `Posição ${indice + 1}`}
                  </button>
                );
              })}
            </div>

            <p aria-live="polite" className="mt-3 text-sm text-slate-300">
              {preenchido ? `Palpite completo. Posição ${posicao + 1} selecionada.` : `Escolha o símbolo da posição ${posicao + 1}. Pode repetir símbolos.`}
            </p>
            <div aria-label="Símbolos disponíveis" role="group" className="mt-2 grid grid-cols-4 gap-2">
              {regras.simbolos.map((id) => {
                const { nome, icone: Icone, cor } = SIMBOLOS[id];
                return (
                  <Botao key={id} type="button" variante="secundario" className="min-h-14 flex-col gap-0.5 px-1" disabled={bloqueado} onClick={() => escolherSimbolo(id)}>
                    <Icone aria-hidden="true" className={cn('size-5', cor)} />
                    {nome}
                  </Botao>
                );
              })}
            </div>

            <div className="mt-5 border-t border-violet-300/20 pt-4">
              <h2 className="font-semibold text-white">Código sorteado</h2>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-4">
                {POSICOES.map((indice) => {
                  const id = rodada?.codigo[indice];
                  const simbolo = id ? SIMBOLOS[id] : null;
                  const acertou = Boolean(rodada && id === rodada.palpite[indice]);
                  const Icone = simbolo?.icone ?? LockKeyhole;
                  return (
                    <motion.div key={`${rodada?.id ?? 'fechado'}-${indice}`}
                      initial={revelando ? { opacity: 0, y: 6 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: revelando ? 0.2 : 0, delay: revelando ? 0.18 * indice : 0 }}
                      className={cn('flex min-h-22 flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-xs text-slate-200 sm:text-sm', acertou ? 'border-emerald-500/70 bg-emerald-950/60' : 'border-slate-700 bg-slate-950/50')}>
                      <Icone aria-hidden="true" className={cn('size-6', simbolo?.cor ?? 'text-slate-400')} />
                      <span className="font-semibold">{simbolo?.nome ?? 'Oculto'}</span>
                      {acertou && <span className="inline-flex items-center gap-1 text-emerald-200"><Check size={13} aria-hidden="true" /> Acerto</span>}
                    </motion.div>
                  );
                })}
              </div>
              <p role="status" className="mt-3 min-h-6 text-sm text-slate-200">
                {rodada && !revelando
                  ? `Palpite ${rodada.palpite.map((id) => SIMBOLOS[id].nome).join(' · ')}. ${rodada.acertos} de 3 acertos. Retorno de ${formatarBrl(rodada.valorPremio)}.`
                  : revelando ? 'Revelando os símbolos…' : 'O código aparece após confirmar a aposta.'}
              </p>
            </div>
          </section>

          <aside className="space-y-4">
            <form onSubmit={revelar} className="rounded-3xl border border-slate-700 bg-[#171524] p-4 sm:p-5">
              {token ? (
                <>
                  <label htmlFor="aposta-codigo" className="block text-sm font-semibold text-white">Valor da aposta (R$)</label>
                  <input id="aposta-codigo" type="number" inputMode="decimal" required min={regras.limitesAposta.minima} max={regras.limitesAposta.maxima} step="0.01" disabled={bloqueado} value={valor} onChange={(evento) => setValor(evento.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-slate-600 bg-slate-950/70 px-3 text-white focus-visible:outline-2 focus-visible:outline-violet-300" />
                  <p className="mt-1 text-xs text-slate-300">{formatarBrl(regras.limitesAposta.minima)} a {formatarBrl(regras.limitesAposta.maxima)}</p>
                  {erro && <p role="alert" className="mt-3 text-sm text-rose-200">{erro}</p>}
                  <Botao type="submit" variante="jogo" tamanho="lg" larguraTotal className="mt-3" disabled={!preenchido || revelando} carregando={processando}>
                    <ScanLine size={18} aria-hidden="true" /> Apostar e revelar
                  </Botao>
                </>
              ) : carregando ? (
                <p role="status" className="text-sm text-slate-300">Carregando sessão…</p>
              ) : (
                <Link href="/entrar" className={classesBotao({ tamanho: 'lg', larguraTotal: true })}>Entre para jogar</Link>
              )}

              <table className="mt-4 w-full text-left text-sm text-slate-200">
                <caption className="mb-2 text-left font-semibold text-white">Tabela de retorno</caption>
                <thead className="text-xs text-slate-300"><tr><th scope="col">Acertos</th><th scope="col" className="text-right">Chance</th><th scope="col" className="text-right">Retorno</th></tr></thead>
                <tbody>
                  {regras.multiplicadores.map((multiplicador, acertos) => (
                    <tr key={acertos} className="border-b border-slate-700 last:border-b-0">
                      <th scope="row" className="py-1.5 font-medium">{acertos}</th>
                      <td className="text-right">{formatarChance.format(regras.probabilidades[acertos] ?? 0)}</td>
                      <td className="text-right font-semibold text-violet-100">{formatarMultiplicador(multiplicador, 4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-300">RTP teórico de até {regras.rtpTeoricoPercentual}%, antes do arredondamento em centavos.</p>
            </form>

            {token && historico && (
              <section className="rounded-3xl border border-slate-700 bg-[#171524] p-4 sm:p-5">
                <h2 className="font-semibold text-white">Rodadas recentes</h2>
                {historico.length ? (
                  <ul className="mt-2 divide-y divide-slate-700">
                    {historico.map((item) => (
                      <li key={item.id} className="flex justify-between gap-2 py-2 text-sm text-slate-200">
                        <span>{item.acertos} de 3 acertos</span>
                        <span className="shrink-0 tabular-nums">{formatarBrl(item.valorPremio)}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-slate-300">Nenhuma rodada concluída.</p>}
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
