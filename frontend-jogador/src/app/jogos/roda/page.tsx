'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Disc3,
  History,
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
  apostarRoda,
  CorSegmentoRoda,
  ErroApi,
  FatiaRoda,
  listarHistoricoRoda,
  obterRegrasRoda,
  RegrasRoda,
  RiscoRoda,
  RodadaRodaRegistro,
  SegmentosRoda,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarDataHora,
  formatarMultiplicador,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  atualizarGiroRoleta,
  iniciarGiroRoleta,
  pararGiroRoleta,
  tocarBonusSlot,
  tocarCliqueBotao,
  tocarDerrotaSuave,
  tocarFicha,
  tocarMoedas,
  tocarPousoRoleta,
  tocarSelecao,
  tocarTickRoleta,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [1, 5, 10, 25, 50];

const ROTULOS_RISCO: Record<RiscoRoda, string> = {
  BAIXO: 'Baixo',
  MEDIO: 'Médio',
  ALTO: 'Alto',
};

const PALETA_COR_FATIA: Record<
  CorSegmentoRoda,
  {
    fill: string;
    stroke: string;
    badge: string;
    texto: string;
  }
> = {
  CINZA: {
    fill: '#1E2C35',
    stroke: '#2F414E',
    badge: 'border-[#34414D] bg-[#162229] text-[#8FA3B0]',
    texto: '#8FA3B0',
  },
  AZUL: {
    fill: '#0E7490',
    stroke: '#22D3EE',
    badge: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
    texto: '#E0F7FA',
  },
  VERDE: {
    fill: '#047857',
    stroke: '#01DA7F',
    badge: 'border-[#01DA7F]/55 bg-[#01DA7F]/15 text-[#01DA7F]',
    texto: '#ECFDF5',
  },
  ROXO: {
    fill: '#6D28D9',
    stroke: '#C084FC',
    badge: 'border-purple-400/55 bg-purple-500/20 text-purple-200',
    texto: '#F3E8FF',
  },
  OURO: {
    fill: '#CA8A04',
    stroke: '#D5F108',
    badge: 'border-[#D5F108]/70 bg-[#D5F108]/20 text-[#D5F108]',
    texto: '#FEFCE8',
  },
};

function polarParaCartesiano(
  cx: number,
  cy: number,
  raio: number,
  anguloGraus: number,
) {
  const rad = (anguloGraus * Math.PI) / 180;
  return {
    x: cx + raio * Math.cos(rad),
    y: cy + raio * Math.sin(rad),
  };
}

