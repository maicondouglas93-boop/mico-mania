'use client';

import Image from 'next/image';
import Link from 'next/link';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Crown, History, Sparkles, Zap } from 'lucide-react';
import { CelebracaoPremio, ValorAnimado } from '@/componentes/CelebracaoPremio';
import { ControlesAposta } from '@/componentes/ControlesAposta';
import { IconeSimboloSlot } from '@/componentes/SimbolosJogosSvg';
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
  TituloCartao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  ErroApi,
  girarCacaNiquel,
  listarHistoricoCacaNiquel,
  obterRegrasCacaNiquel,
  RegrasCacaNiquel,
  RodadaCacaNiquelRegistro,
  SimboloCacaNiquel,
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

const ATALHOS_VALOR = [1, 5, 10, 25, 50];
const TODOS_SIMBOLOS_SLOT: SimboloCacaNiquel[] = [
  'SETE',
  'COROA',
  'MOEDA',
  'BANANA',
  'FOLHA',
];
const LAMPADAS_LETREIRO = Array.from({ length: 12 }, (_, i) => i);

const VISUAL_SIMBOLO: Record<
  SimboloCacaNiquel,
  { nome: string; classe: string }
> = {
  SETE: {
    nome: 'Sete',
    classe:
      'border-rose-400/70 bg-gradient-to-b from-rose-600/25 via-[#220f15] to-[#110a0d] text-rose-200',
  },
  COROA: {
    nome: 'Coroa',
    classe:
      'border-amber-400/70 bg-gradient-to-b from-amber-500/25 via-[#21150b] to-[#110d09] text-amber-200',
  },
  MOEDA: {
    nome: 'Moeda',
    classe:
      'border-yellow-500/50 bg-gradient-to-b from-yellow-500/15 to-[#120f0b] text-yellow-200',
  },
  BANANA: {
    nome: 'Banana',
    classe:
      'border-lime-500/45 bg-gradient-to-b from-lime-500/15 to-[#0f130c] text-lime-200',
  },
  FOLHA: {
    nome: 'Folha',
    classe:
      'border-emerald-500/45 bg-gradient-to-b from-emerald-500/15 to-[#0c1410] text-emerald-200',
  },
};

