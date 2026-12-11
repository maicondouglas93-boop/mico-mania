'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ChevronRight,
  Crown,
  Flame,
  Gift,
  Megaphone,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Star,
  Disc3,
  X,
} from 'lucide-react';
import { useModalDeposito } from '@/contextos/ModalDepositoContexto';
import {
  ConfiguracaoIndicacaoPublica,
  obterConfiguracaoIndicacaoPublica,
} from '@/servicos/api';
import { formatarBrl } from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { tocarCliqueBotao } from '@/utilitarios/somJogo';

type CategoriaFiltro =
  | 'TODOS'
  | 'FAVORITOS'
  | 'SLOTS'
  | 'INSTANTANEOS'
  | 'MESA';

interface JogoCatalogo {
  id: string;
  href: string;
  titulo: string;
  categoria: 'SLOTS' | 'INSTANTANEOS' | 'MESA';
  selo: string;
  imagem: string;
}

const JOGOS_CATALOGO: JogoCatalogo[] = [
  {
    id: 'codigo-do-mico',
    href: '/jogos/codigo-do-mico',
    titulo: 'Código do Mico',
    categoria: 'INSTANTANEOS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-codigo-do-mico.webp',
  },
  {
    id: 'corrida-do-mico',
    href: '/jogos/corrida-do-mico',
    titulo: 'Corrida do Mico',
    categoria: 'INSTANTANEOS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-corrida-do-mico.webp',
  },
  {
    id: 'cofre-do-mico',
    href: '/jogos/cofre-do-mico',
    titulo: 'Cofre do Mico',
    categoria: 'MESA',
    selo: 'NOVO',
    imagem: '/imagens/jogo-cofre-do-mico.webp',
  },
  {
    id: 'mico-olimpo',
    href: '/jogos/mico-olimpo',
    titulo: 'Mico Olimpo',
    categoria: 'SLOTS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-mico-olimpo.jpg',
  },
  {
    id: 'hilo',
    href: '/jogos/hilo',
    titulo: 'Hi-Lo do Mico',
    categoria: 'MESA',
    selo: 'NOVO',
    imagem: '/imagens/jogo-hilo.jpg',
  },
  {
    id: 'raspadinha',
    href: '/jogos/raspadinha',
    titulo: 'Raspadinha do Mico',
    categoria: 'INSTANTANEOS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-raspadinha.jpg',
  },
  {
    id: 'keno',
    href: '/jogos/keno',
    titulo: 'Keno do Mico',
    categoria: 'INSTANTANEOS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-keno.jpg',
  },
  {
    id: 'penalti',
    href: '/jogos/penalti',
    titulo: 'Pênalti do Mico',
    categoria: 'INSTANTANEOS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-penalti.jpg',
  },
  {
    id: 'tigre',
    href: '/jogos/tigre-da-sorte',
    titulo: 'Tigre da Sorte 3×3',
    categoria: 'SLOTS',
    selo: 'HOT',
    imagem: '/imagens/jogo-tigre-da-sorte.jpg',
  },
  {
    id: 'crash',
    href: '/jogos/crash',
    titulo: 'Crash Foguete',
    categoria: 'INSTANTANEOS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-crash.jpg',
  },
  {
    id: 'plinko',
    href: '/jogos/plinko',
    titulo: 'Plinko Mico',
    categoria: 'INSTANTANEOS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-plinko.jpg',
  },
  {
    id: 'torre',
    href: '/jogos/torre',
    titulo: 'Mico Tower',
    categoria: 'INSTANTANEOS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-torre.jpg',
  },
  {
    id: 'roda',
    href: '/jogos/roda',
    titulo: 'Roda do Mico',
    categoria: 'INSTANTANEOS',
    selo: 'NOVO',
    imagem: '/imagens/jogo-roda.jpg',
  },
  {
    id: 'campo-minado',
    href: '/jogos/campo-minado',
    titulo: 'Campo Minado 5×5',
    categoria: 'INSTANTANEOS',
    selo: 'MICO',
    imagem: '/imagens/jogo-campo-minado.jpg',
  },
  {
    id: 'caca-niquel',
    href: '/jogos/caca-niquel',
    titulo: 'Caça-Níquel 777',
    categoria: 'SLOTS',
    selo: '777',
    imagem: '/imagens/jogo-caca-niquel.jpg',
  },
  {
    id: 'roleta',
    href: '/jogos/roleta',
    titulo: 'Roleta Europeia',
    categoria: 'MESA',
    selo: 'MESA',
    imagem: '/imagens/jogo-roleta-europeia.jpg',
  },
  {
    id: 'dado-justo',
    href: '/jogos/dado-justo',
    titulo: 'Dado Justo',
    categoria: 'MESA',
    selo: 'DADO',
    imagem: '/imagens/jogo-dado-justo.jpg',
  },
];

