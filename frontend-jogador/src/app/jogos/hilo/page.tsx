'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  History,
  ShieldCheck,
  SkipForward,
  Spade,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useAudioJogo } from '@/audio/useAudioJogo';
import { CelebracaoPremio } from '@/componentes/CelebracaoPremio';
import { ControlesAposta } from '@/componentes/ControlesAposta';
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
  CartaHiLo,
  ErroApi,
  iniciarPartidaHiLo,
  listarHistoricoHiLo,
  NaipeCartaHiLo,
  obterPartidaAtivaHiLo,
  obterRegrasHiLo,
  PalpiteHiLo,
  palpitarHiLo,
  PartidaHiLoPublica,
  pularCartaHiLo,
  RegrasHiLo,
  RodadaHiLoRegistro,
  sacarHiLo,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarDataHora,
  formatarMultiplicador,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  tocarCliqueBotao,
  tocarErroCarta,
  tocarFicha,
  tocarMoedas,
  tocarPularCarta,
  tocarVirarCarta,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [1, 5, 10, 25, 50, 100];

const SIMBOLO_NAIPE: Record<NaipeCartaHiLo, string> = {
  ESPADAS: '♠',
  COPAS: '♥',
  OUROS: '♦',
  PAUS: '♣',
};

const CARTA_PREVIA_PADRAO: CartaHiLo = {
  codigo: 12,
  valor: 13,
  rotulo: 'K',
  naipe: 'ESPADAS',
  cor: 'PRETA',
};

function CartaMesa({
  carta,
  tamanho = 'grande',
  destaque = 'neutro',
}: {
  carta: CartaHiLo;
  tamanho?: 'grande' | 'mini';
  destaque?: 'neutro' | 'vitoria' | 'derrota';
}) {
  const simbolo = SIMBOLO_NAIPE[carta.naipe];
  const vermelha = carta.cor === 'VERMELHA';

  if (tamanho === 'mini') {
    return (
      <div
        className={cn(
          'flex h-16 w-12 shrink-0 flex-col justify-between rounded-xl border bg-gradient-to-b from-[#FFFFFF] to-[#EAEFF5] p-1.5 shadow-md select-none',
          destaque === 'vitoria'
            ? 'border-[#01DA7F] ring-2 ring-[#01DA7F]/40'
            : destaque === 'derrota'
              ? 'border-rose-500 ring-2 ring-rose-500/40'
              : 'border-[#D5DFEA]',
        )}
      >
        <div
          className={cn(
            'flex items-center justify-between text-[11px] font-black leading-none',
            vermelha ? 'text-rose-600' : 'text-slate-900',
          )}
        >
          <span>{carta.rotulo}</span>
          <span>{simbolo}</span>
        </div>
        <div
          className={cn(
            'text-center text-lg leading-none',
            vermelha ? 'text-rose-600' : 'text-slate-900',
          )}
        >
          {simbolo}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex h-44 w-32 flex-col justify-between rounded-2xl border-2 bg-gradient-to-br from-[#FFFFFF] via-[#F7FAFC] to-[#E3EBF3] p-3 shadow-[0_18px_40px_rgba(0,0,0,0.45)] select-none sm:h-48 sm:w-36',
        destaque === 'vitoria'
          ? 'border-[#01DA7F] shadow-[0_0_28px_rgba(1,218,127,0.35)]'
          : destaque === 'derrota'
            ? 'border-rose-500 shadow-[0_0_28px_rgba(244,63,94,0.35)]'
            : 'border-[#FFB800]/75',
      )}
    >
      <div
        className={cn(
          'flex flex-col items-start leading-none',
          vermelha ? 'text-rose-600' : 'text-slate-900',
        )}
      >
        <span className="font-[family-name:var(--font-display)] text-2xl font-black tracking-tight sm:text-3xl">
          {carta.rotulo}
        </span>
        <span className="text-lg sm:text-xl">{simbolo}</span>
      </div>

      <div
        className={cn(
          'flex items-center justify-center text-5xl leading-none sm:text-6xl',
          vermelha ? 'text-rose-600' : 'text-slate-900',
        )}
      >
        {simbolo}
      </div>

      <div
        className={cn(
          'flex rotate-180 flex-col items-start leading-none',
          vermelha ? 'text-rose-600' : 'text-slate-900',
        )}
      >
        <span className="font-[family-name:var(--font-display)] text-xl font-black tracking-tight sm:text-2xl">
          {carta.rotulo}
        </span>
        <span className="text-base sm:text-lg">{simbolo}</span>
      </div>
    </div>
  );
}

