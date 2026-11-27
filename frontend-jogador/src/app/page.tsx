'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Flame, Sparkles, Wallet } from 'lucide-react';
import {
  Badge,
  Cartao,
  classesBotao,
  Esqueleto,
  type VarianteBadge,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  obterRegrasCacaNiquel,
  obterRegrasCampoMinado,
  obterRegrasCrash,
  obterRegrasDado,
  obterRegrasRoleta,
  obterRegrasTigre,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarMultiplicador,
  formatarPercentual,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import { tocarCliqueBotao } from '@/utilitarios/somJogo';

interface MetricasJogoLobby {
  titulo: string;
  descricao: string;
  rtp: string;
  rtpNumero: number;
  apostaMin: string;
  tetoPremio: string;
}

type CategoriaFiltro = 'TODOS' | 'SLOTS' | 'INSTANTANEOS' | 'MESA';

const PADROES_METRICAS: Record<
  'tigre' | 'crash' | 'campoMinado' | 'slot' | 'roleta' | 'dado',
  MetricasJogoLobby
> = {
  tigre: {
    titulo: 'Tigre da Sorte 3×3',
    descricao:
      'Grade 3×3 com 5 linhas, símbolo WILD coringa e multiplicador Bônus Tela Cheia 10×.',
    rtp: formatarPercentual(96.86, 2),
    rtpNumero: 96.86,
    apostaMin: formatarBrl(0.5),
    tetoPremio: formatarMultiplicador(2500),
  },
  crash: {
    titulo: 'Crash Foguete',
    descricao:
      'Multiplicador exponencial em tempo real com cashout manual ou automático e compromisso SHA-256 pré-voo.',
    rtp: formatarPercentual(90, 2),
    rtpNumero: 90,
    apostaMin: formatarBrl(1),
    tetoPremio: formatarMultiplicador(10_000),
  },
  campoMinado: {
    titulo: 'Campo Minado 5×5',
    descricao:
      'Tabuleiro 5×5 com 1 a 24 minas configuráveis, cashout a qualquer momento e hash SHA-256 pré-rodada.',
    rtp: formatarPercentual(95, 2),
    rtpNumero: 95,
    apostaMin: formatarBrl(1),
    tetoPremio: formatarMultiplicador(100_000),
  },
  slot: {
    titulo: 'Caça-Níquel 777',
    descricao:
      'Máquina oficial do Mico Mania com 3 rolos clássicos e combinação máxima no trio 777.',
    rtp: formatarPercentual(97.05, 2),
    rtpNumero: 97.05,
    apostaMin: formatarBrl(1),
    tetoPremio: formatarMultiplicador(500),
  },
  roleta: {
    titulo: 'Roleta Europeia',
    descricao:
      'Cilindro tradicional de 37 casas (0 a 36) com apostas em cor, paridade, dúzias, colunas e pleno.',
    rtp: formatarPercentual(97.3, 2),
    rtpNumero: 97.3,
    apostaMin: formatarBrl(1),
    tetoPremio: formatarMultiplicador(36),
  },
  dado: {
    titulo: 'Dado Justo',
    descricao:
      'Escolha o alvo de 2 a 98, ajuste sua probabilidade em tempo real e lance entre 0.00 e 99.99.',
    rtp: formatarPercentual(98, 2),
    rtpNumero: 98,
    apostaMin: formatarBrl(1),
    tetoPremio: formatarMultiplicador(49),
  },
};

export default function PaginaLobby() {
  const { usuario } = useAutenticacao();
  const [metricas, setMetricas] = useState(PADROES_METRICAS);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [categoriaAtiva, setCategoriaAtiva] = useState<CategoriaFiltro>('TODOS');

  useEffect(() => {
    let ativo = true;
    void Promise.allSettled([
      obterRegrasTigre(),
      obterRegrasCrash(),
      obterRegrasCampoMinado(),
      obterRegrasCacaNiquel(),
      obterRegrasRoleta(),
      obterRegrasDado(),
    ])
      .then(
        ([
          resTigre,
          resCrash,
          resCampoMinado,
          resSlot,
          resRoleta,
          resDado,
        ]) => {
          if (!ativo) return;
          setMetricas((atual) => ({
            tigre:
              resTigre.status === 'fulfilled'
                ? {
                    titulo: resTigre.value.nomeExibicao || atual.tigre.titulo,
                    descricao:
                      resTigre.value.descricaoRegras || atual.tigre.descricao,
                    rtpNumero: resTigre.value.rtpTeoricoPercentual,
                    rtp: formatarPercentual(
                      resTigre.value.rtpTeoricoPercentual,
                      2,
                    ),
                    apostaMin: formatarBrl(resTigre.value.limitesAposta.minima),
                    tetoPremio: formatarMultiplicador(
                      resTigre.value.multiplicadorMaximoTotal,
                    ),
                  }
                : atual.tigre,
            crash:
              resCrash.status === 'fulfilled'
                ? {
                    titulo: resCrash.value.nomeExibicao || atual.crash.titulo,
                    descricao:
                      resCrash.value.descricaoRegras || atual.crash.descricao,
                    rtpNumero: resCrash.value.rtpTeoricoPercentual,
                    rtp: formatarPercentual(
                      resCrash.value.rtpTeoricoPercentual,
                      2,
                    ),
                    apostaMin: formatarBrl(resCrash.value.limitesAposta.minima),
                    tetoPremio: formatarMultiplicador(
                      resCrash.value.multiplicadorMaximo,
                    ),
                  }
                : atual.crash,
          campoMinado:
            resCampoMinado.status === 'fulfilled'
              ? {
                  titulo:
                    resCampoMinado.value.nomeExibicao ||
                    atual.campoMinado.titulo,
                  descricao:
                    resCampoMinado.value.descricaoRegras ||
                    atual.campoMinado.descricao,
                  rtpNumero: resCampoMinado.value.rtpTeoricoPercentual,
                  rtp: formatarPercentual(
                    resCampoMinado.value.rtpTeoricoPercentual,
                    2,
                  ),
                  apostaMin: formatarBrl(
                    resCampoMinado.value.limitesAposta.minima,
                  ),
                  tetoPremio: formatarMultiplicador(
                    resCampoMinado.value.multiplicadorMaximoTeto,
                  ),
                }
              : atual.campoMinado,
          slot:
            resSlot.status === 'fulfilled'
              ? {
                  titulo: resSlot.value.nomeExibicao || atual.slot.titulo,
                  descricao:
                    resSlot.value.descricaoRegras || atual.slot.descricao,
                  rtpNumero: resSlot.value.rtpTeoricoPercentual,
                  rtp: formatarPercentual(resSlot.value.rtpTeoricoPercentual, 2),
                  apostaMin: formatarBrl(resSlot.value.limitesAposta.minima),
                  tetoPremio: formatarMultiplicador(
                    resSlot.value.tabelaPagamentos[0]
                      ?.multiplicadorRetornoTotal ?? 500,
                  ),
                }
              : atual.slot,
          roleta:
            resRoleta.status === 'fulfilled'
              ? {
                  titulo: resRoleta.value.nomeExibicao || atual.roleta.titulo,
                  descricao:
                    resRoleta.value.descricaoRegras || atual.roleta.descricao,
                  rtpNumero: resRoleta.value.rtpTeoricoPercentual,
                  rtp: formatarPercentual(
                    resRoleta.value.rtpTeoricoPercentual,
                    2,
                  ),
                  apostaMin: formatarBrl(resRoleta.value.limitesAposta.minima),
                  tetoPremio: formatarMultiplicador(
                    resRoleta.value.tiposAposta.find((t) => t.tipo === 'PLENO')
                      ?.multiplicadorRetornoTotal ?? 36,
                  ),
                }
              : atual.roleta,
          dado:
            resDado.status === 'fulfilled'
              ? {
                  titulo: resDado.value.nomeExibicao || atual.dado.titulo,
                  descricao:
                    resDado.value.descricaoRegras || atual.dado.descricao,
                  rtpNumero: resDado.value.rtpTeoricoAlvoPercentual,
                  rtp: formatarPercentual(
                    resDado.value.rtpTeoricoAlvoPercentual,
                    2,
                  ),
                  apostaMin: formatarBrl(resDado.value.limitesAposta.minima),
                  tetoPremio: formatarMultiplicador(
                    resDado.value.rtpTeoricoAlvoPercentual / 100 / 0.02,
                  ),
                }
              : atual.dado,
        }));
      })
      .finally(() => {
        if (ativo) setCarregandoRegras(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  const jogosCatalogo = [
    {
      href: '/jogos/tigre-da-sorte',
      categoria: 'SLOTS' as const,
      rotuloCategoria: 'Slots & 3×3',
      selo: 'EM ALTA',
      seloVariante: 'jogo' as VarianteBadge,
      destaquePrincipal: true,
      imagem: '/imagens/jogo-tigre-da-sorte.jpg',
      ...metricas.tigre,
    },
    {
      href: '/jogos/crash',
      categoria: 'INSTANTANEOS' as const,
      rotuloCategoria: 'Crash & Minas',
      selo: 'NOVO • MULTIPLICADOR',
      seloVariante: 'jogo' as VarianteBadge,
      destaquePrincipal: false,
      imagem: '/imagens/jogo-crash.jpg',
      ...metricas.crash,
    },
    {
      href: '/jogos/campo-minado',
      categoria: 'INSTANTANEOS' as const,
      rotuloCategoria: 'Crash & Minas',
      selo: 'ESTRATÉGIA',
      seloVariante: 'ouro' as VarianteBadge,
      destaquePrincipal: false,
      imagem: '/imagens/jogo-campo-minado.jpg',
      ...metricas.campoMinado,
    },
    {
      href: '/jogos/caca-niquel',
      categoria: 'SLOTS' as const,
      rotuloCategoria: 'Slots & 3×3',
      selo: `JACKPOT ${metricas.slot.tetoPremio}`,
      seloVariante: 'ouro' as VarianteBadge,
      destaquePrincipal: false,
      imagem: '/imagens/jogo-caca-niquel.jpg',
      ...metricas.slot,
    },
    {
      href: '/jogos/roleta',
      categoria: 'MESA' as const,
      rotuloCategoria: 'Mesa & Precisão',
      selo: 'MESA CLÁSSICA',
      seloVariante: 'positivo' as VarianteBadge,
      destaquePrincipal: false,
      imagem: '/imagens/jogo-roleta-europeia.jpg',
      ...metricas.roleta,
    },
    {
      href: '/jogos/dado-justo',
      categoria: 'MESA' as const,
      rotuloCategoria: 'Mesa & Precisão',
      selo: 'PRECISÃO',
      seloVariante: 'neutro' as VarianteBadge,
      destaquePrincipal: false,
      imagem: '/imagens/jogo-dado-justo.jpg',
      ...metricas.dado,
    },
  ];

  const jogosFiltrados =
    categoriaAtiva === 'TODOS'
      ? jogosCatalogo
      : jogosCatalogo.filter((j) => j.categoria === categoriaAtiva);

  const maiorRtpNumero = Math.max(
    metricas.tigre.rtpNumero,
    metricas.crash.rtpNumero,
    metricas.campoMinado.rtpNumero,
    metricas.slot.rtpNumero,
    metricas.roleta.rtpNumero,
    metricas.dado.rtpNumero,
  );

  const abasCategorias: Array<{
    id: CategoriaFiltro;
    rotulo: string;
    total: number;
  }> = [
    { id: 'TODOS', rotulo: 'Todos', total: jogosCatalogo.length },
    {
      id: 'SLOTS',
      rotulo: 'Slots & 3×3',
      total: jogosCatalogo.filter((j) => j.categoria === 'SLOTS').length,
    },
    {
      id: 'INSTANTANEOS',
      rotulo: 'Crash & Minas',
      total: jogosCatalogo.filter((j) => j.categoria === 'INSTANTANEOS').length,
    },
    {
      id: 'MESA',
      rotulo: 'Mesa & Precisão',
      total: jogosCatalogo.filter((j) => j.categoria === 'MESA').length,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero Editorial Compacto */}
      <Cartao
        variante="destaque"
        preenchimento="lg"
        className="anim-entrada relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-amber-400/10 blur-2xl"
        />

        <div className="relative grid items-center gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 lg:col-span-7">
            <Badge variante="ouro" className="px-3 py-1 tracking-[0.14em]">
              <Flame className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
              SALÃO OFICIAL • JOGOS EM BRL
            </Badge>

            <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold leading-[1.08] tracking-tight text-[#fff9f0] sm:text-4xl lg:text-[2.65rem]">
              Gire, aposte e vibre com o{' '}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-orange-400 bg-clip-text text-transparent">
                Mico Mania
              </span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#c9beb0] sm:text-base">
              Seis mesas originais em Reais com regras transparentes, animação
              fluida a cada rodada e movimentação via Pix direto na sua carteira.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/jogos/tigre-da-sorte"
                onClick={() => tocarCliqueBotao()}
                className={classesBotao({ variante: 'jogo', tamanho: 'lg' })}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Jogar Tigre da Sorte
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              {usuario ? (
                <Link
                  href="/carteira"
                  onClick={() => tocarCliqueBotao()}
                  className={classesBotao({
                    variante: 'secundario',
                    tamanho: 'lg',
                  })}
                >
                  <Wallet
                    className="h-4 w-4 text-emerald-400"
                    aria-hidden="true"
                  />
                  Carteira • {formatarBrl(usuario.saldoDisponivel)}
                </Link>
              ) : (
                <Link
                  href="/cadastro"
                  onClick={() => tocarCliqueBotao()}
                  className={classesBotao({
                    variante: 'secundario',
                    tamanho: 'lg',
                  })}
                >
                  Criar Conta (+18)
                </Link>
              )}
            </div>
          </div>

          <div className="flex min-w-0 justify-center lg:col-span-5 lg:justify-end">
            <div className="overflow-hidden rounded-2xl border border-amber-400/35 bg-[#120f0d] p-1.5 shadow-2xl">
              <Image
                src="/imagens/mico-mania.jpg"
                alt="Mascote Mico Mania"
                width={320}
                height={320}
                priority
                className="h-auto w-full max-w-[220px] rounded-xl object-cover sm:max-w-[250px]"
              />
            </div>
          </div>
        </div>
      </Cartao>

      {/* Faixa de Destaques da Casa */}
      <Cartao variante="padrao" preenchimento="sm">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:divide-x sm:divide-[#26201b]">
          <div className="px-2">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-[#9e9386]">
              Catálogo
            </span>
            <span className="font-[family-name:var(--font-display)] text-lg font-bold text-amber-300">
              6 Jogos Originais
            </span>
          </div>

          <div className="px-2 sm:pl-5">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-[#9e9386]">
              Movimentação
            </span>
            <span className="font-[family-name:var(--font-display)] text-lg font-bold text-emerald-400">
              Pix Instantâneo
            </span>
          </div>

          <div className="px-2 sm:pl-5">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-[#9e9386]">
              Teto no Tigre
            </span>
            {carregandoRegras ? (
              <Esqueleto className="mt-1.5 h-6 w-24" />
            ) : (
              <span className="tabular-nums font-[family-name:var(--font-display)] text-lg font-bold text-[#f6f1e9]">
                Até {metricas.tigre.tetoPremio}
              </span>
            )}
          </div>

          <div className="px-2 sm:pl-5">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-[#9e9386]">
              Retorno Teórico
            </span>
            {carregandoRegras ? (
              <Esqueleto className="mt-1.5 h-6 w-20" />
            ) : (
              <span className="tabular-nums font-[family-name:var(--font-display)] text-lg font-bold text-amber-200">
                Até {formatarPercentual(maiorRtpNumero, 2)}
              </span>
            )}
          </div>
        </div>
      </Cartao>

      {/* Salão de Jogos com Filtros por Categoria */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#f6f1e9]">
              Salão de Jogos
            </h2>
            <p className="text-xs text-[#9e9386]">
              Escolha sua modalidade favorita e acompanhe cada rodada em tempo
              real.
            </p>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Categorias de jogos"
              className="flex max-w-full flex-wrap rounded-xl border border-[#2a231e] bg-[#12100e] p-1"
            >
              {abasCategorias.map((aba) => {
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
                    className={cn(
                      'relative rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 sm:px-3',
                      selecionada
                        ? 'text-stone-950'
                        : 'text-[#b5aa9c] hover:text-white',
                    )}
                  >
                    {selecionada && (
                      <motion.span
                        layoutId="aba-categoria-ativa"
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded-lg bg-gradient-to-b from-[#f7c948] to-[#e0a31a]"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <span>{aba.rotulo}</span>
                      <span
                        className={cn(
                          'tabular-nums font-mono text-[10px]',
                          selecionada ? 'text-stone-900/80' : 'text-[#7c7267]',
                        )}
                      >
                        {aba.total}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <Link
              href="/carteira"
              className="text-xs font-semibold text-amber-300 transition hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
            >
              Gerenciar saldo &amp; saques →
            </Link>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {jogosFiltrados.map((jogo, idx) => (
            <motion.article
              key={jogo.href}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.26,
                delay: idx * 0.04,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="min-w-0"
            >
              <Cartao
                variante="padrao"
                preenchimento="nenhum"
                className="group flex h-full flex-col justify-between overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:border-amber-400/45"
              >
                <div>
                  <div className="brilho-carta relative aspect-[16/10] w-full overflow-hidden bg-[#0a0807]">
                    <Image
                      src={jogo.imagem}
                      alt={jogo.titulo}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#12100e] via-[#12100e]/15 to-transparent" />

                    <Badge
                      variante={jogo.seloVariante}
                      className="absolute left-3 top-3 text-[10px] font-extrabold uppercase tracking-wider"
                    >
                      {jogo.selo}
                    </Badge>

                    {carregandoRegras ? (
                      <Esqueleto className="absolute right-3 top-3 h-5 w-20 rounded-full" />
                    ) : (
                      <Badge
                        variante="positivo"
                        className="tabular-nums absolute right-3 top-3 bg-[#09120e]/85 font-mono"
                      >
                        RTP {jogo.rtp}
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-4 p-5 pb-0 sm:p-6 sm:pb-0">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/80">
                        {jogo.rotuloCategoria}
                      </span>
                      <h3 className="mt-0.5 font-[family-name:var(--font-display)] text-xl font-bold text-[#f6f1e9]">
                        {jogo.titulo}
                      </h3>
                      <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm leading-relaxed text-[#b5aa9c]">
                        {jogo.descricao}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#241e19] bg-[#0d0b09] p-3 text-xs">
                      <div>
                        <span className="block text-[11px] text-[#9e9386]">
                          Aposta mínima
                        </span>
                        {carregandoRegras ? (
                          <Esqueleto className="mt-1 h-4 w-16" />
                        ) : (
                          <span className="tabular-nums font-mono font-semibold text-[#f6f1e9]">
                            {jogo.apostaMin}
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="block text-[11px] text-[#9e9386]">
                          Multiplicador máximo
                        </span>
                        {carregandoRegras ? (
                          <Esqueleto className="ml-auto mt-1 h-4 w-16" />
                        ) : (
                          <span className="tabular-nums font-mono font-semibold text-amber-300">
                            {jogo.tetoPremio}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <Link
                    href={jogo.href}
                    onClick={() => tocarCliqueBotao()}
                    className={classesBotao({
                      variante: jogo.destaquePrincipal ? 'jogo' : 'secundario',
                      tamanho: 'lg',
                      larguraTotal: true,
                      className: jogo.destaquePrincipal
                        ? undefined
                        : 'border-amber-400/25 text-amber-100 group-hover:border-amber-400/70 group-hover:bg-amber-400 group-hover:text-stone-950',
                    })}
                  >
                    Jogar {jogo.titulo}
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </Cartao>
            </motion.article>
          ))}
        </div>
      </section>
    </div>
  );
}
