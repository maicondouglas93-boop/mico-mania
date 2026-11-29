'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  LogOut,
  Music,
  QrCode,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { useAudio } from '@/audio/AudioContexto';
import {
  Badge,
  Botao,
  CabecalhoCartao,
  Cartao,
  classesBotao,
  DescricaoCartao,
  Esqueleto,
  EstadoVazio,
  TituloCartao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import { useModalDeposito } from '@/contextos/ModalDepositoContexto';
import { usePwa } from '@/contextos/PwaContexto';
import {
  DepositoPix,
  LancamentoLedger,
  listarDepositos,
  listarExtrato,
  listarSaques,
  obterMeuResumoIndicacoes,
  ResumoIndicacoesUsuario,
  SolicitacaoSaque,
} from '@/servicos/api';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { tocarCliqueBotao } from '@/utilitarios/somJogo';

type AbaPerfil = 'dados' | 'preferencias' | 'seguranca';

const ROTULOS_LANCAMENTO: Record<string, string> = {
  DEPOSITO_PIX: 'Depósito Pix',
  SAQUE_BLOQUEIO: 'Reserva de saque',
  SAQUE_CONCLUIDO: 'Saque pago',
  SAQUE_ESTORNADO: 'Estorno de saque',
  APOSTA_DEBITADA: 'Aposta',
  PREMIO_CREDITADO: 'Prêmio ganho',
  ESTORNO_RODADA: 'Estorno de rodada',
  BONUS_CREDITO: 'Bônus creditado',
  AJUSTE_ADMINISTRATIVO: 'Ajuste em conta',
};

function obterIniciais(nomeCompleto: string): string {
  const partes = nomeCompleto.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'MM';
  if (partes.length === 1) return partes[0]!.slice(0, 2).toUpperCase();
  return `${partes[0]![0] ?? ''}${partes[partes.length - 1]![0] ?? ''}`.toUpperCase();
}

function formatarDataCivilIso(iso: string | null): string {
  if (!iso) return 'Não informada';
  const parte = iso.slice(0, 10);
  const [ano, mes, dia] = parte.split('-');
  if (!ano || !mes || !dia) return 'Não informada';
  return `${dia}/${mes}/${ano}`;
}

function formatarCpf(cpf: string | null, visivel: boolean): string {
  if (!cpf) return 'Não informado';
  const digitos = cpf.replace(/\D/g, '');
  if (digitos.length !== 11) return visivel ? cpf : '***.***.***-**';
  if (!visivel) {
    return `***.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-**`;
  }
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9, 11)}`;
}

export default function PaginaPerfilJogador() {
  const roteador = useRouter();
  const { usuario, token, carregando, sair, recarregarPerfil } = useAutenticacao();
  const { abrirModalDeposito } = useModalDeposito();
  const { notificar } = useNotificacoes();
  const {
    preferencias,
    rotuloTrilhaAtual,
    sincronizandoConta,
    atualizarPreferencias,
    alternarSomGeral,
  } = useAudio();
  const {
    instalado: appInstalado,
    podeInstalarNativo,
    ehIosSafari,
    instalarApp,
    abrirModalIos,
    atualizacaoDisponivel,
    aplicarAtualizacao,
  } = usePwa();

  const [abaAtiva, setAbaAtiva] = useState<AbaPerfil>('dados');
  const [mostrarCpf, setMostrarCpf] = useState(false);
  const [atualizando, setAtualizando] = useState(false);

  const [resumoIndicacoes, setResumoIndicacoes] =
    useState<ResumoIndicacoesUsuario | null>(null);
  const [depositos, setDepositos] = useState<DepositoPix[]>([]);
  const [saques, setSaques] = useState<SolicitacaoSaque[]>([]);
  const [extrato, setExtrato] = useState<LancamentoLedger[]>([]);
  const [carregandoResumo, setCarregandoResumo] = useState(false);

  const carregarDadosPerfil = useCallback(async () => {
    if (!token) return;
    setCarregandoResumo(true);

    try {
      const [resInd, resDep, resSaq, resExt] = await Promise.allSettled([
        obterMeuResumoIndicacoes(token),
        listarDepositos(token, 1, 20),
        listarSaques(token, 1, 20),
        listarExtrato(token, 1, 5),
      ]);

      if (resInd.status === 'fulfilled') setResumoIndicacoes(resInd.value);
      if (resDep.status === 'fulfilled') setDepositos(resDep.value.itens);
      if (resSaq.status === 'fulfilled') setSaques(resSaq.value.itens);
      if (resExt.status === 'fulfilled') setExtrato(resExt.value.itens);
    } finally {
      setCarregandoResumo(false);
    }
  }, [token]);

  useEffect(() => {
    void carregarDadosPerfil();
  }, [carregarDadosPerfil]);

  async function lidarComAtualizarTudo() {
    tocarCliqueBotao();
    setAtualizando(true);
    try {
      await Promise.all([recarregarPerfil(), carregarDadosPerfil()]);
      notificar({
        tipo: 'sucesso',
        titulo: 'Perfil atualizado!',
      });
    } finally {
      setAtualizando(false);
    }
  }

  async function copiarTexto(texto: string, mensagem: string) {
    tocarCliqueBotao();
    try {
      await navigator.clipboard.writeText(texto);
      notificar({
        tipo: 'sucesso',
        titulo: mensagem,
      });
    } catch {
      notificar({
        tipo: 'aviso',
        titulo: 'Não foi possível copiar automaticamente.',
      });
    }
  }

  async function lidarComSair() {
    tocarCliqueBotao();
    await sair();
    roteador.push('/');
  }

  const metricasConta = useMemo(() => {
    const totalDepositado = depositos
      .filter((d) => d.status === 'CONFIRMADO')
      .reduce((acc, d) => acc + d.valor, 0);
    const totalSacado = saques
      .filter((s) => s.status === 'PAGO')
      .reduce((acc, s) => acc + s.valor, 0);
    const saquesEmAberto = saques.filter(
      (s) => s.status === 'PENDENTE' || s.status === 'EM_ANALISE',
    ).length;

    return {
      totalDepositado,
      totalSacado,
      saquesEmAberto,
    };
  }, [depositos, saques]);

  if (carregando) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 py-4">
        <Esqueleto className="h-40 w-full rounded-3xl" />
        <Esqueleto className="h-12 w-full rounded-2xl" />
        <Esqueleto className="h-64 w-full rounded-3xl" />
      </div>
    );
  }

  if (!usuario || !token) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Cartao variante="destaque" className="rounded-3xl">
          <EstadoVazio
            icone={<User className="h-6 w-6" aria-hidden="true" />}
            titulo="Entre para acessar seu perfil"
            descricao="Veja seus dados cadastrais, saldo, indicações, preferências de áudio e segurança da conta."
            acao={
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  href="/entrar"
                  className={classesBotao({ variante: 'primario', tamanho: 'md' })}
                >
                  Fazer Login
                </Link>
                <Link
                  href="/cadastro"
                  className={classesBotao({ variante: 'secundario', tamanho: 'md' })}
                >
                  Criar Conta
                </Link>
              </div>
            }
          />
        </Cartao>
      </div>
    );
  }

  const codigoIndicacao =
    resumoIndicacoes?.codigoIndicacao || usuario.codigoIndicacao || '';
  const iniciais = obterIniciais(usuario.nomeCompleto);
  const percentualMusica = Math.round(preferencias.volumeMusica * 100);
  const percentualEfeitos = Math.round(preferencias.volumeEfeitos * 100);

  return (
    <div className="anim-entrada mx-auto max-w-4xl space-y-5 py-2 sm:py-4">
      {/* Navegação superior */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          onClick={() => tocarCliqueBotao()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A2B6AC] transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar ao Salão
        </Link>

        <Botao
          type="button"
          variante="secundario"
          tamanho="sm"
          onClick={() => void lidarComAtualizarTudo()}
          disabled={atualizando}
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5', atualizando && 'animate-spin')}
            aria-hidden="true"
          />
          Atualizar
        </Botao>
      </div>

      {/* Cartão Hero de Identidade & Saldo */}
      <Cartao variante="destaque" className="rounded-3xl">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5 sm:items-center">
            <div
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#01DA7F]/25 to-[#D5F108]/20 font-mono text-lg font-extrabold text-[#01DA7F] ring-2 ring-[#01DA7F]/50"
            >
              {iniciais}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-[family-name:var(--font-display)] text-xl font-extrabold text-white sm:text-2xl">
                  {usuario.nomeCompleto}
                </h1>
                <Badge variante={usuario.ativo ? 'positivo' : 'alerta'}>
                  {usuario.ativo ? 'Conta Ativa' : 'Restrita'}
                </Badge>
              </div>
              <p className="truncate text-xs text-[#A2B6AC]">{usuario.email}</p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-white/60">
                <span>Membro desde {formatarDataCivilIso(usuario.criadoEm)}</span>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => void copiarTexto(usuario.id, 'ID da conta copiado!')}
                  className="inline-flex items-center gap-1 font-mono text-[#A2B6AC] transition hover:text-[#01DA7F]"
                >
                  ID: {usuario.id.slice(0, 8)}…
                  <Copy className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Bloco Saldo Rápido */}
          <div className="flex flex-col gap-2.5 rounded-2xl border border-[#34414D] bg-[#0B141A]/90 p-3.5 sm:min-w-[260px]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#A2B6AC]">
                  Saldo Disponível
                </span>
                <span className="tabular-nums font-mono text-xl font-extrabold text-[#D5F108]">
                  {formatarBrl(usuario.saldoDisponivel)}
                </span>
              </div>
              {usuario.saldoBloqueado > 0 && (
                <div className="text-right">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-white/50">
                    Em Saque
                  </span>
                  <span className="tabular-nums font-mono text-xs font-bold text-amber-300">
                    {formatarBrl(usuario.saldoBloqueado)}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  tocarCliqueBotao();
                  abrirModalDeposito();
                }}
                className={classesBotao({
                  variante: 'primario',
                  tamanho: 'sm',
                  larguraTotal: true,
                })}
              >
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                Depositar
              </button>
              <Link
                href="/carteira"
                onClick={() => tocarCliqueBotao()}
                className={classesBotao({
                  variante: 'secundario',
                  tamanho: 'sm',
                  larguraTotal: true,
                })}
              >
                <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
                Sacar
              </Link>
            </div>
          </div>
        </div>
      </Cartao>

      {/* Abas do Perfil */}
      <div
        role="tablist"
        aria-label="Seções do perfil"
        className="grid grid-cols-3 gap-2 rounded-2xl border border-[#34414D] bg-[#121713] p-1.5"
      >
        {(
          [
            { id: 'dados', rotulo: 'Meus Dados', icone: User },
            { id: 'preferencias', rotulo: 'Som & App', icone: Volume2 },
            { id: 'seguranca', rotulo: 'Segurança', icone: ShieldCheck },
          ] as const
        ).map((aba) => {
          const Icone = aba.icone;
          const selecionada = abaAtiva === aba.id;
          return (
            <button
              key={aba.id}
              type="button"
              role="tab"
              aria-selected={selecionada}
              onClick={() => {
                tocarCliqueBotao();
                setAbaAtiva(aba.id);
              }}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition',
                selecionada
                  ? 'bg-[#01DA7F] text-[#090F1F] shadow-sm'
                  : 'text-[#A2B6AC] hover:bg-[#162229] hover:text-white',
              )}
            >
              <Icone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{aba.rotulo}</span>
            </button>
          );
        })}
      </div>

      {/* Aba 1: Dados Pessoais, Indicação e Atividade */}
      {abaAtiva === 'dados' && (
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            {/* Dados Cadastrais */}
            <Cartao variante="padrao" className="rounded-3xl">
              <CabecalhoCartao>
                <div>
                  <TituloCartao className="flex items-center gap-2 text-base">
                    <User className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
                    Dados Cadastrais
                  </TituloCartao>
                  <DescricaoCartao>
                    Informações vinculadas à sua conta +18 em BRL.
                  </DescricaoCartao>
                </div>
              </CabecalhoCartao>

              <dl className="divide-y divide-[#34414D]/60 text-xs">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#A2B6AC]">Nome completo</dt>
                  <dd className="text-right font-semibold text-white">
                    {usuario.nomeCompleto}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#A2B6AC]">E-mail</dt>
                  <dd className="truncate text-right font-semibold text-white">
                    {usuario.email}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#A2B6AC]">CPF</dt>
                  <dd className="flex items-center gap-2 font-mono font-semibold text-white">
                    <span>{formatarCpf(usuario.cpf, mostrarCpf)}</span>
                    {usuario.cpf && (
                      <button
                        type="button"
                        onClick={() => setMostrarCpf((v) => !v)}
                        aria-label={mostrarCpf ? 'Ocultar CPF' : 'Mostrar CPF'}
                        className="rounded p-1 text-[#A2B6AC] transition hover:bg-[#29353D] hover:text-white"
                      >
                        {mostrarCpf ? (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#A2B6AC]">Nascimento</dt>
                  <dd className="font-mono font-semibold text-white">
                    {formatarDataCivilIso(usuario.dataNascimento)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[#A2B6AC]">Moeda da carteira</dt>
                  <dd className="font-mono font-bold text-[#D5F108]">BRL (R$)</dd>
                </div>
              </dl>
            </Cartao>

            {/* Indique & Ganhe */}
            <Cartao variante="padrao" className="rounded-3xl">
              <CabecalhoCartao>
                <div>
                  <TituloCartao className="flex items-center gap-2 text-base">
                    <Gift className="h-4 w-4 text-[#D5F108]" aria-hidden="true" />
                    Seu Código de Indicação
                  </TituloCartao>
                  <DescricaoCartao>
                    Compartilhe seu código e acompanhe seus bônus por convite.
                  </DescricaoCartao>
                </div>
              </CabecalhoCartao>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#34414D] bg-[#0B141A] px-3.5 py-2.5">
                  <span className="font-mono text-base font-extrabold tracking-widest text-[#D5F108]">
                    {codigoIndicacao || '—'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Botao
                      type="button"
                      variante="secundario"
                      tamanho="sm"
                      disabled={!codigoIndicacao}
                      onClick={() =>
                        void copiarTexto(codigoIndicacao, 'Código copiado!')
                      }
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiar
                    </Botao>
                    <Botao
                      type="button"
                      variante="primario"
                      tamanho="sm"
                      disabled={!codigoIndicacao}
                      onClick={() => {
                        const url = `${window.location.origin}/cadastro?ref=${encodeURIComponent(codigoIndicacao)}`;
                        void copiarTexto(url, 'Link de convite copiado!');
                      }}
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Link
                    </Botao>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-2xl border border-[#34414D] bg-[#162229]/70 p-3">
                    <span className="block text-[11px] text-[#A2B6AC]">
                      Amigos indicados
                    </span>
                    <span className="tabular-nums mt-1 block font-mono text-lg font-extrabold text-white">
                      {resumoIndicacoes?.totalIndicados ?? 0}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[#34414D] bg-[#162229]/70 p-3">
                    <span className="block text-[11px] text-[#A2B6AC]">
                      Bônus ganhos
                    </span>
                    <span className="tabular-nums mt-1 block font-mono text-lg font-extrabold text-[#01DA7F]">
                      {formatarBrl(resumoIndicacoes?.totalBonusRecebido ?? 0)}
                    </span>
                  </div>
                </div>

                <Link
                  href="/indicacoes"
                  onClick={() => tocarCliqueBotao()}
                  className={classesBotao({
                    variante: 'secundario',
                    tamanho: 'sm',
                    larguraTotal: true,
                  })}
                >
                  Ver Detalhes das Indicações
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Cartao>
          </div>

          {/* Resumo Financeiro da Conta + Últimas Movimentações */}
          <Cartao variante="padrao" className="rounded-3xl">
            <CabecalhoCartao>
              <div className="flex w-full flex-wrap items-center justify-between gap-2">
                <div>
                  <TituloCartao className="flex items-center gap-2 text-base">
                    <Wallet className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
                    Resumo da Carteira &amp; Últimas Movimentações
                  </TituloCartao>
                  <DescricaoCartao>
                    Acompanhe seus depósitos, saques recentes e extrato.
                  </DescricaoCartao>
                </div>
                <Link
                  href="/carteira"
                  onClick={() => tocarCliqueBotao()}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#01DA7F] hover:underline"
                >
                  Abrir Carteira
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </CabecalhoCartao>

            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#34414D] bg-[#0B141A]/80 p-3">
                <span className="block text-[11px] text-[#A2B6AC]">
                  Depósitos confirmados
                </span>
                <span className="tabular-nums mt-1 block font-mono text-base font-extrabold text-[#01DA7F]">
                  {formatarBrl(metricasConta.totalDepositado)}
                </span>
              </div>
              <div className="rounded-2xl border border-[#34414D] bg-[#0B141A]/80 p-3">
                <span className="block text-[11px] text-[#A2B6AC]">
                  Saques recebidos
                </span>
                <span className="tabular-nums mt-1 block font-mono text-base font-extrabold text-white">
                  {formatarBrl(metricasConta.totalSacado)}
                </span>
              </div>
              <div className="rounded-2xl border border-[#34414D] bg-[#0B141A]/80 p-3">
                <span className="block text-[11px] text-[#A2B6AC]">
                  Saques em processamento
                </span>
                <span className="tabular-nums mt-1 block font-mono text-base font-extrabold text-[#D5F108]">
                  {metricasConta.saquesEmAberto}
                </span>
              </div>
            </div>

            {carregandoResumo && extrato.length === 0 ? (
              <Esqueleto className="h-28 w-full rounded-2xl" />
            ) : extrato.length === 0 ? (
              <p className="rounded-2xl border border-[#34414D]/70 bg-[#0B141A]/60 px-4 py-5 text-center text-xs text-[#A2B6AC]">
                Nenhuma movimentação registrada ainda na sua conta.
              </p>
            ) : (
              <div className="divide-y divide-[#34414D]/60 rounded-2xl border border-[#34414D] bg-[#0B141A]/70">
                {extrato.map((item) => {
                  const positivo = item.valor >= 0;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">
                          {ROTULOS_LANCAMENTO[item.tipo] ?? item.tipo}
                        </p>
                        <p className="truncate text-[11px] text-[#A2B6AC]">
                          {item.descricao} • {formatarDataHora(item.criadoEm)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'tabular-nums shrink-0 font-mono font-bold',
                          positivo ? 'text-[#01DA7F]' : 'text-rose-300',
                        )}
                      >
                        {positivo ? '+' : ''}
                        {formatarBrl(item.valor)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Cartao>
        </div>
      )}

      {/* Aba 2: Preferências de Áudio & App PWA */}
      {abaAtiva === 'preferencias' && (
        <div className="grid gap-5 md:grid-cols-2">
          {/* Preferências de Áudio */}
          <Cartao variante="padrao" className="rounded-3xl">
            <CabecalhoCartao>
              <div className="flex w-full items-center justify-between gap-2">
                <div>
                  <TituloCartao className="flex items-center gap-2 text-base">
                    <Volume2 className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
                    Áudio e Trilha Sonora
                  </TituloCartao>
                  <DescricaoCartao>
                    ♪ {rotuloTrilhaAtual}
                  </DescricaoCartao>
                </div>

                <button
                  type="button"
                  onClick={alternarSomGeral}
                  aria-pressed={preferencias.ativo}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition',
                    preferencias.ativo
                      ? 'bg-[#01DA7F] text-[#090F1F]'
                      : 'border border-[#34414D] bg-[#0B141A] text-white/70',
                  )}
                >
                  {preferencias.ativo ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ativo
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      Silenciado
                    </>
                  )}
                </button>
              </div>
            </CabecalhoCartao>

            <div className="space-y-3.5">
              <div className="space-y-1.5 rounded-2xl border border-[#34414D] bg-[#0B141A]/80 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-white">
                    <Music className="h-3.5 w-3.5 text-[#01DA7F]" aria-hidden="true" />
                    Música de fundo
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums font-mono text-[11px] text-[#A2B6AC]">
                      {preferencias.musicaAtiva ? `${percentualMusica}%` : 'Off'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        atualizarPreferencias({
                          musicaAtiva: !preferencias.musicaAtiva,
                        })
                      }
                      className={cn(
                        'rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase',
                        preferencias.musicaAtiva
                          ? 'bg-[#01DA7F]/20 text-[#01DA7F] ring-1 ring-[#01DA7F]/40'
                          : 'bg-[#162229] text-white/50 ring-1 ring-[#34414D]',
                      )}
                    >
                      {preferencias.musicaAtiva ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="Volume da música no perfil"
                  disabled={!preferencias.ativo || !preferencias.musicaAtiva}
                  value={percentualMusica}
                  onChange={(e) =>
                    atualizarPreferencias({
                      volumeMusica: Number(e.target.value) / 100,
                    })
                  }
                  className="h-1.5 w-full cursor-pointer accent-[#01DA7F] disabled:cursor-not-allowed disabled:opacity-40"
                />
              </div>

              <div className="space-y-1.5 rounded-2xl border border-[#34414D] bg-[#0B141A]/80 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-white">
                    <Sparkles
                      className="h-3.5 w-3.5 text-[#D5F108]"
                      aria-hidden="true"
                    />
                    Efeitos dos jogos
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums font-mono text-[11px] text-[#A2B6AC]">
                      {preferencias.efeitosAtivos ? `${percentualEfeitos}%` : 'Off'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        atualizarPreferencias({
                          efeitosAtivos: !preferencias.efeitosAtivos,
                        })
                      }
                      className={cn(
                        'rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase',
                        preferencias.efeitosAtivos
                          ? 'bg-[#D5F108]/20 text-[#D5F108] ring-1 ring-[#D5F108]/40'
                          : 'bg-[#162229] text-white/50 ring-1 ring-[#34414D]',
                      )}
                    >
                      {preferencias.efeitosAtivos ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="Volume dos efeitos no perfil"
                  disabled={!preferencias.ativo || !preferencias.efeitosAtivos}
                  value={percentualEfeitos}
                  onChange={(e) =>
                    atualizarPreferencias({
                      volumeEfeitos: Number(e.target.value) / 100,
                    })
                  }
                  className="h-1.5 w-full cursor-pointer accent-[#D5F108] disabled:cursor-not-allowed disabled:opacity-40"
                />
              </div>

              <p className="flex items-center gap-1.5 text-[11px] text-[#A2B6AC]">
                <Check className="h-3.5 w-3.5 text-[#01DA7F]" aria-hidden="true" />
                {sincronizandoConta
                  ? 'Sincronizando preferências na sua conta...'
                  : 'Preferências salvas automaticamente na sua conta.'}
              </p>
            </div>
          </Cartao>

          {/* Aplicativo PWA */}
          <Cartao variante="padrao" className="rounded-3xl">
            <CabecalhoCartao>
              <div>
                <TituloCartao className="flex items-center gap-2 text-base">
                  <Smartphone
                    className="h-4 w-4 text-[#01DA7F]"
                    aria-hidden="true"
                  />
                  Aplicativo Mico Mania (PWA)
                </TituloCartao>
                <DescricaoCartao>
                  Instale na tela inicial para acesso rápido e experiência em tela
                  cheia.
                </DescricaoCartao>
              </div>
            </CabecalhoCartao>

            <div className="space-y-4">
              {appInstalado ? (
                <div className="flex items-center gap-2 rounded-2xl border border-[#01DA7F]/35 bg-[#01DA7F]/10 p-3.5 text-xs font-semibold text-[#3EFFAE]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Você está usando o aplicativo instalado Mico Mania.
                </div>
              ) : podeInstalarNativo || ehIosSafari ? (
                <Botao
                  type="button"
                  variante="primario"
                  tamanho="md"
                  larguraTotal
                  onClick={() => {
                    tocarCliqueBotao();
                    if (podeInstalarNativo) {
                      void instalarApp();
                    } else {
                      abrirModalIos();
                    }
                  }}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Instalar App na Tela Inicial
                </Botao>
              ) : (
                <div className="rounded-2xl border border-[#34414D] bg-[#0B141A]/80 p-3.5 text-xs text-[#A2B6AC]">
                  Pelo menu do navegador, você pode escolher{' '}
                  <strong className="text-white">
                    Adicionar à tela inicial
                  </strong>{' '}
                  ou <strong className="text-white">Instalar aplicativo</strong>.
                </div>
              )}

              {atualizacaoDisponivel && (
                <Botao
                  type="button"
                  variante="secundario"
                  tamanho="md"
                  larguraTotal
                  onClick={() => {
                    tocarCliqueBotao();
                    aplicarAtualizacao();
                  }}
                >
                  <RefreshCw className="h-4 w-4 text-[#D5F108]" aria-hidden="true" />
                  Atualizar Versão do App
                </Botao>
              )}
            </div>
          </Cartao>
        </div>
      )}

      {/* Aba 3: Segurança & Sessão */}
      {abaAtiva === 'seguranca' && (
        <div className="grid gap-5 md:grid-cols-2">
          <Cartao variante="padrao" className="rounded-3xl">
            <CabecalhoCartao>
              <div className="flex w-full items-start justify-between gap-2">
                <div>
                  <TituloCartao className="flex items-center gap-2 text-base">
                    <KeyRound
                      className="h-4 w-4 text-[#D5F108]"
                      aria-hidden="true"
                    />
                    Senha &amp; Chave de Recuperação
                  </TituloCartao>
                  <DescricaoCartao>
                    Proteja seu acesso e mantenha sua chave pessoal guardada.
                  </DescricaoCartao>
                </div>

                <Badge
                  variante={usuario.possuiChaveRecuperacao ? 'positivo' : 'alerta'}
                >
                  {usuario.possuiChaveRecuperacao ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Configurada
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      Pendente
                    </>
                  )}
                </Badge>
              </div>
            </CabecalhoCartao>

            <div className="space-y-3 text-xs">
              <p className="rounded-2xl border border-[#34414D] bg-[#0B141A]/80 p-3.5 text-[#A2B6AC]">
                {usuario.possuiChaveRecuperacao
                  ? `Sua Chave de Recuperação Pessoal está ativa${
                      usuario.chaveRecuperacaoGeradaEm
                        ? ` (gerada em ${formatarDataHora(usuario.chaveRecuperacaoGeradaEm)})`
                        : ''
                    }.`
                  : 'Você ainda não tem uma Chave de Recuperação Pessoal gerada. Crie uma agora para poder recuperar sua senha sem depender de e-mail.'}
              </p>

              <Link
                href="/seguranca"
                onClick={() => tocarCliqueBotao()}
                className={classesBotao({
                  variante: 'primario',
                  tamanho: 'md',
                  larguraTotal: true,
                })}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Gerenciar Senha e Chave
              </Link>
            </div>
          </Cartao>

          <Cartao variante="padrao" className="rounded-3xl">
            <CabecalhoCartao>
              <div>
                <TituloCartao className="flex items-center gap-2 text-base">
                  <LogOut className="h-4 w-4 text-rose-400" aria-hidden="true" />
                  Sessão da Conta
                </TituloCartao>
                <DescricaoCartao>
                  Sua sessão é protegida por cookie HttpOnly rotativo.
                </DescricaoCartao>
              </div>
            </CabecalhoCartao>

            <div className="space-y-3">
              <p className="rounded-2xl border border-[#34414D] bg-[#0B141A]/80 p-3.5 text-xs text-[#A2B6AC]">
                Ao encerrar a sessão, o token de renovação deste dispositivo é
                revogado imediatamente no servidor.
              </p>

              <Botao
                type="button"
                variante="perigo"
                tamanho="md"
                larguraTotal
                onClick={() => void lidarComSair()}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sair da Conta
              </Botao>
            </div>
          </Cartao>
        </div>
      )}
    </div>
  );
}