const CHAVE_FAVORITOS = 'mico_mania_favoritos_v1';

export default function PaginaLobby() {
  const { abrirModalDeposito } = useModalDeposito();
  const [configIndicacao, setConfigIndicacao] =
    useState<ConfiguracaoIndicacaoPublica | null>(null);
  const [slideAtivo, setSlideAtivo] = useState(0);
  const [categoriaAtiva, setCategoriaAtiva] =
    useState<CategoriaFiltro>('TODOS');
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [termoBusca, setTermoBusca] = useState('');
  const [favoritos, setFavoritos] = useState<string[]>(['tigre', 'crash']);
  const [mostrarFlutuante, setMostrarFlutuante] = useState(true);

  useEffect(() => {
    try {
      const salvo = window.localStorage.getItem(CHAVE_FAVORITOS);
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) {
          setFavoritos(parsed.filter((item): item is string => typeof item === 'string'));
        }
      }
    } catch {
      // Ignora erro de storage
    }

    let ativo = true;
    void obterConfiguracaoIndicacaoPublica()
      .then((resp) => {
        if (ativo) setConfigIndicacao(resp.configuracao);
      })
      .catch(() => null);

    return () => {
      ativo = false;
    };
  }, []);

  const bonusIndicacaoAtual = configIndicacao?.valorBonusIndicador ?? 10;
  const bonusAtivo = configIndicacao ? configIndicacao.ativa : true;

  const slides = useMemo(
    () => [
      {
        id: 'convite',
        badge: bonusAtivo ? 'INDIQUE E GANHE' : 'PROGRAMA MICO',
        titulo: `CONVIDE 1 AMIGO • GANHE ${formatarBrl(bonusIndicacaoAtual)}`,
        subtitulo:
          configIndicacao?.gatilho === 'CADASTRO'
            ? 'Crédito automático em BRL assim que seu amigo finalizar o cadastro.'
            : `Seu amigo deposita a partir de ${formatarBrl(
                configIndicacao?.depositoMinimo ?? 20,
              )} via Pix e o bônus cai na hora.`,
        cta: 'Pegar Meu Link',
        href: '/indicacoes',
        imagem: '/imagens/mico-mania.jpg',
        gradiente: 'from-[#165C3F] via-[#154732] to-[#0E1E25]',
      },
      {
        id: 'penalti',
        badge: 'LANÇAMENTO • FUTEBOL',
        titulo: 'PÊNALTI DO MICO • ATÉ 87,89×',
        subtitulo: '5 cobranças ao gol, 3 níveis e saque a qualquer gol em BRL.',
        cta: 'Bater Pênalti',
        href: '/jogos/penalti',
        imagem: '/imagens/jogo-penalti.jpg',
        gradiente: 'from-[#178C5B] via-[#0E3F2D] to-[#090F1F]',
      },
      {
        id: 'tigre',
        badge: 'EM ALTA • 3×3',
        titulo: 'TIGRE DA SORTE • TELA CHEIA 10×',
        subtitulo: '5 linhas de pagamento com símbolo WILD coringa e ganhos em BRL.',
        cta: 'Jogar Tigre',
        href: '/jogos/tigre-da-sorte',
        imagem: '/imagens/jogo-tigre-da-sorte.jpg',
        gradiente: 'from-[#178C5B] via-[#1A321A] to-[#121713]',
      },
      {
        id: 'crash',
        badge: 'NOVO • MULTIPLICADOR',
        titulo: 'CRASH FOGUETE • ATÉ 10.000×',
        subtitulo: 'Suba em tempo real e garanta seu saque antes da explosão.',
        cta: 'Lançar Foguete',
        href: '/jogos/crash',
        imagem: '/imagens/jogo-crash.jpg',
        gradiente: 'from-[#2C3942] via-[#165C3F] to-[#090F1F]',
      },
    ],
    [bonusAtivo, bonusIndicacaoAtual, configIndicacao],
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideAtivo((atual) => (atual + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  function alternarFavorito(id: string) {
    tocarCliqueBotao();
    setFavoritos((atual) => {
      const proximo = atual.includes(id)
        ? atual.filter((item) => item !== id)
        : [...atual, id];
      try {
        window.localStorage.setItem(CHAVE_FAVORITOS, JSON.stringify(proximo));
      } catch {
        // Ignora erro de storage
      }
      return proximo;
    });
  }

  const abas: Array<{
    id: CategoriaFiltro;
    rotulo: string;
    icone: typeof Flame;
  }> = [
    { id: 'TODOS', rotulo: 'Popular', icone: Flame },
    { id: 'FAVORITOS', rotulo: 'Favoritos', icone: Star },
    { id: 'SLOTS', rotulo: 'Slots', icone: Crown },
    { id: 'INSTANTANEOS', rotulo: 'Crash', icone: Rocket },
    { id: 'MESA', rotulo: 'Mesa', icone: Disc3 },
  ];

  const jogosFiltrados = JOGOS_CATALOGO.filter((jogo) => {
    const bateBusca =
      !termoBusca.trim() ||
      jogo.titulo.toLowerCase().includes(termoBusca.trim().toLowerCase());
    if (!bateBusca) return false;
    if (categoriaAtiva === 'TODOS') return true;
    if (categoriaAtiva === 'FAVORITOS') return favoritos.includes(jogo.id);
    return jogo.categoria === categoriaAtiva;
  });

  const tituloSecao =
    abas.find((a) => a.id === categoriaAtiva)?.rotulo ?? 'Popular';

  const bannerAtual = slides[slideAtivo] ?? slides[0]!;

  return (
    <div className="relative mx-auto min-h-[calc(100vh-56px)] w-full max-w-[520px] space-y-3 bg-[#162229] pb-8 sm:-mt-6 sm:pt-3 md:border-x md:border-[#34414D]/60 md:px-3">
      {/* 1. Banner Carrossel Principal */}
      <section
        aria-label="Destaques Mico Mania"
        className="relative overflow-hidden rounded-[14px] border border-[#34414D]"
      >
        <Link
          href={bannerAtual.href}
          onClick={() => tocarCliqueBotao()}
          className={cn(
            'relative flex min-h-[144px] items-center justify-between gap-3 bg-gradient-to-r p-4 transition',
            bannerAtual.gradiente,
          )}
        >
          <div className="relative z-10 max-w-[66%] space-y-1.5">
            <span className="inline-block rounded-full bg-[#D5F108] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#090F1F]">
              {bannerAtual.badge}
            </span>
            <h1 className="font-[family-name:var(--font-display)] text-lg font-extrabold leading-tight text-white sm:text-xl">
              {bannerAtual.titulo}
            </h1>
            <p className="line-clamp-2 text-[11px] leading-snug text-white/80">
              {bannerAtual.subtitulo}
            </p>
            <span className="mt-1 inline-flex items-center gap-1 rounded-lg bg-[#01DA7F] px-3 py-1 text-[11px] font-extrabold text-[#090F1F]">
              {bannerAtual.cta}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-[#3EFFAE]/40 bg-[#121713] shadow-xl sm:h-32 sm:w-32">
            <Image
              src={bannerAtual.imagem}
              alt={bannerAtual.titulo}
              fill
              priority
              sizes="128px"
              className="object-cover"
            />
          </div>
        </Link>

        {/* Indicadores de Slide */}
        <div className="flex items-center justify-center gap-1.5 bg-[#121713]/85 py-1.5">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Ver destaque ${idx + 1}`}
              onClick={() => setSlideAtivo(idx)}
              className={cn(
                'h-1.5 rounded-full transition-all',
                idx === slideAtivo
                  ? 'w-5 bg-[#01DA7F]'
                  : 'w-1.5 bg-white/30 hover:bg-white/60',
              )}
            />
          ))}
        </div>
      </section>

      {/* 2. Sub-banners 50% / 50% */}
      <div className="grid grid-cols-2 gap-2.5">
        <Link
          href="/indicacoes"
          onClick={() => tocarCliqueBotao()}
          className="flex items-center justify-between gap-2 rounded-xl border border-[#01DA7F]/45 bg-gradient-to-br from-[#165C3F] via-[#178C5B] to-[#01DA7F]/85 p-3 transition hover:brightness-105"
        >
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D5F108]">
              Convide 1 amigo
            </span>
            <span className="block truncate font-[family-name:var(--font-display)] text-sm font-extrabold text-white">
              Ganhe {formatarBrl(bonusIndicacaoAtual)}
            </span>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#090F1F]/35 text-[#D5F108]">
            <Gift className="h-5 w-5" aria-hidden="true" />
          </span>
        </Link>

        <button
          type="button"
          onClick={() => {
            tocarCliqueBotao();
            abrirModalDeposito();
          }}
          className="flex items-center justify-between gap-2 rounded-xl border border-[#34414D] bg-gradient-to-br from-[#29353D] via-[#165C3F]/80 to-[#79AF0A]/75 p-3 text-left transition hover:brightness-105"
        >
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#3EFFAE]">
              Pix Instantâneo
            </span>
            <span className="block truncate font-[family-name:var(--font-display)] text-sm font-extrabold text-white">
              Saldo em BRL
            </span>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#090F1F]/35 text-[#01DA7F]">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* 3. Faixa de Avisos (Marquee) + Botão Busca */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-xl border border-[#34414D] bg-[#29353D] px-2.5">
            <Megaphone
              className="h-4 w-4 shrink-0 text-[#01DA7F]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="anim-marquee text-xs font-medium text-white/85">
                <span className="pr-10">
                  Bem-vindo ao Mico Mania! Depósitos via Pix automáticos • Indique amigos e ganhe {formatarBrl(bonusIndicacaoAtual)} em saldo real • 10 jogos originais em BRL (+18).
                </span>
                <span className="pr-10" aria-hidden="true">
                  Bem-vindo ao Mico Mania! Depósitos via Pix automáticos • Indique amigos e ganhe {formatarBrl(bonusIndicacaoAtual)} em saldo real • 10 jogos originais em BRL (+18).
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label={buscaAberta ? 'Fechar busca' : 'Buscar jogos'}
            onClick={() => {
              tocarCliqueBotao();
              setBuscaAberta((v) => !v);
            }}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#01DA7F] text-[#090F1F] transition hover:brightness-105"
          >
            {buscaAberta ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {buscaAberta && (
          <input
            type="search"
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            placeholder="Pesquisar jogo no Mico Mania..."
            aria-label="Pesquisar jogo"
            className="w-full rounded-xl border border-[#01DA7F]/60 bg-[#121713] px-3.5 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none"
          />
        )}
      </div>

      {/* 4. Mosaico de Ações Rápidas (4 Blocos idênticos à referência) */}
      <div className="grid grid-cols-3 grid-rows-2 gap-2">
        <Link
          href="/carteira"
          onClick={() => tocarCliqueBotao()}
          className="row-span-2 flex flex-col items-center justify-center gap-1 rounded-xl border border-[#34414D] bg-[#29353D] p-3 text-center transition hover:border-[#01DA7F]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#162229] text-[#01DA7F]">
            <ArrowDownToLine className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-xs font-bold text-white">Saque</span>
          <span className="text-[10px] text-white/55">Pix BRL</span>
        </Link>

        <Link
          href="/indicacoes"
          onClick={() => tocarCliqueBotao()}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#34414D] bg-[#2C3942] px-2 py-2.5 text-xs font-bold text-white transition hover:border-[#D5F108]"
        >
          <Gift className="h-4 w-4 text-[#D5F108]" aria-hidden="true" />
          <span>Indique</span>
        </Link>

        <button
          type="button"
          onClick={() => {
            tocarCliqueBotao();
            abrirModalDeposito();
          }}
          className="row-span-2 flex flex-col items-center justify-center gap-1 rounded-xl bg-gradient-to-b from-[#01DA7F] to-[#9BE308] p-3 text-center text-[#090F1F] shadow-[0_8px_20px_-8px_rgba(1,218,127,0.5)] transition hover:brightness-105"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#090F1F]/15">
            <Plus className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
          </span>
          <span className="text-xs font-extrabold">Depósito</span>
          <span className="text-[10px] font-bold opacity-80">Instantâneo</span>
        </button>

        <Link
          href="/indicacoes"
          onClick={() => tocarCliqueBotao()}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-2 py-2.5 text-xs font-extrabold text-[#090F1F] transition hover:brightness-95"
        >
          <Sparkles className="h-4 w-4 text-[#178C5B]" aria-hidden="true" />
          <span>Bônus</span>
        </Link>
      </div>

      {/* 5. Abas de Categorias com Ícones Circulares */}
      <div
        role="tablist"
        aria-label="Categorias de jogos"
        className="ocultar-scrollbar flex items-center justify-between gap-2 overflow-x-auto py-1"
      >
        {abas.map((aba) => {
          const Icone = aba.icone;
          const selecionada = categoriaAtiva === aba.id;
          return (
            <button
              key={aba.id}
              type="button"
              role="tab"
              aria-selected={selecionada}
              onClick={() => {
                tocarCliqueBotao();
                setCategoriaAtiva(aba.id);
              }}
              className="flex min-w-[64px] shrink-0 flex-col items-center gap-1.5 focus-visible:outline-none"
            >
              <span
                className={cn(
                  'flex h-11 w-11 items-center justify-center rounded-full border transition',
                  selecionada
                    ? 'border-[#01DA7F] bg-[#01DA7F] text-[#090F1F] shadow-[0_0_16px_rgba(1,218,127,0.45)]'
                    : 'border-[#34414D] bg-[#29353D] text-white/75 hover:border-[#01DA7F]/60 hover:text-white',
                )}
              >
                <Icone className="h-5 w-5" aria-hidden="true" />
              </span>
              <span
                className={cn(
                  'text-[11px] font-semibold',
                  selecionada ? 'text-[#01DA7F]' : 'text-white/65',
                )}
              >
                {aba.rotulo}
              </span>
            </button>
          );
        })}
      </div>

      {/* 6. Grade de Jogos Retrato 3:4 */}
      <section className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Flame className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
            <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-white">
              {tituloSecao}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              tocarCliqueBotao();
              setCategoriaAtiva('TODOS');
              setTermoBusca('');
            }}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#01DA7F] hover:underline"
          >
            Todos ({JOGOS_CATALOGO.length})
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {jogosFiltrados.length === 0 ? (
          <div className="rounded-xl border border-[#34414D] bg-[#29353D] p-6 text-center text-xs text-white/70">
            Nenhum jogo encontrado para esta seleção.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            {jogosFiltrados.map((jogo) => {
              const favoritado = favoritos.includes(jogo.id);
              return (
                <article key={jogo.href} className="group relative min-w-0">
                  <Link
                    href={jogo.href}
                    onClick={() => tocarCliqueBotao()}
                    className="relative block aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#34414D] bg-[#121713] transition hover:-translate-y-0.5 hover:border-[#01DA7F]"
                  >
                    <Image
                      src={jogo.imagem}
                      alt={jogo.titulo}
                      fill
                      sizes="(max-width: 520px) 33vw, 170px"
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090F1F]/95 via-transparent to-[#090F1F]/45" />

                    <span className="absolute left-1.5 top-1.5 rounded bg-[#090F1F]/80 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-[#D5F108] ring-1 ring-[#D5F108]/35">
                      {jogo.selo}
                    </span>

                    <span className="absolute inset-x-1.5 bottom-2 text-center font-[family-name:var(--font-display)] text-[11px] font-bold leading-tight text-white drop-shadow">
                      {jogo.titulo}
                    </span>
                  </Link>

                  <button
                    type="button"
                    aria-label={
                      favoritado
                        ? `Remover ${jogo.titulo} dos favoritos`
                        : `Favoritar ${jogo.titulo}`
                    }
                    onClick={() => alternarFavorito(jogo.id)}
                    className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white/80 backdrop-blur-sm transition hover:scale-110"
                  >
                    <Star
                      className={cn(
                        'h-3.5 w-3.5',
                        favoritado
                          ? 'fill-[#D5F108] text-[#D5F108]'
                          : 'text-white/70',
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 7. Rodapé Integrado ao App-Shell */}
      <footer className="mt-4 space-y-3 border-t border-[#34414D] pt-4 text-center text-[11px] text-white/55">
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-white/75">
          <Link href="/" className="hover:text-[#01DA7F]">
            Popular
          </Link>
          <Link href="/jogos/tigre-da-sorte" className="hover:text-[#01DA7F]">
            Slots
          </Link>
          <Link href="/jogos/crash" className="hover:text-[#01DA7F]">
            Crash
          </Link>
          <Link href="/indicacoes" className="hover:text-[#01DA7F]">
            Indique &amp; Ganhe
          </Link>
          <Link href="/carteira" className="hover:text-[#01DA7F]">
            Carteira Pix
          </Link>
        </div>

        <p className="leading-relaxed">
          +18 • Mico Mania • Jogue com responsabilidade. Todos os jogos são
          liquidados exclusivamente em Reais (BRL).
        </p>
        <p className="font-mono text-[10px] text-white/40">
          © 2026 Mico Mania • Plataforma em BRL
        </p>
      </footer>

      {/* 8. Widget Flutuante Promocional (fechável) */}
      {mostrarFlutuante && (
        <div className="fixed bottom-20 right-3 z-30 flex items-center gap-1.5 rounded-2xl border border-[#01DA7F]/60 bg-[#29353D]/95 p-2 shadow-2xl backdrop-blur-md">
          <Link
            href="/indicacoes"
            onClick={() => tocarCliqueBotao()}
            className="flex items-center gap-2 pr-1"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#01DA7F] text-[#090F1F]">
              <Gift className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block text-[10px] font-bold uppercase text-[#D5F108]">
                Indique
              </span>
              <span className="block text-xs font-extrabold text-white">
                +{formatarBrl(bonusIndicacaoAtual)}
              </span>
            </div>
          </Link>
          <button
            type="button"
            aria-label="Fechar aviso de bônus"
            onClick={() => setMostrarFlutuante(false)}
            className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