function construirCaminhoFatia(
  cx: number,
  cy: number,
  raioExterno: number,
  raioInterno: number,
  anguloInicio: number,
  anguloFim: number,
): string {
  const extIni = polarParaCartesiano(cx, cy, raioExterno, anguloInicio);
  const extFim = polarParaCartesiano(cx, cy, raioExterno, anguloFim);
  const intFim = polarParaCartesiano(cx, cy, raioInterno, anguloFim);
  const intIni = polarParaCartesiano(cx, cy, raioInterno, anguloInicio);
  const arcoGrande = anguloFim - anguloInicio > 180 ? 1 : 0;

  return [
    `M ${extIni.x.toFixed(2)} ${extIni.y.toFixed(2)}`,
    `A ${raioExterno} ${raioExterno} 0 ${arcoGrande} 1 ${extFim.x.toFixed(2)} ${extFim.y.toFixed(2)}`,
    `L ${intFim.x.toFixed(2)} ${intFim.y.toFixed(2)}`,
    `A ${raioInterno} ${raioInterno} 0 ${arcoGrande} 0 ${intIni.x.toFixed(2)} ${intIni.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export default function PaginaRodaMico() {
  useAudioJogo('roda');
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasRoda | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [historico, setHistorico] = useState<RodadaRodaRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [segmentos, setSegmentos] = useState<SegmentosRoda>(20);
  const [risco, setRisco] = useState<RiscoRoda>('MEDIO');
  const [modoTurbo, setModoTurbo] = useState(false);
  const [valorApostado, setValorApostado] = useState('10');

  const [girando, setGirando] = useState(false);
  const [rotacaoGraus, setRotacaoGraus] = useState(0);
  const [duracaoGiroMs, setDuracaoGiroMs] = useState(0);
  const [indiceDestaque, setIndiceDestaque] = useState<number | null>(null);
  const [ultimaRodada, setUltimaRodada] = useState<RodadaRodaRegistro | null>(
    null,
  );
  const [ultimosSelos, setUltimosSelos] = useState<
    { id: string; multiplicador: number; cor: CorSegmentoRoda }[]
  >([]);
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

  const carregarHistorico = useCallback(async () => {
    if (!token) {
      setHistorico([]);
      return;
    }
    setCarregandoHistorico(true);
    try {
      const resp = await listarHistoricoRoda(token, 1, 10);
      setHistorico(resp.itens);
    } catch {
      // Silencioso no histórico auxiliar
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    let ativo = true;
    void obterRegrasRoda()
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
          setErro('Não foi possível carregar as regras da Roda do Mico.');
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

  const tabelaAtual = useMemo(() => {
    if (!regras) return null;
    return regras.tabelas[segmentos]?.[risco] ?? null;
  }, [regras, segmentos, risco]);

  const fatiasAtuais: FatiaRoda[] = useMemo(
    () => tabelaAtual?.fatias ?? [],
    [tabelaAtual],
  );

  function ajustarValor(multiplicador: number) {
    if (!regras || girando) return;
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

  async function lidarComGirar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token || !regras || girando) return;

    const valorNum = Number(valorApostado);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErro('Informe um valor de aposta válido.');
      return;
    }

    setErro(null);
    setGirando(true);
    setIndiceDestaque(null);
    setMostrarCelebracao(false);
    tocarFicha();
    setDuracaoGiroMs(500);
    setRotacaoGraus((anterior) => anterior + 240);
    iniciarGiroRoleta();

    try {
      const resposta = await apostarRoda(token, {
        segmentos,
        risco,
        valorApostado: valorNum,
        chaveIdempotencia: `web-roda-${crypto.randomUUID()}`,
      });

      const { rodada, saldo } = resposta;
      const duracao = modoTurbo ? 650 : 1600;
      const voltasExtras = modoTurbo ? 2 : 4;
      const anguloPorFatia = 360 / rodada.segmentos;
      const restoAlvo = (360 - ((rodada.indiceSegmento * anguloPorFatia) % 360)) % 360;
      const desvioSuave = (Math.random() - 0.5) * anguloPorFatia * 0.42;

      setDuracaoGiroMs(duracao);
      setRotacaoGraus((anterior) => {
        const base = anterior - (anterior % 360);
        return base + voltasExtras * 360 + restoAlvo + desvioSuave;
      });

      const totalTicks = modoTurbo ? 5 : 11;
      for (let i = 1; i <= totalTicks; i += 1) {
        const atraso = Math.round(duracao * Math.pow(i / totalTicks, 1.45) * 0.92);
        const timerTick = setTimeout(() => {
          atualizarGiroRoleta(i / totalTicks);
          tocarTickRoleta(i, totalTicks);
        }, atraso);
        timersRef.current.push(timerTick);
      }

      const timerFim = setTimeout(() => {
        tocarPousoRoleta();
        setGirando(false);
        setIndiceDestaque(rodada.indiceSegmento);
        setUltimaRodada(rodada);
        atualizarSaldoLocal(saldo);
        setUltimosSelos((ant) =>
          [
            {
              id: rodada.id,
              multiplicador: rodada.multiplicadorAplicado,
              cor: rodada.corSegmento,
            },
            ...ant,
          ].slice(0, 6),
        );

        if (rodada.ganhou) {
          const ehEpico = rodada.multiplicadorAplicado >= 9;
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
      }, duracao + 40);

      timersRef.current.push(timerFim);
    } catch (err) {
      pararGiroRoleta();
      setGirando(false);
      const mensagem =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível girar a Roda do Mico.';
      setErro(mensagem);
      notificar({
        tipo: 'erro',
        titulo: 'Falha ao girar',
        descricao: mensagem,
      });
    }
  }

  const anguloFatia = fatiasAtuais.length > 0 ? 360 / fatiasAtuais.length : 36;

  const conteudoAuxiliar = (
    <Cartao variante="padrao">
      <CabecalhoCartao className="mb-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
          <TituloCartao>Histórico Recente</TituloCartao>
        </div>
      </CabecalhoCartao>

      {!token ? (
        <EstadoVazio
          icone={<Disc3 className="h-5 w-5" aria-hidden="true" />}
          titulo="Entre para registrar seus giros"
          descricao="Seu histórico pessoal da Roda do Mico aparece aqui."
        />
      ) : carregandoHistorico && historico.length === 0 ? (
        <EsqueletoTabela linhas={3} colunas={5} />
      ) : historico.length === 0 ? (
        <EstadoVazio
          icone={<Disc3 className="h-5 w-5" aria-hidden="true" />}
          titulo="Nenhum giro realizado ainda"
          descricao="Faça sua primeira aposta na Roda do Mico."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#34414D] text-[#A2B6AC]">
                <th className="py-2 pr-3">Horário</th>
                <th className="py-2 pr-3">Modo</th>
                <th className="py-2 pr-3">Aposta</th>
                <th className="py-2 pr-3">Multiplicador</th>
                <th className="py-2 text-right">Prêmio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#34414D]/60">
              {historico.map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap py-2 pr-3 text-[#A2B6AC]">
                    {formatarDataHora(item.criadoEm)}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 text-white">
                    {ROTULOS_RISCO[item.risco]} • {item.segmentos}
                  </td>
                  <td className="tabular-nums whitespace-nowrap py-2 pr-3 font-mono text-white">
                    {formatarBrl(item.valorApostado)}
                  </td>
                  <td className="py-2 pr-3">
                    <span
                      className={cn(
                        'inline-block rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold',
                        PALETA_COR_FATIA[item.corSegmento]?.badge ??
                          PALETA_COR_FATIA.CINZA.badge,
                      )}
                    >
                      {formatarMultiplicador(item.multiplicadorAplicado)}
                    </span>
                  </td>
                  <td
                    className={cn(
                      'tabular-nums whitespace-nowrap py-2 text-right font-mono font-bold',
                      item.ganhou ? 'text-[#01DA7F]' : 'text-[#A2B6AC]',
                    )}
                  >
                    {formatarBrl(item.valorPremio)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Cartao>
  );

  return (
    <ModalPalcoJogo
      titulo={regras?.nomeExibicao || 'Roda do Mico'}
      subtitulo={`Roda da Fortuna • ${segmentos} fatias • Risco ${ROTULOS_RISCO[risco]}`}
      selo="NOVO"
      imagem="/imagens/jogo-roda.jpg"
      conteudoAuxiliar={conteudoAuxiliar}
      acoesTopo={
        <>
          {ultimosSelos.slice(0, 3).map((s) => (
            <span
              key={s.id}
              className={cn(
                'hidden rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold lg:inline-block',
                PALETA_COR_FATIA[s.cor].badge,
              )}
            >
              {formatarMultiplicador(s.multiplicador)}
            </span>
          ))}

          <button
            type="button"
            aria-pressed={modoTurbo}
            aria-label="Alternar modo turbo"
            onClick={() => {
              tocarSelecao();
              setModoTurbo((v) => !v);
            }}
            className={cn(
              'inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition sm:h-9 sm:px-2.5',
              modoTurbo
                ? 'border-[#D5F108] bg-[#D5F108]/20 text-[#D5F108]'
                : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC] hover:text-white',
            )}
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Turbo</span>
          </button>
        </>
      }
    >
      <CelebracaoPremio
        ativo={mostrarCelebracao}
        epico={(ultimaRodada?.multiplicadorAplicado ?? 0) >= 15}
      />

      {erro && <Alerta variante="erro" className="mb-2">{erro}</Alerta>}

      {/* Palco Unificado: Roda + Controles Colados */}
      <section className="overflow-hidden rounded-2xl border border-[#34414D] bg-[#162229] shadow-[var(--shadow-elevated)]">
        <div className="grid items-center lg:grid-cols-12">
          {/* Roda SVG + Faixas */}
          <div className="flex flex-col justify-between bg-gradient-to-b from-[#090F1F] via-[#0E1A22] to-[#0B141A] p-2.5 sm:p-5 lg:col-span-7 lg:border-r lg:border-[#34414D]">
            <div className="flex items-center justify-between text-[11px] text-[#A2B6AC] sm:text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-white">
                <Disc3 className="h-4 w-4 text-[#D5F108]" aria-hidden="true" />
                Roda da Fortuna • {segmentos} fatias
              </span>
              <span className="font-semibold text-[#01DA7F]">
                Risco {ROTULOS_RISCO[risco]}
              </span>
            </div>

            {carregandoRegras ? (
              <div className="my-3 flex items-center justify-center">
                <Esqueleto className="h-[216px] w-[216px] rounded-full sm:h-[290px] sm:w-[290px]" />
              </div>
            ) : (
              <div className="relative my-1.5 flex items-center justify-center sm:my-2.5">
                <svg
                  viewBox="0 0 360 360"
                  aria-label="Roda de multiplicadores Roda do Mico"
                  className="h-[220px] w-[220px] select-none drop-shadow-[0_14px_32px_rgba(0,0,0,0.75)] sm:h-[304px] sm:w-[304px]"
                >
                  <defs>
                    <radialGradient id="roda- aro-ouro" cx="50%" cy="50%" r="50%">
                      <stop offset="78%" stopColor="#162229" />
                      <stop offset="94%" stopColor="#CA8A04" />
                      <stop offset="100%" stopColor="#FEF08A" />
                    </radialGradient>
                  </defs>

                  <circle
                    cx="180"
                    cy="180"
                    r="170"
                    fill="#0B141A"
                    stroke="#D5F108"
                    strokeWidth="4"
                    strokeOpacity="0.65"
                  />
                  <circle
                    cx="180"
                    cy="180"
                    r="161"
                    fill="#090F1F"
                    stroke="#01DA7F"
                    strokeWidth="2"
                    strokeOpacity="0.45"
                  />

                  <g
                    style={{
                      transformOrigin: '180px 180px',
                      transform: `rotate(${rotacaoGraus}deg)`,
                      transition:
                        duracaoGiroMs > 0
                          ? `transform ${duracaoGiroMs}ms cubic-bezier(0.14, 0.88, 0.22, 1)`
                          : 'none',
                    }}
                  >
                    {fatiasAtuais.map((fatia) => {
                      const inicio = -90 + (fatia.indice - 0.5) * anguloFatia;
                      const fim = -90 + (fatia.indice + 0.5) * anguloFatia;
                      const caminho = construirCaminhoFatia(
                        180,
                        180,
                        156,
                        46,
                        inicio,
                        fim,
                      );
                      const cores = PALETA_COR_FATIA[fatia.cor];
                      const destacada =
                        !girando && indiceDestaque === fatia.indice;
                      const anguloMeio = -90 + fatia.indice * anguloFatia;
                      const posTexto = polarParaCartesiano(
                        180,
                        180,
                        116,
                        anguloMeio,
                      );

                      return (
                        <g key={fatia.indice}>
                          <path
                            d={caminho}
                            fill={cores.fill}
                            stroke={destacada ? '#FFFFFF' : '#090F1F'}
                            strokeWidth={destacada ? 2.6 : 1.4}
                          />
                          <path
                            d={construirCaminhoFatia(
                              180,
                              180,
                              156,
                              148,
                              inicio,
                              fim,
                            )}
                            fill={cores.stroke}
                            fillOpacity={destacada ? 1 : 0.85}
                          />
                          {fatia.multiplicador > 0 && (
                            <text
                              x={posTexto.x}
                              y={posTexto.y}
                              fill={cores.texto}
                              fontSize={segmentos === 30 ? '8.5' : segmentos === 20 ? '10' : '11.5'}
                              fontWeight="800"
                              textAnchor="middle"
                              dominantBaseline="central"
                              transform={`rotate(${anguloMeio + 90}, ${posTexto.x}, ${posTexto.y})`}
                            >
                              {formatarMultiplicador(fatia.multiplicador)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>

                  {Array.from({ length: 12 }, (_, idx) => {
                    const p = polarParaCartesiano(180, 180, 165, idx * 30 - 90);
                    return (
                      <circle
                        key={idx}
                        cx={p.x}
                        cy={p.y}
                        r="2.6"
                        fill={idx % 2 === 0 ? '#D5F108' : '#01DA7F'}
                      />
                    );
                  })}

                  <circle
                    cx="180"
                    cy="180"
                    r="44"
                    fill="#0E1820"
                    stroke="#D5F108"
                    strokeWidth="3"
                  />
                  <circle
                    cx="180"
                    cy="180"
                    r="37"
                    fill="#162229"
                    stroke="#01DA7F"
                    strokeOpacity="0.5"
                    strokeWidth="1.5"
                  />
                  <text
                    x="180"
                    y="176"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="13"
                    fontWeight="800"
                  >
                    {girando
                      ? 'GIRANDO'
                      : ultimaRodada
                        ? formatarMultiplicador(ultimaRodada.multiplicadorAplicado)
                        : 'MICO'}
                  </text>
                  <text
                    x="180"
                    y="192"
                    textAnchor="middle"
                    fill="#01DA7F"
                    fontSize="8.5"
                    fontWeight="700"
                  >
                    {girando
                      ? '...'
                      : ultimaRodada
                        ? ultimaRodada.ganhou
                          ? 'PRÊMIO'
                          : 'TENTE NOVO'
                        : 'RODA'}
                  </text>

                  <g>
                    <polygon
                      points="180,34 167,8 193,8"
                      fill="#D5F108"
                      stroke="#090F1F"
                      strokeWidth="2.5"
                    />
                    <circle cx="180" cy="13" r="4" fill="#01DA7F" />
                  </g>
                </svg>
              </div>
            )}

            {tabelaAtual && (
              <div className="grid grid-cols-3 gap-1 sm:grid-cols-5 sm:gap-1.5">
                {tabelaAtual.faixas.map((faixa) => {
                  const cores = PALETA_COR_FATIA[faixa.cor];
                  const ativa =
                    !girando &&
                    ultimaRodada?.multiplicadorAplicado === faixa.multiplicador &&
                    ultimaRodada?.corSegmento === faixa.cor;

                  return (
                    <div
                      key={`${faixa.cor}-${faixa.multiplicador}`}
                      className={cn(
                        'flex items-center justify-between rounded-xl border px-2 py-1 font-mono text-[11px] font-extrabold transition sm:px-2.5 sm:py-1.5 sm:text-xs',
                        cores.badge,
                        ativa && 'scale-[1.03] ring-2 ring-white',
                      )}
                    >
                      <span>{formatarMultiplicador(faixa.multiplicador)}</span>
                      <span className="text-[10px] opacity-75">
                        {faixa.quantidadeFatias}x
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Controles Colados à Roda */}
          <div className="border-t border-[#34414D] p-2.5 sm:p-5 lg:col-span-5 lg:border-t-0">
            <form onSubmit={lidarComGirar} className="space-y-2.5 sm:space-y-3">
              {!token ? (
                <Link
                  href="/entrar"
                  onClick={() => tocarCliqueBotao()}
                  className={classesBotao({
                    variante: 'primario',
                    tamanho: 'lg',
                    larguraTotal: true,
                  })}
                >
                  <Crown className="h-4 w-4" aria-hidden="true" />
                  Entrar para Girar
                </Link>
              ) : (
                <Botao
                  type="submit"
                  variante="primario"
                  tamanho="lg"
                  larguraTotal
                  disabled={girando || carregandoRegras}
                  carregando={girando}
                >
                  <Disc3 className="h-4 w-4" aria-hidden="true" />
                  {girando ? 'Girando Roda...' : 'Girar Roda'}
                </Botao>
              )}

              <div
                aria-live="polite"
                className={cn(
                  'rounded-xl border px-3 py-1.5 text-center text-xs font-bold transition sm:py-2',
                  ultimaRodada
                    ? ultimaRodada.ganhou
                      ? 'border-[#01DA7F]/50 bg-[#01DA7F]/15 text-[#01DA7F]'
                      : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC]'
                    : 'border-[#34414D]/70 bg-[#0B141A]/60 text-[#A2B6AC]',
                )}
              >
                {ultimaRodada ? (
                  ultimaRodada.ganhou ? (
                    <span>
                      Vitória! {formatarMultiplicador(ultimaRodada.multiplicadorAplicado)} •{' '}
                      Prêmio {formatarBrl(ultimaRodada.valorPremio)}
                    </span>
                  ) : (
                    <span>
                      Rodada não premiada ({formatarMultiplicador(ultimaRodada.multiplicadorAplicado)})
                    </span>
                  )
                ) : (
                  <span>Escolha o risco e gire a roda para multiplicar!</span>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="valor-roda" className="font-bold text-white">
                    Valor
                  </label>
                  {usuario && (
                    <span className="tabular-nums font-mono text-[11px] text-[#01DA7F]">
                      Saldo: {formatarBrl(usuario.saldoDisponivel)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-[#A2B6AC]">
                      R$
                    </span>
                    <input
                      id="valor-roda"
                      type="number"
                      step="0.01"
                      min={regras?.limitesAposta.minima ?? 1}
                      max={regras?.limitesAposta.maxima ?? 1000}
                      disabled={girando}
                      value={valorApostado}
                      onChange={(e) => setValorApostado(e.target.value)}
                      className="tabular-nums h-9 w-full rounded-xl border border-[#34414D] bg-[#0B141A] pl-9 pr-3 font-mono text-sm font-bold text-white focus:border-[#01DA7F] focus:outline-none disabled:opacity-50 sm:h-10"
                    />
                  </div>

                  <div className="flex items-center rounded-xl border border-[#34414D] bg-[#0B141A] p-1">
                    <button
                      type="button"
                      disabled={girando}
                      onClick={() => ajustarValor(0.5)}
                      className="rounded-lg px-2 py-1 font-mono text-xs font-bold text-[#A2B6AC] hover:bg-[#162229] hover:text-white disabled:opacity-40"
                    >
                      ½
                    </button>
                    <button
                      type="button"
                      disabled={girando}
                      onClick={() => ajustarValor(2)}
                      className="rounded-lg px-2 py-1 font-mono text-xs font-bold text-[#A2B6AC] hover:bg-[#162229] hover:text-white disabled:opacity-40"
                    >
                      2×
                    </button>
                    <button
                      type="button"
                      disabled={girando || !regras}
                      onClick={() => {
                        if (!regras) return;
                        tocarCliqueBotao();
                        setValorApostado(String(regras.limitesAposta.minima));
                      }}
                      className="rounded-lg px-2 py-1 text-xs font-bold text-[#A2B6AC] hover:bg-[#162229] hover:text-white disabled:opacity-40"
                    >
                      Mín
                    </button>
                    <button
                      type="button"
                      disabled={girando || !regras}
                      onClick={() => {
                        if (!regras) return;
                        tocarCliqueBotao();
                        const teto = usuario
                          ? Math.min(
                              regras.limitesAposta.maxima,
                              Math.max(
                                regras.limitesAposta.minima,
                                usuario.saldoDisponivel,
                              ),
                            )
                          : regras.limitesAposta.maxima;
                        setValorApostado(String(teto));
                      }}
                      className="rounded-lg px-2 py-1 text-xs font-bold text-[#A2B6AC] hover:bg-[#162229] hover:text-white disabled:opacity-40"
                    >
                      Máx
                    </button>
                  </div>
                </div>

                <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                  {ATALHOS_VALOR.map((atalho) => {
                    const ativo = Number(valorApostado) === atalho;
                    return (
                      <button
                        key={atalho}
                        type="button"
                        disabled={girando}
                        onClick={() => {
                          tocarCliqueBotao();
                          setValorApostado(String(atalho));
                        }}
                        className={cn(
                          'tabular-nums shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold transition disabled:opacity-40',
                          ativo
                            ? 'border-[#D5F108] bg-[#D5F108]/15 text-[#D5F108]'
                            : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC] hover:border-[#01DA7F]/50 hover:text-white',
                        )}
                      >
                        R$ {atalho}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-[#A2B6AC]">
                    Risco
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['BAIXO', 'MEDIO', 'ALTO'] as RiscoRoda[]).map((item) => {
                      const selecionado = risco === item;
                      return (
                        <button
                          key={item}
                          type="button"
                          disabled={girando}
                          onClick={() => {
                            tocarSelecao();
                            setRisco(item);
                            setIndiceDestaque(null);
                          }}
                          className={cn(
                            'rounded-lg border px-1.5 py-1.5 text-[11px] font-bold transition disabled:opacity-40',
                            selecionado
                              ? 'border-[#01DA7F] bg-[#01DA7F]/15 text-[#01DA7F]'
                              : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC] hover:border-white/30 hover:text-white',
                          )}
                        >
                          {ROTULOS_RISCO[item]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-[#A2B6AC]">
                    Fatias
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {([10, 20, 30] as SegmentosRoda[]).map((qtd) => {
                      const selecionado = segmentos === qtd;
                      return (
                        <button
                          key={qtd}
                          type="button"
                          disabled={girando}
                          onClick={() => {
                            tocarSelecao();
                            setSegmentos(qtd);
                            setIndiceDestaque(null);
                          }}
                          className={cn(
                            'rounded-lg border px-1.5 py-1.5 font-mono text-[11px] font-bold transition disabled:opacity-40',
                            selecionado
                              ? 'border-[#D5F108] bg-[#D5F108]/15 text-[#D5F108]'
                              : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC] hover:border-white/30 hover:text-white',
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
      </section>
    </ModalPalcoJogo>
  );
}
