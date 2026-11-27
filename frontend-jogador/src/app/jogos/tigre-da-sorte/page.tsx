'use client';

import Image from 'next/image';
import Link from 'next/link';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Flame,
  History,
  Info,
  Sparkles,
  Zap,
} from 'lucide-react';
import { CelebracaoPremio, ValorAnimado } from '@/componentes/CelebracaoPremio';
import { ControlesAposta } from '@/componentes/ControlesAposta';
import { IconeSimboloTigre } from '@/componentes/SimbolosJogosSvg';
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
  girarTigre,
  listarHistoricoTigre,
  obterRegrasTigre,
  RegrasTigreDaSorte,
  RodadaTigreDaSorteRegistro,
  SimboloTigre,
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
  tocarDerrotaSuave,
  tocarParadaRolo,
  tocarTickRolo,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [0.5, 1, 5, 10, 25, 50];

const TODOS_SIMBOLOS_TIGRE: SimboloTigre[] = [
  'WILD',
  'LINGOTE',
  'AMULETO',
  'SACO_MOEDAS',
  'ENVELOPE',
  'FOGOS',
  'LARANJA',
];

const GRADE_INICIAL: SimboloTigre[] = [
  'LINGOTE',
  'WILD',
  'LINGOTE',
  'AMULETO',
  'WILD',
  'SACO_MOEDAS',
  'ENVELOPE',
  'FOGOS',
  'LARANJA',
];

const LINHAS_MAPA = [
  { numero: 1, rotulo: 'Topo', indices: [0, 1, 2] },
  { numero: 2, rotulo: 'Centro', indices: [3, 4, 5] },
  { numero: 3, rotulo: 'Base', indices: [6, 7, 8] },
  { numero: 4, rotulo: 'Diag. ↘', indices: [0, 4, 8] },
  { numero: 5, rotulo: 'Diag. ↗', indices: [2, 4, 6] },
];

const VISUAL_SIMBOLO: Record<
  SimboloTigre,
  { rotulo: string; classe: string }
> = {
  WILD: {
    rotulo: 'WILD',
    classe:
      'border-amber-400/80 bg-gradient-to-b from-amber-500/25 via-[#2a1410] to-[#120b09] text-amber-200',
  },
  LINGOTE: {
    rotulo: 'Lingote',
    classe:
      'border-yellow-500/45 bg-gradient-to-b from-yellow-500/15 to-[#120e0b] text-yellow-200',
  },
  AMULETO: {
    rotulo: 'Amuleto',
    classe:
      'border-emerald-500/45 bg-gradient-to-b from-emerald-500/15 to-[#0e1411] text-emerald-200',
  },
  SACO_MOEDAS: {
    rotulo: 'Saco',
    classe:
      'border-amber-600/45 bg-gradient-to-b from-amber-500/12 to-[#130e0b] text-amber-200',
  },
  ENVELOPE: {
    rotulo: 'Envelope',
    classe:
      'border-rose-500/45 bg-gradient-to-b from-rose-600/15 to-[#140d0e] text-rose-200',
  },
  FOGOS: {
    rotulo: 'Fogos',
    classe:
      'border-orange-500/45 bg-gradient-to-b from-orange-500/15 to-[#140e0b] text-orange-200',
  },
  LARANJA: {
    rotulo: 'Laranja',
    classe:
      'border-orange-400/35 bg-gradient-to-b from-orange-400/10 to-[#130e0b] text-amber-100',
  },
};

function pontoCelula(indice: number): { x: number; y: number } {
  const coluna = indice % 3;
  const linha = Math.floor(indice / 3);
  const coords = [47, 150, 253];
  return {
    x: coords[coluna] ?? 150,
    y: coords[linha] ?? 150,
  };
}