export default function PaginaHiLoMico() {
  useAudioJogo('hilo');
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasHiLo | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [partida, setPartida] = useState<PartidaHiLoPublica | null>(null);
  const [historico, setHistorico] = useState<RodadaHiLoRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [valorApostado, setValorApostado] = useState('10');
  const [acaoEmCurso, setAcaoEmCurso] = useState(false);
  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [multiplicadorCelebrado, setMultiplicadorCelebrado] = useState(1);
  const [erro, setErro] = useState<string | null>(null);

  const carregarHistorico = useCallback(async () => {
    if (!token) return;
    setCarregandoHistorico(true);
    try {
      const dados = await listarHistoricoHiLo(token, 1, 10);
      setHistorico(dados.itens);
    } catch {
      // Silencioso no carregamento inicial
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    let ativo = true;
    void obterRegrasHiLo()
      .then((dados) => {
        if (!ativo) return;
        setRegras(dados);
        setValorApostado((atual) => {
          const n = Number(atual);
          if (!Number.isFinite(n) || n < dados.limitesAposta.minima) {
            return String(Math.max(dados.limitesAposta.minima, 10));
          }
          return atual;
        });
      })
      .catch(() => {
        if (ativo) {
          setErro('Não foi possível carregar as regras do Hi-Lo do Mico.');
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
    if (!token) {
      setPartida(null);
      setHistorico([]);
      return;
    }

    let ativo = true;
    void obterPartidaAtivaHiLo(token)
      .then((res) => {
        if (!ativo) return;
        if (res.partida) {
          setPartida(res.partida);
          setValorApostado(String(res.partida.valorApostado));
        }
      })
      .catch(() => {
        // Sem partida ativa
      });

    void carregarHistorico();
    return () => {
      ativo = false;
    };
  }, [token, carregarHistorico]);

  useEffect(() => {
    if (!mostrarCelebracao) return;
    const t = setTimeout(() => setMostrarCelebracao(false), 3000);
    return () => clearTimeout(t);
  }, [mostrarCelebracao]);

  const emPartida = partida?.status === 'EM_ANDAMENTO';

  async function lidarComIniciar(e: React.FormEvent) {
    e.preventDefault();
    if (!token || acaoEmCurso || emPartida) return;

    const valor = Number(valorApostado);
    const min = regras?.limitesAposta.minima ?? 1;
    const max = regras?.limitesAposta.maxima ?? 500;
    if (!Number.isFinite(valor) || valor < min || valor > max) {
      setErro(
        `Aposta deve estar entre ${formatarBrl(min)} e ${formatarBrl(max)}.`,
      );
      return;
    }

    tocarFicha();
    setErro(null);
    setMostrarCelebracao(false);
    setAcaoEmCurso(true);

    try {
      const chaveIdempotencia = `hilo-ui-${crypto.randomUUID()}`;
      const resposta = await iniciarPartidaHiLo(token, {
        valorApostado: valor,
        chaveIdempotencia,
      });
      setPartida(resposta.partida);
      atualizarSaldoLocal(resposta.saldo);
      tocarVirarCarta(0);
    } catch (err) {
      const msg =
        err instanceof ErroApi
          ? err.message
          : 'Erro ao iniciar partida de Hi-Lo.';
      setErro(msg);
      notificar({ tipo: 'erro', titulo: 'Não foi possível iniciar', descricao: msg });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  async function lidarComPalpite(palpite: PalpiteHiLo) {
    if (!token || !partida || !emPartida || acaoEmCurso) return;

    tocarCliqueBotao();
    setErro(null);
    setAcaoEmCurso(true);

    try {
      const resposta = await palpitarHiLo(token, {
        partidaId: partida.id,
        palpite,
      });
      setPartida(resposta.partida);
      atualizarSaldoLocal(resposta.saldo);

      if (resposta.partida.status === 'DERROTA_PALPITE') {
        tocarErroCarta();
        notificar({
          tipo: 'aviso',
          titulo: 'Palpite incorreto',
          descricao: `Saiu ${resposta.partida.cartaAtual.rotulo}${SIMBOLO_NAIPE[resposta.partida.cartaAtual.naipe]}. Tente outra rodada!`,
        });
        void carregarHistorico();
      } else if (resposta.partida.status === 'VITORIA_COMPLETA') {
        tocarVirarCarta(resposta.partida.acertos);
        tocarVitoria(true);
        tocarMoedas();
        setMultiplicadorCelebrado(resposta.partida.multiplicadorAtual);
        setMostrarCelebracao(true);
        notificar({
          tipo: 'sucesso',
          titulo: 'Sequência Máxima no Hi-Lo!',
          descricao: `${formatarBrl(resposta.partida.valorPremioAtual)} creditados (${formatarMultiplicador(resposta.partida.multiplicadorAtual)}).`,
        });
        void carregarHistorico();
      } else {
        tocarVirarCarta(resposta.partida.acertos);
      }
    } catch (err) {
      const msg =
        err instanceof ErroApi ? err.message : 'Erro ao enviar palpite.';
      setErro(msg);
      notificar({ tipo: 'erro', titulo: 'Erro no palpite', descricao: msg });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  async function lidarComPular() {
    if (!token || !partida || !emPartida || acaoEmCurso || partida.pulosRestantes <= 0) {
      return;
    }

    tocarPularCarta();
    setErro(null);
    setAcaoEmCurso(true);

    try {
      const resposta = await pularCartaHiLo(token, { partidaId: partida.id });
      setPartida(resposta.partida);
      atualizarSaldoLocal(resposta.saldo);
    } catch (err) {
      const msg = err instanceof ErroApi ? err.message : 'Erro ao pular carta.';
      setErro(msg);
      notificar({ tipo: 'erro', titulo: 'Pulo indisponível', descricao: msg });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  async function lidarComSaque() {
    if (!token || !partida || !emPartida || acaoEmCurso || !partida.podeSacar) {
      return;
    }

    tocarCliqueBotao();
    setErro(null);
    setAcaoEmCurso(true);

    try {
      const resposta = await sacarHiLo(token, { partidaId: partida.id });
      setPartida(resposta.partida);
      atualizarSaldoLocal(resposta.saldo);
      tocarMoedas();
      tocarVitoria(resposta.partida.multiplicadorAtual >= 5);
      setMultiplicadorCelebrado(resposta.partida.multiplicadorAtual);
      setMostrarCelebracao(true);
      notificar({
        tipo: 'sucesso',
        titulo: 'Prêmio sacado!',
        descricao: `${formatarBrl(resposta.partida.valorPremioAtual)} (${formatarMultiplicador(resposta.partida.multiplicadorAtual)}) creditados.`,
      });
      void carregarHistorico();
    } catch (err) {
      const msg =
        err instanceof ErroApi ? err.message : 'Erro ao sacar prêmio.';
      setErro(msg);
      notificar({ tipo: 'erro', titulo: 'Falha ao sacar', descricao: msg });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  const cartaExibida = partida?.cartaAtual ?? CARTA_PREVIA_PADRAO;
  const cartaAnterior =
    partida && partida.cartasReveladas.length >= 2
      ? partida.cartasReveladas[partida.cartasReveladas.length - 2]!
      : null;

  const destaqueCartaAtual: 'neutro' | 'vitoria' | 'derrota' =
    partida?.status === 'CASHOUT' || partida?.status === 'VITORIA_COMPLETA'
      ? 'vitoria'
      : partida?.status === 'DERROTA_PALPITE'
        ? 'derrota'
        : 'neutro';

  const conteudoAuxiliar = (
    <div className="space-y-4">
      <Cartao className="border-[#34414D] bg-[#162229]">
        <CabecalhoCartao>
          <TituloCartao className="flex items-center gap-2 text-base text-white">
            <History className="h-4 w-4 text-[#01DA7F]" />
            Últimas Partidas — Hi-Lo do Mico
          </TituloCartao>
        </CabecalhoCartao>
        <div className="p-4 pt-1">
          {!token ? (
            <EstadoVazio
              icone={<Spade className="h-5 w-5 text-[#9BB0AD]" />}
              titulo="Entre na sua conta"
              descricao="Faça login para acompanhar suas partidas e resultados no Hi-Lo."
            />
          ) : carregandoHistorico ? (
            <EsqueletoTabela linhas={4} />
          ) : historico.length === 0 ? (
            <EstadoVazio
              icone={<Spade className="h-5 w-5 text-[#9BB0AD]" />}
              titulo="Nenhuma partida registrada"
              descricao="Dê as cartas na mesa para registrar sua primeira sequência."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#34414D] text-[#A2B6AC]">
                    <th className="py-2 pr-3 font-semibold">Horário</th>
                    <th className="py-2 pr-3 font-semibold">Acertos</th>
                    <th className="py-2 pr-3 font-semibold">Aposta</th>
                    <th className="py-2 pr-3 font-semibold">Mult.</th>
                    <th className="py-2 text-right font-semibold">Prêmio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#34414D]/60">
                  {historico.map((rodada) => {
                    const ganhou = rodada.valorPremio > 0;
                    const acertos = rodada.resultadoSorteio?.acertos ?? 0;
                    return (
                      <tr key={rodada.id} className="text-[#E8F8F0]">
                        <td className="py-2 pr-3 font-mono text-[11px] text-[#A2B6AC]">
                          {formatarDataHora(rodada.criadoEm)}
                        </td>
                        <td className="py-2 pr-3 font-mono">
                          {acertos}/{regras?.maxAcertos ?? 10}
                        </td>
                        <td className="py-2 pr-3 font-mono">
                          {formatarBrl(rodada.valorApostado)}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={cn(
                              'rounded-md px-2 py-0.5 font-mono text-[11px] font-bold',
                              ganhou
                                ? 'bg-[#01DA7F]/20 text-[#01DA7F]'
                                : 'bg-[#0B141A] text-[#A2B6AC]',
                            )}
                          >
                            {ganhou
                              ? formatarMultiplicador(rodada.multiplicadorAplicado)
                              : '0x'}
                          </span>
                        </td>
                        <td
                          className={cn(
                            'py-2 text-right font-mono font-bold',
                            ganhou ? 'text-[#01DA7F]' : 'text-[#A2B6AC]',
                          )}
                        >
                          {formatarBrl(rodada.valorPremio)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Cartao>

      {regras && (
        <Cartao className="border-[#34414D] bg-[#162229] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
              <ShieldCheck className="h-4 w-4 text-[#01DA7F]" />
              Tabela de Chances e Multiplicadores Iniciais (RTP{' '}
              {regras.rtpTeoricoPercentual}%)
            </h3>
            <span className="rounded-md bg-[#0B141A] px-2 py-0.5 font-mono text-[11px] text-[#A2B6AC]">
              Até {regras.maxAcertos} acertos • {regras.maxPulos} pulos
            </span>
          </div>
          <p className="mb-3 text-xs text-[#A2B6AC]">
            {regras.descricaoRegras}
          </p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
            {regras.tabelaCartas.map((item) => (
              <div
                key={item.valor}
                className="rounded-xl border border-[#34414D]/80 bg-[#0B141A] px-2.5 py-2 text-[11px]"
              >
                <div className="mb-1 flex items-center justify-between font-bold text-white">
                  <span>Carta {item.rotulo}</span>
                  <span className="text-[10px] text-[#9BB0AD]">Baralho 52</span>
                </div>
                <div className="flex items-center justify-between text-[#01DA7F]">
                  <span>↑ {item.maior.probabilidadePercentual}%</span>
                  <span className="font-mono font-bold">
                    {formatarMultiplicador(item.maior.proximoMultiplicador)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#FFB800]">
                  <span>↓ {item.menor.probabilidadePercentual}%</span>
                  <span className="font-mono font-bold">
                    {formatarMultiplicador(item.menor.proximoMultiplicador)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Cartao>
      )}
    </div>
  );

  return (
    <ModalPalcoJogo
      titulo={regras?.nomeExibicao ?? 'Hi-Lo do Mico'}
      subtitulo="Maior ou Menor • Até 10 acertos com 3 pulos"
      selo="NOVO"
      imagem="/imagens/jogo-hilo.jpg"
      conteudoAuxiliar={conteudoAuxiliar}
      acoesTopo={
        historico.length > 0 ? (
          <div className="hidden items-center gap-1 lg:flex">
            {historico.slice(0, 4).map((item) => (
              <span
                key={item.id}
                className={cn(
                  'rounded-full px-2 py-0.5 font-mono text-[11px] font-bold',
                  item.multiplicadorAplicado >= 5
                    ? 'bg-[#D5F108] text-[#090F1F]'
                    : item.valorPremio > 0
                      ? 'border border-[#01DA7F]/40 bg-[#01DA7F]/20 text-[#01DA7F]'
                      : 'border border-[#34414D] bg-[#0B141A] text-[#A2B6AC]',
                )}
              >
                {item.valorPremio > 0
                  ? formatarMultiplicador(item.multiplicadorAplicado)
                  : '0x'}
              </span>
            ))}
          </div>
        ) : undefined
      }
    >
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={multiplicadorCelebrado >= 5}
      />

      {erro && (
        <Alerta variante="erro" className="mb-2">
          {erro}
        </Alerta>
      )}

      {/* Console Unificado: Mesa de Cartas + Controles */}
      <Cartao className="overflow-hidden border-[#34414D] bg-[#162229]">
        <div className="grid items-stretch lg:grid-cols-12 lg:divide-x lg:divide-[#34414D]">
          {/* Palco Principal: Mesa */}
          <div className="flex flex-col justify-between p-3 sm:p-5 lg:col-span-7">
            {/* Indicadores do Topo */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-[#34414D] bg-[#0B141A] px-2.5 py-2 text-center">
                <span className="block text-[10px] font-semibold uppercase text-[#A2B6AC]">
                  Sequência
                </span>
                <span className="font-mono text-sm font-extrabold text-white">
                  {partida?.acertos ?? 0}/{partida?.maxAcertos ?? regras?.maxAcertos ?? 10}
                </span>
              </div>
              <div className="rounded-xl border border-[#FFB800]/40 bg-[#FFB800]/10 px-2.5 py-2 text-center">
                <span className="block text-[10px] font-semibold uppercase text-[#FFE08A]">
                  Multiplicador
                </span>
                <span className="font-mono text-sm font-black text-[#FFB800]">
                  {formatarMultiplicador(partida?.multiplicadorAtual ?? 1)}
                </span>
              </div>
              <div className="rounded-xl border border-[#34414D] bg-[#0B141A] px-2.5 py-2 text-center">
                <span className="block text-[10px] font-semibold uppercase text-[#A2B6AC]">
                  Pulos
                </span>
                <span className="font-mono text-sm font-extrabold text-[#01DA7F]">
                  {partida?.pulosRestantes ?? regras?.maxPulos ?? 3}/{regras?.maxPulos ?? 3}
                </span>
              </div>
            </div>

            {/* Mesa Central de Feltro */}
            <div className="relative my-3 flex min-h-[250px] flex-col items-center justify-center rounded-2xl border border-[#01DA7F]/25 bg-[radial-gradient(circle_at_top,_rgba(1,218,127,0.18),_#0A1713_72%)] px-4 py-6">
              {!partida && (
                <span className="mb-3 rounded-full border border-[#FFB800]/40 bg-[#0B141A]/85 px-3 py-1 text-[11px] font-bold text-[#FFB800]">
                  Prévia da Mesa • Dê as cartas para iniciar
                </span>
              )}

              <div className="flex items-center justify-center gap-4 sm:gap-6">
                {cartaAnterior && (
                  <div className="hidden flex-col items-center gap-1 opacity-75 sm:flex">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A2B6AC]">
                      Anterior
                    </span>
                    <CartaMesa carta={cartaAnterior} tamanho="mini" />
                  </div>
                )}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${partida?.id ?? 'previa'}-${cartaExibida.codigo}-${partida?.jogadas.length ?? 0}`}
                    initial={{ rotateY: 75, scale: 0.9, opacity: 0 }}
                    animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                    exit={{ rotateY: -65, scale: 0.92, opacity: 0 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                  >
                    <CartaMesa
                      carta={cartaExibida}
                      tamanho="grande"
                      destaque={destaqueCartaAtual}
                    />
                  </motion.div>
                </AnimatePresence>
              </div>

              {partida && partida.status !== 'EM_ANDAMENTO' && (
                <div
                  className={cn(
                    'mt-4 rounded-xl border px-4 py-2 text-center text-xs font-extrabold',
                    partida.status === 'DERROTA_PALPITE'
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                      : 'border-[#01DA7F]/50 bg-[#01DA7F]/20 text-[#3EFFAE]',
                  )}
                >
                  {partida.status === 'DERROTA_PALPITE'
                    ? 'Palpite errado — Fim da sequência!'
                    : partida.status === 'VITORIA_COMPLETA'
                      ? `Vitória Máxima! ${formatarBrl(partida.valorPremioAtual)} (${formatarMultiplicador(partida.multiplicadorAtual)})`
                      : `Cashout realizado: ${formatarBrl(partida.valorPremioAtual)} (${formatarMultiplicador(partida.multiplicadorAtual)})`}
                </div>
              )}
            </div>

            {/* Trilha Horizontal do Histórico de Cartas da Partida */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#A2B6AC]">
                <span>Cartas reveladas nesta rodada</span>
                <span className="font-mono">
                  {partida ? partida.cartasReveladas.length : 0} revelada(s)
                </span>
              </div>
              {partida && partida.cartasReveladas.length > 0 ? (
                <div className="flex items-center gap-2 overflow-x-auto rounded-xl border border-[#34414D] bg-[#0B141A] p-2">
                  {partida.cartasReveladas.map((c, idx) => {
                    const jogadaAnterior =
                      idx > 0 ? partida.jogadas[idx - 1] : undefined;
                    return (
                      <div
                        key={`${idx}-${c.codigo}`}
                        className="flex shrink-0 flex-col items-center gap-1"
                      >
                        <CartaMesa
                          carta={c}
                          tamanho="mini"
                          destaque={
                            jogadaAnterior
                              ? jogadaAnterior.tipo === 'PULAR'
                                ? 'neutro'
                                : jogadaAnterior.acertou
                                  ? 'vitoria'
                                  : 'derrota'
                              : 'neutro'
                          }
                        />
                        <span className="rounded bg-[#162229] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C8D8D0]">
                          {idx === 0
                            ? 'Início'
                            : jogadaAnterior?.tipo === 'PULAR'
                              ? 'Pulo'
                              : jogadaAnterior?.tipo === 'MAIOR'
                                ? '↑'
                                : '↓'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#34414D] bg-[#0B141A]/60 px-3 py-3 text-center text-xs text-[#9BB0AD]">
                  As cartas viradas e suas escolhas aparecerão aqui em sequência.
                </div>
              )}
            </div>
          </div>

          {/* Controles Colados à Direita / Abaixo */}
          <div className="flex flex-col justify-between border-t border-[#34414D] p-3 sm:p-5 lg:col-span-5 lg:border-t-0">
            <div className="space-y-3">
              {!token ? (
                <div className="space-y-3">
                  {regras && (
                    <ControlesAposta
                      idInput="valor-aposta-hilo-off"
                      rotulo="Valor da Aposta"
                      valor={valorApostado}
                      aoMudarValor={setValorApostado}
                      minimo={regras.limitesAposta.minima}
                      maximo={regras.limitesAposta.maxima}
                      saldoDisponivel={null}
                      atalhosBase={ATALHOS_VALOR}
                      desabilitado
                    />
                  )}
                  <Link
                    href="/entrar"
                    className={cn(
                      classesBotao({ variante: 'primario', tamanho: 'lg' }),
                      'w-full justify-center font-extrabold',
                    )}
                  >
                    Entrar para Jogar
                  </Link>
                </div>
              ) : emPartida && partida?.opcoesPalpite ? (
                <div className="space-y-3">
                  {/* Card de Prêmio Atual */}
                  <div className="rounded-xl border border-[#01DA7F]/35 bg-[#01DA7F]/10 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#A2B6AC]">
                        Prêmio atual para saque
                      </span>
                      <span className="font-mono text-base font-black text-[#01DA7F]">
                        {formatarBrl(partida.valorPremioAtual)}
                      </span>
                    </div>
                  </div>

                  {/* Dois Botões Grandes: MAIOR e MENOR */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={acaoEmCurso}
                      onClick={() => void lidarComPalpite('MAIOR')}
                      className="flex flex-col items-center justify-between gap-1.5 rounded-2xl border-2 border-[#01DA7F]/60 bg-[#01DA7F]/15 p-3 text-center transition hover:border-[#01DA7F] hover:bg-[#01DA7F]/25 active:scale-[0.98] disabled:opacity-60"
                    >
                      <span className="flex items-center gap-1 font-[family-name:var(--font-display)] text-base font-black text-[#3EFFAE]">
                        <ArrowUp className="h-5 w-5" />
                        MAIOR
                      </span>
                      <span className="text-[11px] font-semibold text-white">
                        {partida.opcoesPalpite.maior.rotulo}
                      </span>
                      <div className="flex w-full items-center justify-between rounded-lg bg-[#0B141A]/85 px-2 py-1 font-mono text-[11px]">
                        <span className="text-[#A2B6AC]">
                          {partida.opcoesPalpite.maior.probabilidadePercentual}%
                        </span>
                        <span className="font-bold text-[#01DA7F]">
                          {formatarMultiplicador(
                            partida.opcoesPalpite.maior.proximoMultiplicador,
                          )}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={acaoEmCurso}
                      onClick={() => void lidarComPalpite('MENOR')}
                      className="flex flex-col items-center justify-between gap-1.5 rounded-2xl border-2 border-rose-500/60 bg-rose-500/15 p-3 text-center transition hover:border-rose-400 hover:bg-rose-500/25 active:scale-[0.98] disabled:opacity-60"
                    >
                      <span className="flex items-center gap-1 font-[family-name:var(--font-display)] text-base font-black text-rose-300">
                        <ArrowDown className="h-5 w-5" />
                        MENOR
                      </span>
                      <span className="text-[11px] font-semibold text-white">
                        {partida.opcoesPalpite.menor.rotulo}
                      </span>
                      <div className="flex w-full items-center justify-between rounded-lg bg-[#0B141A]/85 px-2 py-1 font-mono text-[11px]">
                        <span className="text-[#A2B6AC]">
                          {partida.opcoesPalpite.menor.probabilidadePercentual}%
                        </span>
                        <span className="font-bold text-[#FFB800]">
                          {formatarMultiplicador(
                            partida.opcoesPalpite.menor.proximoMultiplicador,
                          )}
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Pular Carta e Sacar */}
                  <Botao
                    type="button"
                    variante="secundario"
                    tamanho="md"
                    larguraTotal
                    disabled={acaoEmCurso || partida.pulosRestantes <= 0}
                    onClick={() => void lidarComPular()}
                    className="font-bold"
                  >
                    <SkipForward className="h-4 w-4 text-[#FFB800]" />
                    Pular Carta ({partida.pulosRestantes} restante
                    {partida.pulosRestantes === 1 ? '' : 's'})
                  </Botao>

                  <Botao
                    type="button"
                    variante="primario"
                    tamanho="lg"
                    larguraTotal
                    disabled={acaoEmCurso || !partida.podeSacar}
                    onClick={() => void lidarComSaque()}
                    className="font-black shadow-[0_8px_25px_rgba(1,218,127,0.3)]"
                  >
                    <Sparkles className="h-4 w-4" />
                    {partida.podeSacar
                      ? `Sacar ${formatarBrl(partida.valorPremioAtual)}`
                      : 'Acerte 1 carta para sacar'}
                  </Botao>
                </div>
              ) : (
                <form onSubmit={lidarComIniciar} className="space-y-3">
                  {regras ? (
                    <ControlesAposta
                      idInput="valor-aposta-hilo"
                      rotulo="Valor da Aposta"
                      valor={valorApostado}
                      aoMudarValor={setValorApostado}
                      minimo={regras.limitesAposta.minima}
                      maximo={regras.limitesAposta.maxima}
                      saldoDisponivel={usuario?.saldoDisponivel ?? null}
                      atalhosBase={ATALHOS_VALOR}
                      desabilitado={acaoEmCurso}
                    />
                  ) : carregandoRegras ? (
                    <Esqueleto className="h-28 w-full rounded-xl bg-[#0B141A]" />
                  ) : null}

                  <Botao
                    type="submit"
                    variante="primario"
                    tamanho="lg"
                    larguraTotal
                    disabled={acaoEmCurso || carregandoRegras || !regras}
                    className="font-black shadow-[0_8px_25px_rgba(1,218,127,0.3)]"
                  >
                    <Trophy className="h-4 w-4" />
                    {acaoEmCurso
                      ? 'Embaralhando...'
                      : partida
                        ? 'Nova Partida'
                        : 'Dar as Cartas'}
                  </Botao>
                </form>
              )}
            </div>

            {/* Acordeão discreto de Auditoria SHA-256 */}
            {partida && (
              <details className="mt-4 rounded-xl border border-[#34414D] bg-[#0B141A] p-3 text-[11px] text-[#A2B6AC]">
                <summary className="flex cursor-pointer items-center justify-between font-semibold text-white">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#01DA7F]" />
                    Auditoria SHA-256 da Partida
                  </span>
                  <span className="text-[10px] text-[#01DA7F]">
                    {partida.sementeVerificacao ? 'Semente revelada' : 'Pré-rodada'}
                  </span>
                </summary>
                <div className="mt-2 space-y-1.5 break-all font-mono">
                  <p>
                    <span className="text-white/75">Hash: </span>
                    {partida.hashPartida}
                  </p>
                  {partida.sementeVerificacao && (
                    <p className="text-[#01DA7F]">
                      <span className="text-white/75">Semente: </span>
                      {partida.sementeVerificacao}
                    </p>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
      </Cartao>
    </ModalPalcoJogo>
  );
}
