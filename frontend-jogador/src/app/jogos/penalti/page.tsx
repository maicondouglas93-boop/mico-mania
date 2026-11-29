'use client';

import Link from 'next/link';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  History,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Target,
  Trophy,
  XCircle,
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
  chutarPenalti,
  DificuldadePenalti,
  ErroApi,
  iniciarPenalti,
  listarHistoricoPenalti,
  obterPartidaAtivaPenalti,
  obterRegrasPenalti,
  PartidaPenaltiPublica,
  RegrasPenalti,
  RodadaPenaltiRegistro,
  sacarPenalti,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarDataHora,
  formatarMultiplicador,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  tocarChutePenalti,
  tocarCliqueBotao,
  tocarDefesaPenalti,
  tocarFicha,
  tocarGolPenalti,
  tocarMoedas,
  tocarSelecao,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [1, 5, 10, 25, 50, 100];

const ROTULOS_DIFICULDADE: Record<DificuldadePenalti, string> = {
  FACIL: 'Fácil',
  MEDIO: 'Médio',
  DIFICIL: 'Difícil',
};

const DESCRICAO_DIFICULDADE: Record<DificuldadePenalti, string> = {
  FACIL: '1 defesa • 4 gols',
  MEDIO: '2 defesas • 3 gols',
  DIFICIL: '3 defesas • 2 gols',
};

interface ConfigAlvoVisual {
  indice: number;
  rotulo: string;
  curto: string;
  goleiroRotate: number;
  posicaoGrid: string;
}

const ALVOS_VISUAIS: readonly ConfigAlvoVisual[] = [
  {
    indice: 0,
    rotulo: 'Canto Sup. Esquerdo',
    curto: 'Sup. Esq.',
    goleiroRotate: -24,
    posicaoGrid: 'col-start-1 row-start-1',
  },
  {
    indice: 2,
    rotulo: 'Centro Alto',
    curto: 'Centro',
    goleiroRotate: 0,
    posicaoGrid: 'col-start-2 row-start-1',
  },
  {
    indice: 1,
    rotulo: 'Canto Sup. Direito',
    curto: 'Sup. Dir.',
    goleiroRotate: 24,
    posicaoGrid: 'col-start-3 row-start-1',
  },
  {
    indice: 3,
    rotulo: 'Canto Inf. Esquerdo',
    curto: 'Inf. Esq.',
    goleiroRotate: -32,
    posicaoGrid: 'col-start-1 row-start-2',
  },
  {
    indice: 4,
    rotulo: 'Canto Inf. Direito',
    curto: 'Inf. Dir.',
    goleiroRotate: 32,
    posicaoGrid: 'col-start-3 row-start-2',
  },
];

const MAPA_ALVOS = new Map<number, ConfigAlvoVisual>(
  ALVOS_VISUAIS.map((item) => [item.indice, item]),
);

type DesfechoAnimado = {
  tipo: 'GOL' | 'DEFESA';
  alvoChute: number;
  defesas: number[];
  multiplicador: number;
  chave: number;
};

