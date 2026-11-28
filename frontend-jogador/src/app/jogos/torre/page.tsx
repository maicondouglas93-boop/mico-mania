'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Castle,
  DoorClosed,
  Gem,
  History,
  Shuffle,
  Skull,
} from 'lucide-react';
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
  DificuldadeTorre,
  ErroApi,
  escolherPortaTorre,
  iniciarTorre,
  listarHistoricoTorre,
  obterPartidaAtivaTorre,
  obterRegrasTorre,
  PartidaTorrePublica,
  RegrasTorre,
  RodadaTorreRegistro,
  sacarTorre,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarDataHora,
  formatarMultiplicador,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { useAudioJogo } from '@/audio/useAudioJogo';
import {
  tocarArmadilhaTorre,
  tocarCliqueBotao,
  tocarFicha,
  tocarMoedas,
  tocarPortaTorre,
  tocarSelecao,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [1, 5, 10, 25, 50, 100];

const ROTULOS_DIFICULDADE: Record<DificuldadeTorre, string> = {
  FACIL: 'Fácil',
  MEDIO: 'Médio',
  DIFICIL: 'Difícil',
  EXTREMO: 'Extremo',
};

const GRID_PORTAS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

const ANDARES_VISUAIS = [7, 6, 5, 4, 3, 2, 1, 0];

export default function PaginaTorreMico() {
  useAudioJogo('torre');
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasTorre | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [partida, setPartida] = useState<PartidaTorrePublica | null>(null);
  const [historico, setHistorico] = useState<RodadaTorreRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const [dificuldade, setDificuldade] = useState<DificuldadeTorre>('MEDIO');
  const [valorApostado, setValorApostado] = useState('10');
  const [acaoEmCurso, setAcaoEmCurso] = useState(false);
  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [multiplicadorCelebrado, setMultiplicadorCelebrado] = useState(1);
  const [erro, setErro] = useState<string | null>(null);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  const carregarHistorico = useCallback(async () => {
    if (!token) return;
    setCarregandoHistorico(true);
    try {
      const dados = await listarHistoricoTorre(token, 1, 8);
      setHistorico(dados.itens);
    } catch {
      // Silencioso no carregamento inicial
    } finally {
      setCarregandoHistorico(false);
    }
  }, [token]);

  useEffect(() => {
    let ativo = true;
    void obterRegrasTorre()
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
          setErro('Não foi possível carregar as regras do Mico Tower.');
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
    void obterPartidaAtivaTorre(token)
      .then((resp) => {
        if (!ativo || !resp.partida) return;
        setPartida(resp.partida);
        setDificuldade(resp.partida.dificuldade);
        setValorApostado(String(resp.partida.valorApostado));
      })
      .catch(() => {
        // Sem partida ativa
      });

    void carregarHistorico();

    return () => {
      ativo = false;
    };
  }, [token, carregarHistorico]);

  const emPartida = partida?.status === 'EM_ANDAMENTO';
  const dificuldadeExibida = partida?.dificuldade ?? dificuldade;

  const tabelaAtual = useMemo(() => {
    if (!regras) return null;
    return (
      regras.dificuldades.find((d) => d.dificuldade === dificuldadeExibida) ??
      regras.dificuldades[0] ??
      null
    );
  }, [regras, dificuldadeExibida]);

  const portasPorAndar = partida?.portas ?? tabelaAtual?.portas ?? 3;
  const gridPortasClasse = GRID_PORTAS[portasPorAndar] ?? 'grid-cols-3';

  function agendarFecharCelebracao() {
    const timer = setTimeout(() => setMostrarCelebracao(false), 2600);
    timersRef.current.push(timer);
  }

  async function lidarComIniciar(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!token || !regras || acaoEmCurso || emPartida) return;

    const valorNum = Number(valorApostado);
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErro('Informe um valor de aposta válido.');
      return;
    }

    setErro(null);
    setAcaoEmCurso(true);
    setMostrarCelebracao(false);
    tocarFicha();

    try {
      const resp = await iniciarTorre(token, {
        valorApostado: valorNum,
        dificuldade,
      });
      setPartida(resp.partida);
      atualizarSaldoLocal(resp.saldo);
    } catch (err) {
      const mensagem =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível iniciar sua subida.';
      setErro(mensagem);
      notificar({
        titulo: 'Erro ao iniciar',
        descricao: mensagem,
        tipo: 'erro',
      });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  async function lidarComEscolha(porta: number) {
    if (!token || !partida || partida.status !== 'EM_ANDAMENTO' || acaoEmCurso) {
      return;
    }

    setErro(null);
    setAcaoEmCurso(true);

    try {
      const resp = await escolherPortaTorre(token, {
        partidaId: partida.id,
        porta,
      });
      setPartida(resp.partida);
      atualizarSaldoLocal(resp.saldo);

      if (resp.partida.status === 'DERROTA_ARMADILHA') {
        tocarArmadilhaTorre();
        if (resp.rodada) {
          setHistorico((prev) => [resp.rodada!, ...prev].slice(0, 8));
        }
        notificar({
          titulo: 'Armadilha encontrada',
          descricao: 'Escolha sua estratégia e tente uma nova subida.',
          tipo: 'erro',
        });
      } else if (resp.partida.status === 'VITORIA_COMPLETA') {
        tocarMoedas();
        tocarVitoria(resp.partida.multiplicadorAtual >= 10);
        setMultiplicadorCelebrado(resp.partida.multiplicadorAtual);
        setMostrarCelebracao(true);
        agendarFecharCelebracao();
        if (resp.rodada) {
          setHistorico((prev) => [resp.rodada!, ...prev].slice(0, 8));
        }
        notificar({
          titulo: `Topo da Torre (${formatarMultiplicador(resp.partida.multiplicadorAtual)})!`,
          descricao: `Você conquistou ${formatarBrl(resp.partida.valorPremioAtual)} na hora.`,
          tipo: 'sucesso',
        });
      } else {
        tocarPortaTorre(resp.partida.andarAtual);
      }
    } catch (err) {
      const mensagem =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível registrar a porta escolhida.';
      setErro(mensagem);
      notificar({
        titulo: 'Erro na jogada',
        descricao: mensagem,
        tipo: 'erro',
      });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  async function lidarComSaque() {
    if (
      !token ||
      !partida ||
      partida.status !== 'EM_ANDAMENTO' ||
      partida.andarAtual < 1 ||
      acaoEmCurso
    ) {
      return;
    }

    setErro(null);
    setAcaoEmCurso(true);

    try {
      const resp = await sacarTorre(token, { partidaId: partida.id });
      setPartida(resp.partida);
      atualizarSaldoLocal(resp.saldo);
      tocarMoedas();
      tocarVitoria(resp.partida.multiplicadorAtual >= 10);
      setMultiplicadorCelebrado(resp.partida.multiplicadorAtual);
      setMostrarCelebracao(true);
      agendarFecharCelebracao();
      if (resp.rodada) {
        setHistorico((prev) => [resp.rodada!, ...prev].slice(0, 8));
      }
      notificar({
        titulo: `Saque de ${formatarBrl(resp.partida.valorPremioAtual)}!`,
        descricao: `Multiplicador ${formatarMultiplicador(resp.partida.multiplicadorAtual)} garantido na conta.`,
        tipo: 'sucesso',
      });
    } catch (err) {
      const mensagem =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível concluir o saque.';
      setErro(mensagem);
      notificar({
        titulo: 'Erro no saque',
        descricao: mensagem,
        tipo: 'erro',
      });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  function escolherPortaAleatoria() {
    if (!emPartida || acaoEmCurso) return;
    const portaSorteada = Math.floor(Math.random() * portasPorAndar);
    void lidarComEscolha(portaSorteada);
  }

  const conteudoAuxiliar = (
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
            descricao="Faça login para acompanhar suas partidas no Mico Tower."
          />
        ) : carregandoHistorico ? (
          <EsqueletoTabela linhas={4} />
        ) : historico.length === 0 ? (
          <EstadoVazio
            titulo="Nenhuma subida ainda"
            descricao="Inicie uma partida na torre para registrar seus resultados."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#34414D] text-[#A2B6AC]">
                  <th className="py-2 pr-3 font-semibold">Horário</th>
                  <th className="py-2 pr-3 font-semibold">Dificuldade</th>
                  <th className="py-2 pr-3 font-semibold">Andares</th>
                  <th className="py-2 pr-3 font-semibold">Aposta</th>
                  <th className="py-2 pr-3 font-semibold">Multiplicador</th>
                  <th className="py-2 text-right font-semibold">Prêmio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#34414D]/60">
                {historico.map((rodada) => {
                  const ganhou = rodada.valorPremio > 0;
                  const dif = rodada.entradaAposta?.dificuldade ?? 'MEDIO';
                  const andares = rodada.resultadoSorteio?.andaresSuperados ?? 0;
                  return (
                    <tr key={rodada.id} className="text-[#E8F8F0]">
                      <td className="py-2 pr-3 font-mono text-[11px] text-[#A2B6AC]">
                        {formatarDataHora(rodada.criadoEm)}
                      </td>
                      <td className="py-2 pr-3">
                        {ROTULOS_DIFICULDADE[dif] ?? dif}
                      </td>
                      <td className="py-2 pr-3 font-mono">{andares}/8</td>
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
  );

  return (
    <ModalPalcoJogo
      titulo={regras?.nomeExibicao ?? 'Mico Tower'}
      subtitulo={`${ROTULOS_DIFICULDADE[dificuldadeExibida]} • 8 andares (${portasPorAndar} portas)`}
      selo="NOVO"
      imagem="/imagens/jogo-torre.jpg"
      conteudoAuxiliar={conteudoAuxiliar}
      acoesTopo={
        historico.length > 0 ? (
          <div className="hidden items-center gap-1 lg:flex">
            {historico.slice(0, 4).map((item) => (
              <span
                key={item.id}
                className={cn(
                  'rounded-full px-2 py-0.5 font-mono text-[11px] font-bold',
                  item.multiplicadorAplicado >= 10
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
        epico={multiplicadorCelebrado >= 10}
      />

      {erro && <Alerta variante="erro" className="mb-2">{erro}</Alerta>}

      {/* Console Unificado: Torre de 8 Andares + Controles Colados */}
      <Cartao className="overflow-hidden border-[#34414D] bg-[#162229]">
        <div className="grid items-center lg:grid-cols-12 lg:divide-x lg:divide-[#34414D]">
          {/* Tabuleiro Torre (8 andares) */}
          <div className="p-2.5 sm:p-3.5 lg:col-span-7">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-[#A2B6AC]">
              <span className="flex items-center gap-1.5 font-semibold text-white">
                <Castle className="h-3.5 w-3.5 text-[#D5F108]" />
                Torre de 8 Andares
              </span>
              <span className="font-mono text-[#A2B6AC]">
                {ROTULOS_DIFICULDADE[dificuldadeExibida]} • {portasPorAndar} portas
              </span>
            </div>

            {carregandoRegras ? (
              <Esqueleto className="h-[252px] w-full rounded-xl bg-[#0B141A] sm:h-[330px]" />
            ) : (
              <div className="rounded-xl border border-[#34414D] bg-gradient-to-b from-[#090F1F] via-[#0E1A20] to-[#0B141A] p-2 sm:p-3">
                <div className="space-y-1 sm:space-y-1.5">
                  {ANDARES_VISUAIS.map((andarIdx) => {
                    const multAndar = tabelaAtual?.multiplicadores[andarIdx] ?? 1;
                    const encerrada = Boolean(
                      partida && partida.status !== 'EM_ANDAMENTO',
                    );
                    const andarAtivo =
                      emPartida && partida.andarAtual === andarIdx;
                    const andarSuperado = Boolean(
                      partida && andarIdx < partida.escolhas.length,
                    );
                    const portaEscolhida = partida?.escolhas[andarIdx];
                    const armadilhasAndar = encerrada
                      ? (partida?.armadilhas?.[andarIdx] ?? [])
                      : [];

                    return (
                      <div key={andarIdx} className="flex items-center gap-1.5 sm:gap-2">
                        <div
                          className={cn(
                            'w-14 shrink-0 rounded-md border px-1 py-1 text-center font-mono text-[10px] font-bold sm:w-16 sm:text-[11px]',
                            andarAtivo
                              ? 'border-[#D5F108] bg-[#D5F108]/15 text-[#D5F108]'
                              : andarSuperado
                                ? 'border-[#01DA7F]/50 bg-[#01DA7F]/15 text-[#01DA7F]'
                                : 'border-[#34414D] bg-[#121D24] text-[#A2B6AC]',
                          )}
                        >
                          {formatarMultiplicador(multAndar)}
                        </div>

                        <div
                          className={cn(
                            'grid flex-1 gap-1 sm:gap-1.5',
                            gridPortasClasse,
                          )}
                        >
                          {Array.from({ length: portasPorAndar }, (_, portaIdx) => {
                            const escolhidaAqui = portaEscolhida === portaIdx;
                            const temArmadilha =
                              encerrada && armadilhasAndar.includes(portaIdx);
                            const armadilhaAtingida =
                              encerrada &&
                              partida?.status === 'DERROTA_ARMADILHA' &&
                              andarIdx === partida.escolhas.length &&
                              partida.portaArmadilhaAtingida === portaIdx;

                            const clicavel = andarAtivo && !acaoEmCurso;

                            return (
                              <button
                                key={portaIdx}
                                type="button"
                                disabled={!clicavel}
                                onClick={() => {
                                  tocarCliqueBotao();
                                  void lidarComEscolha(portaIdx);
                                }}
                                aria-label={`Andar ${andarIdx + 1}, porta ${portaIdx + 1}`}
                                className={cn(
                                  'flex h-7 items-center justify-center rounded-lg border text-xs font-bold transition sm:h-9',
                                  escolhidaAqui
                                    ? 'border-[#01DA7F] bg-[#01DA7F]/25 text-[#01DA7F] shadow-[0_0_12px_rgba(1,218,127,0.22)]'
                                    : armadilhaAtingida
                                      ? 'border-rose-400 bg-rose-500/30 text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.28)]'
                                      : temArmadilha
                                        ? 'border-rose-500/40 bg-rose-950/35 text-rose-300/90'
                                        : andarAtivo
                                          ? 'cursor-pointer border-[#D5F108]/65 bg-[#1B2B33] text-[#D5F108] hover:border-[#D5F108] hover:bg-[#223741]'
                                          : 'border-[#2A3742] bg-[#10191F] text-[#5B707D]',
                                )}
                              >
                                {escolhidaAqui ? (
                                  <Gem className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                ) : temArmadilha ? (
                                  <Skull className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                ) : (
                                  <DoorClosed className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Controles Colados à Torre */}
          <div className="border-t border-[#34414D] p-2.5 sm:p-4 lg:col-span-5 lg:border-t-0">
            <form onSubmit={lidarComIniciar} className="space-y-2 sm:space-y-3">
              <div className="flex items-center gap-2">
                {!token ? (
                  <Link
                    href="/entrar"
                    className={cn(
                      classesBotao({ variante: 'primario', tamanho: 'md' }),
                      'flex-1 justify-center py-2.5 text-sm font-extrabold',
                    )}
                  >
                    Entrar para Jogar
                  </Link>
                ) : emPartida ? (
                  <>
                    <Botao
                      type="button"
                      disabled={acaoEmCurso || (partida?.andarAtual ?? 0) < 1}
                      onClick={() => void lidarComSaque()}
                      className="flex-1 py-2.5 text-sm font-extrabold"
                    >
                      Sacar {formatarBrl(partida?.valorPremioAtual ?? 0)}
                    </Botao>
                    <button
                      type="button"
                      disabled={acaoEmCurso}
                      onClick={escolherPortaAleatoria}
                      className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#34414D] bg-[#0B141A] px-3 py-2.5 text-xs font-bold text-[#D5F108] transition hover:border-[#D5F108] disabled:opacity-60"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      <span>Aleatória</span>
                    </button>
                  </>
                ) : (
                  <Botao
                    type="submit"
                    disabled={acaoEmCurso || carregandoRegras || !regras}
                    className="flex-1 py-2.5 text-sm font-extrabold"
                  >
                    {acaoEmCurso
                      ? 'Iniciando...'
                      : partida
                        ? 'Jogar Novamente'
                        : 'Iniciar Subida'}
                  </Botao>
                )}
              </div>

              {regras ? (
                <ControlesAposta
                  idInput="valor-aposta-torre"
                  rotulo="Valor"
                  valor={valorApostado}
                  aoMudarValor={setValorApostado}
                  minimo={regras.limitesAposta.minima}
                  maximo={regras.limitesAposta.maxima}
                  saldoDisponivel={usuario?.saldoDisponivel ?? null}
                  atalhosBase={ATALHOS_VALOR}
                  desabilitado={emPartida || acaoEmCurso}
                />
              ) : (
                <Esqueleto className="h-20 w-full rounded-xl bg-[#0B141A]" />
              )}

              <div className="space-y-1">
                <span className="block text-[11px] font-semibold text-[#A2B6AC]">
                  Dificuldade
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {(['FACIL', 'MEDIO', 'DIFICIL', 'EXTREMO'] as DificuldadeTorre[]).map(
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
                            }
                          }}
                          className={cn(
                            'rounded-lg border px-1.5 py-1.5 text-[11px] font-bold transition disabled:opacity-60',
                            selecionada
                              ? 'border-[#01DA7F] bg-[#01DA7F]/20 text-[#01DA7F]'
                              : 'border-[#34414D] bg-[#0B141A] text-[#A2B6AC] hover:border-[#01DA7F]/50 hover:text-white',
                          )}
                        >
                          {ROTULOS_DIFICULDADE[opcao]}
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