export default function PaginaTigreDaSorte() {
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasTigreDaSorte | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaTigreDaSorteRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [valorApostado, setValorApostado] = useState('5');
  const [modoTurbo, setModoTurbo] = useState(false);
  const [modalRegrasAberto, setModalRegrasAberto] = useState(false);

  const [gradeExibida, setGradeExibida] = useState<SimboloTigre[]>(GRADE_INICIAL);
  const [colunasGirando, setColunasGirando] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [colunasPousando, setColunasPousando] = useState<
    [boolean, boolean, boolean]
  >([false, false, false]);

  const [ultimaRodada, setUltimaRodada] =
    useState<RodadaTigreDaSorteRegistro | null>(null);
  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [girando, setGirando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const intervaloRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const limparTemporizadores = useCallback(() => {
    if (intervaloRef.current) {
      clearInterval(intervaloRef.current);
      intervaloRef.current = null;
    }
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => limparTemporizadores();
  }, [limparTemporizadores]);

  useEffect(() => {
    let ativo = true;
    void obterRegrasTigre()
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

  const carregarHistorico = useCallback(async () => {
    if (!token) return;
    setCarregandoHistorico(true);
    try {
      const resp = await listarHistoricoTigre(token, 1, 10);
      setHistorico(resp.itens);
    } catch {
      // Silencioso caso a sessão expire
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    void carregarHistorico();
  }, [carregarHistorico]);

  const indicesVencedores = new Set<number>(
    ultimaRodada?.resultadoSorteio.linhasVencedoras.flatMap((l) => l.indices) ??
      [],
  );
  const linhasPremiadasChaves = new Set<string>(
    ultimaRodada?.resultadoSorteio.linhasVencedoras.map((l) =>
      l.indices.join(','),
    ) ?? [],
  );
  const simbolosPremiados = new Set<SimboloTigre>(
    ultimaRodada?.resultadoSorteio.linhasVencedoras.map(
      (l) => l.simboloPremiado,
    ) ?? [],
  );

  async function lidarComGiro(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) {
      setErro('Entre na sua conta para jogar o Tigre da Sorte.');
      return;
    }
    if (girando) return;

    limparTemporizadores();
    tocarCliqueBotao();
    setErro(null);
    setMostrarCelebracao(false);
    setUltimaRodada(null);
    setGirando(true);
    setColunasGirando([true, true, true]);
    setColunasPousando([false, false, false]);

    let estadoColunas: [boolean, boolean, boolean] = [true, true, true];
    let passoTick = 0;

    intervaloRef.current = setInterval(() => {
      passoTick += 1;
      if (passoTick % 2 === 0) {
        tocarTickRolo();
      }
      setGradeExibida((atual) =>
        atual.map((s, idx) => {
          const col = idx % 3;
          if (!estadoColunas[col]) return s;
          const indiceSimbolo =
            (passoTick + idx * 2) % TODOS_SIMBOLOS_TIGRE.length;
          return TODOS_SIMBOLOS_TIGRE[indiceSimbolo]!;
        }),
      );
    }, 65);

    try {
      const resposta = await girarTigre(token, {
        valorApostado: Number(valorApostado),
        chaveIdempotencia: `tigre-web-${crypto.randomUUID()}`,
      });

      const gradeFinal = resposta.rodada.resultadoSorteio.grade;
      const atrasos = modoTurbo ? [140, 260, 390] : [360, 700, 1060];

      atrasos.forEach((atraso, colIdx) => {
        const timer = setTimeout(() => {
          estadoColunas = estadoColunas.map((v, i) =>
            i === colIdx ? false : v,
          ) as [boolean, boolean, boolean];

          setColunasGirando([...estadoColunas] as [boolean, boolean, boolean]);
          setGradeExibida((atual) =>
            atual.map((s, idx) => (idx % 3 === colIdx ? gradeFinal[idx]! : s)),
          );
          setColunasPousando((atual) =>
            atual.map((v, i) => (i === colIdx ? true : v)) as [
              boolean,
              boolean,
              boolean,
            ],
          );
          tocarParadaRolo(colIdx);

          if (colIdx === 2) {
            limparTemporizadores();
            atualizarSaldoLocal(resposta.saldo);
            setUltimaRodada(resposta.rodada);
            setHistorico((atual) => [resposta.rodada, ...atual].slice(0, 10));
            setGirando(false);

            if (resposta.rodada.resultadoSorteio.ganhou) {
              const ehEpico =
                resposta.rodada.resultadoSorteio.bonusTelaCheia10x ||
                resposta.rodada.multiplicadorAplicado >= 15;
              setMostrarCelebracao(true);
              tocarVitoria(ehEpico);
              if (resposta.rodada.resultadoSorteio.bonusTelaCheia10x) {
                notificar({
                  tipo: 'sucesso',
                  titulo: 'Bônus Tela Cheia 10× ativado!',
                  descricao: `Prêmio total de ${formatarBrl(resposta.rodada.valorPremio)} creditado.`,
                });
              }
              const timerCeleb = setTimeout(
                () => setMostrarCelebracao(false),
                2600,
              );
              timersRef.current.push(timerCeleb);
            } else {
              tocarDerrotaSuave();
            }
          }
        }, atraso);

        timersRef.current.push(timer);
      });
    } catch (err) {
      limparTemporizadores();
      setColunasGirando([false, false, false]);
      setGirando(false);
      const mensagemErro =
        err instanceof ErroApi ? err.message : 'Erro ao executar giro.';
      setErro(mensagemErro);
      notificar({
        tipo: 'erro',
        titulo: 'Não foi possível girar',
        descricao: mensagemErro,
      });
    }
  }

  const bonusAtivo = Boolean(ultimaRodada?.resultadoSorteio.bonusTelaCheia10x);
  const apostaMinima = regras?.limitesAposta.minima ?? 0.5;
  const apostaMaxima = regras?.limitesAposta.maxima ?? 500;
  const valorAtual = Number(valorApostado) || 0;
  const simboloWild = regras?.simbolos.find((s) => s.simbolo === 'WILD');

  return (
    <div className="space-y-3 sm:space-y-8">
      <CelebracaoPremio ativo={mostrarCelebracao} epico={bonusAtivo} />

      {/* Cabeçalho do Jogo */}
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
            <h1 className="truncate font-[family-name:var(--font-display)] text-base font-extrabold text-[#f6f1e9]">
              {regras?.nomeExibicao || 'Tigre da Sorte 3×3'}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Botao
              variante={modoTurbo ? 'primario' : 'secundario'}
              tamanho="sm"
              aria-pressed={modoTurbo}
              onClick={() => {
                tocarCliqueBotao();
                setModoTurbo((v) => !v);
              }}
              className="h-8 px-2 text-xs"
            >
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              Turbo
            </Botao>
            <Botao
              variante="secundario"
              tamanho="sm"
              onClick={() => {
                tocarCliqueBotao();
                setModalRegrasAberto(true);
              }}
              className="h-8 px-2 text-xs"
            >
              <BookOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              Regras
            </Botao>
          </div>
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
              src="/imagens/jogo-tigre-da-sorte.jpg"
              alt="Tigre da Sorte 3x3"
              width={60}
              height={60}
              className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-amber-400/50"
            />
            <div className="min-w-0">
              <h1 className="truncate font-[family-name:var(--font-display)] text-xl font-extrabold text-[#f6f1e9] sm:text-2xl">
                {regras?.nomeExibicao || 'Tigre da Sorte 3×3'}
              </h1>
              {carregandoRegras ? (
                <Esqueleto className="mt-1.5 h-4 w-56" />
              ) : (
                <p className="text-xs text-[#9e9386]">
                  5 linhas • Coringa WILD • Bônus Tela Cheia 10× • RTP{' '}
                  {regras
                    ? formatarPercentual(regras.rtpTeoricoPercentual, 2)
                    : '96,86%'}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Botao
              variante={modoTurbo ? 'primario' : 'secundario'}
              tamanho="sm"
              aria-pressed={modoTurbo}
              onClick={() => {
                tocarCliqueBotao();
                setModoTurbo((v) => !v);
              }}
            >
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              Turbo {modoTurbo ? 'ON' : 'OFF'}
            </Botao>

            <Botao
              variante="secundario"
              tamanho="sm"
              onClick={() => {
                tocarCliqueBotao();
                setModalRegrasAberto(true);
              }}
            >
              <BookOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              Regras e Linhas
            </Botao>
          </div>
        </div>
      </div>

      {/* Área Principal: Gabinete + Tabela de Pagamentos */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Gabinete 3x3 */}
        <div className="min-w-0 space-y-3 rounded-3xl border border-amber-400/30 bg-gradient-to-b from-[#201212] via-[#150f0f] to-[#0e0b0a] p-3 shadow-[var(--shadow-elevated)] sm:space-y-5 sm:p-6 lg:col-span-7">
          {/* Topo Bônus 10x */}
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] transition sm:px-3.5 sm:py-2.5 sm:text-xs',
              bonusAtivo
                ? 'anim-pulso-premio border-amber-300 bg-gradient-to-r from-amber-500/25 via-orange-500/20 to-amber-500/25 text-amber-100'
                : 'border-amber-500/20 bg-black/35 text-amber-200',
            )}
          >
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-bold uppercase tracking-wider">
              <Flame className="h-4 w-4 shrink-0 text-orange-400" aria-hidden="true" />
              Tela Cheia 10×{' '}
              <span className="tabular-nums font-mono text-amber-300">
                (até{' '}
                {formatarMultiplicador(regras?.multiplicadorMaximoTotal ?? 2500)})
              </span>
            </span>
            <Badge variante="neutro" className="font-mono text-[10px]">
              5 linhas
            </Badge>
          </div>

          {/* Moldura da Grade 3x3 */}
          <div className="rounded-2xl border border-amber-500/30 bg-[#090706]/95 p-2.5 shadow-inner sm:p-5">
            <div className="relative mx-auto w-full max-w-[272px] sm:max-w-[440px]">
              <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
                {gradeExibida.map((simbolo, indice) => {
                  const col = indice % 3;
                  const visual = VISUAL_SIMBOLO[simbolo];
                  const teveVitoria =
                    !girando && Boolean(ultimaRodada?.resultadoSorteio.ganhou);
                  const premiada = teveVitoria && indicesVencedores.has(indice);
                  const apagada = teveVitoria && !premiada;
                  const estaGirando = colunasGirando[col];
                  const acabouPousar = !estaGirando && colunasPousando[col];

                  return (
                    <div
                      key={indice}
                      className={cn(
                        'relative flex aspect-square flex-col items-center justify-center rounded-2xl border p-2 transition duration-200',
                        visual.classe,
                        estaGirando && 'anim-rolo-girando',
                        acabouPousar && 'anim-pouso-rolo',
                        premiada &&
                          'anim-pulso-premio scale-[1.02] border-amber-300 ring-2 ring-amber-300/80',
                        apagada && 'opacity-45',
                      )}
                    >
                      <IconeSimboloTigre
                        simbolo={simbolo}
                        className="h-11 w-11 sm:h-16 sm:w-16"
                      />
                      <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-stone-200 sm:text-[11px]">
                        {visual.rotulo}
                      </span>
                    </div>
                  );
                })}
              </div>

              {!girando &&
                ultimaRodada &&
                ultimaRodada.resultadoSorteio.linhasVencedoras.length > 0 && (
                  <svg
                    viewBox="0 0 300 300"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    {ultimaRodada.resultadoSorteio.linhasVencedoras.map((linha) => {
                      const p1 = pontoCelula(linha.indices[0]);
                      const p2 = pontoCelula(linha.indices[2]);
                      return (
                        <g key={linha.linha}>
                          <line
                            x1={p1.x}
                            y1={p1.y}
                            x2={p2.x}
                            y2={p2.y}
                            stroke="#f59e0b"
                            strokeWidth="10"
                            strokeLinecap="round"
                            opacity="0.28"
                            className="anim-tracar-linha"
                          />
                          <line
                            x1={p1.x}
                            y1={p1.y}
                            x2={p2.x}
                            y2={p2.y}
                            stroke="#fde047"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                            opacity="0.92"
                            className="anim-tracar-linha"
                          />
                        </g>
                      );
                    })}
                  </svg>
                )}
            </div>

            {/* Legenda das 5 Linhas */}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1 sm:mt-3.5 sm:gap-1.5">
              {LINHAS_MAPA.map((linha) => {
                const premiada =
                  !girando && linhasPremiadasChaves.has(linha.indices.join(','));
                return (
                  <span
                    key={linha.numero}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-semibold transition',
                      premiada
                        ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                        : 'border-[#251f1a] bg-[#120e0c] text-[#8f8477]',
                    )}
                  >
                    <span className="font-mono text-amber-300/90">
                      L{linha.numero}
                    </span>
                    <span>{linha.rotulo}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Resultado da Rodada */}
          <div aria-live="polite">
            <AnimatePresence mode="wait">
              {ultimaRodada && !girando && (
                <motion.div
                  key={ultimaRodada.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className={cn(
                    'rounded-xl border p-4 text-center',
                    ultimaRodada.resultadoSorteio.bonusTelaCheia10x
                      ? 'anim-pulso-premio border-amber-300 bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-amber-500/20 text-amber-100'
                      : ultimaRodada.resultadoSorteio.ganhou
                        ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-200'
                        : 'border-[#2a231e] bg-[#0d0b09]/90 text-[#c9beb0]',
                  )}
                >
                  {ultimaRodada.resultadoSorteio.bonusTelaCheia10x && (
                    <p className="mb-1 text-xs font-extrabold uppercase tracking-widest text-amber-300">
                      BÔNUS TELA CHEIA 10× ATIVADO!
                    </p>
                  )}
                  <p className="font-[family-name:var(--font-display)] text-base font-extrabold sm:text-lg">
                    {ultimaRodada.resultadoSorteio.ganhou ? (
                      <>
                        {ultimaRodada.resultadoSorteio.linhasVencedoras.length}{' '}
                        linha(s) premiada(s) —{' '}
                        <ValorAnimado valor={ultimaRodada.valorPremio} />!
                      </>
                    ) : (
                      'Nenhuma linha fechada neste giro'
                    )}
                  </p>
                  <p className="tabular-nums mt-1 font-mono text-xs text-[#b5aa9c]">
                    Multiplicador:{' '}
                    {formatarMultiplicador(ultimaRodada.multiplicadorAplicado)} •
                    Lucro líquido:{' '}
                    <span
                      className={
                        ultimaRodada.lucroLiquido > 0
                          ? 'text-emerald-400'
                          : 'text-[#c9beb0]'
                      }
                    >
                      {ultimaRodada.lucroLiquido > 0 ? '+' : ''}
                      {formatarBrl(ultimaRodada.lucroLiquido)}
                    </span>
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Controles de Aposta + Ação */}
          <form onSubmit={lidarComGiro} className="flex flex-col gap-3 sm:gap-4">
            <div className="order-1 space-y-2 lg:order-2">
              {erro && <Alerta variante="erro">{erro}</Alerta>}

              {usuario ? (
                <Botao
                  type="submit"
                  variante="jogo"
                  tamanho="lg"
                  larguraTotal
                  carregando={girando}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {girando
                    ? 'Girando Tigre da Sorte...'
                    : `Girar (${formatarBrl(valorAtual)})`}
                </Botao>
              ) : (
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
              )}
            </div>

            <div className="order-2 lg:order-1">
              <ControlesAposta
                idInput="valorTigre"
                rotulo="Valor do Giro"
                valor={valorApostado}
                aoMudarValor={setValorApostado}
                minimo={apostaMinima}
                maximo={apostaMaxima}
                saldoDisponivel={usuario?.saldoDisponivel ?? null}
                atalhosBase={ATALHOS_VALOR}
                desabilitado={girando}
              />
            </div>
          </form>

          <Alerta variante="info">
            Grade 3×3 com sorteio auditado. O símbolo <strong>WILD</strong>{' '}
            substitui qualquer ícone nas 3 linhas horizontais e 2 diagonais.
          </Alerta>
        </div>

        {/* Coluna Direita: Tabela de Símbolos e Pagamentos */}
        <Cartao variante="padrao" className="flex flex-col justify-between lg:col-span-5">
          <div>
            <CabecalhoCartao>
              <div>
                <TituloCartao>Símbolos e Pagamentos</TituloCartao>
                {carregandoRegras ? (
                  <Esqueleto className="mt-1.5 h-3.5 w-44" />
                ) : (
                  <DescricaoCartao>
                    RTP Teórico:{' '}
                    <span className="font-mono text-emerald-400">
                      {regras
                        ? formatarPercentual(regras.rtpTeoricoPercentual, 2)
                        : '96,86%'}
                    </span>{' '}
                    • Margem:{' '}
                    <span className="font-mono">
                      {regras
                        ? formatarPercentual(regras.margemCasaPercentual, 2)
                        : '3,14%'}
                    </span>
                  </DescricaoCartao>
                )}
              </div>
            </CabecalhoCartao>

            {carregandoRegras ? (
              <EsqueletoTabela linhas={7} colunas={4} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#26201b] text-[#9e9386]">
                      <th className="py-2 pr-2 font-medium">Símbolo</th>
                      <th className="py-2 pr-2 text-right font-medium">Peso</th>
                      <th className="py-2 pr-2 text-right font-medium">Linha</th>
                      <th className="py-2 text-right font-medium">Tela 10×</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#221c17]">
                    {regras?.simbolos.map((s) => {
                      const pagou = !girando && simbolosPremiados.has(s.simbolo);
                      const casasPeso = Number.isInteger(s.pesoPercentual) ? 0 : 1;
                      return (
                        <tr
                          key={s.simbolo}
                          className={cn(
                            'transition-colors',
                            pagou && 'bg-amber-400/10',
                          )}
                        >
                          <td className="py-2.5 pr-2 font-medium text-[#f6f1e9]">
                            <span className="inline-flex items-center gap-2">
                              <IconeSimboloTigre
                                simbolo={s.simbolo}
                                className="h-6 w-6 shrink-0"
                              />
                              <span className="truncate">{s.nomeExibicao}</span>
                            </span>
                          </td>
                          <td className="tabular-nums py-2.5 pr-2 text-right font-mono text-[#9e9386]">
                            {formatarPercentual(s.pesoPercentual, casasPeso)}
                          </td>
                          <td className="tabular-nums py-2.5 pr-2 text-right font-mono text-amber-300">
                            {formatarMultiplicador(s.multiplicadorLinha)}
                          </td>
                          <td className="tabular-nums py-2.5 text-right font-mono font-bold text-emerald-400">
                            {formatarMultiplicador(s.multiplicadorTelaCheia)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {simboloWild && valorAtual > 0 && (
            <div className="mt-5 rounded-xl border border-[#26201b] bg-[#0d0b09] p-3.5 text-xs">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#9e9386]">
                Estimativa para {formatarBrl(valorAtual)}
              </span>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[#c9beb0]">1 linha de WILD</span>
                <span className="tabular-nums font-mono font-semibold text-amber-300">
                  {formatarBrl(valorAtual * simboloWild.multiplicadorLinha)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-[#c9beb0]">Tela Cheia 10× (teto)</span>
                <span className="tabular-nums font-mono font-bold text-emerald-400">
                  {formatarBrl(valorAtual * simboloWild.multiplicadorTelaCheia)}
                </span>
              </div>
            </div>
          )}
        </Cartao>
      </div>

      {/* Histórico Recente */}
      <Cartao variante="padrao">
        <CabecalhoCartao>
          <div>
            <TituloCartao>Seus Últimos Giros no Tigre da Sorte</TituloCartao>
            <DescricaoCartao>
              Registro auditado das suas 10 rodadas mais recentes nesta mesa.
            </DescricaoCartao>
          </div>
          {historico.length > 0 && (
            <Badge variante="neutro" className="font-mono">
              {historico.length} rodada(s)
            </Badge>
          )}
        </CabecalhoCartao>

        {carregandoHistorico ? (
          <EsqueletoTabela linhas={4} colunas={5} />
        ) : !usuario ? (
          <EstadoVazio
            icone={<History className="h-5 w-5" aria-hidden="true" />}
            titulo="Entre para acompanhar seus giros"
            descricao="Seu histórico de apostas, multiplicadores e retornos em BRL aparece aqui."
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
            icone={<Flame className="h-5 w-5" aria-hidden="true" />}
            titulo="Nenhum giro registrado até o momento"
            descricao="Escolha um valor acima e dê seu primeiro giro no Tigre da Sorte 3×3."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26201b] text-[#9e9386]">
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Resultado</th>
                  <th className="py-2 pr-3 font-medium">Bônus 10×</th>
                  <th className="py-2 pr-3 text-right font-medium">Aposta</th>
                  <th className="py-2 text-right font-medium">Retorno</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#221c17]">
                {historico.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-[#9e9386]">
                      {formatarDataHora(r.criadoEm)}
                    </td>
                    <td className="py-2.5 pr-3 text-[#f6f1e9]">
                      {r.resultadoSorteio.linhasVencedoras.length > 0 ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span>
                            {r.resultadoSorteio.linhasVencedoras.length} linha(s)
                          </span>
                          <Badge variante="ouro" className="tabular-nums font-mono">
                            {formatarMultiplicador(r.multiplicadorAplicado)}
                          </Badge>
                        </span>
                      ) : (
                        <span className="text-[#8f8477]">Sem combinação</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {r.resultadoSorteio.bonusTelaCheia10x ? (
                        <Badge variante="ouro" className="font-mono">
                          10× ATIVO
                        </Badge>
                      ) : (
                        <span className="text-[#7c7267]">—</span>
                      )}
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 pr-3 text-right font-mono text-[#d4cabd]">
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

      {/* Modal de Regras e 5 Linhas */}
      <Modal
        aberto={modalRegrasAberto}
        aoFechar={() => setModalRegrasAberto(false)}
        titulo="Regras do Tigre da Sorte 3×3"
        descricao="Entenda as 5 linhas de pagamento, o símbolo coringa WILD e o Bônus Tela Cheia 10×."
        larguraMaxClass="max-w-2xl"
        rodape={
          <Botao
            variante="primario"
            tamanho="sm"
            onClick={() => setModalRegrasAberto(false)}
          >
            Entendi
          </Botao>
        }
      >
        <div className="space-y-5 text-xs leading-relaxed text-[#c9beb0]">
          <div>
            <h3 className="mb-2.5 font-[family-name:var(--font-display)] text-sm font-bold text-[#f6f1e9]">
              Mapa das 5 Linhas de Pagamento
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {LINHAS_MAPA.map((linha) => (
                <div
                  key={linha.numero}
                  className="rounded-xl border border-[#2a231e] bg-[#0d0b09] p-2.5 text-center"
                >
                  <div className="mx-auto grid w-16 grid-cols-3 gap-1">
                    {Array.from({ length: 9 }, (_, cel) => {
                      const ativa = linha.indices.includes(cel);
                      return (
                        <span
                          key={cel}
                          className={cn(
                            'aspect-square rounded-[3px]',
                            ativa ? 'bg-amber-400' : 'bg-[#241e19]',
                          )}
                        />
                      );
                    })}
                  </div>
                  <p className="mt-2 font-mono text-[11px] font-semibold text-amber-200">
                    L{linha.numero} • {linha.rotulo}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#2a231e] bg-[#0d0b09] p-3.5">
              <h4 className="font-semibold text-amber-300">Coringa WILD</h4>
              <p className="mt-1">
                O símbolo do Tigre Dourado substitui qualquer outro símbolo nas 5
                linhas para formar trincas vencedoras.
              </p>
            </div>
            <div className="rounded-xl border border-[#2a231e] bg-[#0d0b09] p-3.5">
              <h4 className="font-semibold text-emerald-300">
                Bônus Tela Cheia 10×
              </h4>
              <p className="mt-1">
                Quando todas as 9 casas formam o mesmo símbolo (com ou sem WILD),
                o prêmio total das 5 linhas é multiplicado por{' '}
                <strong>10×</strong>.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-[#2a231e] bg-[#0d0b09] p-3.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <div>
              <span className="font-semibold text-[#f6f1e9]">
                Parâmetros ativos:
              </span>{' '}
              Aposta de {formatarBrl(apostaMinima)} a {formatarBrl(apostaMaxima)} •
              RTP Teórico de{' '}
              {regras
                ? formatarPercentual(regras.rtpTeoricoPercentual, 2)
                : '96,86%'}
              .
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
