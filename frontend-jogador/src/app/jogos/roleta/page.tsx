'use client';

import Image from 'next/image';
import Link from 'next/link';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Disc3, History } from 'lucide-react';
import { CelebracaoPremio, ValorAnimado } from '@/componentes/CelebracaoPremio';
import { ControlesAposta } from '@/componentes/ControlesAposta';
import {
  obterIndiceRoda,
  RodaRoletaEuropeia,
} from '@/componentes/RodaRoletaEuropeia';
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
  apostarRoleta,
  ErroApi,
  listarHistoricoRoleta,
  obterRegrasRoleta,
  RegrasRoletaEuropeia,
  RodadaRoletaRegistro,
  TipoApostaRoleta,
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

const NUMEROS_VERMELHOS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

const ATALHOS_ROLETA = [1, 5, 10, 25, 50, 100];

const MODALIDADES_APOSTA: Array<{
  codigo: TipoApostaRoleta;
  rotulo: string;
  multPadrao: number;
  pontoCor?: string;
}> = [
  { codigo: 'VERMELHO', rotulo: 'Vermelho', multPadrao: 2, pontoCor: 'bg-rose-500' },
  { codigo: 'PRETO', rotulo: 'Preto', multPadrao: 2, pontoCor: 'bg-stone-900 ring-1 ring-stone-500' },
  { codigo: 'PAR', rotulo: 'Par', multPadrao: 2 },
  { codigo: 'IMPAR', rotulo: 'Ímpar', multPadrao: 2 },
  { codigo: 'BAIXO', rotulo: '1 a 18', multPadrao: 2 },
  { codigo: 'ALTO', rotulo: '19 a 36', multPadrao: 2 },
  { codigo: 'DUZIA', rotulo: 'Dúzia', multPadrao: 3 },
  { codigo: 'COLUNA', rotulo: 'Coluna', multPadrao: 3 },
  { codigo: 'PLENO', rotulo: 'Pleno', multPadrao: 36 },
];

const ROTULOS_APOSTA_ROLETA: Record<TipoApostaRoleta, string> = {
  VERMELHO: 'Vermelho',
  PRETO: 'Preto',
  PAR: 'Par',
  IMPAR: 'Ímpar',
  BAIXO: '1 a 18',
  ALTO: '19 a 36',
  DUZIA: 'Dúzia',
  COLUNA: 'Coluna',
  PLENO: 'Pleno',
};

const ROTULOS_COR_ROLETA: Record<'VERDE' | 'VERMELHO' | 'PRETO', string> = {
  VERDE: 'Verde',
  VERMELHO: 'Vermelho',
  PRETO: 'Preto',
};

function corDoNumero(numero: number): 'VERDE' | 'VERMELHO' | 'PRETO' {
  if (numero === 0) return 'VERDE';
  return NUMEROS_VERMELHOS.has(numero) ? 'VERMELHO' : 'PRETO';
}

function classePillCor(cor: 'VERDE' | 'VERMELHO' | 'PRETO'): string {
  if (cor === 'VERDE') return 'bg-emerald-600 text-white';
  if (cor === 'VERMELHO') return 'bg-rose-700 text-white';
  return 'bg-stone-900 text-stone-100 ring-1 ring-stone-600';
}

