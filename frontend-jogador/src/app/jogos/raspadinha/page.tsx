'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Banana,
  Clover,
  Coins,
  Crown,
  Flame,
  Gem,
  History,
  Sparkles,
  Ticket,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAudioJogo } from '@/audio/useAudioJogo';
import { CelebracaoPremio } from '@/componentes/CelebracaoPremio';
import { ModalPalcoJogo } from '@/componentes/ModalPalcoJogo';
import {
  Alerta,
  Botao,
  CabecalhoCartao,
  Cartao,
  classesBotao,
  Esqueleto,
  EsqueletoTabela,
  EstadoVazio,
  TituloCartao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  apostarRaspadinha,
  ErroApi,
  listarHistoricoRaspadinha,
  obterRegrasRaspadinha,
  RegrasRaspadinha,
  ResumoSaldo,
  RiscoRaspadinha,
  RodadaRaspadinhaRegistro,
  SimboloRaspadinha,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarDataHora,
  formatarMultiplicador,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  tocarBonusSlot,
  tocarCliqueBotao,
  tocarDerrotaSuave,
  tocarFicha,
  tocarMoedas,
  tocarParRaspadinha,
  tocarRasparCasa,
  tocarSelecao,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [1, 5, 10, 25, 50];
const INDICES_CASAS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

const METADADOS_RISCO: Record<
  RiscoRaspadinha,
  { rotulo: string; nomeCartela: string; destaque: string }
> = {
  BAIXO: {
    rotulo: 'Clássica',
    nomeCartela: 'Cartela Clássica',
    destaque: 'Até 25×',
  },
  MEDIO: {
    rotulo: 'Ouro',
    nomeCartela: 'Cartela Ouro',
    destaque: 'Até 75×',
  },
  ALTO: {
    rotulo: 'Diamante',
    nomeCartela: 'Cartela Diamante',
    destaque: 'Até 250×',
  },
};

const ESTILOS_SIMBOLO: Record<
  SimboloRaspadinha,
  {
    rotulo: string;
    corIcone: string;
    corFundo: string;
    Icone: React.ComponentType<{ className?: string }>;
  }
> = {
  MICO_OURO: {
    rotulo: 'Mico Ouro',
    corIcone: 'text-[#FFB800]',
    corFundo: 'border-[#FFB800]/55 bg-[#FFB800]/15',
    Icone: Trophy,
  },
  COROA: {
    rotulo: 'Coroa',
    corIcone: 'text-amber-300',
    corFundo: 'border-amber-400/45 bg-amber-500/15',
    Icone: Crown,
  },
  DIAMANTE: {
    rotulo: 'Diamante',
    corIcone: 'text-[#01DA7F]',
    corFundo: 'border-[#01DA7F]/50 bg-[#01DA7F]/15',
    Icone: Gem,
  },
  RUBI: {
    rotulo: 'Rubi',
    corIcone: 'text-rose-400',
    corFundo: 'border-rose-400/45 bg-rose-500/15',
    Icone: Flame,
  },
  TREVO: {
    rotulo: 'Trevo',
    corIcone: 'text-emerald-300',
    corFundo: 'border-emerald-400/45 bg-emerald-500/15',
    Icone: Clover,
  },
  MOEDA: {
    rotulo: 'Moeda',
    corIcone: 'text-sky-300',
    corFundo: 'border-sky-400/45 bg-sky-500/15',
    Icone: Coins,
  },
  BANANA: {
    rotulo: 'Banana',
    corIcone: 'text-yellow-300',
    corFundo: 'border-yellow-400/40 bg-yellow-500/15',
    Icone: Banana,
  },
};

export default function PaginaRaspadinhaMico() {
  useAudioJogo('raspadinha');
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasRaspadinha | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaRaspadinhaRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [risco, setRisco] = useState<RiscoRaspadinha>('MEDIO');
  const [autoRaspar, setAutoRaspar] = useState(false);
  const [valorApostado, setValorApostado] = useState('10');

  const [comprando, setComprando] = useState(false);
  const [bilheteAtual, setBilheteAtual] =
    useState<RodadaRaspadinhaRegistro | null>(null);
  const [casasRaspadas, setCasasRaspadas] = useState<boolean[]>(() =>
    Array.from({ length: 9 }, () => false),
  );
  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const arrastandoRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const saldoPendenteRef = useRef<ResumoSaldo | null>(null);
  const concluidoBilheteRef = useRef<string | null>(null);

  const limparTemporizadores = useCallback(() => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  }, []);

  const sincronizarSaldoPendente = useCallback(() => {
    if (saldoPendenteRef.current) {
      atualizarSaldoLocal(saldoPendenteRef.current);
      saldoPendenteRef.current = null;
    }
  }, [atualizarSaldoLocal]);

  useEffect(() => {
    function pararArraste() {
      arrastandoRef.current = false;
    }
    window.addEventListener('pointerup', pararArraste);
    window.addEventListener('pointercancel', pararArraste);
    return () => {
      window.removeEventListener('pointerup', pararArraste);
      window.removeEventListener('pointercancel', pararArraste);
    };
  }, []);

  useEffect(() => {
    return () => {
      limparTemporizadores();
      sincronizarSaldoPendente();
    };
  }, [limparTemporizadores, sincronizarSaldoPendente]);

  const carregarHistorico = useCallback(async () => {
    if (!token) {
      setHistorico([]);
      return;
    }
    setCarregandoHistorico(true);
    try {
      const resp = await listarHistoricoRaspadinha(token, 1, 10);
      setHistorico(resp.itens);
    } catch {
      // Silencioso no histórico auxiliar
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    let ativo = true;
    void obterRegrasRaspadinha()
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
      .catch(() => {
        if (ativo) {
          setErro('Não foi possível carregar as regras da Raspadinha.');
        }
      })
      .finally(() => {
        if (ativo) setCarregandoRegras(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    void carregarHistorico();
  }, [carregarHistorico]);

  const totalRaspadas = useMemo(
    () => casasRaspadas.filter(Boolean).length,
    [casasRaspadas],
  );
  const bilheteConcluido = bilheteAtual !== null && totalRaspadas === 9;
  const temBilheteEmAberto = bilheteAtual !== null && totalRaspadas < 9;

  const conjuntoVencedoras = useMemo(() => {
    if (!bilheteAtual || !bilheteConcluido) return new Set<number>();
    return new Set(bilheteAtual.posicoesVencedoras);
  }, [bilheteAtual, bilheteConcluido]);

  const finalizarBilheteVisual = useCallback(
    (rodada: RodadaRaspadinhaRegistro) => {
      if (concluidoBilheteRef.current === rodada.id) return;
      concluidoBilheteRef.current = rodada.id;

      sincronizarSaldoPendente();

      if (rodada.ganhou) {
        const ehEpico = rodada.multiplicadorAplicado >= 25;
        if (ehEpico) {
          tocarBonusSlot();
          tocarVitoria(true);
          setMostrarCelebracao(true);
          const tCel = setTimeout(() => setMostrarCelebracao(false), 2600);
          timersRef.current.push(tCel);
        } else {
          tocarMoedas();
          tocarVitoria(rodada.multiplicadorAplicado >= 4);
        }
      } else {
        tocarDerrotaSuave();
      }

      void carregarHistorico();
    },
    [carregarHistorico, sincronizarSaldoPendente],
  );

  function rasparCasa(indice: number) {
    if (!bilheteAtual || casasRaspadas[indice]) return;

    const proximo = [...casasRaspadas];
    proximo[indice] = true;
    setCasasRaspadas(proximo);

    const simbolo = bilheteAtual.grade[indice];
    const qtdSimbolo = proximo.reduce(
      (acc, raspada, idx) =>
        raspada && bilheteAtual.grade[idx] === simbolo ? acc + 1 : acc,
      0,
    );

    const totalAgora = proximo.filter(Boolean).length;
    if (qtdSimbolo === 2 && totalAgora < 9) {
      tocarParRaspadinha();
    } else {
      tocarRasparCasa(totalAgora - 1);
    }

    if (totalAgora === 9) {
      finalizarBilheteVisual(bilheteAtual);
    }
  }

  const dispararRasparTudo = useCallback(
    (rodada: RodadaRaspadinhaRegistro, raspadasAtuais: boolean[]) => {
      limparTemporizadores();
      const faltantes: number[] = [];
      for (let i = 0; i < 9; i += 1) {
        if (!raspadasAtuais[i]) faltantes.push(i);
      }

      if (faltantes.length === 0) {
        finalizarBilheteVisual(rodada);
        return;
      }

      const passoMs = 42;
      const acumulado = [...raspadasAtuais];

      faltantes.forEach((casaIdx, ordem) => {
        const timer = setTimeout(() => {
          acumulado[casaIdx] = true;
          const copia = [...acumulado];
          setCasasRaspadas(copia);
          tocarRasparCasa(ordem);

          if (ordem === faltantes.length - 1) {
            finalizarBilheteVisual(rodada);
          }
        }, ordem * passoMs);
        timersRef.current.push(timer);
      });
    },
    [finalizarBilheteVisual, limparTemporizadores],
  );

  function ajustarValor(multiplicador: number) {
    if (!regras || comprando) return;
    tocarCliqueBotao();
    const atual = Number(valorApostado) || regras.limitesAposta.minima;
    const novo = Math.min(
      regras.limitesAposta.maxima,
      Math.max(
        regras.limitesAposta.minima,
        Math.round(atual * multiplicador * 100) / 100,
      ),
    );
    setValorApostado(String(novo));
  }

  async function lidarComComprar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token || !regras || comprando) return;

    if (temBilheteEmAberto && bilheteAtual) {
      dispararRasparTudo(bilheteAtual, casasRaspadas);
      return;
    }

    const valorNum = Number(valorApostado);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErro('Informe um valor válido para comprar a cartela.');
      return;
    }

    limparTemporizadores();
    sincronizarSaldoPendente();
    setErro(null);
    setComprando(true);
    setMostrarCelebracao(false);
    concluidoBilheteRef.current = null;
    tocarFicha();

    try {
      const resposta = await apostarRaspadinha(token, {
        risco,
        valorApostado: valorNum,
        chaveIdempotencia: `web-raspadinha-${crypto.randomUUID()}`,
      });

      const { rodada, saldo } = resposta;
      saldoPendenteRef.current = saldo;
      setBilheteAtual(rodada);

      const novasRaspadas = Array.from({ length: 9 }, () => false);
      setCasasRaspadas(novasRaspadas);
      setComprando(false);

      if (autoRaspar) {
        dispararRasparTudo(rodada, novasRaspadas);
      }
    } catch (err) {
      setComprando(false);
      const mensagem =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível comprar a cartela da Raspadinha.';
      setErro(mensagem);
      notificar({
        tipo: 'erro',
        titulo: 'Falha ao comprar cartela',
        descricao: mensagem,
      });
    }
  }

  const tabelaAtual = regras?.tabelas[risco] ?? null;

  const conteudoAuxiliar = (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-[#34414D] bg-[#0B141A] p-3">
          <p className="text-[10px] font-semibold uppercase text-[#A0B3B0]">
            RTP Teórico
          </p>
          <p className="mt-1 font-mono text-base font-extrabold text-[#01DA7F]">
            {regras ? `${regras.rtpTeoricoAlvoPercentual.toFixed(2)}%` : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-[#34414D] bg-[#0B141A] p-3">
          <p className="text-[10px] font-semibold uppercase text-[#A0B3B0]">
            Aposta Mín / Máx
          </p>
          <p className="mt-1 font-mono text-xs font-bold text-white">
            {regras
              ? `${formatarBrl(regras.limitesAposta.minima)} – ${formatarBrl(regras.limitesAposta.maxima)}`
              : '—'}
          </p>
        </div>
        <div className="col-span-2 rounded-xl border border-[#34414D] bg-[#0B141A] p-3 sm:col-span-1">
          <p className="text-[10px] font-semibold uppercase text-[#A0B3B0]">
            Chance de Vitória
          </p>
          <p className="mt-1 font-mono text-xs font-bold text-[#FFB800]">
            {tabelaAtual ? `${tabelaAtual.chanceVitoriaPercentual}%` : '—'}
          </p>
        </div>
      </div>

      {tabelaAtual && (
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Tabela de Prêmios ({METADADOS_RISCO[risco].nomeCartela})
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {tabelaAtual.faixas.map((faixa) => {
              const estilo = ESTILOS_SIMBOLO[faixa.simbolo];
              const Icone = estilo.Icone;
              return (
                <div
                  key={faixa.simbolo}
                  className="flex items-center justify-between rounded-lg border border-[#34414D] bg-[#0B141A] px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <Icone className={cn('h-3.5 w-3.5', estilo.corIcone)} />
                    3× {estilo.rotulo}
                  </span>
                  <span className="font-mono font-extrabold text-[#01DA7F]">
                    {formatarMultiplicador(faixa.multiplicador)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-white">
            <History className="h-3.5 w-3.5 text-[#01DA7F]" />
            Histórico da Conta
          </h3>
          <Link
            href="/carteira"
            className="text-[11px] font-semibold text-[#01DA7F] hover:underline"
          >
            Ver carteira
          </Link>
        </div>

        {!token ? (
          <p className="text-xs text-[#A0B3B0]">
            Entre na sua conta para acompanhar suas últimas cartelas raspadas.
          </p>
        ) : carregandoHistorico ? (
          <EsqueletoTabela linhas={4} />
        ) : historico.length === 0 ? (
          <EstadoVazio
            icone={<Ticket className="h-6 w-6 text-[#01DA7F]" />}
            titulo="Nenhuma cartela ainda"
            descricao="Escolha a modalidade da cartela e clique em Comprar & Raspar."
          />
        ) : (
          <div className="space-y-2">
            {historico.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-[#34414D] bg-[#0B141A] px-3 py-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-white">
                    {METADADOS_RISCO[item.risco].rotulo} •{' '}
                    {item.simboloVencedor
                      ? ESTILOS_SIMBOLO[item.simboloVencedor].rotulo
                      : 'Sem trinca'}
                  </p>
                  <p className="text-[11px] text-[#879D9A]">
                    {formatarDataHora(item.criadoEm)}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p
                    className={cn(
                      'font-extrabold',
                      item.ganhou ? 'text-[#01DA7F]' : 'text-[#A0B3B0]',
                    )}
                  >
                    {formatarMultiplicador(item.multiplicadorAplicado)}
                  </p>
                  <p className="text-[11px] text-[#C8D8D0]">
                    {formatarBrl(item.valorPremio)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <ModalPalcoJogo
      titulo="Raspadinha do Mico"
      subtitulo="Ache 3 símbolos iguais para ganhar"
      imagem="/imagens/jogo-raspadinha.jpg"
      selo={regras ? `${regras.rtpTeoricoAlvoPercentual}% RTP` : '90% RTP'}
      tituloAuxiliar="Prêmios & Histórico"
      descricaoAuxiliar="Multiplicadores por símbolo e últimas cartelas raspadas."
      conteudoAuxiliar={conteudoAuxiliar}
    >
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={(bilheteAtual?.multiplicadorAplicado ?? 0) >= 25}
      />

      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3 sm:gap-4">
        {erro && <Alerta variante="erro">{erro}</Alerta>}

        {carregandoRegras ? (
          <div className="space-y-3">
            <Esqueleto className="h-64 w-full rounded-2xl" />
            <Esqueleto className="h-32 w-full rounded-2xl" />
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-12 lg:items-start">
            {/* Cartela Interativa 3x3 */}
            <Cartao className="border-[#34414D] bg-[#0B141A]/95 p-3 sm:p-4 lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg border border-[#34414D] bg-[#141F27] px-2.5 py-1 text-xs font-bold text-white">
                    {METADADOS_RISCO[risco].nomeCartela}
                  </span>
                  {bilheteAtual && (
                    <span className="rounded-lg border border-[#FFB800]/45 bg-[#FFB800]/15 px-2.5 py-1 font-mono text-xs font-extrabold text-[#FFB800]">
                      {totalRaspadas}/9 raspadas
                    </span>
                  )}
                </div>

                {temBilheteEmAberto && bilheteAtual && (
                  <button
                    type="button"
                    onClick={() => dispararRasparTudo(bilheteAtual, casasRaspadas)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#01DA7F]/60 bg-[#01DA7F]/15 px-3 py-1 text-xs font-extrabold text-[#01DA7F] transition hover:bg-[#01DA7F]/25 active:scale-95"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Raspar Tudo
                  </button>
                )}
              </div>

              {/* Grid 3x3 das 9 casinhas */}
              <div
                className={cn(
                  'grid grid-cols-3 gap-2 sm:gap-2.5',
                  temBilheteEmAberto && 'touch-none',
                )}
                role="group"
                aria-label="Cartela 3x3 da Raspadinha do Mico"
              >
                {INDICES_CASAS.map((idx) => {
                  const simbolo = bilheteAtual?.grade[idx] ?? null;
                  const raspada = bilheteAtual !== null && casasRaspadas[idx];
                  const vencedora = conjuntoVencedoras.has(idx);
                  const estilo = simbolo ? ESTILOS_SIMBOLO[simbolo] : null;
                  const Icone = estilo?.Icone;

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!bilheteAtual || raspada}
                      onPointerDown={() => {
                        if (!bilheteAtual || raspada) return;
                        arrastandoRef.current = true;
                        rasparCasa(idx);
                      }}
                      onPointerEnter={() => {
                        if (!arrastandoRef.current || !bilheteAtual || raspada) {
                          return;
                        }
                        rasparCasa(idx);
                      }}
                      className={cn(
                        'relative flex aspect-[5/4] flex-col items-center justify-center gap-1 rounded-xl border transition-all duration-150 select-none active:scale-95 sm:aspect-[4/3]',
                        !bilheteAtual
                          ? 'border-[#2B3944] bg-gradient-to-br from-[#16222B] to-[#0E161C] text-[#7D9490]'
                          : raspada && estilo && Icone
                            ? vencedora
                              ? 'scale-[1.03] border-[#FFB800] bg-gradient-to-br from-[#01DA7F]/30 to-[#FFB800]/20 text-white shadow-[0_0_22px_rgba(255,184,0,0.35)] ring-2 ring-[#FFB800]'
                              : cn('border-[#34414D] text-white', estilo.corFundo)
                            : 'cursor-pointer border-[#FFB800]/55 bg-gradient-to-br from-[#C89216]/35 via-[#6C4F14]/35 to-[#262015] text-[#FFE08A] shadow-inner hover:border-[#FFB800] hover:brightness-110',
                      )}
                    >
                      {!bilheteAtual ? (
                        <>
                          <Ticket className="h-5 w-5 opacity-45" />
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                            Cartela
                          </span>
                        </>
                      ) : raspada && estilo && Icone ? (
                        <>
                          <Icone
                            className={cn('h-7 w-7 sm:h-8 sm:w-8', estilo.corIcone)}
                          />
                          <span className="text-[11px] font-extrabold tracking-tight text-white">
                            {estilo.rotulo}
                          </span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-5 w-5 animate-pulse text-[#FFB800]" />
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFE08A]">
                            Raspar
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Faixa rápida de prêmios da cartela */}
              {tabelaAtual && (
                <div className="mt-3 flex gap-1.5 overflow-x-auto border-t border-[#26333D] pt-3 pb-1">
                  {tabelaAtual.faixas.map((faixa) => {
                    const estilo = ESTILOS_SIMBOLO[faixa.simbolo];
                    const Icone = estilo.Icone;
                    const bateu =
                      bilheteConcluido &&
                      bilheteAtual?.simboloVencedor === faixa.simbolo;
                    return (
                      <div
                        key={faixa.simbolo}
                        className={cn(
                          'flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px]',
                          bateu
                            ? 'border-[#FFB800] bg-[#FFB800]/20 text-white shadow-[0_0_12px_rgba(255,184,0,0.25)]'
                            : 'border-[#2D3B46] bg-[#131F28] text-[#C8D8D0]',
                        )}
                      >
                        <Icone className={cn('h-3.5 w-3.5', estilo.corIcone)} />
                        <span className="font-mono font-extrabold text-[#01DA7F]">
                          {formatarMultiplicador(faixa.multiplicador)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {bilheteConcluido && bilheteAtual && (
                <div
                  className={cn(
                    'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs',
                    bilheteAtual.ganhou
                      ? 'border-[#01DA7F]/60 bg-[#01DA7F]/15 text-white'
                      : 'border-[#34414D] bg-[#141F27] text-[#B8CBC8]',
                  )}
                >
                  <div>
                    <span className="font-extrabold">
                      {bilheteAtual.ganhou && bilheteAtual.simboloVencedor
                        ? `Trinca de ${ESTILOS_SIMBOLO[bilheteAtual.simboloVencedor].rotulo}!`
                        : 'Não formou trinca desta vez'}
                    </span>
                    <span className="ml-2 font-mono text-[11px] text-[#9BB0AD]">
                      ({formatarMultiplicador(bilheteAtual.multiplicadorAplicado)})
                    </span>
                  </div>
                  <span
                    className={cn(
                      'font-mono text-sm font-black',
                      bilheteAtual.ganhou
                        ? 'text-[#01DA7F]'
                        : 'text-[#9BB0AD]',
                    )}
                  >
                    {bilheteAtual.ganhou
                      ? `+${formatarBrl(bilheteAtual.valorPremio)}`
                      : formatarBrl(0)}
                  </span>
                </div>
              )}
            </Cartao>

            {/* Controles */}
            <Cartao className="border-[#34414D] bg-[#141F27]/95 p-3 sm:p-4 lg:col-span-5">
              <CabecalhoCartao className="mb-3 p-0">
                <TituloCartao className="flex items-center justify-between text-sm text-white">
                  <span>Comprar Cartela</span>
                  <button
                    type="button"
                    onClick={() => {
                      tocarCliqueBotao();
                      setAutoRaspar((v) => !v);
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition',
                      autoRaspar
                        ? 'border-[#FFB800]/70 bg-[#FFB800]/15 text-[#FFB800]'
                        : 'border-[#34414D] bg-[#0B141A] text-[#9BB0AD]',
                    )}
                  >
                    <Zap className="h-3 w-3" />
                    Auto-Raspar
                  </button>
                </TituloCartao>
              </CabecalhoCartao>

              <form
                onSubmit={(e) => void lidarComComprar(e)}
                className="space-y-3.5"
              >
                {/* Seleção de Cartela */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#A0B3B0]">
                    Tipo de Cartela
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['BAIXO', 'MEDIO', 'ALTO'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={comprando || temBilheteEmAberto}
                        onClick={() => {
                          tocarSelecao();
                          setRisco(r);
                        }}
                        className={cn(
                          'flex flex-col items-center rounded-xl border py-2 text-xs font-extrabold transition active:scale-95 disabled:opacity-60',
                          risco === r
                            ? 'border-[#01DA7F] bg-[#01DA7F]/20 text-white'
                            : 'border-[#34414D] bg-[#0B141A] text-[#A0B3B0] hover:text-white',
                        )}
                      >
                        <span>{METADADOS_RISCO[r].rotulo}</span>
                        <span className="text-[10px] font-semibold text-[#FFB800]">
                          {METADADOS_RISCO[r].destaque}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Valor da Aposta */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-[#A0B3B0]">
                      Valor do Bilhete
                    </span>
                    <span className="font-mono font-semibold text-[#01DA7F]">
                      Saldo:{' '}
                      {usuario ? formatarBrl(usuario.saldoDisponivel) : '—'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#9BB0AD]">
                        R$
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min={regras?.limitesAposta.minima ?? 1}
                        max={regras?.limitesAposta.maxima ?? 1000}
                        value={valorApostado}
                        onChange={(e) => setValorApostado(e.target.value)}
                        disabled={comprando || temBilheteEmAberto}
                        className="w-full rounded-xl border border-[#34414D] bg-[#0B141A] py-2.5 pl-9 pr-3 font-mono text-sm font-extrabold text-white outline-none focus:border-[#01DA7F] disabled:opacity-60"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={comprando || temBilheteEmAberto}
                      onClick={() => ajustarValor(0.5)}
                      className="rounded-xl border border-[#34414D] bg-[#0B141A] px-2.5 py-2.5 text-xs font-bold text-[#C8D8D0] hover:border-[#01DA7F]/50 disabled:opacity-50"
                    >
                      ½
                    </button>
                    <button
                      type="button"
                      disabled={comprando || temBilheteEmAberto}
                      onClick={() => ajustarValor(2)}
                      className="rounded-xl border border-[#34414D] bg-[#0B141A] px-2.5 py-2.5 text-xs font-bold text-[#C8D8D0] hover:border-[#01DA7F]/50 disabled:opacity-50"
                    >
                      2×
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {ATALHOS_VALOR.map((v) => (
                      <button
                        key={v}
                        type="button"
                        disabled={comprando || temBilheteEmAberto}
                        onClick={() => {
                          tocarCliqueBotao();
                          setValorApostado(String(v));
                        }}
                        className={cn(
                          'rounded-lg border py-1.5 font-mono text-[11px] font-bold transition disabled:opacity-50',
                          Number(valorApostado) === v
                            ? 'border-[#FFB800] bg-[#FFB800]/15 text-[#FFB800]'
                            : 'border-[#34414D] bg-[#0B141A] text-[#C8D8D0] hover:border-[#4D606F]',
                        )}
                      >
                        R$ {v}
                      </button>
                    ))}
                  </div>
                </div>

                {!token ? (
                  <Link
                    href="/entrar"
                    className={classesBotao({
                      variante: 'primario',
                      tamanho: 'lg',
                      className: 'w-full justify-center font-extrabold',
                    })}
                  >
                    Entrar para Jogar
                  </Link>
                ) : (
                  <Botao
                    type="submit"
                    variante="primario"
                    tamanho="lg"
                    disabled={comprando}
                    className="w-full justify-center text-sm font-black shadow-[0_8px_25px_rgba(1,218,127,0.3)]"
                  >
                    {comprando
                      ? 'Gerando Cartela...'
                      : temBilheteEmAberto
                        ? 'Raspar Tudo Agora'
                        : bilheteAtual
                          ? 'Comprar Nova Cartela'
                          : 'Comprar & Raspar'}
                  </Botao>
                )}
              </form>
            </Cartao>
          </div>
        )}
      </div>
    </ModalPalcoJogo>
  );
}
