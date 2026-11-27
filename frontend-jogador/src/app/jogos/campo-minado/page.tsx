'use client';

import Image from 'next/image';
import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bomb,
  BookOpen,
  CheckCircle2,
  Coins,
  Gem,
  History,
  Minus,
  Plus,
  ShieldCheck,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { CelebracaoPremio, ValorAnimado } from '@/componentes/CelebracaoPremio';
import { ControlesAposta } from '@/componentes/ControlesAposta';
import {
  Alerta,
  Badge,
  Botao,
  CabecalhoCartao,
  Cartao,
  classesBotao,
  DescricaoCartao,
  Esqueleto,
  EsqueletoTabela,
  EstadoVazio,
  Modal,
  TituloCartao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  ErroApi,
  iniciarCampoMinado,
  listarHistoricoCampoMinado,
  obterPartidaAtivaCampoMinado,
  obterRegrasCampoMinado,
  PartidaCampoMinadoPublica,
  RegrasCampoMinado,
  revelarCelulaCampoMinado,
  RodadaCampoMinadoRegistro,
  sacarCampoMinado,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarDataHora,
  formatarMultiplicador,
  formatarPercentual,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  tocarCliqueBotao,
  tocarExplosaoMina,
  tocarGemaCampoMinado,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const TOTAL_CELULAS = 25;
const ATALHOS_VALOR = [1, 5, 10, 25, 50, 100];
const ATALHOS_MINAS = [1, 3, 5, 10, 15, 20];

function calcularMultiplicadorPreview(
  quantidadeMinas: number,
  gemas: number,
  rtpPercentual: number,
): number {
  if (gemas <= 0) return 1;
  let prob = 1;
  for (let i = 0; i < gemas; i += 1) {
    prob *= (TOTAL_CELULAS - quantidadeMinas - i) / (TOTAL_CELULAS - i);
  }
  const bruto = Math.floor(((rtpPercentual / 100) / prob) * 10_000) / 10_000;
  return Math.min(100_000, Math.max(0.0001, bruto));
}

async function verificarSha256Tabuleiro(
  posicoesMinas: number[],
  sementeVerificacao: string,
  hashEsperado: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return false;
  }
  const ordenadas = [...posicoesMinas].sort((a, b) => a - b).join(',');
  const bytes = new TextEncoder().encode(`${ordenadas}:${sementeVerificacao}`);
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  const hashHex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hashHex === hashEsperado;
}