export default function PaginaCacaNiquel() {
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasCacaNiquel | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaCacaNiquelRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [valorApostado, setValorApostado] = useState('5');
  const [modoTurbo, setModoTurbo] = useState(false);

  const [rolosExibidos, setRolosExibidos] = useState<
    [SimboloCacaNiquel, SimboloCacaNiquel, SimboloCacaNiquel]
  >(['SETE', 'SETE', 'SETE']);
  const [rolosGirando, setRolosGirando] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [rolosPousando, setRolosPousando] = useState<[boolean, boolean, boolean]>(
    [false, false, false],
  );
  const [suspenseTerceiroRolo, setSuspenseTerceiroRolo] = useState(false);

  const [ultimaRodada, setUltimaRodada] =
    useState<RodadaCacaNiquelRegistro | null>(null);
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
    void obterRegrasCacaNiquel()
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
      const resp = await listarHistoricoCacaNiquel(token, 1, 10);
      setHistorico(resp.itens);
    } catch {
      // Silencioso
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    void carregarHistorico();
  }, [carregarHistorico]);

  async function lidarComGiro(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) {
      setErro('Entre na sua conta para girar o Caça-Níquel.');
      return;
    }
    if (girando) return;

    limparTemporizadores();
    tocarCliqueBotao();
    setErro(null);
    setMostrarCelebracao(false);
    setSuspenseTerceiroRolo(false);
    setUltimaRodada(null);
    setGirando(true);
    setRolosGirando([true, true, true]);
    setRolosPousando([false, false, false]);

    let estadoRolos: [boolean, boolean, boolean] = [true, true, true];
    let tick = 0;

    intervaloRef.current = setInterval(() => {
      tick += 1;
      if (tick % 2 === 0) {
        tocarTickRolo();
      }
      setRolosExibidos((atual) => [
        estadoRolos[0]
          ? TODOS_SIMBOLOS_SLOT[tick % TODOS_SIMBOLOS_SLOT.length]!
          : atual[0],
        estadoRolos[1]
          ? TODOS_SIMBOLOS_SLOT[(tick + 2) % TODOS_SIMBOLOS_SLOT.length]!
          : atual[1],
        estadoRolos[2]
          ? TODOS_SIMBOLOS_SLOT[(tick + 4) % TODOS_SIMBOLOS_SLOT.length]!
          : atual[2],
      ]);
    }, 60);

    try {
      const resposta = await girarCacaNiquel(token, {
        valorApostado: Number(valorApostado),
        chaveIdempotencia: `slot-web-${crypto.randomUUID()}`,
      });

      const rolosFinais = resposta.rodada.resultadoSorteio.rolos;
      const teveParAlto =
        rolosFinais[0] === rolosFinais[1] &&
        (rolosFinais[0] === 'SETE' ||
          rolosFinais[0] === 'COROA' ||
          rolosFinais[0] === 'MOEDA');

      const atrasos = modoTurbo
        ? [150, 290, 440]
        : teveParAlto
          ? [380, 760, 1520]
          : [360, 720, 1080];

      atrasos.forEach((atraso, roloIdx) => {
        const timer = setTimeout(() => {
          estadoRolos = estadoRolos.map((v, i) =>
            i === roloIdx ? false : v,
          ) as [boolean, boolean, boolean];

          setRolosGirando([...estadoRolos] as [boolean, boolean, boolean]);
          setRolosExibidos((atual) => [
            roloIdx === 0 ? rolosFinais[0] : atual[0],
            roloIdx === 1 ? rolosFinais[1] : atual[1],
            roloIdx === 2 ? rolosFinais[2] : atual[2],
          ]);
          setRolosPousando((atual) =>
            atual.map((v, i) => (i === roloIdx ? true : v)) as [
              boolean,
              boolean,
              boolean,
            ],
          );
          tocarParadaRolo(roloIdx);

          if (roloIdx === 1 && teveParAlto && !modoTurbo) {
            setSuspenseTerceiroRolo(true);
          }

          if (roloIdx === 2) {
            limparTemporizadores();
            setSuspenseTerceiroRolo(false);
            atualizarSaldoLocal(resposta.saldo);
            setUltimaRodada(resposta.rodada);
            setHistorico((atual) => [resposta.rodada, ...atual].slice(0, 10));
            setGirando(false);

            if (resposta.rodada.resultadoSorteio.ganhou) {
              const epico = resposta.rodada.multiplicadorAplicado >= 25;
              setMostrarCelebracao(true);
              tocarVitoria(epico);
              if (epico) {
                notificar({
                  tipo: 'sucesso',
                  titulo: resposta.rodada.resultadoSorteio.descricaoCombinacao,
                  descricao: `Prêmio de ${formatarBrl(resposta.rodada.valorPremio)} creditado.`,
                });
              }
              const tCeleb = setTimeout(() => setMostrarCelebracao(false), 2600);
              timersRef.current.push(tCeleb);
            } else {
              tocarDerrotaSuave();
            }
          }
        }, atraso);

        timersRef.current.push(timer);
      });
    } catch (err) {
      limparTemporizadores();
      setRolosGirando([false, false, false]);
      setSuspenseTerceiroRolo(false);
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

  const jackpotMultiplicador =
    regras?.tabelaPagamentos[0]?.multiplicadorRetornoTotal ?? 500;
  const valorAtual = Number(valorApostado) || 0;
  const combinacaoPremiada = !girando
    ? ultimaRodada?.resultadoSorteio.combinacao
    : undefined;

  return (
    <div className="space-y-3 sm:space-y-8">
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={(ultimaRodada?.multiplicadorAplicado ?? 0) >= 25}
      />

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
              {regras?.nomeExibicao || 'Caça-Níquel 777'}
            </h1>
          </div>

          <Botao
            variante={modoTurbo ? 'primario' : 'secundario'}
            tamanho="sm"
            aria-pressed={modoTurbo}
            onClick={() => {
              tocarCliqueBotao();
              setModoTurbo((v) => !v);
            }}
            className="h-8 shrink-0 px-2.5 text-xs"
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            Turbo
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
              src="/imagens/jogo-caca-niquel.jpg"
              alt="Caça-Níquel Mico Mania 777"
              width={60}
              height={60}
              className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-amber-400/50"
            />
            <div className="min-w-0">
              <h1 className="truncate font-[family-name:var(--font-display)] text-xl font-extrabold text-[#f6f1e9] sm:text-2xl">
                {regras?.nomeExibicao || 'Caça-Níquel Mico Mania 777'}
              </h1>
              {carregandoRegras ? (
                <Esqueleto className="mt-1.5 h-4 w-56" />
              ) : (
                <p className="text-xs text-[#9e9386]">
                  3 rolos de 20 posições • RTP Exato{' '}
                  {regras
                    ? formatarPercentual(regras.rtpTeoricoPercentual, 2)
                    : '97,05%'}{' '}
                  • Margem{' '}
                  {regras
                    ? formatarPercentual(regras.margemCasaPercentual, 2)
                    : '2,95%'}
                </p>
              )}
            </div>
          </div>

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
        </div>
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Gabinete 777 */}
        <div className="min-w-0 space-y-3 rounded-3xl border border-amber-400/30 bg-gradient-to-b from-[#1e1318] via-[#150f12] to-[#0d0a09] p-3 shadow-[var(--shadow-elevated)] sm:space-y-5 sm:p-6 lg:col-span-7">
          <div className="space-y-2 sm:space-y-2.5">
            <div className="hidden items-center justify-between px-2 sm:flex" aria-hidden="true">
              {LAMPADAS_LETREIRO.map((i) => (
                <span
                  key={i}
                  style={
                    girando || ultimaRodada?.resultadoSorteio.ganhou
                      ? {
                          animation: `letreiro-pisca 0.55s ease-in-out ${(i % 2) * 0.27}s infinite`,
                        }
                      : undefined
                  }
                  className={cn(
                    'h-2.5 w-2.5 rounded-full',
                    i % 2 === 0
                      ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.75)]'
                      : 'bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.7)]',
                  )}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-black/40 px-3 py-2 text-[11px] text-amber-200 sm:px-3.5 sm:py-2.5 sm:text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider">
                <Crown className="h-4 w-4 text-amber-300" aria-hidden="true" />
                Jackpot{' '}
                <span className="tabular-nums font-mono text-amber-300">
                  {formatarMultiplicador(jackpotMultiplicador)}
                </span>{' '}
                no Trio 777
              </span>
              <span className="font-mono text-[11px] text-[#9e9386]">
                {suspenseTerceiroRolo ? (
                  <strong className="animate-pulse text-amber-300">
                    QUASE LÁ...
                  </strong>
                ) : (
                  '8.000 comb.'
                )}
              </span>
            </div>
          </div>

          {/* 3 Rolos */}
          <div className="rounded-2xl border border-amber-500/25 bg-[#090706] p-2.5 shadow-inner sm:p-5">
            <div className="mx-auto grid max-w-[300px] grid-cols-3 gap-2 sm:max-w-[440px] sm:gap-4">
              {rolosExibidos.map((simbolo, indice) => {
                const visual = VISUAL_SIMBOLO[simbolo];
                const estaGirando = rolosGirando[indice];
                const pousou = !estaGirando && rolosPousando[indice];
                const destaqueSuspense = indice === 2 && suspenseTerceiroRolo;
                const premiado = !girando && ultimaRodada?.resultadoSorteio.ganhou;

                return (
                  <div
                    key={indice}
                    className={cn(
                      'flex aspect-[4/5] flex-col items-center justify-center rounded-2xl border p-2 transition sm:aspect-square',
                      visual.classe,
                      estaGirando && 'anim-rolo-girando',
                      pousou && 'anim-pouso-rolo',
                      destaqueSuspense &&
                        'ring-2 ring-amber-300 shadow-lg shadow-amber-400/30',
                      premiado && 'anim-pulso-premio border-amber-300',
                    )}
                  >
                    <IconeSimboloSlot
                      simbolo={simbolo}
                      className="h-11 w-11 sm:h-16 sm:w-16"
                    />
                    <span className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-200 sm:text-[11px]">
                      {visual.nome}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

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
                    ultimaRodada.resultadoSorteio.ganhou
                      ? 'anim-pulso-premio border-emerald-400/45 bg-emerald-500/12 text-emerald-200'
                      : 'border-[#2a231e] bg-[#0d0b09]/90 text-[#c9beb0]',
                  )}
                >
                  <p className="font-[family-name:var(--font-display)] text-base font-extrabold sm:text-lg">
                    {ultimaRodada.resultadoSorteio.ganhou ? (
                      <>
                        {ultimaRodada.resultadoSorteio.descricaoCombinacao} —{' '}
                        <ValorAnimado valor={ultimaRodada.valorPremio} />!
                      </>
                    ) : (
                      'Sem combinação premiada neste giro'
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
                    ? 'Girando rolos...'
                    : `Girar Rolos (${formatarBrl(valorAtual)})`}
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
                  Entrar na conta para girar
                </Link>
              )}
            </div>

            <div className="order-2 lg:order-1">
              <ControlesAposta
                idInput="valorSlot"
                rotulo="Valor do Giro"
                valor={valorApostado}
                aoMudarValor={setValorApostado}
                minimo={regras?.limitesAposta.minima ?? 1}
                maximo={regras?.limitesAposta.maxima ?? 500}
                saldoDisponivel={usuario?.saldoDisponivel ?? null}
                atalhosBase={ATALHOS_VALOR}
                desabilitado={girando}
              />
            </div>
          </form>

          <Alerta variante="info">
            Sorteio auditado com 3 rolos independentes de 20 posições e
            distribuição transparente.
          </Alerta>
        </div>

        {/* Tabela de pagamentos */}
        <Cartao
          variante="padrao"
          className="flex flex-col justify-between lg:col-span-5"
        >
          <div>
            <CabecalhoCartao>
              <div>
                <TituloCartao>Tabela de Pagamentos</TituloCartao>
                {carregandoRegras ? (
                  <Esqueleto className="mt-1.5 h-3.5 w-44" />
                ) : (
                  <DescricaoCartao>
                    RTP Teórico:{' '}
                    <span className="font-mono text-emerald-400">
                      {regras
                        ? formatarPercentual(regras.rtpTeoricoPercentual, 2)
                        : '97,05%'}
                    </span>{' '}
                    • Retorno total sobre o valor apostado
                  </DescricaoCartao>
                )}
              </div>
            </CabecalhoCartao>

            {carregandoRegras ? (
              <EsqueletoTabela linhas={6} colunas={3} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#26201b] text-[#9e9386]">
                      <th className="py-2 pr-2 font-medium">Combinação</th>
                      <th className="py-2 pr-2 text-right font-medium">
                        Chance
                      </th>
                      <th className="py-2 text-right font-medium">Pago</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#221c17]">
                    {regras?.tabelaPagamentos.map((item) => {
                      const pagou = combinacaoPremiada === item.combinacao;
                      return (
                        <tr
                          key={item.combinacao}
                          className={cn(
                            'transition-colors',
                            pagou && 'bg-amber-400/10',
                          )}
                        >
                          <td className="py-2.5 pr-2 font-medium text-[#f6f1e9]">
                            {item.descricao}
                          </td>
                          <td className="tabular-nums py-2.5 pr-2 text-right font-mono text-[#9e9386]">
                            {formatarPercentual(item.probabilidadePercentual, 2)}
                          </td>
                          <td className="tabular-nums py-2.5 text-right font-mono font-bold text-amber-300">
                            {formatarMultiplicador(
                              item.multiplicadorRetornoTotal,
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {valorAtual > 0 && (
            <div className="mt-5 rounded-xl border border-[#26201b] bg-[#0d0b09] p-3.5 text-xs">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#9e9386]">
                Estimativa para {formatarBrl(valorAtual)}
              </span>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[#c9beb0]">Jackpot Trio 777</span>
                <span className="tabular-nums font-mono font-bold text-emerald-400">
                  {formatarBrl(valorAtual * jackpotMultiplicador)}
                </span>
              </div>
            </div>
          )}
        </Cartao>
      </div>

      {/* Histórico recente */}
      <Cartao variante="padrao">
        <CabecalhoCartao>
          <div>
            <TituloCartao>Seus Últimos Giros no Caça-Níquel</TituloCartao>
            <DescricaoCartao>
              Registro auditado dos seus 10 giros mais recentes nesta máquina.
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
            descricao="Veja a combinação de rolos, multiplicadores e retornos das suas rodadas."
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
            icone={<Crown className="h-5 w-5" aria-hidden="true" />}
            titulo="Nenhum giro registrado até o momento"
            descricao="Defina sua aposta acima e tente acertar o Trio 777."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26201b] text-[#9e9386]">
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Rolos</th>
                  <th className="py-2 pr-3 font-medium">Resultado</th>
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
                    <td className="py-2.5 pr-3">
                      <div className="inline-flex items-center gap-1.5">
                        {r.resultadoSorteio.rolos.map((sim, idx) => (
                          <IconeSimboloSlot
                            key={idx}
                            simbolo={sim}
                            className="h-5 w-5"
                          />
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-[#f6f1e9]">
                      {r.resultadoSorteio.ganhou ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span>{r.resultadoSorteio.descricaoCombinacao}</span>
                          <Badge variante="ouro" className="font-mono">
                            {formatarMultiplicador(r.multiplicadorAplicado)}
                          </Badge>
                        </span>
                      ) : (
                        <span className="text-[#8f8477]">Sem combinação</span>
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
    </div>
  );
}
