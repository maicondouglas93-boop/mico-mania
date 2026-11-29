'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  LogIn,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { Badge, Botao, classesBotao, useNotificacoes } from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import { useModalDeposito } from '@/contextos/ModalDepositoContexto';
import {
  DepositoPix,
  ErroApi,
  gerarDepositoPix,
  listarDepositos,
  verificarDepositoPix,
} from '@/servicos/api';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  tocarCliqueBotao,
  tocarMoedas,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [10, 20, 50, 100, 250, 500] as const;

export function ModalDeposito() {
  const idTitulo = useId();
  const { aberto, valorInicial, fecharModalDeposito } = useModalDeposito();
  const { usuario, token, atualizarSaldoLocal, recarregarPerfil } =
    useAutenticacao();
  const { notificar } = useNotificacoes();

  const [valorDeposito, setValorDeposito] = useState('50');
  const [depositoAtivo, setDepositoAtivo] = useState<DepositoPix | null>(null);
  const [pendenteRecente, setPendenteRecente] = useState<DepositoPix | null>(
    null,
  );
  const [gerando, setGerando] = useState(false);
  const [verificando, setVerificando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const verificandoRef = useRef(false);

  // Trava rolagem do fundo respeitando travas anteriores (ex.: ModalPalcoJogo) + tecla Escape
  useEffect(() => {
    if (!aberto) return;

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const aoPressionar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        fecharModalDeposito();
      }
    };

    window.addEventListener('keydown', aoPressionar);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', aoPressionar);
    };
  }, [aberto, fecharModalDeposito]);

  // Sincroniza estado ao abrir o modal e busca cobrança pendente recente
  useEffect(() => {
    if (!aberto) return;

    setErro(null);
    setCopiado(false);

    if (valorInicial !== null && valorInicial >= 10 && valorInicial <= 5000) {
      setValorDeposito(String(valorInicial));
    }

    if (depositoAtivo && depositoAtivo.status !== 'PENDENTE') {
      setDepositoAtivo(null);
    }

    if (!token) {
      setDepositoAtivo(null);
      setPendenteRecente(null);
      return;
    }

    if (depositoAtivo && depositoAtivo.status === 'PENDENTE') {
      return;
    }

    let cancelado = false;
    void (async () => {
      try {
        const res = await listarDepositos(token, 1, 3);
        if (cancelado) return;
        const pendente =
          res.itens.find((item) => item.status === 'PENDENTE') ?? null;
        setPendenteRecente(pendente);
      } catch {
        // Silencioso: jogador ainda pode gerar um novo depósito normalmente
      }
    })();

    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, token, valorInicial]);

  const verificarPagamento = useCallback(
    async (silencioso: boolean) => {
      if (!token || !depositoAtivo || verificandoRef.current) return;

      verificandoRef.current = true;
      if (!silencioso) {
        setVerificando(true);
        setErro(null);
      }

      try {
        const resp = await verificarDepositoPix(token, depositoAtivo.id);
        setDepositoAtivo(resp.deposito);

        if (resp.deposito.status === 'CONFIRMADO') {
          setPendenteRecente(null);
          if (resp.saldo) {
            atualizarSaldoLocal(resp.saldo);
          } else {
            void recarregarPerfil();
          }
          tocarMoedas();
          tocarVitoria(false);
          notificar({
            tipo: 'sucesso',
            titulo: 'Depósito confirmado!',
            descricao: `${formatarBrl(resp.deposito.valor)} creditados no seu saldo.`,
          });
        } else if (
          resp.deposito.status === 'VENCIDO' ||
          resp.deposito.status === 'CANCELADO' ||
          resp.deposito.status === 'ESTORNADO'
        ) {
          setPendenteRecente(null);
          if (!silencioso) {
            notificar({
              tipo: 'aviso',
              titulo: 'Cobrança encerrada',
              descricao:
                'Esta cobrança expirou ou foi cancelada. Você pode gerar um novo valor.',
            });
          }
        } else if (!silencioso) {
          notificar({
            tipo: 'info',
            titulo: 'Pagamento ainda pendente',
            descricao:
              'Se você acabou de pagar, aguarde alguns segundos e tente verificar novamente.',
          });
        }
      } catch (err) {
        if (!silencioso) {
          const msg =
            err instanceof ErroApi
              ? err.message
              : 'Não foi possível verificar o status do pagamento agora.';
          setErro(msg);
          notificar({
            tipo: 'erro',
            titulo: 'Erro ao verificar pagamento',
            descricao: msg,
          });
        }
      } finally {
        verificandoRef.current = false;
        if (!silencioso) {
          setVerificando(false);
        }
      }
    },
    [
      token,
      depositoAtivo,
      atualizarSaldoLocal,
      recarregarPerfil,
      notificar,
    ],
  );

  // Polling automático a cada 5s + verificação imediata ao voltar para a aba
  useEffect(() => {
    if (!aberto || !token || depositoAtivo?.status !== 'PENDENTE') {
      return;
    }

    const intervalo = window.setInterval(() => {
      void verificarPagamento(true);
    }, 5000);

    const aoFocar = () => {
      void verificarPagamento(true);
    };

    const aoVisivel = () => {
      if (document.visibilityState === 'visible') {
        void verificarPagamento(true);
      }
    };

    window.addEventListener('focus', aoFocar);
    document.addEventListener('visibilitychange', aoVisivel);

    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener('focus', aoFocar);
      document.removeEventListener('visibilitychange', aoVisivel);
    };
  }, [aberto, token, depositoAtivo?.id, depositoAtivo?.status, verificarPagamento]);

  async function lidarComGerarDeposito(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) return;

    const valorNum = Number(valorDeposito.replace(',', '.'));
    if (!Number.isFinite(valorNum) || valorNum < 10 || valorNum > 5000) {
      setErro('Informe um valor válido entre R$ 10,00 e R$ 5.000,00.');
      return;
    }

    tocarCliqueBotao();
    setErro(null);
    setGerando(true);

    try {
      const resposta = await gerarDepositoPix(token, {
        valor: valorNum,
        chaveIdempotencia: `modal-dep-${crypto.randomUUID()}`,
      });
      setDepositoAtivo(resposta.deposito);
      setPendenteRecente(null);

      const ehCheckoutExterno =
        resposta.deposito.provedor === 'INFINITEPAY' ||
        (!resposta.deposito.pixCopiaECola && Boolean(resposta.deposito.ticketUrl));

      notificar({
        tipo: 'sucesso',
        titulo: ehCheckoutExterno
          ? 'Link de pagamento pronto'
          : 'QR Code Pix gerado',
        descricao: `Valor de ${formatarBrl(resposta.deposito.valor)}.`,
      });
    } catch (err) {
      const msg =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível gerar a cobrança agora.';
      setErro(msg);
      notificar({
        tipo: 'erro',
        titulo: 'Falha ao iniciar depósito',
        descricao: msg,
      });
    } finally {
      setGerando(false);
    }
  }

  async function copiarCodigoPix() {
    if (!depositoAtivo?.pixCopiaECola) return;
    tocarCliqueBotao();
    try {
      await navigator.clipboard.writeText(depositoAtivo.pixCopiaECola);
      setCopiado(true);
      notificar({
        tipo: 'sucesso',
        titulo: 'Código Pix copiado!',
        descricao: 'Cole no aplicativo do seu banco para concluir o pagamento.',
      });
      window.setTimeout(() => setCopiado(false), 2200);
    } catch {
      notificar({
        tipo: 'aviso',
        titulo: 'Não foi possível copiar automaticamente.',
      });
    }
  }

  const valorNumerico = Number(valorDeposito.replace(',', '.'));
  const valorValido =
    Number.isFinite(valorNumerico) && valorNumerico >= 10 && valorNumerico <= 5000;

  return (
    <AnimatePresence>
      {aberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={idTitulo}
          className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4"
        >
          {/* Fundo escurecido */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={fecharModalDeposito}
            aria-hidden="true"
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />

          {/* Painel do Modal */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-[#34414D] bg-[#0D161C] shadow-[0_24px_80px_rgba(0,0,0,0.92)] sm:rounded-3xl"
          >
            {/* Cabeçalho */}
            <div className="flex items-center justify-between gap-3 border-b border-[#34414D]/90 bg-[#121D25] px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#01DA7F]/35 bg-[#01DA7F]/15 text-[#01DA7F]">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id={idTitulo}
                    className="truncate font-[family-name:var(--font-display)] text-base font-extrabold text-white"
                  >
                    Depositar Saldo
                  </h2>
                  <p className="truncate text-[11px] text-[#A2B6AC]">
                    Pix ou Cartão • Crédito automático em BRL
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  tocarCliqueBotao();
                  fecharModalDeposito();
                }}
                aria-label="Fechar modal de depósito"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#34414D] bg-[#0B141A] text-white/70 transition hover:border-[#01DA7F]/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Faixa de Saldo Atual (quando autenticado) */}
            {usuario && token && (
              <div className="flex items-center justify-between border-b border-[#34414D]/60 bg-[#0A1116] px-4 py-2 sm:px-5">
                <span className="text-[11px] font-medium text-[#A2B6AC]">
                  Saldo disponível
                </span>
                <span className="tabular-nums font-mono text-sm font-extrabold text-[#D5F108]">
                  {formatarBrl(usuario.saldoDisponivel)}
                </span>
              </div>
            )}

            {/* Corpo Rolável */}
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
              {!usuario || !token ? (
                <div className="space-y-4 py-2 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#01DA7F]/30 bg-[#01DA7F]/10 text-[#01DA7F]">
                    <QrCode className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-[family-name:var(--font-display)] text-base font-bold text-white">
                      Entre na sua conta para depositar
                    </h3>
                    <p className="text-xs leading-relaxed text-[#A2B6AC]">
                      Faça login ou crie sua conta gratuita para adicionar saldo em
                      Reais (BRL) via Pix ou cartão.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Link
                      href="/entrar"
                      onClick={() => {
                        tocarCliqueBotao();
                        fecharModalDeposito();
                      }}
                      className={classesBotao({
                        variante: 'primario',
                        tamanho: 'md',
                        larguraTotal: true,
                      })}
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      Entrar
                    </Link>
                    <Link
                      href="/cadastro"
                      onClick={() => {
                        tocarCliqueBotao();
                        fecharModalDeposito();
                      }}
                      className={classesBotao({
                        variante: 'secundario',
                        tamanho: 'md',
                        larguraTotal: true,
                      })}
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      Criar Conta
                    </Link>
                  </div>
                </div>
              ) : depositoAtivo?.status === 'CONFIRMADO' ? (
                <div className="space-y-4 py-1 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#01DA7F]/50 bg-[#01DA7F]/15 text-[#01DA7F] shadow-[0_0_28px_rgba(1,218,127,0.28)]">
                    <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <Badge variante="positivo">Pagamento Confirmado</Badge>
                    <h3 className="pt-1 font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                      +{formatarBrl(depositoAtivo.valor)} creditados!
                    </h3>
                    <p className="text-xs text-[#A2B6AC]">
                      Seu saldo atual agora é{' '}
                      <span className="font-mono font-bold text-[#D5F108]">
                        {formatarBrl(usuario.saldoDisponivel)}
                      </span>
                      .
                    </p>
                  </div>

                  <div className="space-y-2 pt-2">
                    <Botao
                      type="button"
                      variante="primario"
                      tamanho="lg"
                      larguraTotal
                      onClick={() => {
                        tocarCliqueBotao();
                        fecharModalDeposito();
                      }}
                    >
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      Voltar a Jogar
                    </Botao>
                    <Botao
                      type="button"
                      variante="secundario"
                      tamanho="md"
                      larguraTotal
                      onClick={() => {
                        tocarCliqueBotao();
                        setDepositoAtivo(null);
                      }}
                    >
                      Fazer outro depósito
                    </Botao>
                  </div>
                </div>
              ) : depositoAtivo &&
                (depositoAtivo.status === 'VENCIDO' ||
                  depositoAtivo.status === 'CANCELADO' ||
                  depositoAtivo.status === 'ESTORNADO') ? (
                <div className="space-y-4 py-2 text-center">
                  <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-left">
                    <p className="text-sm font-bold text-amber-300">
                      Cobrança expirada ou cancelada
                    </p>
                    <p className="mt-1 text-xs text-amber-100/80">
                      O prazo desta cobrança de {formatarBrl(depositoAtivo.valor)}{' '}
                      terminou. Gere uma nova em segundos.
                    </p>
                  </div>
                  <Botao
                    type="button"
                    variante="primario"
                    tamanho="lg"
                    larguraTotal
                    onClick={() => {
                      tocarCliqueBotao();
                      setDepositoAtivo(null);
                    }}
                  >
                    Gerar novo depósito
                  </Botao>
                </div>
              ) : depositoAtivo ? (
                <div className="space-y-4">
                  {/* Resumo da cobrança ativa */}
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#34414D] bg-[#0B141A] px-3.5 py-3">
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#A2B6AC]">
                        Valor do pagamento
                      </span>
                      <span className="tabular-nums font-mono text-xl font-extrabold text-[#D5F108]">
                        {formatarBrl(depositoAtivo.valor)}
                      </span>
                    </div>
                    <Badge variante="alerta">Aguardando</Badge>
                  </div>

                  {depositoAtivo.expiraEm && (
                    <p className="-mt-2 text-right text-[11px] text-[#A2B6AC]">
                      Válido até {formatarDataHora(depositoAtivo.expiraEm)}
                    </p>
                  )}

                  {/* Fluxo Checkout Externo (InfinitePay) */}
                  {!depositoAtivo.pixCopiaECola && depositoAtivo.ticketUrl ? (
                    <div className="space-y-3 rounded-2xl border border-[#01DA7F]/30 bg-[#01DA7F]/5 p-3.5">
                      <p className="text-xs leading-relaxed text-[#D8E5DF]">
                        Conclua o pagamento via <strong>Pix ou Cartão</strong> no
                        ambiente seguro da InfinitePay. Ao finalizar, volte para
                        esta janela e seu saldo atualiza automaticamente.
                      </p>

                      <a
                        href={depositoAtivo.ticketUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => tocarCliqueBotao()}
                        className={classesBotao({
                          variante: 'primario',
                          tamanho: 'lg',
                          larguraTotal: true,
                        })}
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        Pagar no Checkout Seguro
                      </a>

                      <Botao
                        type="button"
                        variante="secundario"
                        tamanho="md"
                        larguraTotal
                        carregando={verificando}
                        onClick={() => {
                          tocarCliqueBotao();
                          void verificarPagamento(false);
                        }}
                      >
                        <CheckCircle2 className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
                        Já paguei • Verificar agora
                      </Botao>
                    </div>
                  ) : (
                    /* Fluxo Pix Inline (QR Code + Copia e Cola) */
                    <div className="space-y-3">
                      {depositoAtivo.qrCodeBase64 && (
                        <div className="flex justify-center rounded-2xl border border-[#34414D] bg-[#0B141A] p-4">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`data:image/png;base64,${depositoAtivo.qrCodeBase64}`}
                            alt="QR Code Pix"
                            className="h-40 w-40 rounded-xl bg-white p-2"
                          />
                        </div>
                      )}

                      {depositoAtivo.pixCopiaECola && (
                        <div className="space-y-2">
                          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#A2B6AC]">
                            Pix Copia e Cola
                          </span>
                          <div className="max-h-20 overflow-y-auto break-all rounded-xl border border-[#34414D] bg-[#0B141A] p-2.5 font-mono text-[11px] text-[#C8D8D0]">
                            {depositoAtivo.pixCopiaECola}
                          </div>
                          <Botao
                            type="button"
                            variante="primario"
                            tamanho="lg"
                            larguraTotal
                            onClick={() => void copiarCodigoPix()}
                          >
                            <Copy className="h-4 w-4" aria-hidden="true" />
                            {copiado
                              ? 'Código Pix copiado!'
                              : 'Copiar Código Pix'}
                          </Botao>
                        </div>
                      )}

                      <div className="flex flex-col gap-2">
                        <Botao
                          type="button"
                          variante="secundario"
                          tamanho="md"
                          larguraTotal
                          carregando={verificando}
                          onClick={() => {
                            tocarCliqueBotao();
                            void verificarPagamento(false);
                          }}
                        >
                          <RefreshCw className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
                          Já paguei • Verificar agora
                        </Botao>

                        {depositoAtivo.ticketUrl && (
                          <a
                            href={depositoAtivo.ticketUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => tocarCliqueBotao()}
                            className={classesBotao({
                              variante: 'secundario',
                              tamanho: 'sm',
                              larguraTotal: true,
                            })}
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Abrir link de pagamento
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {erro && (
                    <p className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                      {erro}
                    </p>
                  )}

                  {/* Status de verificação automática + Voltar */}
                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-[#A2B6AC]">
                      <Clock className="h-3.5 w-3.5 animate-pulse text-[#01DA7F]" aria-hidden="true" />
                      Verificação automática ativa
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        tocarCliqueBotao();
                        setErro(null);
                        setDepositoAtivo(null);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-white/80 transition hover:text-[#01DA7F]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Alterar valor
                    </button>
                  </div>
                </div>
              ) : (
                /* Tela 1: Seleção de Valor */
                <form onSubmit={lidarComGerarDeposito} className="space-y-4">
                  {pendenteRecente && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-amber-200">
                          Cobrança em aberto: {formatarBrl(pendenteRecente.valor)}
                        </p>
                        <p className="text-[10px] text-amber-100/70">
                          Retome ou gere um novo valor abaixo
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          tocarCliqueBotao();
                          setDepositoAtivo(pendenteRecente);
                        }}
                        className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1.5 text-[11px] font-extrabold text-[#090F1F] transition hover:brightness-105"
                      >
                        Retomar
                      </button>
                    </div>
                  )}

                  {/* Atalhos Rápidos */}
                  <div className="space-y-2">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#A2B6AC]">
                      Escolha um valor rápido
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {ATALHOS_VALOR.map((valor) => {
                        const selecionado = Number(valorDeposito) === valor;
                        const popular = valor === 50;
                        return (
                          <button
                            key={valor}
                            type="button"
                            onClick={() => {
                              tocarCliqueBotao();
                              setErro(null);
                              setValorDeposito(String(valor));
                            }}
                            className={cn(
                              'relative flex items-center justify-center rounded-xl border px-3 py-2.5 font-mono text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75',
                              selecionado
                                ? 'border-[#01DA7F] bg-[#01DA7F]/15 text-[#3EFFAE] shadow-[0_0_16px_rgba(1,218,127,0.2)]'
                                : 'border-[#34414D] bg-[#141F27] text-white/85 hover:border-[#01DA7F]/50 hover:text-white',
                            )}
                          >
                            {popular && (
                              <span className="absolute -top-2 right-2 rounded-full bg-[#D5F108] px-1.5 py-[1px] font-sans text-[9px] font-extrabold uppercase tracking-wide text-[#090F1F]">
                                Popular
                              </span>
                            )}
                            R$ {valor}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Input Personalizado */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="modal-valor-deposito"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#A2B6AC]"
                    >
                      Ou digite o valor (BRL)
                    </label>
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-3.5 font-mono text-sm font-bold text-[#01DA7F]">
                        R$
                      </span>
                      <input
                        id="modal-valor-deposito"
                        type="number"
                        inputMode="decimal"
                        min={10}
                        max={5000}
                        step="1"
                        value={valorDeposito}
                        onChange={(e) => {
                          setErro(null);
                          setValorDeposito(e.target.value);
                        }}
                        placeholder="50"
                        className="h-12 w-full rounded-xl border border-[#34414D] bg-[#0B141A] pl-11 pr-4 font-mono text-lg font-extrabold text-white placeholder:text-white/30 focus:border-[#01DA7F] focus:outline-none focus:ring-2 focus:ring-[#01DA7F]/30"
                      />
                    </div>
                    <p className="text-[11px] text-[#8EA399]">
                      Mínimo R$ 10,00 • Máximo R$ 5.000,00
                    </p>
                  </div>

                  {erro && (
                    <p className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                      {erro}
                    </p>
                  )}

                  <Botao
                    type="submit"
                    variante="primario"
                    tamanho="lg"
                    larguraTotal
                    carregando={gerando}
                  >
                    {gerando
                      ? 'Gerando pagamento...'
                      : valorValido
                        ? `Continuar • ${formatarBrl(valorNumerico)}`
                        : 'Continuar para Pagamento'}
                  </Botao>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#8EA399]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#01DA7F]" aria-hidden="true" />
                    <span>Ambiente criptografado • Saldo liberado na hora</span>
                  </div>
                </form>
              )}
            </div>

            {/* Rodapé para Carteira Completa */}
            {usuario && token && (
              <div className="border-t border-[#34414D]/70 bg-[#0A1116] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
                <Link
                  href="/carteira"
                  onClick={() => {
                    tocarCliqueBotao();
                    fecharModalDeposito();
                  }}
                  className="flex items-center justify-between text-xs font-semibold text-[#A2B6AC] transition hover:text-[#01DA7F]"
                >
                  <span>Ver carteira, saques e extrato completo</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