export default function PaginaCampoMinado() {
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasCampoMinado | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaCampoMinadoRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [quantidadeMinas, setQuantidadeMinas] = useState(3);
  const [valorApostado, setValorApostado] = useState('10');

  const [partidaAtual, setPartidaAtual] =
    useState<PartidaCampoMinadoPublica | null>(null);
  const [ultimaRodada, setUltimaRodada] =
    useState<RodadaCampoMinadoRegistro | null>(null);
  const [celulaCarregando, setCelulaCarregando] = useState<number | null>(null);
  const [processandoAcao, setProcessandoAcao] = useState(false);
  const [hashVerificado, setHashVerificado] = useState(false);

  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [modalRegrasAberto, setModalRegrasAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    void obterRegrasCampoMinado()
      .then((dados) => {
        if (!ativo) return;
        setRegras(dados);
        setQuantidadeMinas(dados.minasPadrao || 3);
        setValorApostado((atual) => {
          const n = Number(atual);
          if (!Number.isFinite(n) || n < dados.limitesAposta.minima) {
            return String(dados.limitesAposta.minima);
          }
          if (n > dados.limitesAposta.maxima) {
            return String(dados.limitesAposta.maxima);
          }
          return atual;
        });
      })
      .catch(() => null)
      .finally(() => {
        if (ativo) setCarregandoRegras(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const carregarEstadoLogado = useCallback(async () => {
    if (!token) return;
    setCarregandoHistorico(true);
    try {
      const [respAtiva, respHistorico] = await Promise.all([
        obterPartidaAtivaCampoMinado(token),
        listarHistoricoCampoMinado(token, 1, 10),
      ]);
      if (respAtiva.partida) {
        setPartidaAtual(respAtiva.partida);
        setQuantidadeMinas(respAtiva.partida.quantidadeMinas);
        setValorApostado(String(respAtiva.partida.valorApostado));
      }
      setHistorico(respHistorico.itens);
    } catch {
      // Silencioso no carregamento inicial
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    void carregarEstadoLogado();
  }, [carregarEstadoLogado]);

  useEffect(() => {
    let ativo = true;
    if (
      !partidaAtual ||
      partidaAtual.status === 'EM_ANDAMENTO' ||
      !partidaAtual.posicoesMinas ||
      !partidaAtual.sementeVerificacao
    ) {
      setHashVerificado(false);
      return;
    }

    void verificarSha256Tabuleiro(
      partidaAtual.posicoesMinas,
      partidaAtual.sementeVerificacao,
      partidaAtual.hashTabuleiro,
    )
      .then((valido) => {
        if (ativo) setHashVerificado(valido);
      })
      .catch(() => {
        if (ativo) setHashVerificado(false);
      });

    return () => {
      ativo = false;
    };
  }, [partidaAtual]);

  const apostaMinima = regras?.limitesAposta.minima ?? 1;
  const apostaMaxima = regras?.limitesAposta.maxima ?? 500;
  const rtpAtivo = regras?.rtpTeoricoPercentual ?? 95;

  const emPartida = partidaAtual?.status === 'EM_ANDAMENTO';
  const totalGemasTabuleiro = TOTAL_CELULAS - quantidadeMinas;
  const primeiraGemaPreview = useMemo(
    () => calcularMultiplicadorPreview(quantidadeMinas, 1, rtpAtivo),
    [quantidadeMinas, rtpAtivo],
  );
  const tetoPreview = useMemo(
    () =>
      calcularMultiplicadorPreview(
        quantidadeMinas,
        totalGemasTabuleiro,
        rtpAtivo,
      ),
    [quantidadeMinas, totalGemasTabuleiro, rtpAtivo],
  );

  function finalizarComCelebracao(
    rodada: RodadaCampoMinadoRegistro | null,
    partidaEncerrada: PartidaCampoMinadoPublica,
  ) {
    if (rodada) {
      setUltimaRodada(rodada);
      setHistorico((atual) =>
        [rodada, ...atual.filter((item) => item.id !== rodada.id)].slice(0, 10),
      );
    }

    if (
      partidaEncerrada.status === 'CASHOUT' ||
      partidaEncerrada.status === 'VITORIA_COMPLETA'
    ) {
      const epico =
        partidaEncerrada.status === 'VITORIA_COMPLETA' ||
        partidaEncerrada.multiplicadorAtual >= 5;
      tocarVitoria(epico);
      setMostrarCelebracao(true);
      if (epico) {
        notificar({
          tipo: 'sucesso',
          titulo:
            partidaEncerrada.status === 'VITORIA_COMPLETA'
              ? `Tabuleiro Completo! ${formatarMultiplicador(partidaEncerrada.multiplicadorAtual)}`
              : `Cashout ${formatarMultiplicador(partidaEncerrada.multiplicadorAtual)}!`,
          descricao: `Prêmio de ${formatarBrl(partidaEncerrada.valorPremioAtual)} creditado na carteira.`,
        });
      }
      setTimeout(() => setMostrarCelebracao(false), 2600);
    }
  }

  async function lidarComIniciarPartida(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) {
      setErro('Entre na sua conta para iniciar uma partida de Campo Minado.');
      return;
    }
    if (processandoAcao || emPartida) return;

    tocarCliqueBotao();
    setErro(null);
    setMostrarCelebracao(false);
    setUltimaRodada(null);
    setProcessandoAcao(true);

    try {
      const resp = await iniciarCampoMinado(token, {
        valorApostado: Number(valorApostado),
        quantidadeMinas,
        chaveIdempotencia: `cm-web-${crypto.randomUUID()}`,
      });
      setPartidaAtual(resp.partida);
      atualizarSaldoLocal(resp.saldo);
    } catch (err) {
      const msg =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível iniciar a partida.';
      setErro(msg);
      notificar({
        tipo: 'erro',
        titulo: 'Erro ao iniciar Campo Minado',
        descricao: msg,
      });
    } finally {
      setProcessandoAcao(false);
    }
  }

  async function lidarComRevelarCelula(posicao: number) {
    if (!token || !partidaAtual || partidaAtual.status !== 'EM_ANDAMENTO') {
      return;
    }
    if (
      processandoAcao ||
      celulaCarregando !== null ||
      partidaAtual.celulasReveladas.includes(posicao)
    ) {
      return;
    }

    setErro(null);
    setCelulaCarregando(posicao);

    try {
      const resp = await revelarCelulaCampoMinado(token, {
        partidaId: partidaAtual.id,
        posicao,
      });
      setPartidaAtual(resp.partida);
      atualizarSaldoLocal(resp.saldo);

      if (resp.partida.status === 'DERROTA_MINA') {
        tocarExplosaoMina();
        if (resp.rodada) {
          setUltimaRodada(resp.rodada);
          setHistorico((atual) =>
            [
              resp.rodada!,
              ...atual.filter((item) => item.id !== resp.rodada!.id),
            ].slice(0, 10),
          );
        }
      } else if (resp.partida.status === 'VITORIA_COMPLETA') {
        finalizarComCelebracao(resp.rodada, resp.partida);
      } else {
        tocarGemaCampoMinado(resp.partida.celulasReveladas.length);
      }
    } catch (err) {
      const msg =
        err instanceof ErroApi ? err.message : 'Falha ao revelar célula.';
      setErro(msg);
      notificar({
        tipo: 'erro',
        titulo: 'Erro ao abrir casa',
        descricao: msg,
      });
    } finally {
      setCelulaCarregando(null);
    }
  }

  async function lidarComCasaAleatoria() {
    if (!partidaAtual || partidaAtual.status !== 'EM_ANDAMENTO') return;
    const disponiveis: number[] = [];
    for (let i = 0; i < TOTAL_CELULAS; i += 1) {
      if (!partidaAtual.celulasReveladas.includes(i)) {
        disponiveis.push(i);
      }
    }
    if (disponiveis.length === 0) return;
    const indiceAleatorio =
      disponiveis[Math.floor(Math.random() * disponiveis.length)]!;
    await lidarComRevelarCelula(indiceAleatorio);
  }

  async function lidarComCashout() {
    if (!token || !partidaAtual || partidaAtual.status !== 'EM_ANDAMENTO') {
      return;
    }
    if (partidaAtual.celulasReveladas.length < 1 || processandoAcao) return;

    tocarCliqueBotao();
    setErro(null);
    setProcessandoAcao(true);

    try {
      const resp = await sacarCampoMinado(token, {
        partidaId: partidaAtual.id,
      });
      setPartidaAtual(resp.partida);
      atualizarSaldoLocal(resp.saldo);
      finalizarComCelebracao(resp.rodada, resp.partida);
    } catch (err) {
      const msg =
        err instanceof ErroApi ? err.message : 'Falha ao realizar cashout.';
      setErro(msg);
      notificar({
        tipo: 'erro',
        titulo: 'Não foi possível sacar',
        descricao: msg,
      });
    } finally {
      setProcessandoAcao(false);
    }
  }

  const celulasReveladasSet = useMemo(
    () => new Set(partidaAtual?.celulasReveladas ?? []),
    [partidaAtual?.celulasReveladas],
  );
  const posicoesMinasSet = useMemo(
    () => new Set(partidaAtual?.posicoesMinas ?? []),
    [partidaAtual?.posicoesMinas],
  );

  return (
    <div className="space-y-3 sm:space-y-8">
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={
          partidaAtual?.status === 'VITORIA_COMPLETA' ||
          (partidaAtual?.multiplicadorAtual ?? 0) >= 5
        }
      />

      {/* Cabeçalho da Mesa */}
      <div className="space-y-2 sm:space-y-3">
        <div className="flex items-center justify-between gap-2 sm:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/"
              aria-label="Voltar ao Salão"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#2c2520] bg-[#14110e] text-[#c9beb0] transition hover:border-amber-400/50 hover:text-amber-300"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-[family-name:var(--font-display)] text-base font-extrabold text-[#f6f1e9]">
                {regras?.nomeExibicao || 'Campo Minado 5×5'}
              </h1>
              <p className="text-[11px] text-[#9e9386]">
                RTP {formatarPercentual(rtpAtivo, 2)} • 1–24 minas
              </p>
            </div>
          </div>

          <Botao
            variante="secundario"
            tamanho="sm"
            onClick={() => setModalRegrasAberto(true)}
            className="h-8 shrink-0 px-2.5 text-xs"
          >
            <BookOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            Regras
          </Botao>
        </div>

        <Link
          href="/"
          className="hidden items-center gap-1.5 text-xs font-medium text-[#b5aa9c] transition hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 sm:inline-flex"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar ao Salão
        </Link>

        <div className="hidden flex-wrap items-center justify-between gap-4 sm:flex">
          <div className="flex min-w-0 items-center gap-3.5">
            <Image
              src="/imagens/jogo-campo-minado.jpg"
              alt="Campo Minado 5×5"
              width={60}
              height={60}
              className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-amber-400/50"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-[family-name:var(--font-display)] text-xl font-extrabold text-[#f6f1e9] sm:text-2xl">
                  {regras?.nomeExibicao || 'Campo Minado 5×5'}
                </h1>
                <Badge variante="ouro">ESTRATÉGIA • SHA-256</Badge>
              </div>
              {carregandoRegras ? (
                <Esqueleto className="mt-1.5 h-4 w-64" />
              ) : (
                <p className="text-xs text-[#9e9386]">
                  Grade 5×5 • 1 a 24 minas • RTP{' '}
                  {formatarPercentual(rtpAtivo, 2)} • Margem{' '}
                  {formatarPercentual(regras?.margemCasaPercentual ?? 5, 2)}
                </p>
              )}
            </div>
          </div>

          <Botao
            variante="secundario"
            tamanho="sm"
            onClick={() => setModalRegrasAberto(true)}
          >
            <BookOpen className="h-4 w-4 text-amber-300" aria-hidden="true" />
            Regras e Multiplicadores
          </Botao>
        </div>
      </div>

      {/* Área Principal: Tabuleiro primeiro no mobile, Controles à esquerda no desktop */}
      <div className="grid gap-3 sm:gap-6 lg:grid-cols-12">
        {/* Painel de Controles: Aposta / Minas / Cashout */}
        <Cartao
          variante="padrao"
          preenchimento="nenhum"
          className="order-2 flex flex-col justify-between rounded-3xl border-amber-500/25 p-3.5 sm:p-6 lg:order-1 lg:col-span-5"
        >
          <form
            onSubmit={lidarComIniciarPartida}
            className="flex flex-col gap-3 sm:gap-5"
          >
            {/* Ação Principal + Resumo Dinâmico (logo abaixo do tabuleiro no mobile; no final do painel no desktop) */}
            <div className="order-1 space-y-2.5 lg:order-4">
              {emPartida && partidaAtual ? (
                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-2.5 text-center sm:p-3">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">
                      Gemas
                    </span>
                    <span className="tabular-nums font-mono text-sm font-bold text-white sm:text-base">
                      {partidaAtual.celulasReveladas.length}/
                      {TOTAL_CELULAS - partidaAtual.quantidadeMinas}
                    </span>
                  </div>
                  <div className="border-x border-emerald-500/25">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">
                      Atual
                    </span>
                    <span className="tabular-nums font-mono text-sm font-bold text-amber-300 sm:text-base">
                      {formatarMultiplicador(partidaAtual.multiplicadorAtual)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">
                      Próxima
                    </span>
                    <span className="tabular-nums font-mono text-sm font-bold text-emerald-300 sm:text-base">
                      {partidaAtual.proximoMultiplicador
                        ? formatarMultiplicador(partidaAtual.proximoMultiplicador)
                        : 'Máx'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#26201b] bg-[#0d0b09] p-2.5 text-center sm:gap-3 sm:p-3">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#9e9386]">
                      1ª Gema Segura
                    </span>
                    <span className="tabular-nums font-mono text-sm font-bold text-emerald-400 sm:text-base">
                      {formatarMultiplicador(primeiraGemaPreview)}
                    </span>
                  </div>
                  <div className="border-l border-[#241e19]">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#9e9386]">
                      Teto ({totalGemasTabuleiro} gemas)
                    </span>
                    <span className="tabular-nums font-mono text-sm font-bold text-amber-300 sm:text-base">
                      {formatarMultiplicador(tetoPreview)}
                    </span>
                  </div>
                </div>
              )}

              {erro && <Alerta variante="erro">{erro}</Alerta>}

              {!usuario ? (
                <Link
                  href="/entrar"
                  className={classesBotao({
                    variante: 'primario',
                    tamanho: 'lg',
                    larguraTotal: true,
                  })}
                >
                  Entrar na conta para jogar
                </Link>
              ) : emPartida && partidaAtual ? (
                <div className="grid gap-2 sm:grid-cols-1">
                  <Botao
                    type="button"
                    variante="positivo"
                    tamanho="lg"
                    larguraTotal
                    carregando={processandoAcao}
                    disabled={
                      partidaAtual.celulasReveladas.length < 1 ||
                      celulaCarregando !== null
                    }
                    onClick={() => void lidarComCashout()}
                  >
                    <Coins className="h-4 w-4" aria-hidden="true" />
                    {partidaAtual.celulasReveladas.length < 1
                      ? 'Abra 1 casa segura para sacar'
                      : `Sacar ${formatarBrl(partidaAtual.valorPremioAtual)} (${formatarMultiplicador(partidaAtual.multiplicadorAtual)})`}
                  </Botao>

                  <Botao
                    type="button"
                    variante="secundario"
                    tamanho="md"
                    larguraTotal
                    disabled={processandoAcao || celulaCarregando !== null}
                    onClick={() => void lidarComCasaAleatoria()}
                  >
                    <Shuffle
                      className="h-4 w-4 text-amber-300"
                      aria-hidden="true"
                    />
                    Escolher Casa Aleatória
                  </Botao>
                </div>
              ) : (
                <Botao
                  type="submit"
                  variante="jogo"
                  tamanho="lg"
                  larguraTotal
                  carregando={processandoAcao}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {processandoAcao
                    ? 'Preparando tabuleiro...'
                    : `Iniciar Partida (${formatarBrl(Number(valorApostado) || 0)})`}
                </Botao>
              )}
            </div>

            {/* Controle de Aposta */}
            <div className="order-2 lg:order-2">
              <ControlesAposta
                idInput="valorCampoMinado"
                rotulo="Valor da Aposta"
                valor={valorApostado}
                aoMudarValor={setValorApostado}
                minimo={apostaMinima}
                maximo={apostaMaxima}
                saldoDisponivel={usuario?.saldoDisponivel ?? null}
                atalhosBase={ATALHOS_VALOR}
                desabilitado={emPartida || processandoAcao}
              />
            </div>

            {/* Seletor de Minas */}
            <div className="order-3 space-y-2.5 lg:order-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sliderMinas"
                  className="text-xs font-semibold uppercase tracking-wider text-[#c9beb0]"
                >
                  Minas no Tabuleiro
                </label>
                <Badge variante="alerta" className="tabular-nums font-mono">
                  <Bomb className="h-3 w-3" aria-hidden="true" />
                  {quantidadeMinas} mina(s) • {totalGemasTabuleiro} gema(s)
                </Badge>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {ATALHOS_MINAS.map((qtd) => {
                  const ativo = quantidadeMinas === qtd;
                  return (
                    <button
                      key={qtd}
                      type="button"
                      disabled={emPartida || processandoAcao}
                      onClick={() => {
                        tocarCliqueBotao();
                        setQuantidadeMinas(qtd);
                      }}
                      className={cn(
                        'tabular-nums rounded-xl border py-1.5 font-mono text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 disabled:cursor-not-allowed disabled:opacity-50 sm:py-2',
                        ativo
                          ? 'border-amber-300 bg-amber-400 text-stone-950'
                          : 'border-[#2c2520] bg-[#0d0b09] text-[#d4cabd] hover:border-amber-400/45 hover:text-white',
                      )}
                    >
                      {qtd}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-[#26201b] bg-[#0d0b09] px-3 py-1.5 sm:py-2">
                <button
                  type="button"
                  aria-label="Reduzir minas"
                  disabled={emPartida || processandoAcao || quantidadeMinas <= 1}
                  onClick={() => setQuantidadeMinas((v) => Math.max(1, v - 1))}
                  className="rounded-lg border border-[#322a24] p-1 text-[#c9beb0] transition hover:border-amber-400/50 hover:text-white disabled:opacity-40 sm:p-1.5"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <input
                  id="sliderMinas"
                  type="range"
                  min={1}
                  max={24}
                  disabled={emPartida || processandoAcao}
                  value={quantidadeMinas}
                  onChange={(e) => setQuantidadeMinas(Number(e.target.value))}
                  className="w-full accent-amber-400 disabled:opacity-60"
                />
                <button
                  type="button"
                  aria-label="Aumentar minas"
                  disabled={
                    emPartida || processandoAcao || quantidadeMinas >= 24
                  }
                  onClick={() => setQuantidadeMinas((v) => Math.min(24, v + 1))}
                  className="rounded-lg border border-[#322a24] p-1 text-[#c9beb0] transition hover:border-amber-400/50 hover:text-white disabled:opacity-40 sm:p-1.5"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>

          {/* Compromisso SHA-256 */}
          <div className="mt-3.5 rounded-2xl border border-[#26201b] bg-[#0d0b09]/90 p-3 text-[11px] text-[#9e9386] sm:mt-5 sm:p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#d4cabd]">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-emerald-400"
                  aria-hidden="true"
                />
                Compromisso SHA-256 pré-rodada
              </span>
              {hashVerificado && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Verificado
                </span>
              )}
            </div>
            {partidaAtual ? (
              <div className="mt-2 space-y-1 font-mono text-[10px] text-[#b5aa9c]">
                <p className="break-all">
                  Hash: {partidaAtual.hashTabuleiro}
                </p>
                {partidaAtual.sementeVerificacao && partidaAtual.posicoesMinas && (
                  <>
                    <p className="break-all text-emerald-300/90">
                      Semente: {partidaAtual.sementeVerificacao}
                    </p>
                    <p className="text-amber-300/90">
                      Minas: [{partidaAtual.posicoesMinas.join(', ')}]
                    </p>
                  </>
                )}
              </div>
            ) : (
              <p className="mt-1 leading-relaxed">
                Antes de você clicar na primeira casa, o servidor sorteia as
                minas e fixa o hash criptográfico da rodada.
              </p>
            )}
          </div>
        </Cartao>

        {/* Tabuleiro 5x5 + Banner de Resultado (primeiro no mobile) */}
        <Cartao
          variante="padrao"
          preenchimento="nenhum"
          className="order-1 flex flex-col justify-between rounded-3xl border-amber-500/25 p-3 sm:p-6 lg:order-2 lg:col-span-7"
        >
          <div className="space-y-2.5 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#f6f1e9] sm:text-base">
                  Tabuleiro 5×5
                </h2>
                <p className="hidden text-xs text-[#9e9386] sm:block">
                  {emPartida
                    ? 'Clique nas casas ocultas para descobrir gemas e multiplicar seu prêmio.'
                    : partidaAtual
                      ? 'Rodada concluída. Confira abaixo onde estavam todas as minas.'
                      : 'Inicie uma partida ao lado para liberar o tabuleiro.'}
                </p>
              </div>
              {partidaAtual ? (
                <Badge
                  variante={
                    partidaAtual.status === 'EM_ANDAMENTO'
                      ? 'ouro'
                      : partidaAtual.status === 'DERROTA_MINA'
                        ? 'perigo'
                        : 'positivo'
                  }
                >
                  {partidaAtual.status === 'EM_ANDAMENTO'
                    ? 'EM ANDAMENTO'
                    : partidaAtual.status === 'CASHOUT'
                      ? 'CASHOUT'
                      : partidaAtual.status === 'VITORIA_COMPLETA'
                        ? 'TABULEIRO LIMPO'
                        : 'MINA ATINGIDA'}
                </Badge>
              ) : (
                <span className="text-[11px] text-[#9e9386] sm:hidden">
                  {quantidadeMinas} mina(s) • Toque em Iniciar abaixo
                </span>
              )}
            </div>

            {/* Grade 5x5 */}
            <div
              role="grid"
              aria-label="Tabuleiro Campo Minado 5 por 5"
              className="mx-auto grid max-w-[272px] grid-cols-5 gap-1.5 rounded-2xl border border-[#2c2520] bg-[#0b0907] p-2 sm:max-w-[460px] sm:gap-2.5 sm:p-4"
            >
              {Array.from({ length: TOTAL_CELULAS }, (_, indice) => {
                const reveladaComoGema = celulasReveladasSet.has(indice);
                const ehMinaExplodida =
                  partidaAtual?.celulaMinaAtingida === indice;
                const ehMinaReveladaPosFim =
                  !emPartida && posicoesMinasSet.has(indice);
                const ehGemaNaoAbertaPosFim =
                  !emPartida &&
                  partidaAtual !== null &&
                  !reveladaComoGema &&
                  !ehMinaReveladaPosFim;
                const carregandoEsta = celulaCarregando === indice;

                const interativa =
                  emPartida &&
                  !reveladaComoGema &&
                  celulaCarregando === null &&
                  !processandoAcao;

                return (
                  <motion.button
                    key={indice}
                    type="button"
                    aria-label={`Casa ${indice + 1}`}
                    disabled={!interativa}
                    whileTap={interativa ? { scale: 0.94 } : undefined}
                    onClick={() => void lidarComRevelarCelula(indice)}
                    className={cn(
                      'relative flex aspect-square items-center justify-center rounded-xl border text-sm font-bold transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80',
                      ehMinaExplodida
                        ? 'border-rose-400 bg-gradient-to-b from-rose-600/45 to-rose-950 text-rose-100 shadow-[0_0_20px_rgba(244,63,94,0.35)]'
                        : reveladaComoGema
                          ? 'border-emerald-400/75 bg-gradient-to-b from-emerald-500/30 to-emerald-950/90 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.22)]'
                          : ehMinaReveladaPosFim
                            ? 'border-orange-500/40 bg-orange-950/45 text-orange-300/85'
                            : ehGemaNaoAbertaPosFim
                              ? 'border-emerald-500/20 bg-emerald-950/25 text-emerald-400/45'
                              : emPartida
                                ? 'cursor-pointer border-[#393028] bg-gradient-to-b from-[#231d18] to-[#15110e] text-[#7c7267] hover:-translate-y-0.5 hover:border-amber-400/65 hover:from-[#2c241d] hover:text-amber-300'
                                : 'cursor-default border-[#26201b] bg-[#14110f] text-[#574f46]',
                    )}
                  >
                    {carregandoEsta ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent sm:h-5 sm:w-5" />
                    ) : ehMinaExplodida || ehMinaReveladaPosFim ? (
                      <Bomb
                        className={cn(
                          'h-5 w-5 sm:h-7 sm:w-7',
                          ehMinaExplodida ? 'animate-pulse text-rose-200' : 'opacity-80',
                        )}
                        aria-hidden="true"
                      />
                    ) : reveladaComoGema || ehGemaNaoAbertaPosFim ? (
                      <Gem
                        className={cn(
                          'h-5 w-5 sm:h-7 sm:w-7',
                          reveladaComoGema ? 'text-emerald-300' : 'opacity-45',
                        )}
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-40 sm:h-2 sm:w-2" />
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Resultado Pós-Rodada */}
          <div aria-live="polite" className="mt-3 sm:mt-5">
            <AnimatePresence mode="wait">
              {partidaAtual && !emPartida && (
                <motion.div
                  key={partidaAtual.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className={cn(
                    'rounded-2xl border p-3 text-center sm:p-4',
                    partidaAtual.status === 'DERROTA_MINA'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                      : 'border-emerald-400/50 bg-emerald-500/12 text-emerald-200',
                  )}
                >
                  <p className="font-[family-name:var(--font-display)] text-base font-extrabold sm:text-lg">
                    {partidaAtual.status === 'DERROTA_MINA' ? (
                      'Você atingiu uma mina!'
                    ) : (
                      <>
                        {partidaAtual.status === 'VITORIA_COMPLETA'
                          ? 'Tabuleiro completo! '
                          : 'Cashout realizado! '}
                        <ValorAnimado valor={partidaAtual.valorPremioAtual} />
                      </>
                    )}
                  </p>
                  <p className="tabular-nums mt-1 font-mono text-[11px] text-[#c9beb0] sm:text-xs">
                    {partidaAtual.celulasReveladas.length} gema(s) •
                    Multiplicador{' '}
                    {formatarMultiplicador(partidaAtual.multiplicadorAtual)} •
                    Lucro líquido:{' '}
                    {ultimaRodada
                      ? `${ultimaRodada.lucroLiquido > 0 ? '+' : ''}${formatarBrl(ultimaRodada.lucroLiquido)}`
                      : formatarBrl(
                          partidaAtual.valorPremioAtual -
                            partidaAtual.valorApostado,
                        )}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Cartao>
      </div>

      {/* Histórico */}
      <Cartao variante="padrao">
        <CabecalhoCartao>
          <div>
            <TituloCartao>Suas Últimas Partidas no Campo Minado</TituloCartao>
            <DescricaoCartao>
              Registro auditado das suas 10 partidas encerradas mais recentes.
            </DescricaoCartao>
          </div>
          {historico.length > 0 && (
            <Badge variante="neutro" className="font-mono">
              {historico.length} partida(s)
            </Badge>
          )}
        </CabecalhoCartao>

        {carregandoHistorico ? (
          <EsqueletoTabela linhas={4} colunas={6} />
        ) : !usuario ? (
          <EstadoVazio
            icone={<History className="h-5 w-5" aria-hidden="true" />}
            titulo="Entre para acompanhar suas jogadas"
            descricao="Veja minas configuradas, gemas abertas, multiplicadores e prêmios no Campo Minado."
            acao={
              <Link
                href="/entrar"
                className={classesBotao({ variante: 'primario', tamanho: 'sm' })}
              >
                Entrar na conta
              </Link>
            }
          />
        ) : historico.length === 0 ? (
          <EstadoVazio
            icone={<Bomb className="h-5 w-5" aria-hidden="true" />}
            titulo="Nenhuma partida registrada"
            descricao="Escolha a quantidade de minas acima e inicie sua primeira rodada."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26201b] text-[#9e9386]">
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Desfecho</th>
                  <th className="py-2 pr-3 font-medium">Minas / Gemas</th>
                  <th className="py-2 pr-3 font-medium">Aposta</th>
                  <th className="py-2 pr-3 font-medium">Mult.</th>
                  <th className="py-2 text-right font-medium">Retorno</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#221c17]">
                {historico.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-[#9e9386]">
                      {formatarDataHora(r.criadoEm)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge
                        variante={
                          r.resultadoSorteio.ganhou ? 'positivo' : 'perigo'
                        }
                      >
                        {r.resultadoSorteio.status === 'VITORIA_COMPLETA'
                          ? 'Tabuleiro Limpo'
                          : r.resultadoSorteio.status === 'CASHOUT'
                            ? 'Cashout'
                            : 'Mina Atingida'}
                      </Badge>
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 font-mono text-[#f6f1e9]">
                      {r.resultadoSorteio.quantidadeMinas} mina(s) •{' '}
                      {r.resultadoSorteio.gemasReveladas} gema(s)
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 pr-3 font-mono text-[#d4cabd]">
                      {formatarBrl(r.valorApostado)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 pr-3 font-mono text-amber-300">
                      {formatarMultiplicador(r.multiplicadorAplicado)}
                    </td>
                    <td
                      className={cn(
                        'tabular-nums whitespace-nowrap py-2.5 text-right font-mono font-semibold',
                        r.valorPremio > 0
                          ? 'text-emerald-400'
                          : 'text-[#8f8477]',
                      )}
                    >
                      {formatarBrl(r.valorPremio)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      {/* Modal de Regras e Multiplicadores */}
      <Modal
        aberto={modalRegrasAberto}
        aoFechar={() => setModalRegrasAberto(false)}
        titulo="Regras e Tabela de Multiplicadores — Campo Minado 5×5"
        larguraMaxClass="max-w-2xl"
      >
        <div className="space-y-5 text-xs text-[#d4cabd]">
          <p className="leading-relaxed">
            O tabuleiro possui <strong>25 casas</strong>. Você escolhe de{' '}
            <strong>1 a 24 minas</strong> antes de iniciar. A cada gema segura
            descoberta, seu multiplicador sobe de acordo com o{' '}
            <strong>RTP teórico de {formatarPercentual(rtpAtivo, 2)}</strong>.
            Você pode clicar em <strong>Sacar</strong> após qualquer gema
            revelada ou limpar todas as casas seguras para vencer
            automaticamente.
          </p>

          <div className="rounded-xl border border-[#2a231e] bg-[#0d0b09] p-3.5">
            <h3 className="font-semibold text-amber-300">
              Verificação SHA-256 pré-rodada
            </h3>
            <p className="mt-1 leading-relaxed text-[#9e9386]">
              Assim que a partida inicia, o servidor calcula{' '}
              <code className="text-[#f6f1e9]">
                SHA-256(&quot;posicoesOrdenadas:sementeVerificacao&quot;)
              </code>{' '}
              e exibe o hash antes da sua primeira jogada. Ao término da
              rodada, a semente e todas as minas são reveladas para conferência.
            </p>
          </div>

          {regras && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#26201b] text-[#9e9386]">
                    <th className="py-2 pr-3 font-medium">Minas</th>
                    <th className="py-2 pr-3 font-medium">1ª Gema</th>
                    <th className="py-2 pr-3 font-medium">3ª Gema</th>
                    <th className="py-2 pr-3 font-medium">5ª Gema</th>
                    <th className="py-2 text-right font-medium">
                      Máximo do Tabuleiro
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#221c17]">
                  {regras.tabelaExemplos.map((linha) => (
                    <tr key={linha.quantidadeMinas}>
                      <td className="tabular-nums py-2 pr-3 font-mono font-semibold text-white">
                        {linha.quantidadeMinas} mina(s)
                      </td>
                      <td className="tabular-nums py-2 pr-3 font-mono text-emerald-400">
                        {formatarMultiplicador(linha.primeiraGema)}
                      </td>
                      <td className="tabular-nums py-2 pr-3 font-mono text-emerald-300">
                        {linha.terceiraGema !== null
                          ? formatarMultiplicador(linha.terceiraGema)
                          : '—'}
                      </td>
                      <td className="tabular-nums py-2 pr-3 font-mono text-amber-200">
                        {linha.quintaGema !== null
                          ? formatarMultiplicador(linha.quintaGema)
                          : '—'}
                      </td>
                      <td className="tabular-nums py-2 text-right font-mono font-bold text-amber-300">
                        {formatarMultiplicador(linha.multiplicadorMaximo)} (
                        {linha.maximoGemas} gemas)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
