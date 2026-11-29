'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  QrCode,
  ReceiptText,
  RefreshCw,
  Send,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  Alerta,
  Badge,
  Botao,
  CabecalhoCartao,
  CampoEntrada,
  CampoSelecao,
  Cartao,
  classesBotao,
  DescricaoCartao,
  Esqueleto,
  EsqueletoTabela,
  EstadoVazio,
  Modal,
  TituloCartao,
  useNotificacoes,
  type VarianteBadge,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  cancelarSaque,
  DepositoPix,
  ErroApi,
  gerarDepositoPix,
  LancamentoLedger,
  listarDepositos,
  listarExtrato,
  listarSaques,
  obterSaldo,
  SolicitacaoSaque,
  solicitarSaque,
  StatusDepositoPix,
  StatusSolicitacaoSaque,
  TipoChavePix,
  verificarDepositoPix,
} from '@/servicos/api';
import {
  formatarAtalhoBrl,
  formatarBrl,
  formatarDataHora,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  tocarCliqueBotao,
  tocarMoedas,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const BADGE_STATUS_SAQUE: Record<StatusSolicitacaoSaque, VarianteBadge> = {
  PENDENTE: 'ouro',
  EM_ANALISE: 'alerta',
  PAGO: 'positivo',
  REJEITADO: 'perigo',
  CANCELADO: 'neutro',
};

const ROTULOS_STATUS_SAQUE: Record<StatusSolicitacaoSaque, string> = {
  PENDENTE: 'Pendente',
  EM_ANALISE: 'Em análise',
  PAGO: 'Pago',
  REJEITADO: 'Rejeitado',
  CANCELADO: 'Cancelado',
};

const BADGE_STATUS_DEPOSITO: Record<StatusDepositoPix, VarianteBadge> = {
  PENDENTE: 'ouro',
  CONFIRMADO: 'positivo',
  VENCIDO: 'neutro',
  CANCELADO: 'perigo',
  ESTORNADO: 'alerta',
};

const ROTULOS_STATUS_DEPOSITO: Record<StatusDepositoPix, string> = {
  PENDENTE: 'Aguardando pagamento',
  CONFIRMADO: 'Confirmado',
  VENCIDO: 'Vencido',
  CANCELADO: 'Cancelado',
  ESTORNADO: 'Estornado',
};

const ROTULOS_TIPO_EXTRATO: Record<string, string> = {
  DEPOSITO_PIX: 'Depósito Pix',
  SAQUE_BLOQUEIO: 'Reserva de saque',
  SAQUE_CONCLUIDO: 'Saque pago',
  SAQUE_ESTORNADO: 'Estorno de saque',
  APOSTA_DEBITADA: 'Aposta',
  PREMIO_CREDITADO: 'Prêmio',
  BONUS_CREDITO: 'Bônus',
  AJUSTE_ADMINISTRATIVO: 'Ajuste de saldo',
};

const ROTULOS_CHAVE_PIX: Record<TipoChavePix, string> = {
  CPF: 'CPF',
  CNPJ: 'CNPJ',
  EMAIL: 'E-mail',
  TELEFONE: 'Telefone',
  ALEATORIA: 'Chave aleatória',
};

const ATALHOS_DEPOSITO = [10, 20, 50, 100, 250];

export default function PaginaCarteira() {
  const { usuario, token, carregando, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [saques, setSaques] = useState<SolicitacaoSaque[]>([]);
  const [depositos, setDepositos] = useState<DepositoPix[]>([]);
  const [extrato, setExtrato] = useState<LancamentoLedger[]>([]);
  const [carregandoDados, setCarregandoDados] = useState(false);

  const [valorDeposito, setValorDeposito] = useState('50');
  const [depositoAtivo, setDepositoAtivo] = useState<DepositoPix | null>(null);
  const [gerandoPix, setGerandoPix] = useState(false);
  const [verificandoPix, setVerificandoPix] = useState(false);
  const [copiadoPix, setCopiadoPix] = useState(false);
  const autoVerificadoNsuRef = useRef<string | null>(null);

  const [valor, setValor] = useState('50');
  const [tipoChavePix, setTipoChavePix] = useState<TipoChavePix>('CPF');
  const [chavePix, setChavePix] = useState('');
  const [nomeTitular, setNomeTitular] = useState('');
  const [cpfTitular, setCpfTitular] = useState('');

  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviandoSaque, setEnviandoSaque] = useState(false);
  const [saqueParaCancelar, setSaqueParaCancelar] =
    useState<SolicitacaoSaque | null>(null);
  const [cancelandoSaque, setCancelandoSaque] = useState(false);

  const carregarCarteira = useCallback(async () => {
    if (!token) {
      return;
    }

    setCarregandoDados(true);
    try {
      const [saldoAtual, listaDepositos, listaSaques, listaExtrato] =
        await Promise.all([
          obterSaldo(token),
          listarDepositos(token, 1, 15),
          listarSaques(token, 1, 20),
          listarExtrato(token, 1, 30),
        ]);
      atualizarSaldoLocal(saldoAtual);
      setDepositos(listaDepositos.itens);
      setSaques(listaSaques.itens);
      setExtrato(listaExtrato.itens);
    } catch (err) {
      setErro(
        err instanceof ErroApi
          ? err.message
          : 'Erro ao carregar dados da carteira.',
      );
    } finally {
      setCarregandoDados(false);
    }
  }, [token, atualizarSaldoLocal]);

  useEffect(() => {
    if (usuario) {
      if (!nomeTitular) {
        setNomeTitular(usuario.nomeCompleto);
      }
      if (!cpfTitular && usuario.cpf) {
        setCpfTitular(usuario.cpf);
      }
    }
  }, [usuario, nomeTitular, cpfTitular]);

  useEffect(() => {
    if (token) {
      void carregarCarteira();
    }
  }, [token, carregarCarteira]);

  const verificarPagamentoAtivo = useCallback(
    async (silencioso = false, depositoAlvo?: DepositoPix) => {
      const alvo = depositoAlvo ?? depositoAtivo;
      if (!token || !alvo || alvo.status !== 'PENDENTE') {
        return;
      }

      if (!silencioso) {
        setVerificandoPix(true);
      }

      try {
        const resp = await verificarDepositoPix(token, alvo.id);
        setDepositoAtivo(resp.deposito);

        if (resp.deposito.status === 'CONFIRMADO') {
          if (resp.saldo) {
            atualizarSaldoLocal(resp.saldo);
          }
          tocarMoedas();
          tocarVitoria(false);
          setMensagem(
            `Depósito de ${formatarBrl(resp.deposito.valor)} confirmado e creditado na sua carteira!`,
          );
          const nomeGateway =
            resp.deposito.provedor === 'INFINITEPAY'
              ? 'InfinitePay'
              : resp.deposito.provedor === 'MERCADOPAGO'
                ? 'Mercado Pago Pix'
                : 'Asaas Pix';
          notificar({
            tipo: 'sucesso',
            titulo: 'Depósito confirmado!',
            descricao: `${formatarBrl(resp.deposito.valor)} creditados via ${nomeGateway}.`,
          });
          await carregarCarteira();
        } else if (
          resp.deposito.status === 'VENCIDO' ||
          resp.deposito.status === 'CANCELADO'
        ) {
          await carregarCarteira();
        } else if (!silencioso) {
          notificar({
            tipo: 'info',
            titulo: 'Pagamento ainda pendente',
            descricao:
              'Assim que o pagamento for compensado, seu saldo será atualizado automaticamente.',
          });
        }
      } catch (err) {
        if (!silencioso) {
          const msg =
            err instanceof ErroApi
              ? err.message
              : 'Não foi possível consultar o status do pagamento agora.';
          notificar({ tipo: 'erro', titulo: 'Erro na consulta', descricao: msg });
        }
      } finally {
        if (!silencioso) {
          setVerificandoPix(false);
        }
      }
    },
    [token, depositoAtivo, atualizarSaldoLocal, carregarCarteira, notificar],
  );

  useEffect(() => {
    if (!token || !depositoAtivo || depositoAtivo.status !== 'PENDENTE') {
      return;
    }

    const intervalo = setInterval(() => {
      void verificarPagamentoAtivo(true);
    }, 5000);

    return () => clearInterval(intervalo);
  }, [token, depositoAtivo, verificarPagamentoAtivo]);

  useEffect(() => {
    if (!token || depositos.length === 0 || typeof window === 'undefined') {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const orderNsu = params.get('order_nsu')?.trim() || undefined;
    const slug =
      (params.get('slug') || params.get('invoice_slug'))?.trim() || undefined;
    if (!orderNsu && !slug) {
      return;
    }

    const chaveRetorno = `${orderNsu ?? ''}:${slug ?? ''}`;
    if (autoVerificadoNsuRef.current === chaveRetorno) {
      return;
    }

    const alvo = depositos.find(
      (d) =>
        (orderNsu &&
          (d.asaasCobrancaId === orderNsu ||
            d.provedorPagamentoId === orderNsu)) ||
        (slug &&
          (d.asaasClienteId === slug ||
            Boolean(d.ticketUrl?.endsWith(`/${slug}`)))),
    );
    if (!alvo) {
      return;
    }

    autoVerificadoNsuRef.current = chaveRetorno;
    setDepositoAtivo(alvo);

    if (alvo.status !== 'PENDENTE') {
      window.history.replaceState({}, '', '/carteira');
      return;
    }

    const transactionNsu = params.get('transaction_nsu')?.trim() || undefined;

    void (async () => {
      setVerificandoPix(true);
      try {
        const resp = await verificarDepositoPix(token, alvo.id, {
          orderNsu,
          transactionNsu,
          slug,
        });
        setDepositoAtivo(resp.deposito);
        if (resp.deposito.status === 'CONFIRMADO') {
          if (resp.saldo) {
            atualizarSaldoLocal(resp.saldo);
          }
          tocarMoedas();
          tocarVitoria(false);
          setMensagem(
            `Depósito de ${formatarBrl(resp.deposito.valor)} confirmado e creditado na sua carteira!`,
          );
          notificar({
            tipo: 'sucesso',
            titulo: 'Pagamento confirmado!',
            descricao: `${formatarBrl(resp.deposito.valor)} creditados via InfinitePay.`,
          });
          await carregarCarteira();
        }
      } catch {
        // Mantém card pendente para o jogador tentar novamente manualmente
      } finally {
        setVerificandoPix(false);
        window.history.replaceState({}, '', '/carteira');
      }
    })();
  }, [token, depositos, atualizarSaldoLocal, carregarCarteira, notificar]);

  async function lidarComDepositoPix(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) return;

    setErro(null);
    setMensagem(null);
    setGerandoPix(true);

    try {
      const resposta = await gerarDepositoPix(token, {
        valor: Number(valorDeposito),
        chaveIdempotencia: `web-dep-${crypto.randomUUID()}`,
      });
      setDepositoAtivo(resposta.deposito);
      const ehCheckoutExterno =
        resposta.deposito.provedor === 'INFINITEPAY' ||
        (!resposta.deposito.pixCopiaECola && Boolean(resposta.deposito.ticketUrl));
      const aviso = ehCheckoutExterno
        ? `Link de pagamento de ${formatarBrl(resposta.deposito.valor)} gerado! Conclua no checkout seguro para creditar seu saldo.`
        : `Cobrança Pix de ${formatarBrl(resposta.deposito.valor)} gerada! Pague o QR Code para creditar automaticamente.`;
      setMensagem(aviso);
      notificar({
        tipo: 'sucesso',
        titulo: ehCheckoutExterno
          ? 'Link de pagamento gerado'
          : 'QR Code Pix gerado',
        descricao: `Valor de ${formatarBrl(resposta.deposito.valor)}.`,
      });
      await carregarCarteira();
    } catch (err) {
      const msg =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível gerar a cobrança Pix.';
      setErro(msg);
      notificar({ tipo: 'erro', titulo: 'Falha ao gerar Pix', descricao: msg });
    } finally {
      setGerandoPix(false);
    }
  }

  async function copiarCodigoPix() {
    if (!depositoAtivo?.pixCopiaECola) return;
    await navigator.clipboard.writeText(depositoAtivo.pixCopiaECola);
    setCopiadoPix(true);
    notificar({
      tipo: 'sucesso',
      titulo: 'Código Pix copiado!',
      descricao: 'Cole no aplicativo do seu banco para concluir o pagamento.',
    });
    setTimeout(() => setCopiadoPix(false), 2000);
  }

  async function lidarComSolicitacaoSaque(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) {
      return;
    }

    setErro(null);
    setMensagem(null);
    setEnviandoSaque(true);

    try {
      const resposta = await solicitarSaque(token, {
        valor: Number(valor),
        tipoChavePix,
        chavePix,
        nomeTitular,
        cpfTitular: cpfTitular.trim() ? cpfTitular.trim() : undefined,
        chaveIdempotencia: `web-saque-${crypto.randomUUID()}`,
      });

      atualizarSaldoLocal(resposta.saldo);
      const aviso = `Solicitação de saque de ${formatarBrl(resposta.solicitacao.valor)} registrada (situação: ${ROTULOS_STATUS_SAQUE[resposta.solicitacao.status]}).`;
      setMensagem(aviso);
      notificar({
        tipo: 'sucesso',
        titulo: 'Saque solicitado',
        descricao: `Valor reservado: ${formatarBrl(resposta.solicitacao.valor)}.`,
      });
      setChavePix('');
      await carregarCarteira();
    } catch (err) {
      const msg =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível solicitar o saque.';
      setErro(msg);
      notificar({
        tipo: 'erro',
        titulo: 'Não foi possível solicitar o saque',
        descricao: msg,
      });
    } finally {
      setEnviandoSaque(false);
    }
  }

  async function confirmarCancelamentoSaque() {
    if (!token || !saqueParaCancelar) return;

    setErro(null);
    setMensagem(null);
    setCancelandoSaque(true);

    try {
      const resposta = await cancelarSaque(token, saqueParaCancelar.id);
      atualizarSaldoLocal(resposta.saldo);
      setMensagem('Saque cancelado e valor estornado para o saldo disponível.');
      notificar({
        tipo: 'sucesso',
        titulo: 'Saque cancelado',
        descricao: `${formatarBrl(saqueParaCancelar.valor)} retornou ao seu saldo disponível.`,
      });
      setSaqueParaCancelar(null);
      await carregarCarteira();
    } catch (err) {
      const msg =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível cancelar o saque.';
      setErro(msg);
      notificar({
        tipo: 'erro',
        titulo: 'Erro ao cancelar saque',
        descricao: msg,
      });
    } finally {
      setCancelandoSaque(false);
    }
  }

  if (carregando) {
    return (
      <div className="space-y-8" aria-busy="true">
        <div className="space-y-2">
          <Esqueleto className="h-7 w-72" />
          <Esqueleto className="h-4 w-96 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Esqueleto className="h-32 rounded-2xl" />
          <Esqueleto className="h-32 rounded-2xl" />
        </div>
        <Esqueleto className="h-72 rounded-2xl" />
      </div>
    );
  }

  if (!usuario || !token) {
    return (
      <Cartao
        variante="destaque"
        preenchimento="lg"
        className="mx-auto my-6 max-w-lg text-center"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
          <Wallet className="h-6 w-6 text-emerald-400" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-[family-name:var(--font-display)] text-xl font-bold text-[#f6f1e9]">
          Acesse sua conta para gerenciar a carteira
        </h1>
        <p className="mt-2 text-sm text-[#b5aa9c]">
          Faça login para depositar via Pix, acompanhar seu extrato e solicitar
          saques em Reais (BRL).
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/entrar"
            className={classesBotao({ variante: 'primario', tamanho: 'md' })}
          >
            Ir para Login
          </Link>
          <Link
            href="/cadastro"
            className={classesBotao({ variante: 'secundario', tamanho: 'md' })}
          >
            Criar Conta (+18)
          </Link>
        </div>
      </Cartao>
    );
  }

  return (
    <div className="anim-entrada space-y-8">
      <div className="space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b5aa9c] transition hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar ao Salão
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#f6f1e9]">
              Carteira BRL • Depósitos &amp; Saques Pix
            </h1>
            <p className="text-sm text-[#9e9386]">
              Depósitos via Pix com crédito automático e saques analisados pela
              equipe.
            </p>
          </div>

          <Botao
            variante="secundario"
            tamanho="sm"
            carregando={carregandoDados}
            onClick={() => void carregarCarteira()}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Atualizar
          </Botao>
        </div>
      </div>

      {/* Cards de saldo */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Cartao variante="padrao" className="border-emerald-500/30">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
            Saldo Disponível (BRL)
          </span>
          <p className="tabular-nums mt-2 font-mono text-3xl font-bold text-emerald-400">
            {formatarBrl(usuario.saldoDisponivel)}
          </p>
          <p className="mt-1 text-xs text-[#9e9386]">
            Livre para apostas e novas solicitações de saque.
          </p>
        </Cartao>

        <Cartao variante="padrao" className="border-amber-500/30">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Saldo Bloqueado em Saques (BRL)
          </span>
          <p className="tabular-nums mt-2 font-mono text-3xl font-bold text-amber-300">
            {formatarBrl(usuario.saldoBloqueado)}
          </p>
          <p className="mt-1 text-xs text-[#9e9386]">
            Reservado enquanto sua solicitação aguarda análise e envio do Pix.
          </p>
        </Cartao>
      </div>

      {/* Banner Indique e Ganhe */}
      <Cartao
        variante="padrao"
        preenchimento="sm"
        className="flex flex-wrap items-center justify-between gap-3 border-amber-400/30 bg-gradient-to-r from-[#1a140e] via-[#14100d] to-[#120f0d]"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
            <Gift className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-[family-name:var(--font-display)] text-sm font-bold text-[#f6f1e9]">
              Indique amigos e ganhe bônus em saldo real
            </p>
            <p className="text-xs text-[#9e9386]">
              Copie seu código exclusivo e acompanhe os créditos no painel de indicações.
            </p>
          </div>
        </div>
        <Link
          href="/indicacoes"
          onClick={() => tocarCliqueBotao()}
          className={classesBotao({ variante: 'primario', tamanho: 'sm' })}
        >
          Ver meu link
        </Link>
      </Cartao>

      {erro && <Alerta variante="erro">{erro}</Alerta>}
      {mensagem && <Alerta variante="sucesso">{mensagem}</Alerta>}

      {/* Seção Depositar via Pix */}
      <Cartao variante="destaque">
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="min-w-0 space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <QrCode className="h-5 w-5 text-amber-400" aria-hidden="true" />
                <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#f6f1e9]">
                  Depositar via Pix
                </h2>
              </div>
              <Badge variante="positivo" className="gap-1">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {depositoAtivo?.provedor === 'INFINITEPAY'
                  ? 'Pix & Cartão • InfinitePay'
                  : depositoAtivo?.provedor === 'ASAAS'
                    ? 'Pix • Asaas'
                    : 'Pix & Checkout Seguro'}
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-[#b5aa9c]">
              Valor mínimo de R$ 10,00 e máximo de R$ 5.000,00 com crédito
              automático em segundos após a confirmação do pagamento.
            </p>

            <form onSubmit={lidarComDepositoPix} className="space-y-3">
              <CampoEntrada
                id="valorDeposito"
                rotulo="Valor do Depósito (BRL)"
                prefixo="R$"
                type="number"
                min={10}
                max={5000}
                step="0.01"
                required
                value={valorDeposito}
                onChange={(e) => setValorDeposito(e.target.value)}
                className="tabular-nums font-mono"
              />

              <div className="flex flex-wrap gap-2">
                {ATALHOS_DEPOSITO.map((v) => {
                  const selecionado = Number(valorDeposito) === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        tocarCliqueBotao();
                        setValorDeposito(String(v));
                      }}
                      className={cn(
                        'tabular-nums rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75',
                        selecionado
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                          : 'border-[#2c2520] bg-[#0d0b09] text-[#c9beb0] hover:border-amber-400/50 hover:text-white',
                      )}
                    >
                      {formatarAtalhoBrl(v)}
                    </button>
                  );
                })}
              </div>

              <Botao
                type="submit"
                variante="primario"
                tamanho="lg"
                larguraTotal
                carregando={gerandoPix}
              >
                {gerandoPix ? 'Gerando cobrança...' : 'Continuar para Pagamento'}
              </Botao>
            </form>
          </div>

          <div className="flex min-w-0 flex-col justify-between gap-4 lg:col-span-3">
            {depositoAtivo && (
              <div className="flex flex-col items-center gap-4 rounded-xl border border-emerald-500/30 bg-[#0d0b09]/90 p-4 sm:flex-row">
                {depositoAtivo.qrCodeBase64 && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`data:image/png;base64,${depositoAtivo.qrCodeBase64}`}
                    alt="QR Code Pix"
                    className="h-36 w-36 shrink-0 rounded-lg bg-white p-1.5"
                  />
                )}
                <div className="min-w-0 w-full space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums font-mono text-base font-bold text-[#f6f1e9]">
                      {formatarBrl(depositoAtivo.valor)}
                    </span>
                    <Badge variante={BADGE_STATUS_DEPOSITO[depositoAtivo.status]}>
                      {ROTULOS_STATUS_DEPOSITO[depositoAtivo.status]}
                    </Badge>
                  </div>
                  {depositoAtivo.expiraEm && depositoAtivo.status === 'PENDENTE' && (
                    <p className="text-[11px] text-[#9e9386]">
                      Válido até {formatarDataHora(depositoAtivo.expiraEm)}
                    </p>
                  )}
                  {!depositoAtivo.pixCopiaECola && depositoAtivo.ticketUrl && (
                    <div className="space-y-3 pt-1">
                      <p className="text-xs text-[#b5aa9c]">
                        Conclua o pagamento via Pix ou cartão no ambiente seguro da
                        InfinitePay. Ao finalizar, o saldo é creditado automaticamente.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={depositoAtivo.ticketUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => tocarCliqueBotao()}
                          className={classesBotao({
                            variante: 'primario',
                            tamanho: 'sm',
                          })}
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Pagar no Checkout InfinitePay
                        </a>
                        {depositoAtivo.status === 'PENDENTE' && (
                          <Botao
                            variante="secundario"
                            tamanho="sm"
                            carregando={verificandoPix}
                            onClick={() => {
                              tocarCliqueBotao();
                              void verificarPagamentoAtivo(false);
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Já paguei • Verificar
                          </Botao>
                        )}
                      </div>
                    </div>
                  )}
                  {depositoAtivo.pixCopiaECola && (
                    <>
                      <p className="break-all rounded-lg border border-[#2a231e] bg-[#14100d] p-2 font-mono text-[11px] text-[#c9beb0]">
                        {depositoAtivo.pixCopiaECola}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Botao
                          variante="secundario"
                          tamanho="sm"
                          onClick={() => void copiarCodigoPix()}
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          {copiadoPix
                            ? 'Código Pix copiado!'
                            : 'Copiar Pix Copia e Cola'}
                        </Botao>
                        {depositoAtivo.status === 'PENDENTE' && (
                          <Botao
                            variante="primario"
                            tamanho="sm"
                            carregando={verificandoPix}
                            onClick={() => {
                              tocarCliqueBotao();
                              void verificarPagamentoAtivo(false);
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Já paguei • Verificar
                          </Botao>
                        )}
                        {depositoAtivo.ticketUrl && (
                          <a
                            href={depositoAtivo.ticketUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => tocarCliqueBotao()}
                            className={classesBotao({
                              variante: 'secundario',
                              tamanho: 'sm',
                            })}
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Abrir no Mercado Pago
                          </a>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            <div>
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#9e9386]">
                Histórico Recente de Depósitos
              </h3>
              {carregandoDados && depositos.length === 0 ? (
                <EsqueletoTabela linhas={3} colunas={3} />
              ) : depositos.length === 0 ? (
                <EstadoVazio
                  icone={<QrCode className="h-5 w-5" aria-hidden="true" />}
                  titulo="Nenhum depósito Pix gerado"
                  descricao="Gere um QR Code ao lado para adicionar saldo em Reais."
                />
              ) : (
                <div className="space-y-2">
                  {depositos.slice(0, 4).map((dep) => (
                    <div
                      key={dep.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#26201b] bg-[#0d0b09]/75 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="tabular-nums font-mono font-semibold text-[#f6f1e9]">
                          {formatarBrl(dep.valor)}
                        </span>
                        <span className="ml-2 text-[#8f8477]">
                          {formatarDataHora(dep.criadoEm)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {dep.status === 'PENDENTE' && (
                          <Botao
                            variante="secundario"
                            tamanho="sm"
                            carregando={
                              verificandoPix && depositoAtivo?.id === dep.id
                            }
                            onClick={() => {
                              tocarCliqueBotao();
                              setDepositoAtivo(dep);
                              void verificarPagamentoAtivo(false, dep);
                            }}
                          >
                            Abrir / Verificar
                          </Botao>
                        )}
                        <Badge variante={BADGE_STATUS_DEPOSITO[dep.status]}>
                          {ROTULOS_STATUS_DEPOSITO[dep.status]}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </Cartao>

      {/* Saques */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Cartao variante="padrao" className="lg:col-span-2">
          <CabecalhoCartao className="mb-5">
            <div>
              <TituloCartao>Solicitar Saque Manual (Pix)</TituloCartao>
              <DescricaoCartao>
                Valor mínimo de R$ 30,00. Nossa equipe analisa e transfere
                manualmente para a chave informada.
              </DescricaoCartao>
            </div>
          </CabecalhoCartao>

          <form onSubmit={lidarComSolicitacaoSaque} className="space-y-4">
            <CampoEntrada
              id="valor"
              rotulo="Valor (BRL)"
              prefixo="R$"
              type="number"
              min={30}
              step="0.01"
              required
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className="tabular-nums font-mono"
            />

            <CampoSelecao
              id="tipoChavePix"
              rotulo="Tipo da Chave Pix"
              value={tipoChavePix}
              onChange={(e) => setTipoChavePix(e.target.value as TipoChavePix)}
            >
              <option value="CPF">CPF</option>
              <option value="CNPJ">CNPJ</option>
              <option value="EMAIL">E-mail</option>
              <option value="TELEFONE">Telefone</option>
              <option value="ALEATORIA">Chave Aleatória (EVP)</option>
            </CampoSelecao>

            <CampoEntrada
              id="chavePix"
              rotulo="Chave Pix de Destino"
              type="text"
              required
              value={chavePix}
              onChange={(e) => setChavePix(e.target.value)}
              placeholder="Informe a chave Pix"
            />

            <CampoEntrada
              id="nomeTitular"
              rotulo="Nome do Titular"
              type="text"
              required
              value={nomeTitular}
              onChange={(e) => setNomeTitular(e.target.value)}
            />

            <CampoEntrada
              id="cpfTitular"
              rotulo="CPF do Titular (opcional)"
              type="text"
              value={cpfTitular}
              onChange={(e) => setCpfTitular(e.target.value)}
              placeholder="000.000.000-00"
            />

            <Botao
              type="submit"
              variante="primario"
              tamanho="lg"
              larguraTotal
              carregando={enviandoSaque}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {enviandoSaque ? 'Enviando solicitação...' : 'Solicitar Saque'}
            </Botao>
          </form>
        </Cartao>

        <Cartao variante="padrao" className="lg:col-span-3">
          <CabecalhoCartao>
            <div>
              <TituloCartao>Minhas Solicitações de Saque</TituloCartao>
              <DescricaoCartao>
                Solicitações pendentes ainda podem ser canceladas com estorno
                imediato.
              </DescricaoCartao>
            </div>
            {saques.length > 0 && (
              <Badge variante="neutro" className="font-mono">
                {saques.length} registro(s)
              </Badge>
            )}
          </CabecalhoCartao>

          {carregandoDados && saques.length === 0 ? (
            <EsqueletoTabela linhas={3} colunas={3} />
          ) : saques.length === 0 ? (
            <EstadoVazio
              icone={<Send className="h-5 w-5" aria-hidden="true" />}
              titulo="Nenhuma solicitação de saque registrada"
              descricao="Quando você solicitar um saque via Pix, o status aparecerá aqui."
            />
          ) : (
            <div className="space-y-3">
              {saques.map((saque) => (
                <div
                  key={saque.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#26201b] bg-[#0d0b09]/80 p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="tabular-nums font-mono text-base font-bold text-[#f6f1e9]">
                        {formatarBrl(saque.valor)}
                      </span>
                      <Badge variante={BADGE_STATUS_SAQUE[saque.status]}>
                        {ROTULOS_STATUS_SAQUE[saque.status]}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-[#b5aa9c]">
                      Pix ({ROTULOS_CHAVE_PIX[saque.tipoChavePix]}):{' '}
                      <span className="font-mono text-[#e5ddd2]">
                        {saque.chavePix}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#8f8477]">
                      Solicitado em {formatarDataHora(saque.criadoEm)}
                    </p>
                    {saque.identificadorPix && (
                      <p className="text-xs text-emerald-400">
                        ID Pix:{' '}
                        <span className="font-mono">
                          {saque.identificadorPix}
                        </span>
                      </p>
                    )}
                    {saque.motivoRejeicao && (
                      <p className="text-xs text-rose-300">
                        Motivo: {saque.motivoRejeicao}
                      </p>
                    )}
                  </div>

                  {saque.status === 'PENDENTE' && (
                    <Botao
                      variante="perigo"
                      tamanho="sm"
                      onClick={() => setSaqueParaCancelar(saque)}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancelar
                    </Botao>
                  )}
                </div>
              ))}
            </div>
          )}
        </Cartao>
      </div>

      {/* Extrato de Movimentações */}
      <Cartao variante="padrao">
        <CabecalhoCartao>
          <div>
            <TituloCartao>Extrato de Movimentações</TituloCartao>
            <DescricaoCartao>
              Histórico contábil detalhado da sua carteira em Reais.
            </DescricaoCartao>
          </div>
          {extrato.length > 0 && (
            <Badge variante="neutro" className="font-mono">
              {extrato.length} lançamento(s)
            </Badge>
          )}
        </CabecalhoCartao>

        {carregandoDados && extrato.length === 0 ? (
          <EsqueletoTabela linhas={5} colunas={5} />
        ) : extrato.length === 0 ? (
          <EstadoVazio
            icone={<ReceiptText className="h-5 w-5" aria-hidden="true" />}
            titulo="Nenhum lançamento encontrado"
            descricao="Seus depósitos, apostas, prêmios e saques aparecerão aqui."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26201b] text-[#9e9386]">
                  <th className="py-2.5 pr-4 font-medium">Data</th>
                  <th className="py-2.5 pr-4 font-medium">Tipo</th>
                  <th className="py-2.5 pr-4 font-medium">Descrição</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Valor</th>
                  <th className="py-2.5 text-right font-medium">
                    Saldo Posterior
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#221c17]">
                {extrato.map((item) => (
                  <tr key={item.id} className="text-[#d4cabd]">
                    <td className="whitespace-nowrap py-2.5 pr-4 text-[#9e9386]">
                      {formatarDataHora(item.criadoEm)}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-xs font-medium text-[#f6f1e9]">
                      {ROTULOS_TIPO_EXTRATO[item.tipo] ?? 'Movimentação'}
                    </td>
                    <td className="py-2.5 pr-4">{item.descricao}</td>
                    <td
                      className={cn(
                        'tabular-nums whitespace-nowrap py-2.5 pr-4 text-right font-mono font-semibold',
                        item.valor > 0
                          ? 'text-emerald-400'
                          : item.valor < 0
                            ? 'text-rose-400'
                            : 'text-[#8f8477]',
                      )}
                    >
                      {item.valor > 0 ? '+' : ''}
                      {formatarBrl(item.valor)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 text-right font-mono text-[#e5ddd2]">
                      {formatarBrl(item.saldoPosterior)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      {/* Modal de Confirmação ao Cancelar Saque */}
      <Modal
        aberto={Boolean(saqueParaCancelar)}
        aoFechar={() => !cancelandoSaque && setSaqueParaCancelar(null)}
        titulo="Cancelar solicitação de saque"
        descricao="O valor reservado será estornado imediatamente ao seu saldo disponível."
        rodape={
          <>
            <Botao
              variante="secundario"
              tamanho="sm"
              disabled={cancelandoSaque}
              onClick={() => setSaqueParaCancelar(null)}
            >
              Manter saque
            </Botao>
            <Botao
              variante="perigo"
              tamanho="sm"
              carregando={cancelandoSaque}
              onClick={() => void confirmarCancelamentoSaque()}
            >
              Confirmar cancelamento
            </Botao>
          </>
        }
      >
        {saqueParaCancelar && (
          <div className="space-y-3 text-xs leading-relaxed text-[#c9beb0]">
            <div className="rounded-xl border border-[#2a231e] bg-[#0d0b09] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[#9e9386]">Valor do saque</span>
                <span className="tabular-nums font-mono text-sm font-bold text-[#f6f1e9]">
                  {formatarBrl(saqueParaCancelar.valor)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-4">
                <span className="text-[#9e9386]">Chave Pix</span>
                <span className="truncate font-mono text-[#e5ddd2]">
                  {saqueParaCancelar.chavePix}
                </span>
              </div>
            </div>
            <p>
              Ao confirmar, esta solicitação será cancelada definitivamente e os{' '}
              <strong className="text-emerald-300">
                {formatarBrl(saqueParaCancelar.valor)}
              </strong>{' '}
              voltarão a ficar livres para jogar ou sacar.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
