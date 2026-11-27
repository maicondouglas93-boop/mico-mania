'use client';

import Image from 'next/image';
import Link from 'next/link';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Dices, History } from 'lucide-react';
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
  TituloCartao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  apostarDado,
  DirecaoDado,
  ErroApi,
  listarHistoricoDado,
  obterRegrasDado,
  RegrasDadoJusto,
  RodadaDadoJustoRegistro,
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

const ATALHOS_VALOR = [1, 5, 10, 25, 50, 100];

export default function PaginaDadoJusto() {
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasDadoJusto | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaDadoJustoRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [direcao, setDirecao] = useState<DirecaoDado>('ABAIXO');
  const [alvo, setAlvo] = useState(50);
  const [valorApostado, setValorApostado] = useState('10');

  const [numeroDisplay, setNumeroDisplay] = useState<number | null>(null);
  const [ultimaRodada, setUltimaRodada] =
    useState<RodadaDadoJustoRegistro | null>(null);
  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [apostando, setApostando] = useState(false);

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
    void obterRegrasDado()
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

  const rtpFracaoAtiva = (regras?.rtpTeoricoAlvoPercentual ?? 98) / 100;
  const apostaMinima = regras?.limitesAposta.minima ?? 1;
  const apostaMaxima = regras?.limitesAposta.maxima ?? 1000;

  const probabilidadePercentual = direcao === 'ABAIXO' ? alvo : 100 - alvo;
  const multiplicadorEstimado =
    Math.floor((rtpFracaoAtiva / (probabilidadePercentual / 100)) * 10_000) /
    10_000;

  const carregarHistorico = useCallback(async () => {
    if (!token) return;
    setCarregandoHistorico(true);
    try {
      const resp = await listarHistoricoDado(token, 1, 10);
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
    if (apostando) return;

    limparTemporizadores();
    tocarCliqueBotao();
    setErro(null);
    setMostrarCelebracao(false);
    setUltimaRodada(null);
    setApostando(true);

    let passo = 0;
    intervaloRef.current = setInterval(() => {
      passo += 1;
      if (passo % 2 === 0) tocarTickRolo();
      const pseudoValor = ((passo * 1739 + 412) % 9999) / 100;
      setNumeroDisplay(pseudoValor);
    }, 55);

    try {
      const resposta = await apostarDado(token, {
        direcao,
        alvo,
        valorApostado: Number(valorApostado),
        chaveIdempotencia: `dado-web-${crypto.randomUUID()}`,
      });

      const timerPouso = setTimeout(() => {
        limparTemporizadores();
        setNumeroDisplay(resposta.rodada.resultadoSorteio.numeroSorteado);
        setUltimaRodada(resposta.rodada);
        atualizarSaldoLocal(resposta.saldo);
        setHistorico((atual) => [resposta.rodada, ...atual].slice(0, 10));
        setApostando(false);
        tocarParadaRolo(1);

        if (resposta.rodada.resultadoSorteio.ganhou) {
          const epico = resposta.rodada.multiplicadorAplicado >= 5;
          setMostrarCelebracao(true);
          tocarVitoria(epico);
          if (epico) {
            notificar({
              tipo: 'sucesso',
              titulo: `Vitória ${formatarMultiplicador(resposta.rodada.multiplicadorAplicado)} no Dado Justo!`,
              descricao: `Prêmio de ${formatarBrl(resposta.rodada.valorPremio)} creditado.`,
            });
          }
          const tCeleb = setTimeout(() => setMostrarCelebracao(false), 2400);
          timersRef.current.push(tCeleb);
        } else {
          tocarDerrotaSuave();
        }
      }, 720);

      timersRef.current.push(timerPouso);
    } catch (err) {
      limparTemporizadores();
      setApostando(false);
      setNumeroDisplay(null);
      const mensagemErro =
        err instanceof ErroApi ? err.message : 'Erro ao registrar aposta.';
      setErro(mensagemErro);
      notificar({
        tipo: 'erro',
        titulo: 'Não foi possível lançar o dado',
        descricao: mensagemErro,
      });
    }
  }

  const retornoEstimado = (Number(valorApostado) || 0) * multiplicadorEstimado;

  return (
    <div className="space-y-3 sm:space-y-8">
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={(ultimaRodada?.multiplicadorAplicado ?? 0) >= 5}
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
              {regras?.nomeExibicao || 'Dado Justo'}
            </h1>
          </div>
          <Badge variante="positivo" className="shrink-0 font-mono">
            RTP{' '}
            {regras
              ? formatarPercentual(regras.rtpTeoricoAlvoPercentual, 2)
              : '98,00%'}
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
              src="/imagens/jogo-dado-justo.jpg"
              alt="Dado Justo"
              width={60}
              height={60}
              className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-amber-400/50"
            />
            <div className="min-w-0">
              <h1 className="truncate font-[family-name:var(--font-display)] text-xl font-extrabold text-[#f6f1e9] sm:text-2xl">
                {regras?.nomeExibicao || 'Dado Justo'}
              </h1>
              {carregandoRegras ? (
                <Esqueleto className="mt-1.5 h-4 w-56" />
              ) : (
                <p className="text-xs text-[#9e9386]">
                  Faixa 0.00 a 99.99 • RTP Alvo{' '}
                  {regras
                    ? formatarPercentual(regras.rtpTeoricoAlvoPercentual, 2)
                    : '98,00%'}{' '}
                  • Margem{' '}
                  {regras
                    ? formatarPercentual(regras.margemCasaAlvoPercentual, 2)
                    : '2,00%'}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:gap-6 lg:grid-cols-12">
        <Cartao
          variante="padrao"
          preenchimento="nenhum"
          className="order-2 rounded-3xl border-amber-500/25 p-3.5 sm:p-6 lg:order-1 lg:col-span-7"
        >
          <form onSubmit={lidarComAposta} className="flex flex-col gap-3 sm:gap-5">
            {/* Botão principal no topo dos controles no mobile */}
            <div className="order-1 space-y-2 lg:order-5">
              {erro && <Alerta variante="erro">{erro}</Alerta>}

              {usuario ? (
                <Botao
                  type="submit"
                  variante="jogo"
                  tamanho="lg"
                  larguraTotal
                  carregando={apostando}
                >
                  {apostando
                    ? 'Lançando dado...'
                    : `Lançar Dado (Retorno: ${formatarBrl(retornoEstimado)})`}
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

            {/* Direção */}
            <div className="order-2 grid grid-cols-2 gap-2.5 lg:order-1 sm:gap-3">
              <button
                type="button"
                disabled={apostando}
                aria-pressed={direcao === 'ABAIXO'}
                onClick={() => {
                  tocarCliqueBotao();
                  setDirecao('ABAIXO');
                }}
                className={cn(
                  'rounded-xl border py-2.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 sm:py-3 sm:text-sm',
                  direcao === 'ABAIXO'
                    ? 'border-amber-300 bg-amber-400 text-stone-950'
                    : 'border-[#2c2520] bg-[#0d0b09] text-[#c9beb0] hover:border-[#423830] hover:text-white',
                )}
              >
                Abaixo de {alvo}
              </button>
              <button
                type="button"
                disabled={apostando}
                aria-pressed={direcao === 'ACIMA'}
                onClick={() => {
                  tocarCliqueBotao();
                  setDirecao('ACIMA');
                }}
                className={cn(
                  'rounded-xl border py-2.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 sm:py-3 sm:text-sm',
                  direcao === 'ACIMA'
                    ? 'border-amber-300 bg-amber-400 text-stone-950'
                    : 'border-[#2c2520] bg-[#0d0b09] text-[#c9beb0] hover:border-[#423830] hover:text-white',
                )}
              >
                Acima ou igual a {alvo}
              </button>
            </div>

            {/* 3 KPIs do Trilho */}
            <div className="order-3 grid grid-cols-3 gap-2 rounded-2xl border border-[#26201b] bg-[#0d0b09] p-2.5 text-center lg:order-2 sm:gap-2.5 sm:p-3">
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#9e9386]">
                  Alvo
                </span>
                <span className="tabular-nums font-mono text-sm font-bold text-[#f6f1e9] sm:text-base">
                  {alvo}
                </span>
              </div>
              <div className="border-x border-[#241e19]">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#9e9386]">
                  Chance
                </span>
                <span className="tabular-nums font-mono text-sm font-bold text-emerald-400 sm:text-base">
                  {formatarPercentual(probabilidadePercentual, 0)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#9e9386]">
                  Multiplicador
                </span>
                <span className="tabular-nums font-mono text-sm font-bold text-amber-300 sm:text-base">
                  {formatarMultiplicador(multiplicadorEstimado)}
                </span>
              </div>
            </div>

            {/* Trilho de Precisão com Marcador do Resultado */}
            <div className="order-4 space-y-2 lg:order-3 sm:space-y-3">
              <div className="relative pt-5 pb-1">
                {numeroDisplay !== null && (
                  <div
                    style={{
                      left: `${Math.min(98, Math.max(2, numeroDisplay))}%`,
                    }}
                    className="pointer-events-none absolute top-0 -translate-x-1/2 transition-all duration-100"
                  >
                    <span
                      className={cn(
                        'tabular-nums rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold shadow',
                        apostando
                          ? 'bg-amber-400 text-stone-950'
                          : ultimaRodada?.resultadoSorteio.ganhou
                            ? 'bg-emerald-400 text-stone-950'
                            : 'bg-rose-500 text-white',
                      )}
                    >
                      {numeroDisplay.toFixed(2)}
                    </span>
                  </div>
                )}

                <div className="relative h-4 w-full overflow-hidden rounded-full border border-[#322a24] bg-rose-950/60">
                  <div
                    className="absolute top-0 h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all"
                    style={
                      direcao === 'ABAIXO'
                        ? { left: '0%', width: `${alvo}%` }
                        : { left: `${alvo}%`, width: `${100 - alvo}%` }
                    }
                  />
                  {numeroDisplay !== null && (
                    <div
                      style={{
                        left: `${Math.min(99, Math.max(1, numeroDisplay))}%`,
                      }}
                      className="absolute top-0 h-full w-1 -translate-x-1/2 bg-white shadow-[0_0_8px_#fff] transition-all duration-100"
                    />
                  )}
                </div>
              </div>

              <input
                type="range"
                aria-label="Alvo do Dado Justo"
                min={2}
                max={98}
                disabled={apostando}
                value={alvo}
                onChange={(e) => setAlvo(Number(e.target.value))}
                className="w-full accent-amber-400"
              />

              <div className="flex justify-between font-mono text-[11px] text-[#7c7267]">
                <span>2</span>
                <span>25</span>
                <span>50</span>
                <span>75</span>
                <span>98</span>
              </div>
            </div>

            <div className="order-5 lg:order-4">
              <ControlesAposta
                idInput="valorDado"
                rotulo="Valor da Aposta"
                valor={valorApostado}
                aoMudarValor={setValorApostado}
                minimo={apostaMinima}
                maximo={apostaMaxima}
                saldoDisponivel={usuario?.saldoDisponivel ?? null}
                atalhosBase={ATALHOS_VALOR}
                desabilitado={apostando}
              />
            </div>
          </form>
        </Cartao>

        {/* Odômetro e Resultado (primeiro no mobile) */}
        <Cartao
          variante="padrao"
          preenchimento="nenhum"
          className="order-1 flex flex-col justify-between rounded-3xl border-amber-500/25 p-3 sm:p-6 lg:order-2 lg:col-span-5"
        >
          <div>
            <h2 className="text-center text-xs font-bold uppercase tracking-[0.2em] text-amber-300/85">
              Número Sorteado
            </h2>

            <div aria-live="polite" className="mt-3 sm:mt-6">
              {numeroDisplay !== null ? (
                <div className="space-y-5 text-center">
                  <div
                    className={cn(
                      'mx-auto inline-flex min-w-[180px] flex-col items-center justify-center rounded-2xl border-2 px-7 py-6 transition',
                      apostando
                        ? 'border-amber-400 bg-amber-500/10'
                        : ultimaRodada?.resultadoSorteio.ganhou
                          ? 'anim-pulso-premio border-emerald-400 bg-emerald-500/15'
                          : 'border-rose-500/50 bg-rose-500/10',
                    )}
                  >
                    <span className="tabular-nums font-mono text-5xl font-extrabold text-[#f6f1e9]">
                      {numeroDisplay.toFixed(2)}
                    </span>
                    {ultimaRodada && !apostando && (
                      <span className="mt-1.5 text-xs text-[#c9beb0]">
                        Alvo:{' '}
                        {ultimaRodada.resultadoSorteio.direcao === 'ABAIXO'
                          ? 'Abaixo de'
                          : 'Acima ou igual a'}{' '}
                        {ultimaRodada.resultadoSorteio.alvo}
                      </span>
                    )}
                  </div>

                  <AnimatePresence mode="wait">
                    {ultimaRodada && !apostando && (
                      <motion.div
                        key={ultimaRodada.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22 }}
                        className={cn(
                          'rounded-xl border p-4',
                          ultimaRodada.resultadoSorteio.ganhou
                            ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-200'
                            : 'border-[#2a231e] bg-[#0d0b09]/90 text-[#c9beb0]',
                        )}
                      >
                        <p className="font-[family-name:var(--font-display)] text-lg font-extrabold">
                          {ultimaRodada.resultadoSorteio.ganhou ? (
                            <>
                              Vitória!{' '}
                              <ValorAnimado valor={ultimaRodada.valorPremio} />
                            </>
                          ) : (
                            'Aposta não premiada'
                          )}
                        </p>
                        <p className="tabular-nums mt-1 font-mono text-xs text-[#b5aa9c]">
                          Lucro líquido:{' '}
                          {ultimaRodada.lucroLiquido > 0 ? '+' : ''}
                          {formatarBrl(ultimaRodada.lucroLiquido)}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <EstadoVazio
                  icone={<Dices className="h-5 w-5" aria-hidden="true" />}
                  titulo="Pronto para lançar"
                  descricao="Ajuste o alvo entre 2 e 98 e clique em Lançar Dado para sortear de 0.00 a 99.99."
                />
              )}
            </div>
          </div>

          <Alerta variante="info" className="mt-6">
            Sorteio auditado com 10.000 combinações equiprováveis de 0.00 a
            99.99.
          </Alerta>
        </Cartao>
      </div>

      {/* Histórico */}
      <Cartao variante="padrao">
        <CabecalhoCartao>
          <div>
            <TituloCartao>Suas Últimas Rodadas no Dado Justo</TituloCartao>
            <DescricaoCartao>
              Registro auditado das suas 10 jogadas mais recentes neste modo.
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
            titulo="Entre para acompanhar suas jogadas"
            descricao="Confira o alvo escolhido, o número sorteado e seus lucros no Dado Justo."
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
            icone={<Dices className="h-5 w-5" aria-hidden="true" />}
            titulo="Nenhuma rodada registrada"
            descricao="Faça seu primeiro lançamento ajustando a barra acima."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26201b] text-[#9e9386]">
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Condição</th>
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
                      {r.entradaAposta.direcao === 'ABAIXO'
                        ? `Abaixo de ${r.entradaAposta.alvo}`
                        : `Acima de ${r.entradaAposta.alvo}`}
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 pr-3 font-mono text-[#d4cabd]">
                      {formatarBrl(r.valorApostado)}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 font-mono text-[#f6f1e9]">
                      {r.resultadoSorteio.numeroSorteado.toFixed(2)}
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
