'use client';

import Image from 'next/image';
import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Coins,
  Flame,
  History,
  Rocket,
  ShieldCheck,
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
  iniciarCrash,
  listarHistoricoCrash,
  obterPartidaAtivaCrash,
  obterRegrasCrash,
  PartidaCrashPublica,
  RegrasCrashFoguete,
  RodadaCrashRegistro,
  sacarCrash,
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
  tocarExplosaoCrash,
  tocarLancamentoFoguete,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [1, 5, 10, 25, 50, 100];
const ATALHOS_AUTO_CASHOUT: Array<{ rotulo: string; valor: string }> = [
  { rotulo: 'Manual', valor: '' },
  { rotulo: '1,5×', valor: '1.5' },
  { rotulo: '2×', valor: '2' },
  { rotulo: '3×', valor: '3' },
  { rotulo: '5×', valor: '5' },
  { rotulo: '10×', valor: '10' },
];

async function verificarSha256Crash(
  pontoCrash: number,
  sementeVerificacao: string,
  hashEsperado: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return false;
  }
  const texto = `${pontoCrash.toFixed(2)}:${sementeVerificacao}`;
  const bytes = new TextEncoder().encode(texto);
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  const hashHex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hashHex === hashEsperado;
}

export default function PaginaCrashFoguete() {
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasCrashFoguete | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaCrashRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [valorApostado, setValorApostado] = useState('10');
  const [autoCashoutTexto, setAutoCashoutTexto] = useState('2');

  const [partidaAtual, setPartidaAtual] = useState<PartidaCrashPublica | null>(
    null,
  );
  const [ultimaRodada, setUltimaRodada] = useState<RodadaCrashRegistro | null>(
    null,
  );
  const [multiplicadorVisual, setMultiplicadorVisual] = useState(1);
  const [processando, setProcessando] = useState(false);
  const [hashVerificado, setHashVerificado] = useState(false);

  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [modalRegrasAberto, setModalRegrasAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const diferencaRelogioRef = useRef(0);
  const autoCashoutDisparadoRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);

  const taxaCrescimento = regras?.taxaCrescimentoPorSeg ?? 0.14;
  const apostaMinima = regras?.limitesAposta.minima ?? 1;
  const apostaMaxima = regras?.limitesAposta.maxima ?? 500;
  const rtpAtivo = regras?.rtpTeoricoPercentual ?? 90;
  const emVoo = partidaAtual?.status === 'EM_VOO';

  const autoCashoutNumerico = useMemo(() => {
    const limpo = autoCashoutTexto.trim().replace(',', '.');
    if (!limpo) return null;
    const n = Number(limpo);
    return Number.isFinite(n) && n >= 1.01 && n <= 10_000
      ? Number(n.toFixed(2))
      : null;
  }, [autoCashoutTexto]);

  const processarEncerramento = useCallback(
    (
      partida: PartidaCrashPublica,
      rodada: RodadaCrashRegistro | null,
      servidorAgoraIso?: string,
    ) => {
      if (servidorAgoraIso) {
        diferencaRelogioRef.current = Date.parse(servidorAgoraIso) - Date.now();
      }

      setPartidaAtual(partida);

      if (rodada) {
        setUltimaRodada(rodada);
        setHistorico((atual) =>
          [rodada, ...atual.filter((item) => item.id !== rodada.id)].slice(
            0,
            10,
          ),
        );
      }

      if (partida.status === 'CASHOUT') {
        const mult = partida.multiplicadorSaque ?? partida.multiplicadorServidorAtual;
        setMultiplicadorVisual(mult);
        const epico = mult >= 4;
        tocarVitoria(epico);
        setMostrarCelebracao(true);
        if (epico) {
          notificar({
            tipo: 'sucesso',
            titulo: `Cashout ${mult.toFixed(2)}× no Crash!`,
            descricao: `Prêmio de ${formatarBrl(partida.valorPremio)} creditado.`,
          });
        }
        setTimeout(() => setMostrarCelebracao(false), 2600);
      } else if (partida.status === 'CRASH') {
        setMultiplicadorVisual(partida.pontoCrash ?? 1);
        tocarExplosaoCrash();
      }
    },
    [notificar],
  );

  useEffect(() => {
    let ativo = true;
    void obterRegrasCrash()
      .then((dados) => {
        if (!ativo) return;
        setRegras(dados);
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
        obterPartidaAtivaCrash(token),
        listarHistoricoCrash(token, 1, 10),
      ]);
      diferencaRelogioRef.current =
        Date.parse(respAtiva.servidorAgoraIso) - Date.now();
      atualizarSaldoLocal(respAtiva.saldo);
      setHistorico(respHistorico.itens);

      if (respAtiva.partida) {
        if (respAtiva.partida.status === 'EM_VOO') {
          setPartidaAtual(respAtiva.partida);
          setMultiplicadorVisual(respAtiva.partida.multiplicadorServidorAtual);
        } else {
          processarEncerramento(
            respAtiva.partida,
            respAtiva.rodada,
            respAtiva.servidorAgoraIso,
          );
        }
      }
    } catch {
      // Silencioso no carregamento inicial
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token, atualizarSaldoLocal, processarEncerramento]);

  useEffect(() => {
    void carregarEstadoLogado();
  }, [carregarEstadoLogado]);

  // Verificação SHA-256 automática ao concluir o voo
  useEffect(() => {
    let ativo = true;
    if (
      !partidaAtual ||
      partidaAtual.status === 'EM_VOO' ||
      partidaAtual.pontoCrash === null ||
      !partidaAtual.sementeVerificacao
    ) {
      setHashVerificado(false);
      return;
    }

    void verificarSha256Crash(
      partidaAtual.pontoCrash,
      partidaAtual.sementeVerificacao,
      partidaAtual.hashRodada,
    )
      .then((ok) => {
        if (ativo) setHashVerificado(ok);
      })
      .catch(() => {
        if (ativo) setHashVerificado(false);
      });

    return () => {
      ativo = false;
    };
  }, [partidaAtual]);

  // Animação 60fps sincronizada com relógio do servidor + disparo de auto-cashout
  useEffect(() => {
    if (!emVoo || !partidaAtual) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const inicioMs = Date.parse(partidaAtual.iniciadoEm);

    const atualizarQuadro = () => {
      const agoraEstimado = Date.now() + diferencaRelogioRef.current;
      const decorridoSeg = Math.max(0, (agoraEstimado - inicioMs) / 1000);
      const mult = Math.min(
        10_000,
        Math.max(1, Math.floor(Math.exp(taxaCrescimento * decorridoSeg) * 100) / 100),
      );
      setMultiplicadorVisual(mult);

      if (
        token &&
        partidaAtual.autoCashout !== null &&
        mult >= partidaAtual.autoCashout &&
        autoCashoutDisparadoRef.current !== partidaAtual.id
      ) {
        autoCashoutDisparadoRef.current = partidaAtual.id;
        void obterPartidaAtivaCrash(token)
          .then((resp) => {
            atualizarSaldoLocal(resp.saldo);
            if (resp.partida && resp.partida.status !== 'EM_VOO') {
              processarEncerramento(
                resp.partida,
                resp.rodada,
                resp.servidorAgoraIso,
              );
            }
          })
          .catch(() => null);
      }

      rafRef.current = requestAnimationFrame(atualizarQuadro);
    };

    rafRef.current = requestAnimationFrame(atualizarQuadro);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [emVoo, partidaAtual, taxaCrescimento, token, atualizarSaldoLocal, processarEncerramento]);

  // Polling de segurança a cada 350ms para detectar crash ou auto-cashout liquidado no servidor
  useEffect(() => {
    if (!emVoo || !token) return;

    const timer = setInterval(() => {
      void obterPartidaAtivaCrash(token)
        .then((resp) => {
          diferencaRelogioRef.current =
            Date.parse(resp.servidorAgoraIso) - Date.now();
          atualizarSaldoLocal(resp.saldo);
          if (resp.partida && resp.partida.status !== 'EM_VOO') {
            processarEncerramento(
              resp.partida,
              resp.rodada,
              resp.servidorAgoraIso,
            );
          }
        })
        .catch(() => null);
    }, 350);

    return () => clearInterval(timer);
  }, [emVoo, token, atualizarSaldoLocal, processarEncerramento]);

  async function lidarComIniciar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) {
      setErro('Entre na sua conta para lançar o foguete.');
      return;
    }
    if (processando || emVoo) return;

    const textoAutoLimpo = autoCashoutTexto.trim().replace(',', '.');
    if (textoAutoLimpo && autoCashoutNumerico === null) {
      setErro('Informe um auto-cashout válido entre 1,01× e 10.000× ou deixe vazio.');
      return;
    }

    tocarCliqueBotao();
    setErro(null);
    setMostrarCelebracao(false);
    setUltimaRodada(null);
    autoCashoutDisparadoRef.current = null;
    setProcessando(true);

    try {
      const resp = await iniciarCrash(token, {
        valorApostado: Number(valorApostado),
        autoCashout: autoCashoutNumerico,
        chaveIdempotencia: `crash-web-${crypto.randomUUID()}`,
      });
      atualizarSaldoLocal(resp.saldo);
      diferencaRelogioRef.current =
        Date.parse(resp.servidorAgoraIso) - Date.now();

      if (resp.partida.status === 'EM_VOO') {
        tocarLancamentoFoguete();
        setMultiplicadorVisual(1);
        setPartidaAtual(resp.partida);
      } else {
        processarEncerramento(
          resp.partida,
          resp.rodada,
          resp.servidorAgoraIso,
        );
      }
    } catch (err) {
      const msg =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível iniciar o voo.';
      setErro(msg);
      notificar({
        tipo: 'erro',
        titulo: 'Erro ao lançar foguete',
        descricao: msg,
      });
    } finally {
      setProcessando(false);
    }
  }

  async function lidarComSacar() {
    if (!token || !partidaAtual || partidaAtual.status !== 'EM_VOO' || processando) {
      return;
    }

    tocarCliqueBotao();
    setErro(null);
    setProcessando(true);

    try {
      const resp = await sacarCrash(token, { partidaId: partidaAtual.id });
      atualizarSaldoLocal(resp.saldo);
      processarEncerramento(resp.partida, resp.rodada, resp.servidorAgoraIso);
    } catch (err) {
      const msg =
        err instanceof ErroApi ? err.message : 'Falha ao retirar aposta.';
      setErro(msg);
      notificar({
        tipo: 'erro',
        titulo: 'Não foi possível sacar',
        descricao: msg,
      });
    } finally {
      setProcessando(false);
    }
  }

  // Coordenadas da curva exponencial em SVG (viewBox 400x210)
  const geometriaCurva = useMemo(() => {
    const mult = Math.max(1, multiplicadorVisual);
    const tTotal = Math.max(2.2, Math.log(mult) / taxaCrescimento);
    const multTeto = Math.max(2, mult * 1.12);
    const pontos: string[] = [];
    const passos = 36;
    const xMin = 24;
    const xMax = 366;
    const yBase = 186;
    const yTopo = 26;

    let ultimoX = xMin;
    let ultimoY = yBase;
    const tAtual = Math.log(mult) / taxaCrescimento;

    for (let i = 0; i <= passos; i += 1) {
      const frac = i / passos;
      const t = tAtual * frac;
      const m = Math.exp(taxaCrescimento * t);
      const x = xMin + (t / tTotal) * (xMax - xMin);
      const progressoY = (m - 1) / (multTeto - 1);
      const y = yBase - Math.min(1, Math.max(0, progressoY)) * (yBase - yTopo);
      pontos.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      ultimoX = x;
      ultimoY = y;
    }

    const areaPath = `${pontos.join(' ')} L ${ultimoX.toFixed(1)} ${yBase} L ${xMin} ${yBase} Z`;
    return {
      linePath: pontos.join(' '),
      areaPath,
      fogueteX: ultimoX,
      fogueteY: ultimoY,
    };
  }, [multiplicadorVisual, taxaCrescimento]);

  const retornoEstimadoEmVoo =
    (partidaAtual?.valorApostado ?? 0) * multiplicadorVisual;

  return (
    <div className="space-y-3 sm:space-y-8">
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={(partidaAtual?.multiplicadorSaque ?? 0) >= 4}
      />

      {/* Cabeçalho */}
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
                {regras?.nomeExibicao || 'Crash Foguete'}
              </h1>
              <p className="text-[11px] text-[#9e9386]">
                RTP {formatarPercentual(rtpAtivo, 2)} • Saia antes da explosão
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
              src="/imagens/jogo-crash.jpg"
              alt="Crash Foguete"
              width={60}
              height={60}
              className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-amber-400/50"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-[family-name:var(--font-display)] text-xl font-extrabold text-[#f6f1e9] sm:text-2xl">
                  {regras?.nomeExibicao || 'Crash Foguete'}
                </h1>
                <Badge variante="ouro">MULTIPLICADOR • SHA-256</Badge>
              </div>
              {carregandoRegras ? (
                <Esqueleto className="mt-1.5 h-4 w-64" />
              ) : (
                <p className="text-xs text-[#9e9386]">
                  Saia antes da explosão • RTP {formatarPercentual(rtpAtivo, 2)} • Margem{' '}
                  {formatarPercentual(regras?.margemCasaPercentual ?? 10, 2)}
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
            Regras e Probabilidades
          </Botao>
        </div>
      </div>

      {/* Área Principal: Palco primeiro no mobile, Controles à esquerda no desktop */}
      <div className="grid gap-3 sm:gap-6 lg:grid-cols-12">
        {/* Controles */}
        <Cartao
          variante="padrao"
          preenchimento="nenhum"
          className="order-2 flex flex-col justify-between rounded-3xl border-amber-500/25 p-3.5 sm:p-6 lg:order-1 lg:col-span-5"
        >
          <form onSubmit={lidarComIniciar} className="flex flex-col gap-3 sm:gap-5">
            {/* Botão Principal (colado ao gráfico no mobile) */}
            <div className="order-1 space-y-2.5 lg:order-3">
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
              ) : emVoo && partidaAtual ? (
                <Botao
                  type="button"
                  variante="positivo"
                  tamanho="lg"
                  larguraTotal
                  carregando={processando}
                  disabled={multiplicadorVisual < 1.01}
                  onClick={() => void lidarComSacar()}
                >
                  <Coins className="h-4 w-4" aria-hidden="true" />
                  {multiplicadorVisual < 1.01
                    ? 'Decolando... (mín. 1,01×)'
                    : `Retirar Agora • ${formatarBrl(retornoEstimadoEmVoo)} (${multiplicadorVisual.toFixed(2)}×)`}
                </Botao>
              ) : (
                <Botao
                  type="submit"
                  variante="jogo"
                  tamanho="lg"
                  larguraTotal
                  carregando={processando}
                >
                  <Rocket className="h-4 w-4" aria-hidden="true" />
                  {processando
                    ? 'Preparando lançamento...'
                    : `Lançar Foguete (${formatarBrl(Number(valorApostado) || 0)})`}
                </Botao>
              )}
            </div>

            <div className="order-2 lg:order-1">
              <ControlesAposta
                idInput="valorCrash"
                rotulo="Valor da Aposta"
                valor={valorApostado}
                aoMudarValor={setValorApostado}
                minimo={apostaMinima}
                maximo={apostaMaxima}
                saldoDisponivel={usuario?.saldoDisponivel ?? null}
                atalhosBase={ATALHOS_VALOR}
                desabilitado={emVoo || processando}
              />
            </div>

            {/* Auto-Cashout */}
            <div className="order-3 space-y-2 lg:order-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="inputAutoCashout"
                  className="text-xs font-semibold uppercase tracking-wider text-[#c9beb0]"
                >
                  Auto-Cashout (Opcional)
                </label>
                <span className="tabular-nums font-mono text-xs text-amber-300">
                  {autoCashoutNumerico
                    ? `Alvo: ${autoCashoutNumerico.toFixed(2)}×`
                    : 'Manual'}
                </span>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {ATALHOS_AUTO_CASHOUT.map((atalho) => {
                  const ativo =
                    atalho.valor === ''
                      ? autoCashoutTexto.trim() === ''
                      : Number(autoCashoutTexto.replace(',', '.')) ===
                        Number(atalho.valor);
                  return (
                    <button
                      key={atalho.rotulo}
                      type="button"
                      disabled={emVoo || processando}
                      onClick={() => {
                        tocarCliqueBotao();
                        setAutoCashoutTexto(atalho.valor);
                      }}
                      className={cn(
                        'tabular-nums rounded-xl border py-1.5 font-mono text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 disabled:cursor-not-allowed disabled:opacity-50 sm:py-2',
                        ativo
                          ? 'border-amber-300 bg-amber-400 text-stone-950'
                          : 'border-[#2c2520] bg-[#0d0b09] text-[#d4cabd] hover:border-amber-400/45 hover:text-white',
                      )}
                    >
                      {atalho.rotulo}
                    </button>
                  );
                })}
              </div>

              <input
                id="inputAutoCashout"
                type="text"
                inputMode="decimal"
                placeholder="Ex.: 2.50 (ou deixe vazio para saque manual)"
                disabled={emVoo || processando}
                value={autoCashoutTexto}
                onChange={(e) => setAutoCashoutTexto(e.target.value)}
                className="tabular-nums w-full rounded-xl border border-[#2c2520] bg-[#0d0b09] px-3.5 py-2 font-mono text-xs text-white placeholder:text-[#6f665d] focus:border-amber-400 focus:outline-none disabled:opacity-60 sm:py-2.5"
              />
            </div>
          </form>

          {/* Compromisso SHA-256 pré-voo */}
          <div className="mt-3.5 rounded-2xl border border-[#26201b] bg-[#0d0b09]/90 p-3 text-[11px] text-[#9e9386] sm:mt-5 sm:p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#d4cabd]">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-emerald-400"
                  aria-hidden="true"
                />
                Compromisso SHA-256 pré-voo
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
                <p className="break-all">Hash: {partidaAtual.hashRodada}</p>
                {partidaAtual.sementeVerificacao &&
                  partidaAtual.pontoCrash !== null && (
                    <>
                      <p className="break-all text-emerald-300/90">
                        Semente: {partidaAtual.sementeVerificacao}
                      </p>
                      <p className="text-amber-300/90">
                        Ponto de crash: {partidaAtual.pontoCrash.toFixed(2)}×
                      </p>
                    </>
                  )}
              </div>
            ) : (
              <p className="mt-1 leading-relaxed">
                O ponto exato de explosão é sorteado antes da decolagem e
                selado via SHA-256.
              </p>
            )}
          </div>
        </Cartao>

        {/* Palco do Voo (primeiro no mobile) */}
        <Cartao
          variante="padrao"
          preenchimento="nenhum"
          className="order-1 flex flex-col justify-between rounded-3xl border-amber-500/25 p-3 sm:p-6 lg:order-2 lg:col-span-7"
        >
          <div className="space-y-2.5 sm:space-y-4">
            {/* Faixa de multiplicadores recentes */}
            <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5 sm:pb-1">
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-[#9e9386]">
                Últimos Voos
              </span>
              <div className="flex items-center gap-1.5">
                {historico.length === 0 ? (
                  <Badge variante="neutro">Sem voos recentes</Badge>
                ) : (
                  historico.slice(0, 7).map((item) => {
                    const crashVal = item.resultadoSorteio.pontoCrash;
                    return (
                      <Badge
                        key={item.id}
                        variante={
                          crashVal >= 2
                            ? 'positivo'
                            : crashVal >= 1.5
                              ? 'ouro'
                              : 'perigo'
                        }
                        className="tabular-nums font-mono"
                      >
                        {crashVal.toFixed(2)}×
                      </Badge>
                    );
                  })
                )}
              </div>
            </div>

            {/* Gráfico Exponencial + Multiplicador Central */}
            <div className="relative overflow-hidden rounded-2xl border border-[#2c2520] bg-gradient-to-b from-[#12100d] via-[#0c0a08] to-[#080706] p-3 sm:p-5">
              <div className="relative aspect-[16/9] max-h-[195px] w-full sm:max-h-none">
                <svg
                  viewBox="0 0 400 210"
                  className="h-full w-full"
                  aria-label="Gráfico multiplicador Crash Foguete"
                >
                  <defs>
                    <linearGradient
                      id="crashAreaGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={
                          partidaAtual?.status === 'CRASH'
                            ? '#f43f5e'
                            : '#f59e0b'
                        }
                        stopOpacity="0.32"
                      />
                      <stop
                        offset="100%"
                        stopColor="#080706"
                        stopOpacity="0.02"
                      />
                    </linearGradient>
                  </defs>

                  {/* Grade de fundo */}
                  {[60, 102, 144, 186].map((y) => (
                    <line
                      key={y}
                      x1="24"
                      y1={y}
                      x2="376"
                      y2={y}
                      stroke="#251f1a"
                      strokeDasharray="3 4"
                      strokeWidth="1"
                    />
                  ))}
                  <line
                    x1="24"
                    y1="22"
                    x2="24"
                    y2="186"
                    stroke="#322a24"
                    strokeWidth="1.2"
                  />

                  {/* Curva */}
                  <path d={geometriaCurva.areaPath} fill="url(#crashAreaGrad)" />
                  <path
                    d={geometriaCurva.linePath}
                    fill="none"
                    stroke={
                      partidaAtual?.status === 'CRASH'
                        ? '#f43f5e'
                        : partidaAtual?.status === 'CASHOUT'
                          ? '#34d399'
                          : '#fbbf24'
                    }
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />

                  {/* Ponto do foguete */}
                  <circle
                    cx={geometriaCurva.fogueteX}
                    cy={geometriaCurva.fogueteY}
                    r="6"
                    fill={
                      partidaAtual?.status === 'CRASH' ? '#fb7185' : '#fef08a'
                    }
                  />
                </svg>

                {/* Placar central */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#9e9386]">
                    {emVoo
                      ? 'SUBINDO EM TEMPO REAL'
                      : partidaAtual?.status === 'CASHOUT'
                        ? 'SAQUE CONFIRMADO'
                        : partidaAtual?.status === 'CRASH'
                          ? 'EXPLODIU EM'
                          : 'PRONTO PARA DECOLAR'}
                  </span>

                  <span
                    className={cn(
                      'tabular-nums mt-1 font-mono text-4xl font-black tracking-tight sm:text-6xl',
                      partidaAtual?.status === 'CRASH'
                        ? 'text-rose-400'
                        : partidaAtual?.status === 'CASHOUT'
                          ? 'text-emerald-400'
                          : emVoo
                            ? 'text-amber-300'
                            : 'text-[#f6f1e9]',
                    )}
                  >
                    {multiplicadorVisual.toFixed(2)}×
                  </span>

                  {emVoo && partidaAtual?.autoCashout && (
                    <Badge variante="ouro" className="mt-2">
                      <Flame className="h-3 w-3 text-orange-400" aria-hidden="true" />
                      Auto-saque em {partidaAtual.autoCashout.toFixed(2)}×
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Resultado Pós-Voo */}
          <div aria-live="polite" className="mt-3 sm:mt-5">
            <AnimatePresence mode="wait">
              {partidaAtual && !emVoo && (
                <motion.div
                  key={partidaAtual.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className={cn(
                    'rounded-2xl border p-3 text-center sm:p-4',
                    partidaAtual.status === 'CRASH'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                      : 'border-emerald-400/50 bg-emerald-500/12 text-emerald-200',
                  )}
                >
                  <p className="font-[family-name:var(--font-display)] text-base font-extrabold sm:text-lg">
                    {partidaAtual.status === 'CRASH' ? (
                      `Foguete explodiu em ${(partidaAtual.pontoCrash ?? 1).toFixed(2)}×!`
                    ) : (
                      <>
                        Cashout em{' '}
                        {(partidaAtual.multiplicadorSaque ?? 1).toFixed(2)}×!{' '}
                        <ValorAnimado valor={partidaAtual.valorPremio} />
                      </>
                    )}
                  </p>
                  <p className="tabular-nums mt-1 font-mono text-[11px] text-[#c9beb0] sm:text-xs">
                    Ponto de crash: {(partidaAtual.pontoCrash ?? 1).toFixed(2)}× •
                    Lucro líquido:{' '}
                    {ultimaRodada
                      ? `${ultimaRodada.lucroLiquido > 0 ? '+' : ''}${formatarBrl(ultimaRodada.lucroLiquido)}`
                      : formatarBrl(
                          partidaAtual.valorPremio - partidaAtual.valorApostado,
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
            <TituloCartao>Seus Últimos Voos no Crash Foguete</TituloCartao>
            <DescricaoCartao>
              Registro auditado das suas 10 partidas encerradas mais recentes.
            </DescricaoCartao>
          </div>
          {historico.length > 0 && (
            <Badge variante="neutro" className="font-mono">
              {historico.length} voo(s)
            </Badge>
          )}
        </CabecalhoCartao>

        {carregandoHistorico ? (
          <EsqueletoTabela linhas={4} colunas={6} />
        ) : !usuario ? (
          <EstadoVazio
            icone={<History className="h-5 w-5" aria-hidden="true" />}
            titulo="Entre para acompanhar seus voos"
            descricao="Veja o ponto de crash, saque efetuado e prêmios no Crash Foguete."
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
            icone={<Rocket className="h-5 w-5" aria-hidden="true" />}
            titulo="Nenhum voo registrado"
            descricao="Defina o valor da aposta acima e clique em Lançar Foguete."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26201b] text-[#9e9386]">
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Desfecho</th>
                  <th className="py-2 pr-3 font-medium">Ponto Crash</th>
                  <th className="py-2 pr-3 font-medium">Seu Saque</th>
                  <th className="py-2 pr-3 font-medium">Aposta</th>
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
                        {r.resultadoSorteio.ganhou ? 'Cashout' : 'Crash'}
                      </Badge>
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 font-mono text-amber-300">
                      {r.resultadoSorteio.pontoCrash.toFixed(2)}×
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 font-mono text-[#f6f1e9]">
                      {r.resultadoSorteio.multiplicadorSaque !== null
                        ? `${r.resultadoSorteio.multiplicadorSaque.toFixed(2)}×`
                        : '—'}
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 pr-3 font-mono text-[#d4cabd]">
                      {formatarBrl(r.valorApostado)}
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

      {/* Modal de Regras e Probabilidades */}
      <Modal
        aberto={modalRegrasAberto}
        aoFechar={() => setModalRegrasAberto(false)}
        titulo="Regras e Probabilidades — Crash Foguete"
        larguraMaxClass="max-w-2xl"
      >
        <div className="space-y-5 text-xs text-[#d4cabd]">
          <p className="leading-relaxed">
            O multiplicador começa em <strong>1,00×</strong> e cresce
            exponencialmente ao longo do tempo. Retire manualmente a partir de{' '}
            <strong>1,01×</strong> ou configure um <strong>Auto-Cashout</strong>{' '}
            para sacar automaticamente antes do ponto de explosão. O RTP teórico
            configurado é <strong>{formatarPercentual(rtpAtivo, 2)}</strong>.
          </p>

          <div className="rounded-xl border border-[#2a231e] bg-[#0d0b09] p-3.5">
            <h3 className="font-semibold text-amber-300">
              Compromisso SHA-256 pré-voo
            </h3>
            <p className="mt-1 leading-relaxed text-[#9e9386]">
              Antes da decolagem, o servidor sorteia o ponto de crash e publica{' '}
              <code className="text-[#f6f1e9]">
                SHA-256(&quot;pontoCrash:sementeVerificacao&quot;)
              </code>
              . Ao término do voo, a semente é revelada para auditoria.
            </p>
          </div>

          {regras && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#26201b] text-[#9e9386]">
                    <th className="py-2 pr-3 font-medium">Alvo de Saque</th>
                    <th className="py-2 text-right font-medium">
                      Probabilidade de Atingir
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#221c17]">
                  {regras.tabelaProbabilidades.map((linha) => (
                    <tr key={linha.alvo}>
                      <td className="tabular-nums py-2 pr-3 font-mono font-semibold text-amber-300">
                        {formatarMultiplicador(linha.alvo)}
                      </td>
                      <td className="tabular-nums py-2 text-right font-mono text-emerald-400">
                        {formatarPercentual(linha.probabilidadePercentual, 2)}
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