export default function PaginaPenaltiMico() {
  useAudioJogo('penalti');
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasPenalti | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [partida, setPartida] = useState<PartidaPenaltiPublica | null>(null);
  const [historico, setHistorico] = useState<RodadaPenaltiRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [dificuldade, setDificuldade] = useState<DificuldadePenalti>('MEDIO');
  const [valorApostado, setValorApostado] = useState('10');
  const [acaoEmCurso, setAcaoEmCurso] = useState(false);
  const [alvoSelecionado, setAlvoSelecionado] = useState<number | null>(null);
  const [desfechoAnimado, setDesfechoAnimado] = useState<DesfechoAnimado | null>(
    null,
  );
  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [multiplicadorCelebrado, setMultiplicadorCelebrado] = useState(1);
  const [erro, setErro] = useState<string | null>(null);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const alvoRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const baseBolaRef = useRef<HTMLDivElement | null>(null);
  const baseGoleiroRef = useRef<HTMLDivElement | null>(null);
  const [deltaBola, setDeltaBola] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [deltaGoleiro, setDeltaGoleiro] = useState<{
    x: number;
    y: number;
    rotate: number;
  } | null>(null);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  const agendarTimer = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timersRef.current.push(t);
    return t;
  }, []);

  const carregarHistorico = useCallback(async () => {
    if (!token) return;
    setCarregandoHistorico(true);
    try {
      const dados = await listarHistoricoPenalti(token, 1, 8);
      setHistorico(dados.itens);
    } catch {
      // Silencioso no carregamento inicial
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    let ativo = true;
    void obterRegrasPenalti()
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
          setErro('Não foi possível carregar as regras do Pênalti do Mico.');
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
    void obterPartidaAtivaPenalti(token)
      .then((res) => {
        if (!ativo) return;
        if (res.partida) {
          setPartida(res.partida);
          setDificuldade(res.partida.dificuldade);
          setValorApostado(String(res.partida.valorApostado));
        }
      })
      .catch(() => {
        // Silencioso se não houver partida ativa
      });

    void carregarHistorico();
    return () => {
      ativo = false;
    };
  }, [token, carregarHistorico]);

  const emPartida = partida?.status === 'EM_ANDAMENTO';
  const dificuldadeExibida = partida?.dificuldade ?? dificuldade;
  const tabelaAtual = useMemo(
    () =>
      regras?.dificuldades.find((d) => d.dificuldade === dificuldadeExibida) ??
      regras?.dificuldades[1] ??
      null,
    [regras, dificuldadeExibida],
  );

  async function lidarComIniciar(evento?: React.FormEvent) {
    evento?.preventDefault();
    if (!token || !regras || acaoEmCurso || emPartida) return;

    const valorNum = Number(valorApostado);
    if (
      !Number.isFinite(valorNum) ||
      valorNum < regras.limitesAposta.minima ||
      valorNum > regras.limitesAposta.maxima
    ) {
      setErro(
        `Informe um valor entre ${formatarBrl(regras.limitesAposta.minima)} e ${formatarBrl(regras.limitesAposta.maxima)}.`,
      );
      return;
    }

    tocarFicha();
    setErro(null);
    setAcaoEmCurso(true);
    setDesfechoAnimado(null);
    setAlvoSelecionado(null);
    setMostrarCelebracao(false);

    try {
      const resposta = await iniciarPenalti(token, {
        valorApostado: valorNum,
        dificuldade,
        chaveIdempotencia: `web-penalti-${crypto.randomUUID()}`,
      });
      setPartida(resposta.partida);
      atualizarSaldoLocal(resposta.saldo);
    } catch (err) {
      const msg =
        err instanceof ErroApi
          ? err.message
          : 'Erro ao iniciar disputa de pênaltis.';
      setErro(msg);
      notificar({ tipo: 'erro', titulo: 'Falha ao iniciar', descricao: msg });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  async function lidarComChute(alvo: number) {
    if (!token || !partida || !emPartida || acaoEmCurso) return;

    // Resposta visual/sonora imediata ao clicar no canto (0ms)
    tocarChutePenalti();
    setErro(null);
    setAcaoEmCurso(true);
    setAlvoSelecionado(alvo);
    setDesfechoAnimado(null);

    try {
      const resposta = await chutarPenalti(token, {
        partidaId: partida.id,
        alvo,
      });

      setPartida(resposta.partida);
      atualizarSaldoLocal(resposta.saldo);

      const ultimaDefesa =
        resposta.partida.defesasReveladas[
          resposta.partida.defesasReveladas.length - 1
        ] ?? [];

      if (resposta.partida.status === 'DERROTA_DEFESA') {
        tocarDefesaPenalti();
        setDesfechoAnimado({
          tipo: 'DEFESA',
          alvoChute: alvo,
          defesas: ultimaDefesa,
          multiplicador: 0,
          chave: Date.now(),
        });
        notificar({
          tipo: 'aviso',
          titulo: 'O Mico defendeu!',
          descricao: 'O goleiro acertou o canto. Tente outra disputa.',
        });
        void carregarHistorico();
      } else if (resposta.partida.status === 'VITORIA_COMPLETA') {
        tocarGolPenalti(resposta.partida.golsMarcados);
        tocarVitoria(true);
        tocarMoedas();
        setDesfechoAnimado({
          tipo: 'GOL',
          alvoChute: alvo,
          defesas: ultimaDefesa,
          multiplicador: resposta.partida.multiplicadorAtual,
          chave: Date.now(),
        });
        setMultiplicadorCelebrado(resposta.partida.multiplicadorAtual);
        setMostrarCelebracao(true);
        agendarTimer(() => setMostrarCelebracao(false), 3200);
        notificar({
          tipo: 'sucesso',
          titulo: '5/5 GOLS! Vitória Máxima!',
          descricao: `${formatarBrl(resposta.partida.valorPremioAtual)} creditados (${formatarMultiplicador(resposta.partida.multiplicadorAtual)}).`,
        });
        void carregarHistorico();
      } else {
        tocarGolPenalti(resposta.partida.golsMarcados);
        setDesfechoAnimado({
          tipo: 'GOL',
          alvoChute: alvo,
          defesas: ultimaDefesa,
          multiplicador: resposta.partida.multiplicadorAtual,
          chave: Date.now(),
        });
        agendarTimer(() => {
          setAlvoSelecionado(null);
          setDesfechoAnimado(null);
        }, 760);
      }
    } catch (err) {
      setAlvoSelecionado(null);
      const msg =
        err instanceof ErroApi ? err.message : 'Erro ao registrar cobrança.';
      setErro(msg);
      notificar({ tipo: 'erro', titulo: 'Erro na cobrança', descricao: msg });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  async function lidarComSaque() {
    if (!token || !partida || !emPartida || acaoEmCurso || partida.golsMarcados < 1) {
      return;
    }

    tocarCliqueBotao();
    setErro(null);
    setAcaoEmCurso(true);

    try {
      const resposta = await sacarPenalti(token, { partidaId: partida.id });
      setPartida(resposta.partida);
      atualizarSaldoLocal(resposta.saldo);
      tocarMoedas();
      tocarVitoria(resposta.partida.multiplicadorAtual >= 5);
      setMultiplicadorCelebrado(resposta.partida.multiplicadorAtual);
      setMostrarCelebracao(true);
      agendarTimer(() => setMostrarCelebracao(false), 2600);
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

  function chutarAleatorio() {
    if (!emPartida || acaoEmCurso) return;
    const alvoAleatorio = Math.floor(Math.random() * 5);
    void lidarComChute(alvoAleatorio);
  }

  // Posição alvo da bola: dispara junto com a luva do goleiro ao receber o desfecho
  const alvoBolaAtual = desfechoAnimado?.alvoChute ?? null;
  const preparandoChute = alvoSelecionado !== null && !desfechoAnimado;

  // Posição do goleiro quando acaba de mergulhar
  const indiceMergulhoPrincipal =
    desfechoAnimado && desfechoAnimado.defesas.length > 0
      ? desfechoAnimado.tipo === 'DEFESA'
        ? desfechoAnimado.alvoChute
        : desfechoAnimado.defesas[0]!
      : null;

  const medirDeltaAteAlvo = useCallback(
    (origemEl: HTMLElement | null, alvoIndice: number | null) => {
      const alvoEl = alvoIndice !== null ? alvoRefs.current[alvoIndice] : null;
      if (!origemEl || !alvoEl) return null;
      const rOrigem = origemEl.getBoundingClientRect();
      const rAlvo = alvoEl.getBoundingClientRect();
      return {
        x: rAlvo.left + rAlvo.width / 2 - (rOrigem.left + rOrigem.width / 2),
        y: rAlvo.top + rAlvo.height / 2 - (rOrigem.top + rOrigem.height / 2),
      };
    },
    [],
  );

  useLayoutEffect(() => {
    const atualizarDeltas = () => {
      const novoDeltaBola = medirDeltaAteAlvo(baseBolaRef.current, alvoBolaAtual);
      if (novoDeltaBola && desfechoAnimado?.tipo === 'DEFESA') {
        setDeltaBola({ x: novoDeltaBola.x, y: novoDeltaBola.y + 8 });
      } else {
        setDeltaBola(novoDeltaBola);
      }

      const novoDeltaGoleiro = medirDeltaAteAlvo(
        baseGoleiroRef.current,
        indiceMergulhoPrincipal,
      );
      if (novoDeltaGoleiro && indiceMergulhoPrincipal !== null) {
        const cfg = MAPA_ALVOS.get(indiceMergulhoPrincipal);
        setDeltaGoleiro({
          x: novoDeltaGoleiro.x,
          y: novoDeltaGoleiro.y,
          rotate: cfg?.goleiroRotate ?? 0,
        });
      } else {
        setDeltaGoleiro(null);
      }
    };

    atualizarDeltas();
    if (alvoBolaAtual === null && indiceMergulhoPrincipal === null) return;

    window.addEventListener('resize', atualizarDeltas);
    return () => {
      window.removeEventListener('resize', atualizarDeltas);
    };
  }, [
    alvoBolaAtual,
    indiceMergulhoPrincipal,
    desfechoAnimado?.tipo,
    medirDeltaAteAlvo,
  ]);

  const conteudoAuxiliar = (
    <div className="space-y-4">
      <Cartao className="border-[#34414D] bg-[#162229]">
        <CabecalhoCartao>
          <TituloCartao className="flex items-center gap-2 text-base text-white">
            <History className="h-4 w-4 text-[#01DA7F]" />
            Últimas Disputas — Pênalti do Mico
          </TituloCartao>
        </CabecalhoCartao>
        <div className="p-4 pt-1">
          {!token ? (
            <EstadoVazio
              titulo="Entre na sua conta"
              descricao="Faça login para acompanhar suas cobranças e resultados."
            />
          ) : carregandoHistorico ? (
            <EsqueletoTabela linhas={4} />
          ) : historico.length === 0 ? (
            <EstadoVazio
              titulo="Nenhuma disputa ainda"
              descricao="Bata sua primeira cobrança para registrar no histórico."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#34414D] text-[#A2B6AC]">
                    <th className="py-2 pr-3 font-semibold">Horário</th>
                    <th className="py-2 pr-3 font-semibold">Dificuldade</th>
                    <th className="py-2 pr-3 font-semibold">Gols</th>
                    <th className="py-2 pr-3 font-semibold">Aposta</th>
                    <th className="py-2 pr-3 font-semibold">Mult.</th>
                    <th className="py-2 text-right font-semibold">Prêmio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#34414D]/60">
                  {historico.map((rodada) => {
                    const ganhou = rodada.valorPremio > 0;
                    const dif = rodada.entradaAposta?.dificuldade ?? 'MEDIO';
                    const gols = rodada.resultadoSorteio?.golsMarcados ?? 0;
                    return (
                      <tr key={rodada.id} className="text-[#E8F8F0]">
                        <td className="py-2 pr-3 font-mono text-[11px] text-[#A2B6AC]">
                          {formatarDataHora(rodada.criadoEm)}
                        </td>
                        <td className="py-2 pr-3">
                          {ROTULOS_DIFICULDADE[dif] ?? dif}
                        </td>
                        <td className="py-2 pr-3 font-mono">{gols}/5</td>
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
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
              <ShieldCheck className="h-4 w-4 text-[#01DA7F]" />
              Multiplicadores e Auditoria (RTP {regras.rtpTeoricoPercentual}%)
            </h3>
          </div>
          <div className="space-y-2 text-xs text-[#A2B6AC]">
            {regras.dificuldades.map((tab) => (
              <div
                key={tab.dificuldade}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#34414D]/70 bg-[#0B141A] px-3 py-2"
              >
                <span className="font-bold text-white">
                  {ROTULOS_DIFICULDADE[tab.dificuldade]} ({tab.gols}/5)
                </span>
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                  {tab.multiplicadores.map((m, idx) => (
                    <span
                      key={idx}
                      className="rounded bg-[#162229] px-1.5 py-0.5 text-[#D5F108]"
                    >
                      {idx + 1}º: {formatarMultiplicador(m)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {partida && (
            <div className="mt-3 space-y-1 rounded-xl border border-[#34414D]/70 bg-[#0B141A] p-3 font-mono text-[11px] text-[#A2B6AC]">
              <p className="truncate">
                <span className="text-white/70">Hash SHA-256: </span>
                {partida.hashPartida}
              </p>
              {partida.sementeVerificacao && (
                <p className="truncate text-[#01DA7F]">
                  <span className="text-white/70">Semente revelada: </span>
                  {partida.sementeVerificacao}
                </p>
              )}
            </div>
          )}
        </Cartao>
      )}
    </div>
  );

  return (
    <ModalPalcoJogo
      titulo={regras?.nomeExibicao ?? 'Pênalti do Mico'}
      subtitulo={`${ROTULOS_DIFICULDADE[dificuldadeExibida]} • 5 cobranças (${tabelaAtual ? DESCRICAO_DIFICULDADE[dificuldadeExibida] : '3 gols / 2 defesas'})`}
      selo="NOVO"
      imagem="/imagens/jogo-penalti.jpg"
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

      {/* Console Unificado: Estádio + Controles */}
      <Cartao className="overflow-hidden border-[#34414D] bg-[#162229]">
        <div className="grid items-stretch lg:grid-cols-12 lg:divide-x lg:divide-[#34414D]">
          {/* Palco do Estádio */}
          <div className="flex flex-col justify-between p-2.5 sm:p-4 lg:col-span-7">
            {/* Escada das 5 Cobranças */}
            <div className="mb-2.5 grid grid-cols-5 gap-1.5">
              {Array.from({ length: 5 }, (_, idx) => {
                const multPasso = tabelaAtual?.multiplicadores[idx] ?? 1;
                const jaMarcou = Boolean(partida && idx < partida.golsMarcados);
                const defendidoAqui = Boolean(
                  partida?.status === 'DERROTA_DEFESA' &&
                    idx === partida.golsMarcados,
                );
                const cobrancaAtual = Boolean(
                  emPartida && idx === partida.golsMarcados,
                );

                return (
                  <div
                    key={idx}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl border px-1 py-1.5 text-center transition',
                      jaMarcou
                        ? 'border-[#01DA7F] bg-[#01DA7F]/20 text-[#3EFFAE] shadow-[0_0_12px_rgba(1,218,127,0.2)]'
                        : defendidoAqui
                          ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                          : cobrancaAtual
                            ? 'border-[#D5F108] bg-[#D5F108]/15 text-[#D5F108] ring-1 ring-[#D5F108]/50'
                            : 'border-[#34414D] bg-[#0B141A]/85 text-[#9BB0A5]',
                    )}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">
                      {idx + 1}º Chute
                    </span>
                    <span className="tabular-nums font-mono text-[11px] font-extrabold sm:text-xs">
                      {formatarMultiplicador(multPasso)}
                    </span>
                  </div>
                );
              })}
            </div>

            {carregandoRegras ? (
              <Esqueleto className="h-[250px] w-full rounded-2xl bg-[#0B141A] sm:h-[290px]" />
            ) : (
              /* Campo e Trave Iluminada */
              <div className="relative overflow-hidden rounded-2xl border border-[#34414D] bg-gradient-to-b from-[#07111E] via-[#0B2621] to-[#11422C] p-3 pb-5 sm:p-4 sm:pb-6">
                {/* Holofotes do estádio */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 left-1/4 h-28 w-28 rounded-full bg-[#01DA7F]/15 blur-2xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 right-1/4 h-28 w-28 rounded-full bg-[#D5F108]/15 blur-2xl"
                />

                {/* Barra de Info Rápida sobre o Gol */}
                <div className="relative z-10 mb-2 flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-white">
                    <Trophy className="h-3.5 w-3.5 text-[#D5F108]" />
                    {emPartida
                      ? `Cobrança ${(partida?.golsMarcados ?? 0) + 1} de 5 — Escolha um canto`
                      : partida?.status === 'VITORIA_COMPLETA'
                        ? `5/5 Gols! Prêmio ${formatarBrl(partida.valorPremioAtual)}`
                        : partida?.status === 'CASHOUT'
                          ? `Sacou ${formatarBrl(partida.valorPremioAtual)}!`
                          : partida?.status === 'DERROTA_DEFESA'
                            ? 'O goleiro Mico defendeu!'
                            : 'Inicie a disputa para bater'}
                  </span>
                  <span className="rounded-full border border-[#34414D] bg-[#090F1F]/80 px-2 py-0.5 font-mono text-[10px] font-bold text-[#01DA7F]">
                    {emPartida
                      ? `Atual ${formatarMultiplicador(partida.multiplicadorAtual)}`
                      : `Até ${formatarMultiplicador(tabelaAtual?.multiplicadores[4] ?? 1)}`}
                  </span>
                </div>

                {/* Estrutura do Gol (Traves + Rede + 5 Alvos + Goleiro) */}
                <div className="relative mx-auto max-w-[420px] overflow-visible rounded-t-2xl border-4 border-b-0 border-white/85 bg-[#06121A]/75 p-2.5 shadow-[inset_0_0_24px_rgba(1,218,127,0.12)] sm:p-3.5">
                  {/* Textura de rede sutil */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
                      backgroundSize: '18px 18px',
                    }}
                  />

                  {/* Grade de 5 alvos + Goleiro */}
                  <div className="relative z-10 grid grid-cols-3 grid-rows-2 gap-2 sm:gap-2.5">
                    {ALVOS_VISUAIS.map((alvoCfg) => {
                      const selecionandoAgora =
                        preparandoChute && alvoSelecionado === alvoCfg.indice;
                      const ehAlvoChute =
                        alvoSelecionado === alvoCfg.indice ||
                        desfechoAnimado?.alvoChute === alvoCfg.indice;
                      const goleiroDefendeuAqui = Boolean(
                        desfechoAnimado?.defesas.includes(alvoCfg.indice) ||
                          (partida?.status === 'DERROTA_DEFESA' &&
                            (partida.defesasReveladas[partida.golsMarcados]?.includes(
                              alvoCfg.indice,
                            ) ||
                              partida.alvoDefendido === alvoCfg.indice)),
                      );
                      const marcadoGolAqui = Boolean(
                        desfechoAnimado?.tipo === 'GOL' &&
                          desfechoAnimado.alvoChute === alvoCfg.indice,
                      );
                      const clicavel = emPartida && !acaoEmCurso;

                      return (
                        <button
                          key={alvoCfg.indice}
                          ref={(el) => {
                            alvoRefs.current[alvoCfg.indice] = el;
                          }}
                          type="button"
                          disabled={!clicavel}
                          onClick={() => void lidarComChute(alvoCfg.indice)}
                          aria-label={`Chutar no ${alvoCfg.rotulo}`}
                          className={cn(
                            alvoCfg.posicaoGrid,
                            'group relative flex h-14 flex-col items-center justify-center rounded-xl border text-center transition-all sm:h-16',
                            marcadoGolAqui
                              ? 'border-[#01DA7F] bg-[#01DA7F]/30 text-[#3EFFAE] shadow-[0_0_18px_rgba(1,218,127,0.4)]'
                              : goleiroDefendeuAqui && ehAlvoChute
                                ? 'border-rose-400 bg-rose-500/30 text-rose-200 shadow-[0_0_18px_rgba(244,63,94,0.35)]'
                                : goleiroDefendeuAqui
                                  ? 'border-rose-500/50 bg-rose-950/50 text-rose-300'
                                  : selecionandoAgora
                                    ? 'border-[#D5F108] bg-[#D5F108]/15 text-[#D5F108] ring-1 ring-[#D5F108]/60'
                                    : clicavel
                                      ? 'cursor-pointer border-[#D5F108]/55 bg-[#0D1E26]/85 text-white hover:scale-[1.03] hover:border-[#01DA7F] hover:bg-[#133330] active:scale-95'
                                      : 'border-[#34414D]/75 bg-[#0A151D]/70 text-white/45',
                          )}
                        >
                          {marcadoGolAqui ? (
                            <CheckCircle2 className="h-5 w-5 text-[#01DA7F]" />
                          ) : goleiroDefendeuAqui ? (
                            <XCircle className="h-5 w-5 text-rose-400" />
                          ) : (
                            <Target
                              className={cn(
                                'h-4 w-4 transition sm:h-5 sm:w-5',
                                clicavel
                                  ? 'text-[#D5F108] group-hover:scale-110 group-hover:text-[#01DA7F]'
                                  : 'text-white/30',
                              )}
                            />
                          )}
                          <span className="mt-0.5 text-[10px] font-bold leading-tight">
                            {alvoCfg.curto}
                          </span>
                        </button>
                      );
                    })}

                    {/* Goleiro Mico central (linha 2, coluna 2) */}
                    <div
                      ref={baseGoleiroRef}
                      className="col-start-2 row-start-2 flex items-center justify-center"
                    >
                      <motion.div
                        animate={
                          deltaGoleiro
                            ? {
                                x: deltaGoleiro.x,
                                y: deltaGoleiro.y,
                                rotate: deltaGoleiro.rotate,
                                scale: 1.06,
                              }
                            : {
                                x: 0,
                                y: emPartida ? [0, -3, 0] : 0,
                                rotate: 0,
                                scale: 1,
                              }
                        }
                        transition={
                          deltaGoleiro
                            ? desfechoAnimado?.tipo === 'DEFESA'
                              ? { type: 'spring', stiffness: 440, damping: 24, delay: 0 }
                              : { type: 'spring', stiffness: 320, damping: 22, delay: 0.04 }
                            : { duration: 1.4, repeat: emPartida ? Infinity : 0 }
                        }
                        className="pointer-events-none relative z-20 flex flex-col items-center"
                      >
                        <div
                          className={cn(
                            'flex h-12 w-12 items-center justify-center rounded-full border-2 text-2xl shadow-lg sm:h-14 sm:w-14',
                            desfechoAnimado?.tipo === 'DEFESA'
                              ? 'border-rose-400 bg-rose-500/25'
                              : desfechoAnimado?.tipo === 'GOL'
                                ? 'border-[#01DA7F] bg-[#01DA7F]/20'
                                : 'border-[#D5F108]/70 bg-[#122630]',
                          )}
                          title="Goleiro Mico"
                        >
                          <span aria-hidden="true">🧤</span>
                        </div>
                        {!deltaGoleiro && (
                          <span className="mt-0.5 rounded bg-[#090F1F]/80 px-1.5 text-[9px] font-extrabold uppercase tracking-wider text-[#D5F108]">
                            Goleiro
                          </span>
                        )}
                      </motion.div>
                    </div>
                  </div>
                </div>

                {/* Linha do Gol + Gramado + Marca do Pênalti + Bola Animada */}
                <div className="relative mx-auto flex h-20 max-w-[420px] flex-col items-center justify-end border-t-2 border-white/60 pt-2">
                  {/* Marca da cal */}
                  <div
                    aria-hidden="true"
                    className="h-2 w-4 rounded-full bg-white/60"
                  />

                  {/* Base estacionária da Bola de Futebol Animada */}
                  <div
                    ref={baseBolaRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-1.5 left-1/2 z-30 flex h-10 w-10 -translate-x-1/2 items-center justify-center"
                  >
                    <motion.div
                      animate={
                        deltaBola
                          ? {
                              x: deltaBola.x,
                              y: deltaBola.y,
                              scale: 0.72,
                              rotate: 360,
                            }
                          : preparandoChute
                            ? {
                                x: 0,
                                y: 4,
                                scale: 1.12,
                                rotate: 0,
                              }
                            : {
                                x: 0,
                                y: 0,
                                scale: 1,
                                rotate: 0,
                              }
                      }
                      transition={
                        deltaBola
                          ? desfechoAnimado?.tipo === 'DEFESA'
                            ? { type: 'spring', stiffness: 360, damping: 22, delay: 0.04 }
                            : { type: 'spring', stiffness: 420, damping: 22, delay: 0 }
                          : { type: 'spring', stiffness: 460, damping: 24 }
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#D5F108] bg-[#090F1F] text-xl shadow-[0_0_20px_rgba(1,218,127,0.45)]"
                    >
                      ⚽
                    </motion.div>
                  </div>

                  {/* Banner flutuante instantâneo de Gol / Defesa */}
                  <AnimatePresence>
                    {desfechoAnimado && (
                      <motion.div
                        key={desfechoAnimado.chave}
                        initial={{ opacity: 0, scale: 0.8, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={
                          desfechoAnimado.tipo === 'DEFESA'
                            ? { duration: 0.16, delay: 0.1 }
                            : { duration: 0.16, delay: 0.08 }
                        }
                        className={cn(
                          'pointer-events-none absolute top-2 z-30 rounded-full px-4 py-1 font-[family-name:var(--font-display)] text-sm font-extrabold shadow-xl',
                          desfechoAnimado.tipo === 'GOL'
                            ? 'bg-[#01DA7F] text-[#090F1F]'
                            : 'bg-rose-500 text-white',
                        )}
                      >
                        {desfechoAnimado.tipo === 'GOL'
                          ? `GOOOOL! ${formatarMultiplicador(desfechoAnimado.multiplicador)}`
                          : 'DEFENDEU!'}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>

          {/* Controles Colados ao Palco */}
          <div className="border-t border-[#34414D] p-2.5 sm:p-4 lg:col-span-5 lg:border-t-0">
            <form onSubmit={lidarComIniciar} className="space-y-3">
              {/* Botão Principal / Saque */}
              <div className="flex items-center gap-2">
                {!token ? (
                  <Link
                    href="/entrar"
                    className={cn(
                      classesBotao({ variante: 'primario', tamanho: 'lg' }),
                      'flex-1 justify-center font-extrabold',
                    )}
                  >
                    Entrar para Jogar
                  </Link>
                ) : emPartida ? (
                  <>
                    <Botao
                      type="button"
                      variante="primario"
                      tamanho="lg"
                      disabled={acaoEmCurso || (partida?.golsMarcados ?? 0) < 1}
                      onClick={() => void lidarComSaque()}
                      className="flex-1 font-extrabold"
                    >
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      Sacar {formatarBrl(partida?.valorPremioAtual ?? 0)}
                    </Botao>
                    <button
                      type="button"
                      disabled={acaoEmCurso}
                      onClick={chutarAleatorio}
                      className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-xl border border-[#34414D] bg-[#0B141A] px-3 text-xs font-bold text-[#D5F108] transition hover:border-[#D5F108] disabled:opacity-60"
                    >
                      <Shuffle className="h-4 w-4" />
                      <span>Aleatório</span>
                    </button>
                  </>
                ) : (
                  <Botao
                    type="submit"
                    variante="primario"
                    tamanho="lg"
                    larguraTotal
                    disabled={acaoEmCurso || carregandoRegras || !regras}
                    className="font-extrabold"
                  >
                    {acaoEmCurso
                      ? 'Preparando disputa...'
                      : partida
                        ? 'Nova Disputa'
                        : 'Iniciar Disputa'}
                  </Botao>
                )}
              </div>

              {/* Resumo ativo da disputa */}
              {emPartida && partida && (
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#01DA7F]/35 bg-[#01DA7F]/10 p-2.5 text-xs">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-[#A2B6AC]">
                      Gols marcados
                    </span>
                    <span className="font-mono text-sm font-extrabold text-white">
                      {partida.golsMarcados} / 5
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] font-semibold uppercase text-[#A2B6AC]">
                      Próximo gol
                    </span>
                    <span className="font-mono text-sm font-extrabold text-[#D5F108]">
                      {partida.proximoMultiplicador
                        ? formatarMultiplicador(partida.proximoMultiplicador)
                        : 'Máximo'}
                    </span>
                  </div>
                </div>
              )}

              {/* Controles de Aposta */}
              {regras ? (
                <ControlesAposta
                  idInput="valor-aposta-penalti"
                  rotulo="Valor da Aposta"
                  valor={valorApostado}
                  aoMudarValor={setValorApostado}
                  minimo={regras.limitesAposta.minima}
                  maximo={regras.limitesAposta.maxima}
                  saldoDisponivel={usuario?.saldoDisponivel ?? null}
                  atalhosBase={ATALHOS_VALOR}
                  desabilitado={emPartida || acaoEmCurso}
                />
              ) : (
                <Esqueleto className="h-24 w-full rounded-xl bg-[#0B141A]" />
              )}

              {/* Seleção de Dificuldade */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-[#A2B6AC]">
                  Dificuldade do Goleiro
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['FACIL', 'MEDIO', 'DIFICIL'] as DificuldadePenalti[]).map(
                    (opcao) => {
                      const selecionada = dificuldadeExibida === opcao;
                      return (
                        <button
                          key={opcao}
                          type="button"
                          disabled={emPartida || acaoEmCurso}
                          onClick={() => {
                            tocarSelecao();
                            setDificuldade(opcao);
                            if (partida && partida.status !== 'EM_ANDAMENTO') {
                              setPartida(null);
                              setDesfechoAnimado(null);
                              setAlvoSelecionado(null);
                            }
                          }}
                          className={cn(
                            'rounded-xl border px-2 py-2 text-center transition disabled:opacity-60',
                            selecionada
                              ? 'border-[#01DA7F] bg-[#01DA7F]/20 text-[#3EFFAE]'
                              : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC] hover:border-[#01DA7F]/50 hover:text-white',
                          )}
                        >
                          <span className="block text-xs font-extrabold">
                            {ROTULOS_DIFICULDADE[opcao]}
                          </span>
                          <span className="block text-[9px] opacity-80">
                            {DESCRICAO_DIFICULDADE[opcao]}
                          </span>
                        </button>
                      );
                    },
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      </Cartao>
    </ModalPalcoJogo>
  );
}
