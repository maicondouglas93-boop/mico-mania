'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Disc3, History } from 'lucide-react';
import { CelebracaoPremio, ValorAnimado } from '@/componentes/CelebracaoPremio';
import { ControlesAposta } from '@/componentes/ControlesAposta';
import { ModalPalcoJogo } from '@/componentes/ModalPalcoJogo';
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
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { useAudioJogo } from '@/audio/useAudioJogo';
import {
  atualizarGiroRoleta,
  iniciarGiroRoleta,
  pararGiroRoleta,
  tocarCliqueBotao,
  tocarDerrotaSuave,
  tocarFicha,
  tocarMoedas,
  tocarPousoRoleta,
  tocarSelecao,
  tocarTickRoleta,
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
  useAudioJogo('roleta');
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
    pararGiroRoleta();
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
    tocarFicha();
    setErro(null);
    setMostrarCelebracao(false);
    setUltimaRodada(null);
    setGirando(true);
    iniciarGiroRoleta();
    setRotacaoRoda((atual) => atual + 180);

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

      setRotacaoRoda((atual) => {
        const modAtual = ((atual % 360) + 360) % 360;
        let delta = anguloDesejado - modAtual;
        if (delta <= 0) delta += 360;
        return atual + 360 * 4 + delta;
      });

      const momentosTick = [90, 200, 340, 510, 710, 950, 1220, 1520];
      momentosTick.forEach((ms, idx) => {
        const tTick = setTimeout(() => {
          atualizarGiroRoleta(idx / momentosTick.length);
          tocarTickRoleta(idx, momentosTick.length);
        }, ms);
        timersRef.current.push(tTick);
      });

      const timerFim = setTimeout(() => {
        tocarPousoRoleta();
        setGirando(false);
        setUltimaRodada(resposta.rodada);
        atualizarSaldoLocal(resposta.saldo);
        setHistorico((atual) => [resposta.rodada, ...atual].slice(0, 10));

        if (resposta.rodada.resultadoSorteio.ganhou) {
          const epico = resposta.rodada.multiplicadorAplicado >= 10;
          setMostrarCelebracao(true);
          tocarMoedas();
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
      }, 1850);

      timersRef.current.push(timerFim);
    } catch (err) {
      pararGiroRoleta();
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

  const conteudoAuxiliar = (
    <div className="space-y-4">
      <Cartao variante="padrao">
        <CabecalhoCartao>
          <div>
            <TituloCartao>Tabela de Pagamentos</TituloCartao>
            <DescricaoCartao>
              Retorno bruto por modalidade de aposta (no zero apenas apostas no 0 vencem).
            </DescricaoCartao>
          </div>
        </CabecalhoCartao>

        {carregandoRegras ? (
          <EsqueletoTabela linhas={9} colunas={2} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26201b] text-[#9e9386]">
                  <th className="py-2 pr-3 font-medium">Tipo</th>
                  <th className="py-2 text-right font-medium">Pagamento</th>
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
                    <td className="py-2 pr-3 font-medium text-[#f6f1e9]">
                      {ROTULOS_APOSTA_ROLETA[t.tipo] ?? t.tipo}
                    </td>
                    <td className="tabular-nums py-2 text-right font-mono text-amber-300">
                      {formatarMultiplicador(t.multiplicadorRetornoTotal)}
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
            descricao="Selecione uma modalidade para girar o cilindro."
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
                    <td className="whitespace-nowrap py-2 pr-3 text-[#9e9386]">
                      {formatarDataHora(r.criadoEm)}
                    </td>
                    <td className="py-2 pr-3 text-[#f6f1e9]">
                      {ROTULOS_APOSTA_ROLETA[r.entradaAposta.tipoAposta]} (
                      <span className="tabular-nums font-mono text-[#c9beb0]">
                        {formatarBrl(r.valorApostado)}
                      </span>
                      )
                    </td>
                    <td className="py-2 pr-3">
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
                        'tabular-nums whitespace-nowrap py-2 text-right font-mono font-semibold',
                        r.valorPremio > 0 ? 'text-emerald-400' : 'text-[#8f8477]',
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

  return (
    <ModalPalcoJogo
      titulo={regras?.nomeExibicao || 'Roleta Europeia'}
      subtitulo="Cilindro tradicional de 37 casas (0 a 36)"
      imagem="/imagens/jogo-roleta-europeia.jpg"
      conteudoAuxiliar={conteudoAuxiliar}
    >
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={(ultimaRodada?.multiplicadorAplicado ?? 0) >= 10}
      />

      <div className="grid items-center gap-2.5 sm:gap-5 lg:grid-cols-12">
        {/* Mesa em Feltro Verde */}
        <Cartao
          variante="feltro"
          preenchimento="nenhum"
          className="order-2 rounded-3xl p-3 sm:p-5 lg:order-1 lg:col-span-7"
        >
          <form onSubmit={lidarComAposta} className="flex flex-col gap-2.5 sm:gap-4">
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
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-amber-200/90 sm:mb-2 sm:text-xs">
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
                        tocarSelecao();
                        setTipoAposta(codigo);
                      }}
                      className={cn(
                        'inline-flex items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-bold transition sm:px-2 sm:py-2.5 sm:text-xs',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300',
                        selecionado
                          ? 'border-amber-300 bg-amber-400 text-stone-950 shadow-md shadow-amber-500/20'
                          : 'border-emerald-700/60 bg-black/35 text-emerald-50 hover:border-amber-300/60',
                      )}
                    >
                      {pontoCor && (
                        <span
                          aria-hidden="true"
                          className={cn('h-2 w-2 shrink-0 rounded-full sm:h-2.5 sm:w-2.5', pontoCor)}
                        />
                      )}
                      <span className="truncate">
                        {rotulo} ({formatarMultiplicador(multDinamico)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {tipoAposta === 'DUZIA' && (
              <div className="order-3 lg:order-2">
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {([1, 2, 3] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={girando}
                      aria-pressed={duzia === d}
                      onClick={() => {
                        tocarSelecao();
                        setDuzia(d);
                      }}
                      className={cn(
                        'rounded-xl border py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:py-2',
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
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {([1, 2, 3] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      disabled={girando}
                      aria-pressed={coluna === c}
                      onClick={() => {
                        tocarSelecao();
                        setColuna(c);
                      }}
                      className={cn(
                        'rounded-xl border py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:py-2',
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
                <span className="mb-1 block text-[11px] font-semibold text-amber-100">
                  Número Exato (0 a 36):{' '}
                  <strong className="font-mono text-amber-300">{numeroPleno}</strong>
                </span>
                <div className="grid grid-cols-10 gap-1">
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
                          tocarSelecao();
                          setNumeroPleno(n);
                        }}
                        className={cn(
                          'tabular-nums rounded-md py-1 font-mono text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300',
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
                rotulo="Fichas e Valor"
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
          className="order-1 flex flex-col justify-between rounded-3xl border-amber-500/25 p-2.5 sm:p-5 lg:order-2 lg:col-span-5"
        >
          <div>
            <h2 className="text-center text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300/85 sm:text-xs">
              Cilindro Europeu
            </h2>

            <div className="mx-auto mt-1.5 max-w-[188px] sm:mt-3 sm:max-w-[270px]">
              <RodaRoletaEuropeia
                rotacaoGraus={rotacaoRoda}
                girando={girando}
                numeroDestaque={
                  ultimaRodada?.resultadoSorteio.numeroSorteado ?? null
                }
              />
            </div>

            <div aria-live="polite" className="mt-2 sm:mt-4">
              <AnimatePresence mode="wait">
                {ultimaRodada && !girando ? (
                  <motion.div
                    key={ultimaRodada.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    className={cn(
                      'rounded-xl border px-3 py-2 text-center sm:p-3.5',
                      ultimaRodada.resultadoSorteio.ganhou
                        ? 'anim-pulso-premio border-emerald-400/45 bg-emerald-500/12 text-emerald-200'
                        : 'border-[#2a231e] bg-[#0d0b09]/90 text-[#c9beb0]',
                    )}
                  >
                    <div className="inline-flex items-center gap-2">
                      <span
                        className={cn(
                          'tabular-nums inline-flex h-6 min-w-[26px] items-center justify-center rounded-lg px-2 font-mono text-xs font-bold',
                          classePillCor(
                            ultimaRodada.resultadoSorteio.corSorteada,
                          ),
                        )}
                      >
                        {ultimaRodada.resultadoSorteio.numeroSorteado}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#d4cabd]">
                        {ROTULOS_COR_ROLETA[ultimaRodada.resultadoSorteio.corSorteada]}
                      </span>
                      <span className="font-[family-name:var(--font-display)] text-sm font-extrabold">
                        {ultimaRodada.resultadoSorteio.ganhou ? (
                          <>
                            • Ganhou <ValorAnimado valor={ultimaRodada.valorPremio} />!
                          </>
                        ) : (
                          '• Sem prêmio'
                        )}
                      </span>
                    </div>
                  </motion.div>
                ) : (
                  <p className="text-center text-[11px] text-[#9e9386]">
                    {girando
                      ? 'Acompanhe a rotação até o pouso da esfera...'
                      : 'Escolha sua aposta na mesa e gire o cilindro.'}
                  </p>
                )}
              </AnimatePresence>
            </div>
          </div>
        </Cartao>
      </div>
    </ModalPalcoJogo>
  );
}
