'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Copy,
  Gift,
  Share2,
  Users,
} from 'lucide-react';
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
  type VarianteBadge,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  ErroApi,
  obterMeuResumoIndicacoes,
  ResumoIndicacoesUsuario,
  StatusIndicacao,
} from '@/servicos/api';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { tocarCliqueBotao } from '@/utilitarios/somJogo';

const BADGE_STATUS: Record<StatusIndicacao, VarianteBadge> = {
  CREDITADO: 'positivo',
  PENDENTE: 'ouro',
  CANCELADO: 'perigo',
};

const ROTULOS_STATUS: Record<StatusIndicacao, string> = {
  CREDITADO: 'Bônus creditado',
  PENDENTE: 'Aguardando depósito',
  CANCELADO: 'Cancelado',
};

export default function PaginaIndicacoesJogador() {
  const { usuario, token, carregando: carregandoSessao } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [resumo, setResumo] = useState<ResumoIndicacoesUsuario | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiadoTipo, setCopiadoTipo] = useState<'link' | 'codigo' | null>(null);
  const [origemAtual, setOrigemAtual] = useState('');

  useEffect(() => {
    setOrigemAtual(window.location.origin);
  }, []);

  const carregarResumo = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const dados = await obterMeuResumoIndicacoes(token);
      setResumo(dados);
    } catch (err) {
      setErro(
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível carregar suas indicações.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      void carregarResumo();
    }
  }, [token, carregarResumo]);

  const codigo = resumo?.codigoIndicacao || usuario?.codigoIndicacao || '';
  const linkConvite =
    origemAtual && codigo ? `${origemAtual}/cadastro?ref=${codigo}` : '';

  async function copiar(texto: string, tipo: 'link' | 'codigo') {
    if (!texto) return;
    tocarCliqueBotao();
    await navigator.clipboard.writeText(texto);
    setCopiadoTipo(tipo);
    notificar({
      tipo: 'sucesso',
      titulo:
        tipo === 'link'
          ? 'Link de indicação copiado!'
          : 'Código de indicação copiado!',
      descricao: 'Envie para seus amigos e ganhe bônus em saldo real.',
    });
    setTimeout(() => setCopiadoTipo(null), 2000);
  }

  function compartilharWhatsapp() {
    if (!linkConvite || !resumo) return;
    tocarCliqueBotao();
    const msg = `Vem jogar comigo no Mico Mania! Cadastre-se pelo meu link (${linkConvite}) ou use o código ${codigo}.`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer',
    );
  }

  if (carregandoSessao) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Esqueleto className="h-8 w-64" />
        <Esqueleto className="h-44 rounded-3xl" />
        <Esqueleto className="h-64 rounded-2xl" />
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
          <Gift className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-[family-name:var(--font-display)] text-xl font-bold text-[#f6f1e9]">
          Indique amigos e ganhe bônus em BRL
        </h1>
        <p className="mt-2 text-sm text-[#b5aa9c]">
          Entre na sua conta ou crie um cadastro gratuito para pegar seu link
          exclusivo de convite.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/entrar"
            className={classesBotao({ variante: 'primario', tamanho: 'md' })}
          >
            Entrar na conta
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

  const cfg = resumo?.configuracao;

  return (
    <div className="anim-entrada space-y-6 sm:space-y-8">
      <div className="space-y-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b5aa9c] transition hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar ao Salão
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#f6f1e9]">
              <Gift className="h-6 w-6 text-amber-400" aria-hidden="true" />
              Indique e Ganhe
            </h1>
            <p className="text-sm text-[#9e9386]">
              Convide amigos com seu link exclusivo e receba bônus direto na sua
              carteira.
            </p>
          </div>

          {cfg && (
            <Badge variante={cfg.ativa ? 'positivo' : 'neutro'}>
              {cfg.ativa ? 'Programa Ativo' : 'Programa Pausado'}
            </Badge>
          )}
        </div>
      </div>

      {erro && <Alerta variante="erro">{erro}</Alerta>}

      {/* Card principal de convite + regra dinâmica */}
      <Cartao variante="destaque" preenchimento="lg" className="rounded-3xl">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <Badge variante="ouro" className="tracking-wider">
              BÔNUS POR AMIGO INDICADO
            </Badge>

            {carregando && !resumo ? (
              <Esqueleto className="h-10 w-48" />
            ) : (
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#fff9f0] sm:text-3xl">
                Ganhe{' '}
                <span className="text-amber-300">
                  {formatarBrl(cfg?.valorBonusIndicador ?? 10)}
                </span>{' '}
                por indicação
              </h2>
            )}

            <p className="text-xs leading-relaxed text-[#c9beb0] sm:text-sm">
              {!cfg?.ativa ? (
                'O programa de bônus por indicação está temporariamente pausado pela administração.'
              ) : cfg.gatilho === 'CADASTRO' ? (
                <>
                  Assim que seu amigo concluir o cadastro usando seu código,{' '}
                  <strong className="text-[#f6f1e9]">
                    {formatarBrl(cfg.valorBonusIndicador)}
                  </strong>{' '}
                  é creditado automaticamente na sua carteira.
                  {cfg.valorBonusIndicado > 0 && (
                    <>
                      {' '}
                      Seu amigo também começa com{' '}
                      <strong className="text-emerald-400">
                        {formatarBrl(cfg.valorBonusIndicado)}
                      </strong>{' '}
                      de bônus!
                    </>
                  )}
                </>
              ) : (
                <>
                  Quando seu amigo se cadastrar pelo seu link e fizer o 1º
                  depósito Pix de pelo menos{' '}
                  <strong className="text-[#f6f1e9]">
                    {formatarBrl(cfg.depositoMinimo)}
                  </strong>
                  , você recebe{' '}
                  <strong className="text-emerald-400">
                    {formatarBrl(cfg.valorBonusIndicador)}
                  </strong>{' '}
                  automaticamente no saldo disponível.
                  {cfg.valorBonusIndicado > 0 && (
                    <>
                      {' '}
                      Seu amigo ainda ganha{' '}
                      <strong className="text-amber-300">
                        {formatarBrl(cfg.valorBonusIndicado)}
                      </strong>{' '}
                      extras!
                    </>
                  )}
                </>
              )}
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#2a231e] bg-[#0d0b09]/90 p-4 lg:col-span-6">
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#9e9386]">
                Seu código de indicação
              </span>
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-[#2e2620] bg-[#14110e] px-3.5 py-2.5">
                <span className="font-mono text-lg font-extrabold tracking-[0.18em] text-amber-300">
                  {codigo || '--------'}
                </span>
                <Botao
                  variante="secundario"
                  tamanho="sm"
                  onClick={() => void copiar(codigo, 'codigo')}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {copiadoTipo === 'codigo' ? 'Copiado!' : 'Copiar'}
                </Botao>
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#9e9386]">
                Link direto de convite
              </span>
              <p className="mt-1.5 truncate rounded-xl border border-[#2e2620] bg-[#14110e] px-3.5 py-2.5 font-mono text-xs text-[#d4cabd]">
                {linkConvite || 'Carregando link...'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Botao
                variante="primario"
                tamanho="md"
                onClick={() => void copiar(linkConvite, 'link')}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {copiadoTipo === 'link' ? 'Link Copiado!' : 'Copiar Link'}
              </Botao>

              <Botao
                variante="positivo"
                tamanho="md"
                onClick={compartilharWhatsapp}
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                WhatsApp
              </Botao>
            </div>
          </div>
        </div>
      </Cartao>

      {/* KPIs do Jogador */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Cartao variante="padrao" preenchimento="sm">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9e9386]">
            <Users className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            Indicados
          </span>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-[#f6f1e9]">
            {resumo?.totalIndicados ?? 0}
          </p>
        </Cartao>

        <Cartao variante="padrao" preenchimento="sm">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9e9386]">
            <CheckCircle2
              className="h-3.5 w-3.5 text-emerald-400"
              aria-hidden="true"
            />
            Creditados
          </span>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-emerald-400">
            {resumo?.indicadosCreditados ?? 0}
          </p>
        </Cartao>

        <Cartao variante="padrao" preenchimento="sm">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9e9386]">
            <Clock3 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            Pendentes
          </span>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-amber-300">
            {resumo?.indicadosPendentes ?? 0}
          </p>
        </Cartao>

        <Cartao variante="padrao" preenchimento="sm">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9e9386]">
            <Gift className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Total Ganho
          </span>
          <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-emerald-400">
            {formatarBrl(resumo?.totalBonusRecebido ?? 0)}
          </p>
        </Cartao>
      </div>

      {/* Lista de Amigos Indicados */}
      <Cartao variante="padrao">
        <CabecalhoCartao>
          <div>
            <TituloCartao>Amigos Indicados</TituloCartao>
            <DescricaoCartao>
              Acompanhe os cadastros realizados com o seu código e os bônus
              creditados.
            </DescricaoCartao>
          </div>
          {resumo && resumo.indicacoes.length > 0 && (
            <Badge variante="neutro" className="font-mono">
              {resumo.indicacoes.length} registro(s)
            </Badge>
          )}
        </CabecalhoCartao>

        {carregando && !resumo ? (
          <EsqueletoTabela linhas={4} colunas={4} />
        ) : !resumo || resumo.indicacoes.length === 0 ? (
          <EstadoVazio
            icone={<Gift className="h-5 w-5" aria-hidden="true" />}
            titulo="Nenhum amigo indicado ainda"
            descricao="Copie seu link de convite acima e compartilhe para começar a ganhar bônus."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26201b] text-[#9e9386]">
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Amigo</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Bônus Ganho</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#221c17]">
                {resumo.indicacoes.map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-[#9e9386]">
                      {formatarDataHora(item.criadoEm)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#f6f1e9]">
                      {item.nomeIndicado}
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge variante={BADGE_STATUS[item.status]}>
                        {ROTULOS_STATUS[item.status]}
                      </Badge>
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 text-right font-mono font-semibold text-emerald-400">
                      {item.status === 'CREDITADO'
                        ? `+${formatarBrl(item.valorBonusRecebido)}`
                        : '—'}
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
