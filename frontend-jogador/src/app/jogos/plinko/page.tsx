'use client';

import Image from 'next/image';
import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, History, Sparkles, Zap } from 'lucide-react';
import { CelebracaoPremio } from '@/componentes/CelebracaoPremio';
import { ControlesAposta } from '@/componentes/ControlesAposta';
import {
  Alerta,
  Badge,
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
  apostarPlinko,
  ErroApi,
  LinhasPlinko,
  listarHistoricoPlinko,
  obterRegrasPlinko,
  PassoPlinko,
  RegrasPlinko,
  RiscoPlinko,
  RodadaPlinkoRegistro,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarDataHora,
  formatarMultiplicador,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  tocarCliqueBotao,
  tocarDerrotaSuave,
  tocarParadaRolo,
  tocarTickRolo,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [1, 5, 10, 25, 50, 100];

const ROTULOS_RISCO: Record<RiscoPlinko, string> = {
  BAIXO: 'Baixo',
  MEDIO: 'Médio',
  ALTO: 'Alto',
};

const LARGURA_SVG = 600;
const ALTURA_SVG = 396;
const TOPO_PIRAMIDE_Y = 38;
const BASE_PIRAMIDE_Y = 332;
const CENTRO_X = LARGURA_SVG / 2;

interface PontoPino {
  linha: number;
  coluna: number;
  x: number;
  y: number;
  chave: string;
}

interface GeometriaPlinko {
  dx: number;
  dy: number;
  raioPino: number;
  raioBola: number;
  pinos: PontoPino[];
  slotsX: number[];
  slotLargura: number;
  slotY: number;
}

interface BolinhaEmVoo {
  id: string;
  caminho: PassoPlinko[];
  indiceSlot: number;
  x: number;
  y: number;
  pinoAtual: string | null;
}

function construirGeometria(linhas: LinhasPlinko): GeometriaPlinko {
  const maxPinos = linhas + 2;
  const larguraUtil = LARGURA_SVG - 44;
  const dx = larguraUtil / Math.max(1, maxPinos - 1);
  const dy = (BASE_PIRAMIDE_Y - TOPO_PIRAMIDE_Y) / Math.max(1, linhas - 1);
  const raioPino = linhas === 16 ? 3.8 : linhas === 12 ? 4.8 : 6;
  const raioBola = linhas === 16 ? 7 : linhas === 12 ? 8.8 : 10.5;

  const pinos: PontoPino[] = [];
  for (let r = 0; r < linhas; r += 1) {
    const qtd = r + 3;
    const y = TOPO_PIRAMIDE_Y + r * dy;
    const inicioX = CENTRO_X - ((qtd - 1) / 2) * dx;
    for (let c = 0; c < qtd; c += 1) {
      pinos.push({
        linha: r,
        coluna: c,
        x: inicioX + c * dx,
        y,
        chave: `${r}-${c}`,
      });
    }
  }

  const slotsX: number[] = [];
  for (let k = 0; k <= linhas; k += 1) {
    slotsX.push(CENTRO_X + (k - linhas / 2) * dx);
  }

  return {
    dx,
    dy,
    raioPino,
    raioBola,
    pinos,
    slotsX,
    slotLargura: Math.max(20, dx * 0.88),
    slotY: BASE_PIRAMIDE_Y + 18,
  };
}

function gerarPontosTrajetoria(
  linhas: LinhasPlinko,
  caminho: PassoPlinko[],
  geometria: GeometriaPlinko,
): { x: number; y: number; pinoChave: string | null }[] {
  const pontos: { x: number; y: number; pinoChave: string | null }[] = [
    { x: CENTRO_X, y: 14, pinoChave: null },
  ];

  let direitas = 0;
  for (let r = 0; r < linhas; r += 1) {
    const xPino = CENTRO_X + (direitas - r / 2) * geometria.dx;
    const yPino = TOPO_PIRAMIDE_Y + r * geometria.dy - geometria.raioBola * 0.8;
    const pinoColuna = direitas + 1;
    pontos.push({
      x: xPino,
      y: yPino,
      pinoChave: `${r}-${pinoColuna}`,
    });
    if (caminho[r] === 'D') {
      direitas += 1;
    }
  }

  const xFinal = geometria.slotsX[direitas] ?? CENTRO_X;
  pontos.push({
    x: xFinal,
    y: geometria.slotY + 12,
    pinoChave: null,
  });

  return pontos;
}

function obterEstiloSlot(multiplicador: number, ativo: boolean) {
  if (multiplicador >= 10) {
    return ativo
      ? 'fill-[#D5F108] stroke-white text-[#090F1F]'
      : 'fill-[#F59E0B] stroke-[#FDE68A]/50 text-[#090F1F]';
  }
  if (multiplicador >= 2) {
    return ativo
      ? 'fill-[#D5F108] stroke-white text-[#090F1F]'
      : 'fill-[#01DA7F] stroke-[#01DA7F]/60 text-[#090F1F]';
  }
  if (multiplicador >= 1) {
    return ativo
      ? 'fill-[#01DA7F] stroke-white text-[#090F1F]'
      : 'fill-[#1B3A32] stroke-[#01DA7F]/45 text-[#E8F8F0]';
  }
  return ativo
    ? 'fill-[#3B4E5C] stroke-[#01DA7F] text-white'
    : 'fill-[#23313A] stroke-[#34414D] text-[#A8B6C2]';
}

export default function PaginaPlinko() {
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasPlinko | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaPlinkoRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [linhas, setLinhas] = useState<LinhasPlinko>(12);
  const [risco, setRisco] = useState<RiscoPlinko>('MEDIO');
  const [modoTurbo, setModoTurbo] = useState(false);
  const [valorApostado, setValorApostado] = useState('10');

  const [bolinhas, setBolinhas] = useState<BolinhaEmVoo[]>([]);
  const [pinosAcesos, setPinosAcesos] = useState<Record<string, number>>({});
  const [slotPulsando, setSlotPulsando] = useState<number | null>(null);
  const [ultimaRodada, setUltimaRodada] = useState<RodadaPlinkoRegistro | null>(
    null,
  );
  const [ultimosResultados, setUltimosResultados] = useState<
    { id: string; multiplicador: number; ganhou: boolean }[]
  >([]);
  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [enviandoAposta, setEnviandoAposta] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const animacoesRef = useRef<number[]>([]);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const frames = animacoesRef.current;
    const timers = timersRef.current;
    return () => {
      frames.forEach((id) => cancelAnimationFrame(id));
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    let ativo = true;
    void obterRegrasPlinko()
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
          setErro('Não foi possível carregar as regras do Plinko Mico.');
        }
      })
      .finally(() => {
        if (ativo) setCarregandoRegras(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const carregarHistorico = useCallback(async () => {
    if (!token) return;
    setCarregandoHistorico(true);
    try {
      const dados = await listarHistoricoPlinko(token, 1, 8);
      setHistorico(dados.itens);
    } catch {
      // Silencioso em histórico inicial
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    void carregarHistorico();
  }, [carregarHistorico]);

  const geometria = useMemo(() => construirGeometria(linhas), [linhas]);

  const multiplicadoresAtuais = useMemo(() => {
    const tabela = regras?.tabelas[String(linhas)]?.[risco]?.multiplicadores;
    if (tabela && tabela.length === linhas + 1) {
      return tabela;
    }
    return Array.from({ length: linhas + 1 }, () => 1);
  }, [regras, linhas, risco]);

  const configuracaoTravada = bolinhas.length > 0;

  function iluminarPino(chave: string) {
    const agora = Date.now();
    setPinosAcesos((prev) => ({ ...prev, [chave]: agora }));
    const timer = setTimeout(() => {
      setPinosAcesos((prev) => {
        if (prev[chave] !== agora) return prev;
        const copia = { ...prev };
        delete copia[chave];
        return copia;
      });
    }, 220);
    timersRef.current.push(timer);
  }

  function animarBolinha(
    id: string,
    caminho: PassoPlinko[],
    indiceSlot: number,
    linhasUsadas: LinhasPlinko,
    aoFinalizar: () => void,
  ) {
    const geom = construirGeometria(linhasUsadas);
    const pontos = gerarPontosTrajetoria(linhasUsadas, caminho, geom);
    const msPorSegmento = modoTurbo ? 46 : 112;
    const inicio = performance.now();
    let ultimoIndicePino = 0;

    setBolinhas((prev) => [
      ...prev,
      {
        id,
        caminho,
        indiceSlot,
        x: pontos[0].x,
        y: pontos[0].y,
        pinoAtual: null,
      },
    ]);

    const passo = (agora: number) => {
      const decorrido = agora - inicio;
      const totalSegmentos = pontos.length - 1;
      const progressoGlobal = decorrido / msPorSegmento;
      const segIndex = Math.min(totalSegmentos - 1, Math.floor(progressoGlobal));
      const t = Math.min(1, Math.max(0, progressoGlobal - segIndex));

      const p0 = pontos[segIndex];
      const p1 = pontos[segIndex + 1];

      // Arco suave simulando quique entre pinos
      const interpX = p0.x + (p1.x - p0.x) * t;
      const arco =
        segIndex > 0 && segIndex < totalSegmentos ? Math.sin(t * Math.PI) * -9 : 0;
      const interpY = p0.y + (p1.y - p0.y) * (t * t * 0.35 + t * 0.65) + arco;

      if (segIndex + 1 > ultimoIndicePino && p1.pinoChave) {
        ultimoIndicePino = segIndex + 1;
        iluminarPino(p1.pinoChave);
        if (!modoTurbo || segIndex % 2 === 0) {
          tocarTickRolo();
        }
      }

      setBolinhas((prev) =>
        prev.map((b) =>
          b.id === id
            ? { ...b, x: interpX, y: interpY, pinoAtual: p1.pinoChave }
            : b,
        ),
      );

      if (progressoGlobal < totalSegmentos) {
        const frameId = requestAnimationFrame(passo);
        animacoesRef.current.push(frameId);
      } else {
        setBolinhas((prev) => prev.filter((b) => b.id !== id));
        aoFinalizar();
      }
    };

    const frameId = requestAnimationFrame(passo);
    animacoesRef.current.push(frameId);
  }

  async function soltarBola(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !regras || enviandoAposta) return;

    const valorNum = Number(valorApostado);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErro('Informe um valor de aposta válido.');
      return;
    }

    setErro(null);
    setEnviandoAposta(true);
    setMostrarCelebracao(false);
    tocarCliqueBotao();

    try {
      const resp = await apostarPlinko(token, {
        linhas,
        risco,
        valorApostado: valorNum,
      });

      const rodada = resp.rodada;
      setEnviandoAposta(false);

      animarBolinha(
        rodada.id,
        rodada.caminho,
        rodada.indiceSlot,
        rodada.linhas,
        () => {
          atualizarSaldoLocal(resp.saldo);
          setUltimaRodada(rodada);
          setSlotPulsando(rodada.indiceSlot);
          setUltimosResultados((prev) =>
            [
              {
                id: rodada.id,
                multiplicador: rodada.multiplicadorAplicado,
                ganhou: rodada.ganhou,
              },
              ...prev,
            ].slice(0, 8),
          );
          setHistorico((prev) => [rodada, ...prev].slice(0, 8));

          const timerSlot = setTimeout(() => setSlotPulsando(null), 550);
          timersRef.current.push(timerSlot);

          tocarParadaRolo(rodada.indiceSlot);
          if (rodada.multiplicadorAplicado >= 3) {
            tocarVitoria(rodada.multiplicadorAplicado >= 10);
            setMostrarCelebracao(true);
            const timerCelebracao = setTimeout(
              () => setMostrarCelebracao(false),
              2600,
            );
            timersRef.current.push(timerCelebracao);
            notificar({
              titulo: `${formatarMultiplicador(rodada.multiplicadorAplicado)} no Plinko Mico!`,
              descricao: `Você recebeu ${formatarBrl(rodada.valorPremio)} na hora.`,
              tipo: 'sucesso',
            });
          } else if (rodada.ganhou) {
            tocarVitoria(false);
          } else {
            tocarDerrotaSuave();
          }
        },
      );
    } catch (err) {
      setEnviandoAposta(false);
      const mensagem =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível concluir sua jogada.';
      setErro(mensagem);
      notificar({
        titulo: 'Erro na aposta',
        descricao: mensagem,
        tipo: 'erro',
      });
    }
  }

  return (
    <div className="space-y-2.5 pb-6 sm:space-y-4">
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={(ultimaRodada?.multiplicadorAplicado ?? 0) >= 10}
      />

      {/* Cabeçalho enxuto em linha única */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <Link
            href="/"
            className={cn(
              classesBotao({ variante: 'secundario', tamanho: 'sm' }),
              'h-8 border-[#34414D] bg-[#162229] px-2.5 text-xs text-[#A2B6AC] hover:text-white',
            )}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Lobby
          </Link>
          <div className="flex items-center gap-2">
            <div className="relative h-8 w-8 overflow-hidden rounded-lg border border-[#01DA7F]/40 bg-[#162229]">
              <Image
                src="/imagens/jogo-plinko.jpg"
                alt="Plinko Mico"
                fill
                sizes="32px"
                className="object-cover"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                {regras?.nomeExibicao ?? 'Plinko Mico'}
              </h1>
              <Badge variante="ouro">NOVO</Badge>
            </div>
          </div>
        </div>

        {(ultimaRodada || ultimosResultados.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {ultimaRodada && (
              <div className="flex items-center gap-1.5 rounded-lg border border-[#34414D] bg-[#162229] px-2.5 py-1">
                <span className="text-[11px] text-[#A2B6AC]">Último:</span>
                <span
                  className={cn(
                    'font-mono text-xs font-bold',
                    ultimaRodada.ganhou ? 'text-[#01DA7F]' : 'text-stone-300',
                  )}
                >
                  {formatarMultiplicador(ultimaRodada.multiplicadorAplicado)}
                </span>
              </div>
            )}
            {ultimosResultados.slice(0, 5).map((item) => (
              <span
                key={item.id}
                className={cn(
                  'rounded-full px-2 py-0.5 font-mono text-[11px] font-bold',
                  item.multiplicador >= 10
                    ? 'bg-[#D5F108] text-[#090F1F]'
                    : item.ganhou
                      ? 'border border-[#01DA7F]/40 bg-[#01DA7F]/20 text-[#01DA7F]'
                      : 'border border-[#34414D] bg-[#0B141A] text-[#A2B6AC]',
                )}
              >
                {formatarMultiplicador(item.multiplicador)}
              </span>
            ))}
          </div>
        )}
      </div>

      {erro && <Alerta variante="erro">{erro}</Alerta>}

      {/* Console Unificado: Pirâmide + Controles Colados */}
      <Cartao className="overflow-hidden border-[#34414D] bg-[#162229]">
        <div className="grid lg:grid-cols-12 lg:divide-x lg:divide-[#34414D]">
          {/* Área da Pirâmide Plinko */}
          <div className="p-2.5 sm:p-3.5 lg:col-span-7">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-[#A2B6AC]">
              <span className="flex items-center gap-1.5 font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5 text-[#D5F108]" />
                Pirâmide Plinko
              </span>
              <span className="font-mono text-[#A2B6AC]">
                {linhas} linhas • Risco {ROTULOS_RISCO[risco]}
              </span>
            </div>

            {carregandoRegras ? (
              <Esqueleto className="h-[250px] w-full rounded-xl bg-[#0B141A] sm:h-[340px]" />
            ) : (
              <div className="relative overflow-hidden rounded-xl border border-[#34414D] bg-gradient-to-b from-[#090F1F] via-[#0E1A20] to-[#0B141A] p-1.5 sm:p-3">
                <svg
                  viewBox={`0 0 ${LARGURA_SVG} ${ALTURA_SVG}`}
                  className="mx-auto block h-auto max-h-[34svh] w-full max-w-[540px] select-none sm:max-h-none"
                  role="img"
                  aria-label="Tabuleiro Plinko Mico"
                >
                  <defs>
                    <radialGradient id="brilhoBolaPlinko" cx="35%" cy="30%" r="65%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="45%" stopColor="#D5F108" />
                      <stop offset="100%" stopColor="#01DA7F" />
                    </radialGradient>
                    <filter id="glowPlinko" x="-50%" y="-50%" width="200%" height="200%">
                      <feGaussianBlur stdDeviation="3.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Marcador de lançamento superior */}
                  <circle
                    cx={CENTRO_X}
                    cy={14}
                    r={5.5}
                    fill="#01DA7F"
                    fillOpacity={0.25}
                    stroke="#01DA7F"
                    strokeWidth={1.5}
                  />

                  {/* Pinos da pirâmide */}
                  {geometria.pinos.map((pino) => {
                    const aceso = Boolean(pinosAcesos[pino.chave]);
                    return (
                      <g key={pino.chave}>
                        {aceso && (
                          <circle
                            cx={pino.x}
                            cy={pino.y}
                            r={geometria.raioPino * 2.4}
                            fill="#D5F108"
                            fillOpacity={0.35}
                          />
                        )}
                        <circle
                          cx={pino.x}
                          cy={pino.y}
                          r={geometria.raioPino}
                          fill={aceso ? '#D5F108' : '#E2F5EC'}
                          fillOpacity={aceso ? 1 : 0.9}
                        />
                      </g>
                    );
                  })}

                  {/* Bolinhas em movimento */}
                  {bolinhas.map((bola) => (
                    <g key={bola.id} filter="url(#glowPlinko)">
                      <circle
                        cx={bola.x}
                        cy={bola.y}
                        r={geometria.raioBola}
                        fill="url(#brilhoBolaPlinko)"
                        stroke="#FFFFFF"
                        strokeWidth={1.5}
                      />
                    </g>
                  ))}

                  {/* Compartimentos de multiplicador na base */}
                  {multiplicadoresAtuais.map((mult, idx) => {
                    const cx = geometria.slotsX[idx] ?? CENTRO_X;
                    const ativo = slotPulsando === idx;
                    const largura = geometria.slotLargura;
                    const altura = linhas === 16 ? 26 : 30;
                    const y = geometria.slotY + (ativo ? 4 : 0);
                    const fontSize = linhas === 16 ? 8.5 : linhas === 12 ? 10 : 11.5;

                    return (
                      <g key={idx}>
                        <rect
                          x={cx - largura / 2}
                          y={y}
                          width={largura}
                          height={altura}
                          rx={6}
                          strokeWidth={ativo ? 2 : 1}
                          className={cn(
                            'transition-all duration-150',
                            obterEstiloSlot(mult, ativo),
                          )}
                        />
                        <text
                          x={cx}
                          y={y + altura / 2 + 3.5}
                          textAnchor="middle"
                          fontSize={fontSize}
                          fontWeight={700}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          fill={
                            mult >= 2 || ativo
                              ? '#090F1F'
                              : mult >= 1
                                ? '#E8F8F0'
                                : '#CBD5E1'
                          }
                        >
                          {mult >= 100 ? `${Math.round(mult)}x` : `${mult}x`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {/* Área de Controles Colada ao Tabuleiro */}
          <div className="border-t border-[#34414D] p-2.5 sm:p-4 lg:col-span-5 lg:border-t-0">
            <form onSubmit={soltarBola} className="space-y-2.5 sm:space-y-3.5">
              {/* Barra de Ação Principal Imediatamente Junto da Pirâmide */}
              <div className="flex items-center gap-2">
                {token ? (
                  <Botao
                    type="submit"
                    disabled={enviandoAposta || carregandoRegras || !regras}
                    className="flex-1 py-2.5 text-sm font-extrabold"
                  >
                    {enviandoAposta ? 'Lançando bola...' : 'Soltar Bola'}
                  </Botao>
                ) : (
                  <Link
                    href="/entrar"
                    className={cn(
                      classesBotao({ variante: 'primario', tamanho: 'md' }),
                      'flex-1 justify-center py-2.5 text-sm font-extrabold',
                    )}
                  >
                    Entrar para Jogar
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    tocarCliqueBotao();
                    setModoTurbo((v) => !v);
                  }}
                  aria-pressed={modoTurbo}
                  className={cn(
                    'flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition',
                    modoTurbo
                      ? 'border-[#D5F108] bg-[#D5F108]/20 text-[#D5F108]'
                      : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC] hover:text-white',
                  )}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Turbo</span>
                </button>
              </div>

              {/* Valor da Aposta */}
              {regras ? (
                <ControlesAposta
                  idInput="valor-aposta-plinko"
                  rotulo="Valor"
                  valor={valorApostado}
                  aoMudarValor={setValorApostado}
                  minimo={regras.limitesAposta.minima}
                  maximo={regras.limitesAposta.maxima}
                  saldoDisponivel={usuario?.saldoDisponivel ?? null}
                  atalhosBase={ATALHOS_VALOR}
                  desabilitado={enviandoAposta}
                />
              ) : (
                <Esqueleto className="h-20 w-full rounded-xl bg-[#0B141A]" />
              )}

              {/* Risco e Linhas em Linha Compacta */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-[#A2B6AC]">
                    Risco
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['BAIXO', 'MEDIO', 'ALTO'] as RiscoPlinko[]).map((opcao) => {
                      const selecionado = risco === opcao;
                      return (
                        <button
                          key={opcao}
                          type="button"
                          disabled={configuracaoTravada}
                          onClick={() => {
                            tocarCliqueBotao();
                            setRisco(opcao);
                          }}
                          className={cn(
                            'rounded-lg border px-1.5 py-1.5 text-[11px] font-bold transition disabled:opacity-60',
                            selecionado
                              ? 'border-[#01DA7F] bg-[#01DA7F]/20 text-[#01DA7F]'
                              : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC] hover:border-[#01DA7F]/50 hover:text-white',
                          )}
                        >
                          {ROTULOS_RISCO[opcao]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-[#A2B6AC]">
                    Linhas
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {([8, 12, 16] as LinhasPlinko[]).map((qtd) => {
                      const selecionado = linhas === qtd;
                      return (
                        <button
                          key={qtd}
                          type="button"
                          disabled={configuracaoTravada}
                          onClick={() => {
                            tocarCliqueBotao();
                            setLinhas(qtd);
                          }}
                          className={cn(
                            'rounded-lg border px-1.5 py-1.5 font-mono text-[11px] font-bold transition disabled:opacity-60',
                            selecionado
                              ? 'border-[#D5F108] bg-[#D5F108]/15 text-[#D5F108]'
                              : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC] hover:border-[#D5F108]/50 hover:text-white',
                          )}
                        >
                          {qtd}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </Cartao>

      {/* Histórico Recente */}
      <Cartao className="border-[#34414D] bg-[#162229]">
        <CabecalhoCartao className="pb-2">
          <TituloCartao className="flex items-center gap-2 text-base text-white">
            <History className="h-4 w-4 text-[#01DA7F]" />
            Histórico Recente
          </TituloCartao>
        </CabecalhoCartao>
        <div className="p-4 pt-1">
          {!token ? (
            <EstadoVazio
              titulo="Entre na sua conta"
              descricao="Faça login para acompanhar suas jogadas no Plinko Mico."
            />
          ) : carregandoHistorico ? (
            <EsqueletoTabela linhas={4} />
          ) : historico.length === 0 ? (
            <EstadoVazio
              titulo="Nenhuma jogada ainda"
              descricao="Solte a primeira bola na pirâmide para ver seu histórico aqui."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#34414D] text-[#A2B6AC]">
                    <th className="py-2 pr-3 font-semibold">Horário</th>
                    <th className="py-2 pr-3 font-semibold">Configuração</th>
                    <th className="py-2 pr-3 font-semibold">Aposta</th>
                    <th className="py-2 pr-3 font-semibold">Multiplicador</th>
                    <th className="py-2 text-right font-semibold">Prêmio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#34414D]/60">
                  {historico.map((rodada) => (
                    <tr key={rodada.id} className="text-[#E8F8F0]">
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-[#A2B6AC]">
                        {formatarDataHora(rodada.criadoEm)}
                      </td>
                      <td className="py-2.5 pr-3">
                        {rodada.linhas}L • {ROTULOS_RISCO[rodada.risco]}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        {formatarBrl(rodada.valorApostado)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={cn(
                            'rounded-md px-2 py-0.5 font-mono text-[11px] font-bold',
                            rodada.ganhou
                              ? 'bg-[#01DA7F]/20 text-[#01DA7F]'
                              : 'bg-[#0B141A] text-[#A2B6AC]',
                          )}
                        >
                          {formatarMultiplicador(rodada.multiplicadorAplicado)}
                        </span>
                      </td>
                      <td
                        className={cn(
                          'py-2.5 text-right font-mono font-bold',
                          rodada.ganhou ? 'text-[#01DA7F]' : 'text-[#A2B6AC]',
                        )}
                      >
                        {formatarBrl(rodada.valorPremio)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Cartao>
    </div>
  );
}
