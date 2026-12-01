'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Eraser,
  History,
  Sparkles,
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
  apostarKeno,
  ErroApi,
  listarHistoricoKeno,
  obterRegrasKeno,
  QuantidadeEscolhasKeno,
  RegrasKeno,
  RiscoKeno,
  RodadaKenoRegistro,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarDataHora,
  formatarMultiplicador,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  tocarAcertoKeno,
  tocarBonusSlot,
  tocarCliqueBotao,
  tocarDerrotaSuave,
  tocarFicha,
  tocarMoedas,
  tocarPedraKeno,
  tocarSelecao,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const TOTAL_PEDRAS = 36;
const NUMEROS_TABULEIRO = Array.from({ length: TOTAL_PEDRAS }, (_, i) => i + 1);
const ATALHOS_VALOR = [1, 5, 10, 25, 50];

const ROTULOS_RISCO: Record<RiscoKeno, string> = {
  BAIXO: 'Baixo',
  MEDIO: 'Médio',
  ALTO: 'Alto',
};

export default function PaginaKenoMico() {
  useAudioJogo('keno');
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasKeno | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaKenoRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [numerosEscolhidos, setNumerosEscolhidos] = useState<number[]>([
    7, 10, 14, 21, 36,
  ]);
  const [risco, setRisco] = useState<RiscoKeno>('MEDIO');
  const [modoTurbo, setModoTurbo] = useState(false);
  const [valorApostado, setValorApostado] = useState('10');

  const [sorteando, setSorteando] = useState(false);
  const [pedrasReveladas, setPedrasReveladas] = useState<number[]>([]);
  const [rodadaExibida, setRodadaExibida] = useState<RodadaKenoRegistro | null>(
    null,
  );
  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const limparTemporizadores = useCallback(() => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => limparTemporizadores();
  }, [limparTemporizadores]);

  const carregarHistorico = useCallback(async () => {
    if (!token) {
      setHistorico([]);
      return;
    }
    setCarregandoHistorico(true);
    try {
      const resp = await listarHistoricoKeno(token, 1, 10);
      setHistorico(resp.itens);
    } catch {
      // Silencioso no histórico auxiliar
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    let ativo = true;
    void obterRegrasKeno()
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
          setErro('Não foi possível carregar as regras do Keno do Mico.');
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

  const quantidadeEscolhida = numerosEscolhidos.length;
  const maximoEscolhas = regras?.maximoEscolhas ?? 10;

  const tabelaAtual = useMemo(() => {
    if (!regras || quantidadeEscolhida < 1) return null;
    const chave = quantidadeEscolhida as QuantidadeEscolhasKeno;
    return regras.tabelas[chave]?.[risco] ?? null;
  }, [regras, quantidadeEscolhida, risco]);

  const conjuntoEscolhido = useMemo(
    () => new Set(numerosEscolhidos),
    [numerosEscolhidos],
  );
  const conjuntoRevelado = useMemo(
    () => new Set(pedrasReveladas),
    [pedrasReveladas],
  );

  const acertosParciais = useMemo(() => {
    let cont = 0;
    for (const n of pedrasReveladas) {
      if (conjuntoEscolhido.has(n)) cont += 1;
    }
    return cont;
  }, [pedrasReveladas, conjuntoEscolhido]);

  function alternarNumero(numero: number) {
    if (sorteando) return;
    setErro(null);
    setPedrasReveladas([]);
    setRodadaExibida(null);

    if (conjuntoEscolhido.has(numero)) {
      tocarSelecao();
      setNumerosEscolhidos((ant) => ant.filter((n) => n !== numero));
      return;
    }

    if (numerosEscolhidos.length >= maximoEscolhas) {
      notificar({
        tipo: 'aviso',
        titulo: `Limite de ${maximoEscolhas} números`,
        descricao: `Desmarque uma pedra antes de escolher outra.`,
      });
      return;
    }

    tocarSelecao();
    setNumerosEscolhidos((ant) => [...ant, numero].sort((a, b) => a - b));
  }

  function gerarSurpresinha() {
    if (sorteando) return;
    tocarCliqueBotao();
    setErro(null);
    setPedrasReveladas([]);
    setRodadaExibida(null);

    const qtdAlvo =
      numerosEscolhidos.length >= 1 && numerosEscolhidos.length <= maximoEscolhas
        ? numerosEscolhidos.length
        : 5;
    const candidatos = [...NUMEROS_TABULEIRO];
    for (let i = candidatos.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidatos[i]!;
      candidatos[i] = candidatos[j]!;
      candidatos[j] = tmp;
    }
    setNumerosEscolhidos(
      candidatos.slice(0, qtdAlvo).sort((a, b) => a - b),
    );
  }

  function limparSelecao() {
    if (sorteando) return;
    tocarCliqueBotao();
    setErro(null);
    setPedrasReveladas([]);
    setRodadaExibida(null);
    setNumerosEscolhidos([]);
  }

  function ajustarValor(multiplicador: number) {
    if (!regras || sorteando) return;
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

  async function lidarComSortear(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token || !regras || sorteando) return;

    if (numerosEscolhidos.length < 1) {
      setErro('Selecione pelo menos 1 pedra no tabuleiro para apostar.');
      return;
    }

    const valorNum = Number(valorApostado);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErro('Informe um valor de aposta válido.');
      return;
    }

    limparTemporizadores();
    setErro(null);
    setSorteando(true);
    setPedrasReveladas([]);
    setRodadaExibida(null);
    setMostrarCelebracao(false);
    tocarFicha();

    try {
      const resposta = await apostarKeno(token, {
        numerosEscolhidos,
        risco,
        valorApostado: valorNum,
        chaveIdempotencia: `web-keno-${crypto.randomUUID()}`,
      });

      const { rodada, saldo } = resposta;
      const sorteadas = rodada.numerosSorteados;
      const passoMs = modoTurbo ? 25 : 75;
      let acertosAcumulados = 0;

      sorteadas.forEach((pedra, idx) => {
        const timerPedra = setTimeout(() => {
          setPedrasReveladas((ant) => [...ant, pedra]);
          if (conjuntoEscolhido.has(pedra)) {
            acertosAcumulados += 1;
            tocarAcertoKeno(acertosAcumulados);
          } else {
            tocarPedraKeno(idx);
          }
        }, idx * passoMs);
        timersRef.current.push(timerPedra);
      });

      const timerFim = setTimeout(() => {
        setSorteando(false);
        setRodadaExibida(rodada);
        atualizarSaldoLocal(saldo);

        if (rodada.ganhou) {
          const ehEpico = rodada.multiplicadorAplicado >= 10;
          if (ehEpico) {
            tocarBonusSlot();
            tocarVitoria(true);
            setMostrarCelebracao(true);
            const tCel = setTimeout(() => setMostrarCelebracao(false), 2600);
            timersRef.current.push(tCel);
          } else {
            tocarMoedas();
            tocarVitoria(rodada.multiplicadorAplicado >= 3);
          }
        } else {
          tocarDerrotaSuave();
        }

        void carregarHistorico();
      }, sorteadas.length * passoMs + 60);

      timersRef.current.push(timerFim);
    } catch (err) {
      limparTemporizadores();
      setSorteando(false);
      const mensagem =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível sortear as pedras do Keno.';
      setErro(mensagem);
      notificar({
        tipo: 'erro',
        titulo: 'Falha ao sortear',
        descricao: mensagem,
      });
    }
  }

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
            Sorteio da Urna
          </p>
          <p className="mt-1 font-mono text-xs font-bold text-[#FFB800]">
            10 de 36 pedras
          </p>
        </div>
      </div>

      {tabelaAtual && (
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Pagamentos ({quantidadeEscolhida} números • Risco{' '}
            {ROTULOS_RISCO[risco]})
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {tabelaAtual.multiplicadores.map((mult, acertos) => (
              <div
                key={acertos}
                className="flex items-center justify-between rounded-lg border border-[#34414D] bg-[#0B141A] px-3 py-2 text-xs"
              >
                <span className="text-[#C8D8D0]">{acertos} acertos</span>
                <span
                  className={cn(
                    'font-mono font-extrabold',
                    mult >= 10
                      ? 'text-[#FFB800]'
                      : mult > 0
                        ? 'text-[#01DA7F]'
                        : 'text-[#879D9A]',
                  )}
                >
                  {formatarMultiplicador(mult)}
                </span>
              </div>
            ))}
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
            Entre na sua conta para acompanhar suas últimas cartelas.
          </p>
        ) : carregandoHistorico ? (
          <EsqueletoTabela linhas={4} />
        ) : historico.length === 0 ? (
          <EstadoVazio
            icone={<Dices className="h-6 w-6 text-[#01DA7F]" />}
            titulo="Nenhuma rodada ainda"
            descricao="Selecione suas pedras da sorte e clique em Sortear Pedras."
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
                    {item.quantidadeAcertos}/{item.numerosEscolhidos.length}{' '}
                    acertos ({ROTULOS_RISCO[item.risco]})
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
      titulo="Keno do Mico"
      subtitulo="1 a 10 números • 10 pedras sorteadas"
      imagem="/imagens/jogo-keno.jpg"
      selo={regras ? `${regras.rtpTeoricoAlvoPercentual}% RTP` : '90% RTP'}
      tituloAuxiliar="Tabela de Multiplicadores & Histórico"
      descricaoAuxiliar="Probabilidades hipergeométricas exatas e últimas cartelas jogadas."
      conteudoAuxiliar={conteudoAuxiliar}
    >
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={(rodadaExibida?.multiplicadorAplicado ?? 0) >= 10}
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
            {/* Arena Principal — Tabuleiro 6x6 */}
            <Cartao className="border-[#34414D] bg-[#0B141A]/90 p-3 sm:p-4 lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg border border-[#34414D] bg-[#141F27] px-2.5 py-1 text-xs font-bold text-white">
                    {quantidadeEscolhida}/{maximoEscolhas} selecionadas
                  </span>
                  {(sorteando || rodadaExibida) && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[#01DA7F]/45 bg-[#01DA7F]/15 px-2.5 py-1 text-xs font-extrabold text-[#01DA7F]">
                      <Trophy className="h-3.5 w-3.5" />
                      {acertosParciais} acerto(s)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={gerarSurpresinha}
                    disabled={sorteando}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#34414D] bg-[#141F27] px-2.5 py-1 text-xs font-bold text-[#FFB800] transition hover:border-[#FFB800]/60 active:scale-95 disabled:opacity-45"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Surpresinha
                  </button>
                  <button
                    type="button"
                    onClick={limparSelecao}
                    disabled={sorteando || quantidadeEscolhida === 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#34414D] bg-[#141F27] px-2.5 py-1 text-xs font-bold text-[#C8D8D0] transition hover:border-rose-400/50 hover:text-white active:scale-95 disabled:opacity-40"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Limpar
                  </button>
                </div>
              </div>

              {/* Grid 6x6 das 36 pedras */}
              <div
                className="grid grid-cols-6 gap-1.5 sm:gap-2"
                role="group"
                aria-label="Tabuleiro Keno de 1 a 36"
              >
                {NUMEROS_TABULEIRO.map((num) => {
                  const selecionado = conjuntoEscolhido.has(num);
                  const sorteado = conjuntoRevelado.has(num);
                  const acertou = selecionado && sorteado;

                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => alternarNumero(num)}
                      disabled={sorteando}
                      aria-pressed={selecionado}
                      className={cn(
                        'relative flex aspect-square items-center justify-center rounded-xl border font-mono text-sm font-extrabold transition-all duration-100 select-none active:scale-95 sm:text-base',
                        acertou
                          ? 'scale-[1.03] border-[#FFB800] bg-gradient-to-br from-[#01DA7F] to-[#009959] text-[#051B14] shadow-[0_0_18px_rgba(1,218,127,0.45)] ring-2 ring-[#FFB800]/75'
                          : sorteado
                            ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                            : selecionado
                              ? 'border-[#01DA7F] bg-[#01DA7F]/20 text-white shadow-[0_0_10px_rgba(1,218,127,0.2)]'
                              : 'border-[#2D3B46] bg-[#131F28] text-[#B2C5C2] hover:border-[#496173] hover:text-white',
                      )}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>

              {/* Faixa horizontal de multiplicadores por acertos */}
              <div className="mt-3 border-t border-[#26333D] pt-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9BB0AD]">
                  {tabelaAtual
                    ? `Multiplicadores para ${quantidadeEscolhida} pedra(s) (${ROTULOS_RISCO[risco]})`
                    : 'Escolha de 1 a 10 números para ver os multiplicadores'}
                </p>

                {tabelaAtual && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {tabelaAtual.multiplicadores.map((mult, acertos) => {
                      const atingido =
                        (sorteando || rodadaExibida !== null) &&
                        acertosParciais === acertos;
                      return (
                        <div
                          key={acertos}
                          className={cn(
                            'flex min-w-[54px] shrink-0 flex-col items-center rounded-lg border px-2 py-1 text-center transition',
                            atingido
                              ? 'border-[#FFB800] bg-[#FFB800]/20 text-white shadow-[0_0_12px_rgba(255,184,0,0.25)]'
                              : mult > 0
                                ? 'border-[#34414D] bg-[#141F27] text-[#C8D8D0]'
                                : 'border-[#25303A] bg-[#0F171E] text-[#708482]',
                          )}
                        >
                          <span className="text-[10px] font-semibold">
                            {acertos}×
                          </span>
                          <span
                            className={cn(
                              'font-mono text-[11px] font-extrabold',
                              atingido
                                ? 'text-[#FFB800]'
                                : mult > 0
                                  ? 'text-[#01DA7F]'
                                  : 'text-[#637674]',
                            )}
                          >
                            {formatarMultiplicador(mult)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {rodadaExibida && !sorteando && (
                <div
                  className={cn(
                    'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs',
                    rodadaExibida.ganhou
                      ? 'border-[#01DA7F]/60 bg-[#01DA7F]/15 text-white'
                      : 'border-[#34414D] bg-[#141F27] text-[#B8CBC8]',
                  )}
                >
                  <div>
                    <span className="font-extrabold">
                      {rodadaExibida.ganhou
                        ? `Vitória com ${rodadaExibida.quantidadeAcertos} acerto(s)!`
                        : `${rodadaExibida.quantidadeAcertos} acerto(s) nesta rodada`}
                    </span>
                    <span className="ml-2 font-mono text-[11px] text-[#9BB0AD]">
                      ({rodadaExibida.numerosSorteados.join(' • ')})
                    </span>
                  </div>
                  <span
                    className={cn(
                      'font-mono text-sm font-black',
                      rodadaExibida.ganhou
                        ? 'text-[#01DA7F]'
                        : 'text-[#9BB0AD]',
                    )}
                  >
                    {rodadaExibida.ganhou
                      ? `+${formatarBrl(rodadaExibida.valorPremio)}`
                      : formatarBrl(0)}
                  </span>
                </div>
              )}
            </Cartao>

            {/* Painel de Aposta e Controles */}
            <Cartao className="border-[#34414D] bg-[#141F27]/95 p-3 sm:p-4 lg:col-span-5">
              <CabecalhoCartao className="mb-3 p-0">
                <TituloCartao className="flex items-center justify-between text-sm text-white">
                  <span>Configurar Aposta</span>
                  <button
                    type="button"
                    onClick={() => {
                      tocarCliqueBotao();
                      setModoTurbo((t) => !t);
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition',
                      modoTurbo
                        ? 'border-[#FFB800]/70 bg-[#FFB800]/15 text-[#FFB800]'
                        : 'border-[#34414D] bg-[#0B141A] text-[#9BB0AD]',
                    )}
                  >
                    <Zap className="h-3 w-3" />
                    Turbo
                  </button>
                </TituloCartao>
              </CabecalhoCartao>

              <form onSubmit={(e) => void lidarComSortear(e)} className="space-y-3.5">
                {/* Nível de Risco */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#A0B3B0]">
                    Nível de Risco
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['BAIXO', 'MEDIO', 'ALTO'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={sorteando}
                        onClick={() => {
                          tocarSelecao();
                          setRisco(r);
                        }}
                        className={cn(
                          'rounded-xl border py-2 text-xs font-extrabold transition active:scale-95',
                          risco === r
                            ? 'border-[#01DA7F] bg-[#01DA7F]/20 text-white'
                            : 'border-[#34414D] bg-[#0B141A] text-[#A0B3B0] hover:text-white',
                        )}
                      >
                        {ROTULOS_RISCO[r]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Valor da Aposta */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-[#A0B3B0]">
                      Valor da Aposta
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
                        disabled={sorteando}
                        className="w-full rounded-xl border border-[#34414D] bg-[#0B141A] py-2.5 pl-9 pr-3 font-mono text-sm font-extrabold text-white outline-none focus:border-[#01DA7F]"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={sorteando}
                      onClick={() => ajustarValor(0.5)}
                      className="rounded-xl border border-[#34414D] bg-[#0B141A] px-2.5 py-2.5 text-xs font-bold text-[#C8D8D0] hover:border-[#01DA7F]/50"
                    >
                      ½
                    </button>
                    <button
                      type="button"
                      disabled={sorteando}
                      onClick={() => ajustarValor(2)}
                      className="rounded-xl border border-[#34414D] bg-[#0B141A] px-2.5 py-2.5 text-xs font-bold text-[#C8D8D0] hover:border-[#01DA7F]/50"
                    >
                      2×
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {ATALHOS_VALOR.map((v) => (
                      <button
                        key={v}
                        type="button"
                        disabled={sorteando}
                        onClick={() => {
                          tocarCliqueBotao();
                          setValorApostado(String(v));
                        }}
                        className={cn(
                          'rounded-lg border py-1.5 font-mono text-[11px] font-bold transition',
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
                    Entrar para Apostar
                  </Link>
                ) : (
                  <Botao
                    type="submit"
                    variante="primario"
                    tamanho="lg"
                    disabled={sorteando || quantidadeEscolhida === 0}
                    className="w-full justify-center text-sm font-black shadow-[0_8px_25px_rgba(1,218,127,0.3)]"
                  >
                    {sorteando
                      ? 'Sorteando Pedras...'
                      : `Sortear Pedras (${quantidadeEscolhida} número${quantidadeEscolhida === 1 ? '' : 's'})`}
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