export default function PaginaRoletaEuropeia() {
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasRoletaEuropeia | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaRoletaRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [tipoAposta, setTipoAposta] = useState<TipoApostaRoleta>('VERMELHO');
  const [valorApostado, setValorApostado] = useState('10');
  const [numeroPleno, setNumeroPleno] = useState(17);
  const [duzia, setDuzia] = useState<1 | 2 | 3>(1);
  const [coluna, setColuna] = useState<1 | 2 | 3>(1);

  const [rotacaoRoda, setRotacaoRoda] = useState(0);
  const [girando, setGirando] = useState(false);
  const [ultimaRodada, setUltimaRodada] = useState<RodadaRoletaRegistro | null>(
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

  useEffect(() => {
    let ativo = true;
    void obterRegrasRoleta()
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
      const resp = await listarHistoricoRoleta(token, 1, 10);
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

  async function lidarComAposta(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) {
      setErro('Entre na sua conta para realizar apostas.');
      return;
    }
    if (girando) return;

    limparTemporizadores();
    tocarCliqueBotao();
    setErro(null);
    setMostrarCelebracao(false);
    setUltimaRodada(null);

    try {
      const resposta = await apostarRoleta(token, {
        tipoAposta,
        valorApostado: Number(valorApostado),
        ...(tipoAposta === 'PLENO' ? { numero: numeroPleno } : {}),
        ...(tipoAposta === 'DUZIA' ? { duzia } : {}),
        ...(tipoAposta === 'COLUNA' ? { coluna } : {}),
        chaveIdempotencia: `roleta-web-${crypto.randomUUID()}`,
      });

      const indiceAlvo = obterIndiceRoda(
        resposta.rodada.resultadoSorteio.numeroSorteado,
      );
      const anguloDesejado = (360 - indiceAlvo * (360 / 37)) % 360;

      setGirando(true);
      setRotacaoRoda((atual) => {
        const modAtual = ((atual % 360) + 360) % 360;
        let delta = anguloDesejado - modAtual;
        if (delta <= 0) delta += 360;
        return atual + 360 * 5 + delta;
      });

      const momentosTick = [
        120, 260, 420, 600, 810, 1050, 1320, 1630, 1980, 2380, 2800,
      ];
      momentosTick.forEach((ms) => {
        const tTick = setTimeout(() => tocarTickRolo(), ms);
        timersRef.current.push(tTick);
      });

      const timerFim = setTimeout(() => {
        tocarParadaRolo(1);
        setGirando(false);
        setUltimaRodada(resposta.rodada);
        atualizarSaldoLocal(resposta.saldo);
        setHistorico((atual) => [resposta.rodada, ...atual].slice(0, 10));

        if (resposta.rodada.resultadoSorteio.ganhou) {
          const epico = resposta.rodada.multiplicadorAplicado >= 10;
          setMostrarCelebracao(true);
          tocarVitoria(epico);
          if (epico) {
            notificar({
              tipo: 'sucesso',
              titulo: `Vitória na Roleta (Casa ${resposta.rodada.resultadoSorteio.numeroSorteado})!`,
              descricao: `Retorno de ${formatarBrl(resposta.rodada.valorPremio)} creditado.`,
            });
          }
          const tCeleb = setTimeout(() => setMostrarCelebracao(false), 2600);
          timersRef.current.push(tCeleb);
        } else {
          tocarDerrotaSuave();
        }
      }, 3250);

      timersRef.current.push(timerFim);
    } catch (err) {
      setGirando(false);
      const mensagemErro =
        err instanceof ErroApi ? err.message : 'Erro ao registrar aposta.';
      setErro(mensagemErro);
      notificar({
        tipo: 'erro',
        titulo: 'Não foi possível apostar',
        descricao: mensagemErro,
      });
    }
  }

  return (
    <div className="space-y-3 sm:space-y-8">
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={(ultimaRodada?.multiplicadorAplicado ?? 0) >= 10}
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
              {regras?.nomeExibicao || 'Roleta Europeia'}
            </h1>
          </div>
          <Badge variante="positivo" className="shrink-0 font-mono">
            RTP{' '}
            {regras
              ? formatarPercentual(regras.rtpTeoricoPercentual, 2)
              : '97,30%'}
          </Badge>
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
              src="/imagens/jogo-roleta-europeia.jpg"
              alt="Roleta Europeia"
              width={60}
              height={60}
              className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-emerald-400/50"
            />
            <div className="min-w-0">
              <h1 className="truncate font-[family-name:var(--font-display)] text-xl font-extrabold text-[#f6f1e9] sm:text-2xl">
                {regras?.nomeExibicao || 'Roleta Europeia'}
              </h1>
              {carregandoRegras ? (
                <Esqueleto className="mt-1.5 h-4 w-56" />
              ) : (
                <p className="text-xs text-[#9e9386]">
                  37 casas (0 a 36) • RTP Teórico{' '}
                  {regras
                    ? formatarPercentual(regras.rtpTeoricoPercentual, 2)
                    : '97,30%'}{' '}
                  • Margem{' '}
                  {regras
                    ? formatarPercentual(regras.margemCasaPercentual, 2)
                    : '2,70%'}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:gap-6 lg:grid-cols-12">
        {/* Mesa em Feltro Verde */}
        <Cartao
          variante="feltro"
          preenchimento="nenhum"
          className="order-2 rounded-3xl p-3.5 sm:p-6 lg:order-1 lg:col-span-7"
        >
          <form onSubmit={lidarComAposta} className="flex flex-col gap-3 sm:gap-5">
            <div className="order-1 space-y-2 lg:order-last">
              {erro && <Alerta variante="erro">{erro}</Alerta>}

              {usuario ? (
                <Botao
                  type="submit"
                  variante="jogo"
                  tamanho="lg"
                  larguraTotal
                  carregando={girando}
                >
                  {girando
                    ? 'Girando roleta...'
                    : `Girar Roleta (${formatarBrl(Number(valorApostado || 0))})`}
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
                  Entrar na conta para apostar
                </Link>
              )}
            </div>

            <div className="order-2 lg:order-1">
              <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-amber-200/90">
                Modalidade de Aposta
              </span>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 sm:gap-2">
                {MODALIDADES_APOSTA.map(({ codigo, rotulo, multPadrao, pontoCor }) => {
                  const multDinamico =
                    regras?.tiposAposta.find((t) => t.tipo === codigo)
                      ?.multiplicadorRetornoTotal ?? multPadrao;
                  const selecionado = tipoAposta === codigo;

                  return (
                    <button
                      key={codigo}
                      type="button"
                      disabled={girando}
                      aria-pressed={selecionado}
                      onClick={() => {
                        tocarCliqueBotao();
                        setTipoAposta(codigo);
                      }}
                      className={cn(
                        'inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-bold transition',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300',
                        selecionado
                          ? 'border-amber-300 bg-amber-400 text-stone-950 shadow-md shadow-amber-500/20'
                          : 'border-emerald-700/60 bg-black/35 text-emerald-50 hover:border-amber-300/60',
                      )}
                    >
                      {pontoCor && (
                        <span
                          aria-hidden="true"
                          className={cn('h-2.5 w-2.5 shrink-0 rounded-full', pontoCor)}
                        />
                      )}
                      <span>
                        {rotulo} ({formatarMultiplicador(multDinamico)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {tipoAposta === 'DUZIA' && (
              <div className="order-3 lg:order-2">
                <span className="mb-2 block text-xs font-semibold text-amber-100">
                  Selecione a Dúzia
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={girando}
                      aria-pressed={duzia === d}
                      onClick={() => {
                        tocarCliqueBotao();
                        setDuzia(d);
                      }}
                      className={cn(
                        'rounded-xl border py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300',
                        duzia === d
                          ? 'border-amber-300 bg-amber-400 text-stone-950'
                          : 'border-emerald-700/60 bg-black/35 text-emerald-50 hover:border-amber-300/50',
                      )}
                    >
                      {d === 1 ? '1ª (1-12)' : d === 2 ? '2ª (13-24)' : '3ª (25-36)'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tipoAposta === 'COLUNA' && (
              <div className="order-3 lg:order-2">
                <span className="mb-2 block text-xs font-semibold text-amber-100">
                  Selecione a Coluna
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      disabled={girando}
                      aria-pressed={coluna === c}
                      onClick={() => {
                        tocarCliqueBotao();
                        setColuna(c);
                      }}
                      className={cn(
                        'rounded-xl border py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300',
                        coluna === c
                          ? 'border-amber-300 bg-amber-400 text-stone-950'
                          : 'border-emerald-700/60 bg-black/35 text-emerald-50 hover:border-amber-300/50',
                      )}
                    >
                      {c}ª Coluna
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tipoAposta === 'PLENO' && (
              <div className="order-3 lg:order-2">
                <span className="mb-2 block text-xs font-semibold text-amber-100">
                  Escolha o Número Exato (0 a 36):{' '}
                  <strong className="font-mono text-amber-300">
                    {numeroPleno}
                  </strong>
                </span>
                <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10">
                  {Array.from({ length: 37 }, (_, n) => {
                    const cor = corDoNumero(n);
                    const selecionado = numeroPleno === n;

                    return (
                      <button
                        key={n}
                        type="button"
                        disabled={girando}
                        aria-pressed={selecionado}
                        onClick={() => {
                          tocarCliqueBotao();
                          setNumeroPleno(n);
                        }}
                        className={cn(
                          'tabular-nums rounded-lg py-1.5 font-mono text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300',
                          classePillCor(cor),
                          selecionado
                            ? 'scale-105 ring-2 ring-amber-300'
                            : 'opacity-85 hover:opacity-100',
                        )}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="order-4 lg:order-3">
              <ControlesAposta
                idInput="valorRoleta"
                rotulo="Fichas e Valor da Aposta"
                valor={valorApostado}
                aoMudarValor={setValorApostado}
                minimo={regras?.limitesAposta.minima ?? 1}
                maximo={regras?.limitesAposta.maxima ?? 1000}
                saldoDisponivel={usuario?.saldoDisponivel ?? null}
                atalhosBase={ATALHOS_ROLETA}
                desabilitado={girando}
              />
            </div>
          </form>
        </Cartao>

        {/* Cilindro SVG da Roleta Europeia + Resultado */}
        <Cartao
          variante="padrao"
          preenchimento="nenhum"
          className="order-1 flex flex-col justify-between rounded-3xl border-amber-500/25 p-3 sm:p-6 lg:order-2 lg:col-span-5"
        >
          <div>
            <h2 className="text-center text-xs font-bold uppercase tracking-[0.2em] text-amber-300/85">
              Cilindro Europeu
            </h2>

            <div className="mx-auto mt-2 max-w-[235px] sm:mt-4 sm:max-w-none">
              <RodaRoletaEuropeia
                rotacaoGraus={rotacaoRoda}
                girando={girando}
                numeroDestaque={
                  ultimaRodada?.resultadoSorteio.numeroSorteado ?? null
                }
              />
            </div>

            <div aria-live="polite" className="mt-2.5 sm:mt-5">
              <AnimatePresence mode="wait">
                {ultimaRodada && !girando ? (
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
                    <div className="inline-flex items-center gap-2">
                      <span
                        className={cn(
                          'tabular-nums inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg px-2 font-mono text-xs font-bold',
                          classePillCor(
                            ultimaRodada.resultadoSorteio.corSorteada,
                          ),
                        )}
                      >
                        {ultimaRodada.resultadoSorteio.numeroSorteado}
                      </span>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#d4cabd]">
                        {ROTULOS_COR_ROLETA[ultimaRodada.resultadoSorteio.corSorteada]}
                      </span>
                    </div>

                    <p className="mt-2 font-[family-name:var(--font-display)] text-lg font-extrabold">
                      {ultimaRodada.resultadoSorteio.ganhou ? (
                        <>
                          Você ganhou{' '}
                          <ValorAnimado valor={ultimaRodada.valorPremio} />!
                        </>
                      ) : (
                        'Não foi desta vez'
                      )}
                    </p>
                    <p className="tabular-nums mt-1 font-mono text-xs text-[#b5aa9c]">
                      Lucro líquido:{' '}
                      {ultimaRodada.lucroLiquido > 0 ? '+' : ''}
                      {formatarBrl(ultimaRodada.lucroLiquido)}
                    </p>
                  </motion.div>
                ) : (
                  <p className="text-center text-xs text-[#9e9386]">
                    {girando
                      ? 'Acompanhe a rotação até o pouso da esfera...'
                      : 'Escolha sua aposta na mesa e clique em Girar Roleta.'}
                  </p>
                )}
              </AnimatePresence>
            </div>
          </div>

          <Alerta variante="info" className="mt-5">
            Sorteio auditado entre 37 casas (0 a 36). No zero (0), apenas
            apostas no número 0 vencem.
          </Alerta>
        </Cartao>
      </div>

      {/* Histórico e Tabela Matemática */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Cartao variante="padrao">
          <CabecalhoCartao>
            <div>
              <TituloCartao>Suas Últimas Rodadas</TituloCartao>
              <DescricaoCartao>
                Histórico recente de apostas e números sorteados.
              </DescricaoCartao>
            </div>
            {historico.length > 0 && (
              <Badge variante="neutro" className="font-mono">
                {historico.length} rodada(s)
              </Badge>
            )}
          </CabecalhoCartao>

          {carregandoHistorico ? (
            <EsqueletoTabela linhas={4} colunas={4} />
          ) : !usuario ? (
            <EstadoVazio
              icone={<History className="h-5 w-5" aria-hidden="true" />}
              titulo="Entre para acompanhar suas rodadas"
              descricao="Visualize suas apostas na mesa e o número sorteado em cada giro."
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
              icone={<Disc3 className="h-5 w-5" aria-hidden="true" />}
              titulo="Nenhuma rodada registrada"
              descricao="Selecione uma modalidade acima para girar o cilindro."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#26201b] text-[#9e9386]">
                    <th className="py-2 pr-3 font-medium">Data</th>
                    <th className="py-2 pr-3 font-medium">Aposta</th>
                    <th className="py-2 pr-3 font-medium">Sorteado</th>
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
                        {ROTULOS_APOSTA_ROLETA[r.entradaAposta.tipoAposta]} (
                        <span className="tabular-nums font-mono text-[#c9beb0]">
                          {formatarBrl(r.valorApostado)}
                        </span>
                        )
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={cn(
                            'tabular-nums inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold',
                            classePillCor(r.resultadoSorteio.corSorteada),
                          )}
                        >
                          {r.resultadoSorteio.numeroSorteado}{' '}
                          {ROTULOS_COR_ROLETA[r.resultadoSorteio.corSorteada]}
                        </span>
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

        <Cartao variante="padrao">
          <CabecalhoCartao>
            <div>
              <TituloCartao>Tabela Matemática Transparente</TituloCartao>
              <DescricaoCartao>
                Probabilidades exatas e retorno bruto por tipo de aposta.
              </DescricaoCartao>
            </div>
          </CabecalhoCartao>

          {carregandoRegras ? (
            <EsqueletoTabela linhas={9} colunas={4} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#26201b] text-[#9e9386]">
                    <th className="py-2 pr-3 font-medium">Tipo</th>
                    <th className="py-2 pr-3 font-medium">Probabilidade</th>
                    <th className="py-2 pr-3 font-medium">Pagamento</th>
                    <th className="py-2 text-right font-medium">RTP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#221c17]">
                  {regras?.tiposAposta.map((t) => (
                    <tr
                      key={t.tipo}
                      className={cn(
                        'transition-colors',
                        tipoAposta === t.tipo && 'bg-amber-400/10',
                      )}
                    >
                      <td className="py-2.5 pr-3 font-medium text-[#f6f1e9]">
                        {ROTULOS_APOSTA_ROLETA[t.tipo] ?? t.tipo}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 font-mono text-[#9e9386]">
                        {formatarPercentual(t.probabilidadeVitoriaPercentual, 2)}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 font-mono text-amber-300">
                        {formatarMultiplicador(t.multiplicadorRetornoTotal)}
                      </td>
                      <td className="tabular-nums py-2.5 text-right font-mono text-emerald-400">
                        {formatarPercentual(t.rtpTeoricoPercentual, 2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Cartao>
      </div>
    </div>
  );
}
