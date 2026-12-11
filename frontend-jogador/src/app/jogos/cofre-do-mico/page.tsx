'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Crown,
  Gem,
  KeyRound,
  LockKeyhole,
  RotateCw,
  Sparkles,
  Vault,
} from 'lucide-react';
import { Botao, classesBotao } from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  concluirPartidaCofre,
  iniciarPartidaCofre,
  obterHistoricoCofre,
  obterPartidaCofre,
  obterRegrasCofre,
  type PartidaCofre,
  type RegrasCofre,
  type RodadaCofre,
} from '@/servicos/api';
import { formatarBrl, formatarMultiplicador } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';

const SIMBOLOS = {
  moeda: { nome: 'Moeda', icone: Coins, cor: 'text-amber-300' },
  chave: { nome: 'Chave', icone: KeyRound, cor: 'text-orange-300' },
  esmeralda: { nome: 'Esmeralda', icone: Gem, cor: 'text-emerald-300' },
  coroa: { nome: 'Coroa', icone: Crown, cor: 'text-rose-300' },
  estrela: { nome: 'Estrela', icone: Sparkles, cor: 'text-sky-300' },
} as const;

const POSICOES = [0, 1, 2] as const;

const NOMES_COMBINACOES = {
  trio: 'Três símbolos iguais',
  tesouro: 'Moeda, chave e esmeralda',
  par: 'Dois símbolos iguais',
};

export default function PaginaCofreDoMico() {
  const { usuario } = useAutenticacao();
  return <CofreDoMico key={usuario?.id ?? 'visitante'} />;
}

function CofreDoMico() {
  const { token, carregando, atualizarSaldoLocal } = useAutenticacao();
  const [regras, setRegras] = useState<RegrasCofre | null>(null);
  const [partida, setPartida] = useState<PartidaCofre | null>(null);
  const [rodada, setRodada] = useState<RodadaCofre | null>(null);
  const [guardados, setGuardados] = useState([false, false, false]);
  const [historico, setHistorico] = useState<RodadaCofre[] | null>(null);
  const [valorAposta, setValorAposta] = useState('1');
  const [processando, setProcessando] = useState(false);
  const [estadoCarregado, setEstadoCarregado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [falhaCarregamento, setFalhaCarregamento] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const requisicaoPendente = useRef(false);
  const versaoOperacao = useRef(0);
  const montado = useRef(false);
  const chaveAposta = useRef<{ valor: number; chave: string } | null>(null);
  const escolhendo = partida !== null;
  const todosGuardados = guardados.every(Boolean);
  const simbolos = partida?.simbolos ?? rodada?.simbolos;
  const tabela = partida?.multiplicadores ?? regras?.multiplicadores;
  const rtp = partida?.rtpTeoricoPercentual ?? regras?.rtpTeoricoPercentual;

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const versao = versaoOperacao.current;
    async function carregar() {
      setFalhaCarregamento(false);
      try {
        const [regrasAtuais, ativa] = await Promise.all([
          obterRegrasCofre(signal),
          token ? obterPartidaCofre(token, signal) : null,
        ]);
        if (signal.aborted) return;
        setRegras(regrasAtuais);
        setValorAposta((atual) => {
          const { minima, maxima } = regrasAtuais.limitesAposta;
          return Number(atual) >= minima && Number(atual) <= maxima ? atual : String(minima);
        });
        if (ativa && versao === versaoOperacao.current && !requisicaoPendente.current) {
          setPartida(ativa.partida);
        }
        setEstadoCarregado(true);
      } catch {
        if (!signal.aborted) setFalhaCarregamento(true);
      }
    }
    void carregar();
    return () => controller.abort();
  }, [token, tentativa]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void obterHistoricoCofre(token, controller.signal).then(({ itens }) => {
      if (controller.signal.aborted) return;
      setHistorico((atual) => {
        const atualizados = atual ?? [];
        return [...atualizados, ...itens.filter((item) => !atualizados.some(({ id }) => id === item.id))].slice(0, 5);
      });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [token, tentativa]);

  function exibirResultado(resultado: RodadaCofre) {
    setPartida(null);
    setRodada(resultado);
    setHistorico((atual) => [resultado, ...(atual ?? []).filter(({ id }) => id !== resultado.id)].slice(0, 5));
  }

  async function acionarCofre(manteraTodos = false) {
    if (!token || !regras || requisicaoPendente.current) return;
    versaoOperacao.current += 1;
    requisicaoPendente.current = true;
    setProcessando(true);
    setErro(null);
    try {
      if (partida) {
        const selecao = manteraTodos ? [true, true, true] : guardados;
        const resposta = await concluirPartidaCofre(token, partida.id, selecao);
        if (!montado.current) return;
        atualizarSaldoLocal(resposta.saldo);
        exibirResultado(resposta.rodada);
      } else {
        const valor = Number(valorAposta);
        if (chaveAposta.current?.valor !== valor) {
          chaveAposta.current = { valor, chave: crypto.randomUUID() };
        }
        const resposta = await iniciarPartidaCofre(token, valor, chaveAposta.current.chave);
        if (!montado.current) return;
        chaveAposta.current = null;
        atualizarSaldoLocal(resposta.saldo);
        if (resposta.rodada) {
          exibirResultado(resposta.rodada);
        } else {
          setGuardados([false, false, false]);
          setPartida(resposta.partida);
          setRodada(null);
        }
      }
    } catch (falha) {
      if (!montado.current) return;
      setErro(falha instanceof Error ? falha.message : 'Não foi possível comunicar com o Cofre.');
      if (!partida) {
        const ativa = await obterPartidaCofre(token).catch(() => null);
        if (!montado.current) return;
        if (ativa?.partida) {
          chaveAposta.current = null;
          setGuardados([false, false, false]);
          setPartida(ativa.partida);
          setRodada(null);
          setErro(null);
        }
      }
    } finally {
      requisicaoPendente.current = false;
      setProcessando(false);
    }
  }

  const AcaoIcone = escolhendo && !todosGuardados ? RotateCw : Vault;
  const textoAcao = escolhendo
    ? todosGuardados ? 'Confirmar combinação' : 'Sortear os não guardados'
    : 'Apostar e abrir o cofre';

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-emerald-300"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Voltar ao salão
      </Link>

      <header className="relative isolate flex min-h-36 items-center overflow-hidden rounded-3xl border border-emerald-700/40 bg-[#0b211a] px-5 py-6 sm:min-h-48 sm:px-8">
        <div className="absolute inset-y-0 right-0 w-2/3 sm:w-[55%]">
          <Image src="/imagens/jogo-cofre-do-mico.webp" alt="" fill sizes="(min-width: 1050px) 560px, 65vw" className="object-cover" />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0b211a] from-35% via-[#0b211a]/85 to-transparent" />
        <div className="relative">
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-extrabold text-white sm:text-5xl">
            Cofre do Mico
          </h1>
          <p className="mt-2 max-w-60 text-sm text-slate-200 sm:max-w-xs">
            Guarde símbolos e tente fechar uma combinação em dois sorteios.
          </p>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-label="Cofre" className="rounded-3xl border border-emerald-800/60 bg-[#0b1716] p-4 sm:p-6">
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {POSICOES.map((posicao) => {
              const codigo = simbolos?.[posicao];
              const simbolo = codigo ? SIMBOLOS[codigo] : null;
              const guardado = escolhendo && guardados[posicao];
              const Icone = simbolo?.icone ?? LockKeyhole;
              const conteudo = (
                <>
                  <Icone aria-hidden="true" className={cn('size-7 sm:size-11', simbolo?.cor ?? 'text-slate-400')} />
                  <span className="text-xs font-semibold text-slate-100 sm:text-sm">{simbolo?.nome ?? 'Fechado'}</span>
                  {escolhendo && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-200">
                      {guardado && <Check size={12} aria-hidden="true" />}
                      {guardado ? 'Guardado' : 'Guardar'}
                    </span>
                  )}
                </>
              );
              const classes = 'flex min-h-29 min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-1.5 text-center sm:min-h-36 sm:gap-2';

              return escolhendo ? (
                <button
                  key={posicao}
                  type="button"
                  aria-label={`${simbolo?.nome}, posição ${posicao + 1}`}
                  aria-pressed={guardado}
                  disabled={processando}
                  onClick={() => setGuardados((atuais) => atuais.map((guardado, indice) => indice === posicao ? !guardado : guardado))}
                  className={cn(
                    classes,
                    'cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300',
                    guardado ? 'border-emerald-300 bg-emerald-950' : 'border-emerald-800 bg-[#102320] hover:border-emerald-500',
                  )}
                >
                  {conteudo}
                </button>
              ) : (
                <div key={posicao} className={cn(classes, 'border-emerald-900 bg-[#102320]')}>
                  {conteudo}
                </div>
              );
            })}
          </div>

          <p role="status" className={cn('mt-4 min-h-10 text-sm text-slate-300', rodada?.combinacao && 'font-semibold text-emerald-200')}>
            {simbolos && <span className="sr-only">{simbolos.map((simbolo) => SIMBOLOS[simbolo].nome).join(', ')}. </span>}
            {rodada?.combinacao
              ? `${NOMES_COMBINACOES[rodada.combinacao]}. Retorno de ${formatarBrl(rodada.valorPremio)}.`
              : rodada
                ? 'Nenhuma combinação nesta rodada.'
                : escolhendo
                  ? 'Toque nos símbolos que quer guardar. Você tem mais um sorteio.'
                  : 'Abra o cofre para revelar os três símbolos.'}
          </p>

          {falhaCarregamento && (
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <p role="alert" className="text-sm text-rose-200">Não foi possível carregar o Cofre.</p>
              <Botao variante="secundario" onClick={() => setTentativa((atual) => atual + 1)}>Tentar novamente</Botao>
            </div>
          )}
          {erro && <p role="alert" className="mb-3 text-sm text-rose-200">{erro}</p>}

          {token ? (
            <form
              className="space-y-3"
              onSubmit={(evento) => { evento.preventDefault(); void acionarCofre(); }}
            >
              {partida ? (
                <p className="text-sm text-slate-300">Aposta de {formatarBrl(partida.valorApostado)}</p>
              ) : regras && (
                <div className="max-w-52">
                  <label htmlFor="aposta-cofre" className="block text-sm font-semibold text-slate-100">Valor da aposta (R$)</label>
                  <input
                    id="aposta-cofre"
                    type="number"
                    inputMode="decimal"
                    min={regras.limitesAposta.minima}
                    max={regras.limitesAposta.maxima}
                    step="0.01"
                    required
                    disabled={processando}
                    value={valorAposta}
                    onChange={(evento) => setValorAposta(evento.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-slate-600 bg-slate-950/70 px-3 text-white focus-visible:outline-2 focus-visible:outline-emerald-300"
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Botao type="submit" variante="primario" className="min-h-11 w-full sm:w-auto" carregando={processando} disabled={!estadoCarregado || falhaCarregamento}>
                  <AcaoIcone size={18} aria-hidden="true" />
                  {textoAcao}
                </Botao>
                {escolhendo && !todosGuardados && (
                  <Botao type="button" variante="secundario" className="min-h-11 w-full sm:w-auto" disabled={processando || falhaCarregamento} onClick={() => void acionarCofre(true)}>
                    Aceitar combinação atual
                  </Botao>
                )}
              </div>
            </form>
          ) : carregando ? (
            <p role="status" className="text-sm text-slate-300">Carregando sessão…</p>
          ) : (
            <Link href="/entrar" className={classesBotao({ tamanho: 'lg' })}>Entre para jogar</Link>
          )}
        </section>

        <aside className="rounded-3xl border border-slate-700 bg-[#101c22] p-4 sm:p-5">
          <h2 className="font-semibold text-white">Combinações</h2>
          {tabela && <dl className="mt-2 space-y-2 text-sm text-slate-200">
            {(['trio', 'tesouro', 'par'] as const).map((combinacao) => (
              <div key={combinacao} className="flex items-baseline justify-between gap-2">
                <dt>{NOMES_COMBINACOES[combinacao]}</dt>
                <dd className="shrink-0 font-semibold text-amber-200">{formatarMultiplicador(tabela[combinacao], 4)}</dd>
              </div>
            ))}
          </dl>}
          {rtp !== undefined && <p className="mt-3 text-xs text-slate-300">RTP teórico de até {rtp}% com a melhor estratégia, antes do arredondamento.</p>}
          {token && historico && (
            <div className="mt-5 border-t border-slate-700 pt-4">
              <h2 className="font-semibold text-white">Rodadas recentes</h2>
              {historico.length ? (
                <ul className="mt-2 space-y-2 text-sm text-slate-200">
                  {historico.map((item) => (
                    <li key={item.id} className="flex justify-between gap-2">
                      <span>{item.combinacao ? NOMES_COMBINACOES[item.combinacao] : 'Sem combinação'}</span>
                      <span className="shrink-0">{formatarBrl(item.valorPremio)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-slate-300">Nenhuma rodada concluída.</p>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
