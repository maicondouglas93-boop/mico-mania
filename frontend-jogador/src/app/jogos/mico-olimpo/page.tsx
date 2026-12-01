'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Flame,
  History,
  Info,
  Pause,
  Play,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAudioJogo } from '@/audio/useAudioJogo';
import { CelebracaoPremio, ValorAnimado } from '@/componentes/CelebracaoPremio';
import { ControlesAposta } from '@/componentes/ControlesAposta';
import { ModalPalcoJogo } from '@/componentes/ModalPalcoJogo';
import {
  IconeSimboloMicoOlimpo,
  RetratoMicoRei,
} from '@/componentes/SimbolosMicoOlimpoSvg';
import {
  Alerta,
  Botao,
  CabecalhoCartao,
  Cartao,
  classesBotao,
  Esqueleto,
  EsqueletoTabela,
  EstadoVazio,
  Modal,
  TituloCartao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  CelulaMicoOlimpo,
  ErroApi,
  girarBonusMicoOlimpo,
  girarMicoOlimpo,
  listarHistoricoMicoOlimpo,
  ModoHistoricoMicoOlimpo,
  obterEstadoMicoOlimpo,
  obterRegrasMicoOlimpo,
  RegrasMicoOlimpo,
  ResultadoGiroMotorOlimpo,
  ResumoSaldo,
  RodadaMicoOlimpoRegistro,
  SessaoBonusMicoOlimpoPublica,
} from '@/servicos/api';
import {
  formatarBrl,
  formatarDataHora,
  formatarMultiplicador,
} from '@/servicos/formatacao';
import { cn } from '@/utilitarios/cn';
import {
  tocarBonusOlimpo,
  tocarCascataOlimpo,
  tocarCliqueBotao,
  tocarDerrotaSuave,
  tocarFicha,
  tocarGiroSlot,
  tocarMoedas,
  tocarParadaRolo,
  tocarRaioOlimpo,
  tocarSelecao,
  tocarVitoria,
} from '@/utilitarios/somJogo';

const ATALHOS_VALOR = [0.5, 1, 5, 10, 25, 50];
const OPCOES_AUTO_GIRO = [5, 10, 25, 50];

const GRADE_PREVIEW_OLIMPO: CelulaMicoOlimpo[] = [
  { simbolo: 'COROA_SOLAR' },
  { simbolo: 'GEMA_RUBI' },
  { simbolo: 'SCATTER_MICO_REI' },
  { simbolo: 'ANEL_TROVAO' },
  { simbolo: 'GEMA_SAFIRA' },
  { simbolo: 'AMPULHETA_ASTRAL' },
  { simbolo: 'GEMA_AMETISTA' },
  { simbolo: 'CALICE_ESMERALDA' },
  { simbolo: 'MULTIPLICADOR', multiplicador: 15 },
  { simbolo: 'GEMA_ESMERALDA' },
  { simbolo: 'COROA_SOLAR' },
  { simbolo: 'GEMA_AMBAR' },
  { simbolo: 'GEMA_RUBI' },
  { simbolo: 'ANEL_TROVAO' },
  { simbolo: 'GEMA_SAFIRA' },
  { simbolo: 'SCATTER_MICO_REI' },
  { simbolo: 'GEMA_AMETISTA' },
  { simbolo: 'CALICE_ESMERALDA' },
  { simbolo: 'AMPULHETA_ASTRAL' },
  { simbolo: 'MULTIPLICADOR', multiplicador: 100 },
  { simbolo: 'GEMA_ESMERALDA' },
  { simbolo: 'COROA_SOLAR' },
  { simbolo: 'GEMA_AMBAR' },
  { simbolo: 'GEMA_RUBI' },
  { simbolo: 'ANEL_TROVAO' },
  { simbolo: 'SCATTER_MICO_REI' },
  { simbolo: 'GEMA_SAFIRA' },
  { simbolo: 'CALICE_ESMERALDA' },
  { simbolo: 'GEMA_AMETISTA' },
  { simbolo: 'COROA_SOLAR' },
];

const ROTULOS_SIMBOLOS: Record<string, string> = {
  COROA_SOLAR: 'Coroa Solar',
  AMPULHETA_ASTRAL: 'Ampulheta Astral',
  ANEL_TROVAO: 'Anel do Trovão',
  CALICE_ESMERALDA: 'Cálice Real',
  GEMA_RUBI: 'Gema Rubi',
  GEMA_AMETISTA: 'Gema Ametista',
  GEMA_SAFIRA: 'Gema Safira',
  GEMA_ESMERALDA: 'Gema Esmeralda',
  GEMA_AMBAR: 'Gema Âmbar',
  SCATTER_MICO_REI: 'Mico Rei',
  MULTIPLICADOR: 'Orbe Multiplicador',
};

function esperarMs(ms: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

type FaseGradeOlimpo =
  | 'PARADA'
  | 'GIRANDO'
  | 'CAINDO'
  | 'DESTACANDO'
  | 'EXPLODINDO'
  | 'RAIO';

const TODAS_POSICOES_OLIMPO = Array.from({ length: 30 }, (_, i) => i);

const SIMBOLOS_ROLAGEM_VISUAL: CelulaMicoOlimpo[] = [
  { simbolo: 'COROA_SOLAR' },
  { simbolo: 'AMPULHETA_ASTRAL' },
  { simbolo: 'ANEL_TROVAO' },
  { simbolo: 'CALICE_ESMERALDA' },
  { simbolo: 'GEMA_RUBI' },
  { simbolo: 'GEMA_AMETISTA' },
  { simbolo: 'GEMA_SAFIRA' },
  { simbolo: 'GEMA_ESMERALDA' },
  { simbolo: 'GEMA_AMBAR' },
  { simbolo: 'SCATTER_MICO_REI' },
  { simbolo: 'MULTIPLICADOR', multiplicador: 2 },
  { simbolo: 'MULTIPLICADOR', multiplicador: 5 },
  { simbolo: 'MULTIPLICADOR', multiplicador: 10 },
];

function gerarGradeRolagem(anterior: CelulaMicoOlimpo[]): CelulaMicoOlimpo[] {
  const proxima: CelulaMicoOlimpo[] = new Array(30);
  for (let col = 0; col < 6; col += 1) {
    for (let row = 4; row >= 1; row -= 1) {
      proxima[row * 6 + col] =
        anterior[(row - 1) * 6 + col] ?? SIMBOLOS_ROLAGEM_VISUAL[0]!;
    }
    const sorteado =
      SIMBOLOS_ROLAGEM_VISUAL[
        Math.floor(Math.random() * SIMBOLOS_ROLAGEM_VISUAL.length)
      ]!;
    proxima[col] = { ...sorteado };
  }
  return proxima;
}

export default function PaginaMicoOlimpo() {
  useAudioJogo('mico-olimpo');
  const { usuario, token, atualizarSaldoLocal } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [regras, setRegras] = useState<RegrasMicoOlimpo | null>(null);
  const [carregandoRegras, setCarregandoRegras] = useState(true);
  const [valorApostado, setValorApostado] = useState('2');
  const [modoTurbo, setModoTurbo] = useState(false);

  const [gradeVisivel, setGradeVisivel] = useState<CelulaMicoOlimpo[]>(
    GRADE_PREVIEW_OLIMPO,
  );
  const [faseGrade, setFaseGrade] = useState<FaseGradeOlimpo>('PARADA');
  const [geracaoQueda, setGeracaoQueda] = useState(0);
  const [posicoesCaindo, setPosicoesCaindo] = useState<Set<number>>(
    () => new Set(),
  );
  const [posicoesExplodindo, setPosicoesExplodindo] = useState<Set<number>>(
    () => new Set(),
  );
  const [flashRaio, setFlashRaio] = useState(false);
  const [posicoesDestacadas, setPosicoesDestacadas] = useState<Set<number>>(
    () => new Set(),
  );
  const [orbesAtivos, setOrbesAtivos] = useState<Set<number>>(() => new Set());
  const [girando, setGirando] = useState(false);
  const [etapaTexto, setEtapaTexto] = useState<string | null>(null);
  const [estadoMicoRei, setEstadoMicoRei] = useState<
    'idle' | 'raio' | 'bonus' | 'vitoria'
  >('idle');

  const [ganhoRodadaAtual, setGanhoRodadaAtual] = useState(0);
  const [ultimoPremio, setUltimoPremio] = useState(0);
  const [mensagemGrandePremio, setMensagemGrandePremio] = useState<
    string | null
  >(null);
  const [mostrarCelebracao, setMostrarCelebracao] = useState(false);
  const [epico, setEpico] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [sessaoBonus, setSessaoBonus] =
    useState<SessaoBonusMicoOlimpoPublica | null>(null);
  const [overlayBonus, setOverlayBonus] = useState<
    | null
    | { tipo: 'ENTRADA'; rodadas: number }
    | {
        tipo: 'SAIDA';
        rodadasTotais: number;
        multiplicadorFinal: number;
        ganhoTotal: number;
      }
  >(null);

  const [autoGiroTotal, setAutoGiroTotal] = useState(10);
  const [autoGiroRestante, setAutoGiroRestante] = useState(0);
  const autoGiroAtivoRef = useRef(false);

  const [modalRegrasAberto, setModalRegrasAberto] = useState(false);
  const [filtroHistorico, setFiltroHistorico] =
    useState<ModoHistoricoMicoOlimpo>('TODOS');
  const [historico, setHistorico] = useState<RodadaMicoOlimpoRegistro[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  const montadoRef = useRef(true);
  const saldoPendenteRef = useRef<ResumoSaldo | null>(null);
  const girandoRef = useRef(false);
  const intervaloRolagemRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  const pararRolagemVisual = useCallback(() => {
    if (intervaloRolagemRef.current) {
      clearInterval(intervaloRolagemRef.current);
      intervaloRolagemRef.current = null;
    }
  }, []);

  const aplicarSaldoPendente = useCallback(() => {
    if (saldoPendenteRef.current) {
      atualizarSaldoLocal(saldoPendenteRef.current);
      saldoPendenteRef.current = null;
    }
  }, [atualizarSaldoLocal]);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      autoGiroAtivoRef.current = false;
      pararRolagemVisual();
      aplicarSaldoPendente();
    };
  }, [aplicarSaldoPendente, pararRolagemVisual]);

  const carregarHistorico = useCallback(
    async (modo: ModoHistoricoMicoOlimpo = filtroHistorico) => {
      if (!token) return;
      setCarregandoHistorico(true);
      try {
        const dados = await listarHistoricoMicoOlimpo(token, 1, 10, modo);
        if (montadoRef.current) {
          setHistorico(dados.itens);
        }
      } catch {
        // Silencioso no carregamento inicial
      } finally {
        if (montadoRef.current) {
          setCarregandoHistorico(false);
        }
      }
    },
    [token, filtroHistorico],
  );

  useEffect(() => {
    let ativo = true;
    void obterRegrasMicoOlimpo()
      .then((dados) => {
        if (!ativo) return;
        setRegras(dados);
        setValorApostado((atual) => {
          const n = Number(atual);
          if (!Number.isFinite(n) || n < dados.limitesAposta.minima) {
            return String(Math.max(dados.limitesAposta.minima, 2));
          }
          return atual;
        });
      })
      .catch(() => {
        if (ativo) {
          setErro('Não foi possível carregar as regras do Mico Olimpo.');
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
      setSessaoBonus(null);
      setHistorico([]);
      return;
    }

    let ativo = true;
    void obterEstadoMicoOlimpo(token)
      .then((res) => {
        if (!ativo) return;
        setSessaoBonus(res.sessaoBonusAtiva);
        if (res.sessaoBonusAtiva) {
          setEstadoMicoRei('bonus');
          setValorApostado(String(res.sessaoBonusAtiva.valorApostaBase));
        }
      })
      .catch(() => {
        // Silencioso
      });

    void carregarHistorico(filtroHistorico);
    return () => {
      ativo = false;
    };
  }, [token, carregarHistorico, filtroHistorico]);

  const reproduzirCascatas = useCallback(
    async (
      resultado: ResultadoGiroMotorOlimpo,
      sessaoApos: SessaoBonusMicoOlimpoPublica | null,
      sessaoAntes: SessaoBonusMicoOlimpoPublica | null,
    ) => {
      const destaqueMs = modoTurbo ? 220 : 460;
      const explosaoMs = modoTurbo ? 150 : 260;
      const quedaCascataMs = modoTurbo ? 200 : 380;

      // 1. Queda inicial em cascata coluna por coluna
      setGanhoRodadaAtual(0);
      setPosicoesDestacadas(new Set());
      setPosicoesExplodindo(new Set());
      setOrbesAtivos(new Set());
      setFlashRaio(false);
      setMensagemGrandePremio(null);
      setGradeVisivel(resultado.gradeInicial);
      setPosicoesCaindo(new Set(TODAS_POSICOES_OLIMPO));
      setGeracaoQueda((g) => g + 1);
      setFaseGrade('CAINDO');
      tocarParadaRolo(0);

      setTimeout(() => {
        if (montadoRef.current) tocarParadaRolo(1);
      }, modoTurbo ? 60 : 120);
      setTimeout(() => {
        if (montadoRef.current) tocarParadaRolo(2);
      }, modoTurbo ? 120 : 240);

      await esperarMs(modoTurbo ? 240 : 520);
      if (!montadoRef.current) return;

      let acumuladoCascatas = 0;

      // 2. Cascatas: destaque -> explosão -> queda por gravidade e reposição pelo topo
      for (let i = 0; i < resultado.etapas.length; i += 1) {
        const etapa = resultado.etapas[i]!;
        if (!montadoRef.current) return;

        const setEliminadas = new Set(etapa.posicoesEliminadas);
        setGradeVisivel(etapa.gradeAntes);
        setPosicoesCaindo(new Set());
        setPosicoesExplodindo(new Set());
        setPosicoesDestacadas(setEliminadas);
        setFaseGrade('DESTACANDO');

        acumuladoCascatas += etapa.ganhoEtapaCentavos / 100;
        setGanhoRodadaAtual(acumuladoCascatas);

        const resumoComb = etapa.combinacoes
          .map(
            (c) =>
              `${c.quantidade}× ${ROTULOS_SIMBOLOS[c.simbolo] ?? c.simbolo}`,
          )
          .join(' • ');
        setEtapaTexto(`Cascata ${etapa.indiceEtapa}: ${resumoComb}`);
        tocarCascataOlimpo(etapa.indiceEtapa);

        await esperarMs(destaqueMs);
        if (!montadoRef.current) return;

        setPosicoesExplodindo(setEliminadas);
        setFaseGrade('EXPLODINDO');

        await esperarMs(explosaoMs);
        if (!montadoRef.current) return;

        const proximaGrade =
          resultado.etapas[i + 1]?.gradeAntes ?? resultado.gradeFinal;
        const proximasCaindo = new Set<number>();
        for (let col = 0; col < 6; col += 1) {
          let maiorLinha = -1;
          for (const pos of etapa.posicoesEliminadas) {
            if (pos % 6 === col) {
              const row = Math.floor(pos / 6);
              if (row > maiorLinha) maiorLinha = row;
            }
          }
          if (maiorLinha >= 0) {
            for (let row = 0; row <= maiorLinha; row += 1) {
              proximasCaindo.add(row * 6 + col);
            }
          }
        }

        setPosicoesDestacadas(new Set());
        setPosicoesExplodindo(new Set());
        setGradeVisivel(proximaGrade);
        setPosicoesCaindo(proximasCaindo);
        setGeracaoQueda((g) => g + 1);
        setFaseGrade('CAINDO');
        tocarParadaRolo(2);

        await esperarMs(quedaCascataMs);
      }

      if (!montadoRef.current) return;
      setPosicoesCaindo(new Set());
      setPosicoesExplodindo(new Set());
      setPosicoesDestacadas(new Set());
      setGradeVisivel(resultado.gradeFinal);

      // 3. Impacto dos orbes multiplicadores com raio do Mico Rei
      if (resultado.ganhoCascatasCentavos > 0 && resultado.somaOrbesGiro > 0) {
        setEstadoMicoRei('raio');
        setFlashRaio(true);
        setFaseGrade('RAIO');
        setOrbesAtivos(
          new Set(resultado.orbesMultiplicadores.map((o) => o.posicao)),
        );
        tocarRaioOlimpo();
        setEtapaTexto(
          `Raio do Mico Rei! ${formatarBrl(resultado.ganhoCascatasCentavos / 100)} × ${resultado.multiplicadorAplicado}×`,
        );
        await esperarMs(modoTurbo ? 300 : 680);
        if (montadoRef.current) {
          setFlashRaio(false);
        }
      }

      if (!montadoRef.current) return;

      const premioFinal = resultado.ganhoTotalCentavos / 100;
      setGanhoRodadaAtual(premioFinal);
      if (premioFinal > 0) {
        setUltimoPremio(premioFinal);
      }

      const apostaBase = resultado.valorApostaBaseCentavos / 100;
      const multEfetivo = apostaBase > 0 ? premioFinal / apostaBase : 0;

      if (resultado.ativouRodadasGratis) {
        tocarBonusOlimpo();
        setEstadoMicoRei('bonus');
        if (resultado.modo === 'BASE') {
          setOverlayBonus({
            tipo: 'ENTRADA',
            rodadas: resultado.rodadasGratisConcedidas,
          });
          autoGiroAtivoRef.current = false;
          setAutoGiroRestante(0);
        } else {
          setEtapaTexto(
            `RETRIGGER! +${resultado.rodadasGratisConcedidas} Rodadas Grátis`,
          );
        }
      } else if (premioFinal > 0) {
        setEstadoMicoRei('vitoria');
        tocarMoedas();
        tocarVitoria(multEfetivo >= 15);
        setEpico(multEfetivo >= 15);
        setMostrarCelebracao(true);
        if (multEfetivo >= 50) {
          setMensagemGrandePremio('VITÓRIA DIVINA DO OLIMPO!');
        } else if (multEfetivo >= 25) {
          setMensagemGrandePremio('MEGA PRÊMIO CELESTIAL!');
        } else if (multEfetivo >= 10) {
          setMensagemGrandePremio('GRANDE VITÓRIA!');
        }
        setTimeout(() => {
          if (montadoRef.current) setMostrarCelebracao(false);
        }, 2800);
      } else {
        setEstadoMicoRei(
          sessaoApos && sessaoApos.status === 'ATIVO' ? 'bonus' : 'idle',
        );
        if (resultado.totalCascatas === 0) {
          tocarDerrotaSuave();
        }
      }

      if (
        sessaoAntes?.status === 'ATIVO' &&
        sessaoApos?.status === 'CONCLUIDO'
      ) {
        autoGiroAtivoRef.current = false;
        setAutoGiroRestante(0);
        setOverlayBonus({
          tipo: 'SAIDA',
          rodadasTotais: sessaoApos.rodadasTotais,
          multiplicadorFinal: sessaoApos.multiplicadorAcumulado,
          ganhoTotal: sessaoApos.ganhoTotalAcumulado,
        });
      }

      setSessaoBonus(sessaoApos && sessaoApos.status === 'ATIVO' ? sessaoApos : null);
      aplicarSaldoPendente();
      setEtapaTexto(null);
      setOrbesAtivos(new Set());
      setFaseGrade('PARADA');
      setPosicoesCaindo(new Set());
      setPosicoesExplodindo(new Set());
    },
    [modoTurbo, aplicarSaldoPendente],
  );

  const executarUmGiro = useCallback(async () => {
    if (!token || girandoRef.current) return false;

    const emBonusAgora = sessaoBonus?.status === 'ATIVO';
    if (!emBonusAgora) {
      const valor = Number(valorApostado);
      const min = regras?.limitesAposta.minima ?? 0.5;
      const max = regras?.limitesAposta.maxima ?? 500;
      if (!Number.isFinite(valor) || valor < min || valor > max) {
        setErro(
          `Aposta deve estar entre ${formatarBrl(min)} e ${formatarBrl(max)}.`,
        );
        autoGiroAtivoRef.current = false;
        setAutoGiroRestante(0);
        return false;
      }
    }

    aplicarSaldoPendente();
    pararRolagemVisual();
    setErro(null);
    setOverlayBonus(null);
    setMostrarCelebracao(false);
    setMensagemGrandePremio(null);
    setPosicoesDestacadas(new Set());
    setPosicoesExplodindo(new Set());
    setPosicoesCaindo(new Set());
    setOrbesAtivos(new Set());
    setFlashRaio(false);
    setGanhoRodadaAtual(0);
    setFaseGrade('GIRANDO');
    setGradeVisivel((atual) => gerarGradeRolagem(atual));
    intervaloRolagemRef.current = setInterval(
      () => {
        if (!montadoRef.current) return;
        setGradeVisivel((atual) => gerarGradeRolagem(atual));
      },
      modoTurbo ? 65 : 95,
    );
    girandoRef.current = true;
    setGirando(true);
    tocarFicha();
    tocarGiroSlot();

    try {
      const sessaoAntes = sessaoBonus;
      const requisicao = emBonusAgora
        ? girarBonusMicoOlimpo(token, {
            sessaoBonusId: sessaoBonus.id,
            chaveIdempotencia: `olimpo-bonus-ui-${crypto.randomUUID()}`,
          })
        : girarMicoOlimpo(token, {
            valorApostado: Number(valorApostado),
            chaveIdempotencia: `olimpo-ui-${crypto.randomUUID()}`,
          });

      const [resposta] = await Promise.all([
        requisicao,
        esperarMs(modoTurbo ? 200 : 420),
      ]);

      pararRolagemVisual();
      saldoPendenteRef.current = resposta.saldo;
      await reproduzirCascatas(
        resposta.rodada.resultado,
        resposta.sessaoBonus,
        sessaoAntes,
      );
      void carregarHistorico(filtroHistorico);
      return true;
    } catch (err) {
      pararRolagemVisual();
      aplicarSaldoPendente();
      setFaseGrade('PARADA');
      const msg =
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível concluir o giro no Mico Olimpo.';
      setErro(msg);
      autoGiroAtivoRef.current = false;
      setAutoGiroRestante(0);
      notificar({ tipo: 'erro', titulo: 'Erro ao girar', descricao: msg });
      return false;
    } finally {
      pararRolagemVisual();
      girandoRef.current = false;
      if (montadoRef.current) {
        setGirando(false);
      }
    }
  }, [
    token,
    sessaoBonus,
    valorApostado,
    regras,
    pararRolagemVisual,
    aplicarSaldoPendente,
    reproduzirCascatas,
    carregarHistorico,
    filtroHistorico,
    modoTurbo,
    notificar,
  ]);

  const iniciarAutoGiro = async () => {
    if (!token || girandoRef.current) return;
    tocarCliqueBotao();

    if (autoGiroAtivoRef.current) {
      autoGiroAtivoRef.current = false;
      setAutoGiroRestante(0);
      return;
    }

    autoGiroAtivoRef.current = true;
    let restantes = autoGiroTotal;
    setAutoGiroRestante(restantes);

    while (autoGiroAtivoRef.current && restantes > 0 && montadoRef.current) {
      const ok = await executarUmGiro();
      if (!ok || !autoGiroAtivoRef.current || !montadoRef.current) break;
      restantes -= 1;
      setAutoGiroRestante(restantes);
      if (restantes > 0) {
        await esperarMs(modoTurbo ? 180 : 380);
      }
    }

    autoGiroAtivoRef.current = false;
    if (montadoRef.current) {
      setAutoGiroRestante(0);
    }
  };

  const emModoBonus = sessaoBonus?.status === 'ATIVO';

  const conteudoAuxiliar = (
    <div className="space-y-4">
      <Cartao className="border-[#34414D] bg-[#162229]">
        <CabecalhoCartao className="flex flex-wrap items-center justify-between gap-2">
          <TituloCartao className="flex items-center gap-2 text-base text-white">
            <History className="h-4 w-4 text-[#01DA7F]" />
            Histórico — Mico Olimpo
          </TituloCartao>
          <div className="flex items-center gap-1 rounded-xl border border-[#34414D] bg-[#0B141A] p-1 text-xs">
            {(
              [
                { id: 'TODOS', rotulo: 'Todas' },
                { id: 'BASE', rotulo: 'Base' },
                { id: 'BONUS', rotulo: 'Bônus' },
              ] as const
            ).map((aba) => (
              <button
                key={aba.id}
                type="button"
                onClick={() => {
                  tocarSelecao();
                  setFiltroHistorico(aba.id);
                }}
                className={cn(
                  'rounded-lg px-2.5 py-1 font-bold transition',
                  filtroHistorico === aba.id
                    ? 'bg-[#01DA7F] text-[#090F1F]'
                    : 'text-[#A2B6AC] hover:text-white',
                )}
              >
                {aba.rotulo}
              </button>
            ))}
          </div>
        </CabecalhoCartao>
        <div className="p-4 pt-1">
          {!token ? (
            <EstadoVazio
              icone={<Zap className="h-5 w-5 text-[#9BB0AD]" />}
              titulo="Entre na sua conta"
              descricao="Faça login para acompanhar seu histórico de rodadas base e bônus."
            />
          ) : carregandoHistorico ? (
            <EsqueletoTabela linhas={4} />
          ) : historico.length === 0 ? (
            <EstadoVazio
              icone={<Zap className="h-5 w-5 text-[#9BB0AD]" />}
              titulo="Sem rodadas nesta aba"
              descricao="Gire no templo celestial para registrar suas combinações e bônus."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#34414D] text-[#A2B6AC]">
                    <th className="py-2 pr-3 font-semibold">Horário</th>
                    <th className="py-2 pr-3 font-semibold">Modo</th>
                    <th className="py-2 pr-3 font-semibold">Cascatas</th>
                    <th className="py-2 pr-3 font-semibold">Aposta</th>
                    <th className="py-2 pr-3 font-semibold">Mult.</th>
                    <th className="py-2 text-right font-semibold">Prêmio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#34414D]/60">
                  {historico.map((item) => {
                    const ganhou = item.valorPremio > 0;
                    const ehBonus = item.modo === 'BONUS';
                    return (
                      <tr key={item.id} className="text-[#E8F8F0]">
                        <td className="py-2 pr-3 font-mono text-[11px] text-[#A2B6AC]">
                          {formatarDataHora(item.criadoEm)}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={cn(
                              'rounded-md px-2 py-0.5 text-[10px] font-extrabold',
                              ehBonus
                                ? 'bg-purple-500/25 text-purple-200'
                                : 'bg-[#0B141A] text-[#C8D8D0]',
                            )}
                          >
                            {ehBonus ? 'BÔNUS' : 'BASE'}
                          </span>
                        </td>
                        <td className="py-2 pr-3 font-mono">
                          {item.resultado?.totalCascatas ?? 0}
                        </td>
                        <td className="py-2 pr-3 font-mono">
                          {ehBonus ? 'Grátis' : formatarBrl(item.valorApostado)}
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
                              ? formatarMultiplicador(item.multiplicadorAplicado)
                              : '0x'}
                          </span>
                        </td>
                        <td
                          className={cn(
                            'py-2 text-right font-mono font-bold',
                            ganhou ? 'text-[#01DA7F]' : 'text-[#A2B6AC]',
                          )}
                        >
                          {formatarBrl(item.valorPremio)}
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
    </div>
  );

  return (
    <ModalPalcoJogo
      titulo={regras?.nomeExibicao ?? 'Mico Olimpo'}
      subtitulo="Slot 6×5 • Cascatas, Orbes até 500× e Rodadas Grátis"
      selo="NOVO"
      imagem="/imagens/jogo-mico-olimpo.jpg"
      conteudoAuxiliar={conteudoAuxiliar}
      acoesTopo={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              tocarCliqueBotao();
              setModalRegrasAberto(true);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[#34414D] bg-[#0B141A] px-2.5 py-1.5 text-xs font-bold text-[#FFE08A] transition hover:border-[#FFB800]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Tabela & Regras</span>
          </button>
        </div>
      }
    >
      <CelebracaoPremio ativo={mostrarCelebracao} epico={epico} />

      {erro && (
        <Alerta variante="erro" className="mb-2">
          {erro}
        </Alerta>
      )}

      {/* Palco Templo Celestial + Grade 6x5 + Controles */}
      <Cartao
        className={cn(
          'relative overflow-hidden border-2 transition-colors',
          emModoBonus
            ? 'border-purple-400/70 bg-gradient-to-b from-[#231042] via-[#131836] to-[#0B141A]'
            : 'border-[#FFB800]/45 bg-gradient-to-b from-[#1A1336] via-[#101C2C] to-[#0B141A]',
        )}
      >
        {/* Fundo celestial decorativo leve */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_at_top,_rgba(255,184,0,0.2),_rgba(147,51,234,0.12)_55%,_transparent_80%)]"
        />

        <div className="relative grid items-stretch lg:grid-cols-12 lg:divide-x lg:divide-[#34414D]">
          {/* Coluna do Templo e Grade 6x5 */}
          <div className="p-2.5 sm:p-4 lg:col-span-8">
            {/* Topo do Palco: Mico Rei + Indicadores */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FFB800]/30 bg-[#0B141A]/75 px-3 py-2">
              <div className="flex items-center gap-2.5">
                <motion.div
                  animate={
                    estadoMicoRei === 'raio'
                      ? { scale: [1, 1.12, 1], rotate: [0, -3, 3, 0] }
                      : estadoMicoRei === 'vitoria'
                        ? { y: [0, -4, 0] }
                        : { y: [0, -2, 0] }
                  }
                  transition={{
                    duration: estadoMicoRei === 'raio' ? 0.35 : 2.2,
                    repeat: estadoMicoRei === 'idle' || estadoMicoRei === 'bonus' ? Infinity : 0,
                  }}
                >
                  <RetratoMicoRei
                    estado={estadoMicoRei}
                    className="h-14 w-14 sm:h-16 sm:w-16"
                  />
                </motion.div>
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFB800]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFB800]">
                    <Zap className="h-3 w-3" />
                    {emModoBonus ? 'Modo Rodadas Grátis' : 'Templo do Mico Rei'}
                  </span>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                    <div>
                      <span className="text-[10px] text-[#9BB0AD]">Último: </span>
                      <span className="font-mono font-bold text-white">
                        {formatarBrl(ultimoPremio)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#9BB0AD]">Rodada: </span>
                      <span className="font-mono font-black text-[#01DA7F]">
                        <ValorAnimado valor={ganhoRodadaAtual} />
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {emModoBonus && sessaoBonus ? (
                <div className="flex items-center gap-2">
                  <div className="rounded-xl border border-purple-400/50 bg-purple-500/20 px-2.5 py-1.5 text-center">
                    <span className="block text-[9px] font-bold uppercase text-purple-200">
                      Restantes
                    </span>
                    <span className="font-mono text-sm font-black text-white">
                      {sessaoBonus.rodadasRestantes}/{sessaoBonus.rodadasTotais}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#FFB800]/60 bg-[#FFB800]/20 px-2.5 py-1.5 text-center">
                    <span className="block text-[9px] font-bold uppercase text-[#FFE08A]">
                      Mult. Global
                    </span>
                    <span className="font-mono text-sm font-black text-[#FFB800]">
                      {sessaoBonus.multiplicadorAcumulado}×
                    </span>
                  </div>
                  <div className="hidden rounded-xl border border-[#01DA7F]/45 bg-[#01DA7F]/15 px-2.5 py-1.5 text-center sm:block">
                    <span className="block text-[9px] font-bold uppercase text-[#A7F3D0]">
                      Bônus Total
                    </span>
                    <span className="font-mono text-sm font-black text-[#01DA7F]">
                      {formatarBrl(sessaoBonus.ganhoTotalAcumulado)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="hidden items-center gap-2 text-right sm:flex">
                  <div className="rounded-xl border border-[#34414D] bg-[#162229] px-2.5 py-1 text-[11px]">
                    <span className="block text-[9px] uppercase text-[#9BB0AD]">
                      Volatilidade Alta • Máx
                    </span>
                    <span className="font-mono font-extrabold text-[#FFB800]">
                      {regras?.multiplicadorMaximo ?? 5000}×
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Banner dinâmico de cascata / grande vitória */}
            <div className="mb-2 min-h-[28px] text-center">
              <AnimatePresence mode="wait">
                {mensagemGrandePremio ? (
                  <motion.div
                    key="grande-premio"
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#FFB800] bg-gradient-to-r from-[#FFB800] via-[#F59E0B] to-[#FFB800] px-4 py-1 text-xs font-black text-[#090F1F] shadow-lg"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    {mensagemGrandePremio} {formatarBrl(ganhoRodadaAtual)}
                  </motion.div>
                ) : etapaTexto ? (
                  <motion.div
                    key={etapaTexto}
                    initial={{ y: -6, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#01DA7F]/45 bg-[#01DA7F]/15 px-3 py-1 text-xs font-bold text-[#3EFFAE]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {etapaTexto}
                  </motion.div>
                ) : (
                  <span className="text-[11px] font-semibold text-[#A2B6AC]">
                    8+ símbolos iguais pagam em qualquer posição • 4× Mico Rei = 15 Rodadas Grátis
                  </span>
                )}
              </AnimatePresence>
            </div>

            {/* Grade 6 Colunas x 5 Linhas */}
            <div className="relative overflow-hidden rounded-2xl border-2 border-[#FFB800]/50 bg-[#080E1A]/90 p-1.5 shadow-[inset_0_0_32px_rgba(147,51,234,0.22)] sm:p-2.5">
              <div className="grid grid-cols-6 gap-1 sm:gap-2">
                {gradeVisivel.map((celula, idx) => {
                  const col = idx % 6;
                  const row = Math.floor(idx / 6);
                  const estaCaindo =
                    faseGrade === 'CAINDO' && posicoesCaindo.has(idx);
                  const explodindo =
                    faseGrade === 'EXPLODINDO' && posicoesExplodindo.has(idx);
                  const destacada = posicoesDestacadas.has(idx);
                  const orbeAtivo = orbesAtivos.has(idx);
                  const ehScatter = celula.simbolo === 'SCATTER_MICO_REI';

                  const animacaoCelula =
                    faseGrade === 'GIRANDO'
                      ? {
                          y: [-(col % 2 === 0 ? 8 : 5), 6, 0],
                          opacity: 0.92,
                          scale: 0.97,
                          rotate: 0,
                        }
                      : explodindo
                        ? { scale: 0.1, opacity: 0, rotate: 18, y: 0 }
                        : destacada
                          ? { y: 0, opacity: 1, scale: [1, 1.16, 1.06], rotate: 0 }
                          : orbeAtivo
                            ? { y: 0, opacity: 1, scale: [1, 1.28, 1.12], rotate: 0 }
                            : { y: 0, opacity: 1, scale: 1, rotate: 0 };

                  const transicaoCelula =
                    faseGrade === 'GIRANDO'
                      ? {
                          duration: modoTurbo ? 0.065 : 0.095,
                          ease: 'linear' as const,
                        }
                      : explodindo
                        ? {
                            duration: modoTurbo ? 0.14 : 0.24,
                            ease: 'easeIn' as const,
                          }
                        : estaCaindo
                          ? {
                              type: 'spring' as const,
                              stiffness: 360,
                              damping: 24,
                              delay:
                                col * (modoTurbo ? 0.018 : 0.045) +
                                (4 - row) * 0.012,
                            }
                          : { duration: modoTurbo ? 0.14 : 0.22 };

                  return (
                    <motion.div
                      key={estaCaindo ? `${idx}-q${geracaoQueda}` : `${idx}`}
                      initial={
                        estaCaindo
                          ? {
                              y: -(56 + (4 - row) * 14),
                              opacity: 0.45,
                              scale: 0.94,
                            }
                          : false
                      }
                      animate={animacaoCelula}
                      transition={transicaoCelula}
                      className={cn(
                        'relative flex aspect-square items-center justify-center rounded-xl border p-1 transition-colors',
                        destacada
                          ? 'border-[#01DA7F] bg-[#01DA7F]/25 shadow-[0_0_16px_rgba(1,218,127,0.55)]'
                          : orbeAtivo
                            ? 'border-[#FFB800] bg-[#FFB800]/25 shadow-[0_0_18px_rgba(255,184,0,0.65)]'
                            : faseGrade === 'GIRANDO'
                              ? 'border-[#FFB800]/55 bg-[#16213A]/95'
                              : ehScatter
                                ? 'border-purple-400/60 bg-purple-950/50'
                                : 'border-[#2B3748] bg-[#11192A]/90',
                      )}
                    >
                      <IconeSimboloMicoOlimpo
                        simbolo={celula.simbolo}
                        multiplicador={celula.multiplicador}
                        className="h-full w-full max-h-12 max-w-12"
                      />
                    </motion.div>
                  );
                })}
              </div>

              {/* Flash e Raio Elétrico ao Coletar Multiplicadores */}
              <AnimatePresence>
                {flashRaio && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0.95, 0.35, 0.85, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: modoTurbo ? 0.28 : 0.6 }}
                    className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[radial-gradient(circle_at_center,_rgba(255,214,10,0.32),_rgba(147,51,234,0.16)_60%,_transparent)]"
                  >
                    <svg
                      viewBox="0 0 200 140"
                      className="h-full w-full opacity-85"
                      aria-hidden="true"
                    >
                      <path
                        d="M115 4 L86 58 L108 58 L72 136 L128 70 L102 70 Z"
                        fill="#FEF08A"
                        stroke="#F59E0B"
                        strokeWidth="3"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Overlays de Entrada e Saída do Bônus */}
              <AnimatePresence>
                {overlayBonus && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-[#09061A]/92 p-5 text-center backdrop-blur-sm"
                  >
                    <RetratoMicoRei estado="bonus" className="mb-2 h-20 w-20" />
                    {overlayBonus.tipo === 'ENTRADA' ? (
                      <>
                        <span className="rounded-full bg-purple-500/30 px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-purple-200">
                          4+ Símbolos do Mico Rei
                        </span>
                        <h3 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-black text-[#FFB800]">
                          {overlayBonus.rodadas} RODADAS GRÁTIS!
                        </h3>
                        <p className="mt-1 max-w-xs text-xs text-[#C8D8D0]">
                          Todo orbe multiplicador que cair com vitória acumula no Multiplicador Global até o fim do bônus.
                        </p>
                      </>
                    ) : (
                      <>
                        <span className="rounded-full bg-[#01DA7F]/20 px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#01DA7F]">
                          Bônus Concluído ({overlayBonus.rodadasTotais} giros)
                        </span>
                        <h3 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-black text-[#FFB800]">
                          {formatarBrl(overlayBonus.ganhoTotal)}
                        </h3>
                        <p className="mt-1 text-xs text-[#C8D8D0]">
                          Multiplicador Global Final: {overlayBonus.multiplicadorFinal}×
                        </p>
                      </>
                    )}
                    <Botao
                      type="button"
                      variante="primario"
                      tamanho="md"
                      onClick={() => setOverlayBonus(null)}
                      className="mt-4 font-extrabold"
                    >
                      {overlayBonus.tipo === 'ENTRADA'
                        ? 'Iniciar Rodadas Grátis'
                        : 'Continuar no Templo'}
                    </Botao>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Coluna Direita / Controles */}
          <div className="flex flex-col justify-between border-t border-[#34414D] p-3 sm:p-4 lg:col-span-4 lg:border-t-0">
            <div className="space-y-3">
              {!token ? (
                <div className="space-y-3">
                  {regras && (
                    <ControlesAposta
                      idInput="valor-aposta-olimpo-off"
                      rotulo="Valor da Aposta"
                      valor={valorApostado}
                      aoMudarValor={setValorApostado}
                      minimo={regras.limitesAposta.minima}
                      maximo={regras.limitesAposta.maxima}
                      saldoDisponivel={null}
                      atalhosBase={ATALHOS_VALOR}
                      desabilitado
                    />
                  )}
                  <Link
                    href="/entrar"
                    className={cn(
                      classesBotao({ variante: 'primario', tamanho: 'lg' }),
                      'w-full justify-center font-extrabold',
                    )}
                  >
                    Entrar para Jogar
                  </Link>
                </div>
              ) : (
                <>
                  {regras ? (
                    <ControlesAposta
                      idInput="valor-aposta-olimpo"
                      rotulo="Valor da Aposta"
                      valor={valorApostado}
                      aoMudarValor={setValorApostado}
                      minimo={regras.limitesAposta.minima}
                      maximo={regras.limitesAposta.maxima}
                      saldoDisponivel={usuario?.saldoDisponivel ?? null}
                      atalhosBase={ATALHOS_VALOR}
                      desabilitado={girando || emModoBonus || autoGiroRestante > 0}
                    />
                  ) : carregandoRegras ? (
                    <Esqueleto className="h-24 w-full rounded-xl bg-[#0B141A]" />
                  ) : null}

                  {/* Botão Principal de Girar */}
                  <Botao
                    type="button"
                    variante="primario"
                    tamanho="lg"
                    larguraTotal
                    disabled={girando || carregandoRegras || !regras}
                    onClick={() => void executarUmGiro()}
                    className={cn(
                      'font-black shadow-[0_8px_25px_rgba(1,218,127,0.3)]',
                      emModoBonus && 'bg-gradient-to-r from-purple-500 to-amber-500 text-white',
                    )}
                  >
                    <Zap className="h-4 w-4" />
                    {girando
                      ? 'Caem os Raios...'
                      : emModoBonus
                        ? `Girar Grátis (${sessaoBonus?.rodadasRestantes ?? 0})`
                        : 'Girar Olimpo'}
                  </Botao>

                  {/* Auto-Giro + Modo Turbo */}
                  <div className="space-y-2 rounded-xl border border-[#34414D] bg-[#0B141A] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#A2B6AC]">
                        Giros Automáticos
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          tocarSelecao();
                          setModoTurbo((v) => !v);
                        }}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-extrabold transition',
                          modoTurbo
                            ? 'border-[#FFB800] bg-[#FFB800]/20 text-[#FFB800]'
                            : 'border-[#34414D] bg-[#162229] text-[#A2B6AC]',
                        )}
                      >
                        <Flame className="h-3 w-3" />
                        Turbo {modoTurbo ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-1">
                      {OPCOES_AUTO_GIRO.map((qtd) => (
                        <button
                          key={qtd}
                          type="button"
                          disabled={autoGiroRestante > 0}
                          onClick={() => {
                            tocarSelecao();
                            setAutoGiroTotal(qtd);
                          }}
                          className={cn(
                            'rounded-lg border py-1 font-mono text-[11px] font-bold transition disabled:opacity-50',
                            autoGiroTotal === qtd
                              ? 'border-[#01DA7F] bg-[#01DA7F]/20 text-[#01DA7F]'
                              : 'border-[#34414D] bg-[#162229] text-[#C8D8D0]',
                          )}
                        >
                          {qtd}×
                        </button>
                      ))}
                    </div>

                    <Botao
                      type="button"
                      variante="secundario"
                      tamanho="sm"
                      larguraTotal
                      onClick={() => void iniciarAutoGiro()}
                      disabled={!regras || (girando && autoGiroRestante === 0)}
                      className="font-bold"
                    >
                      {autoGiroRestante > 0 ? (
                        <>
                          <Pause className="h-3.5 w-3.5 text-rose-400" />
                          Parar Auto ({autoGiroRestante} restantes)
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 text-[#01DA7F]" />
                          Iniciar Auto ({autoGiroTotal}×)
                        </>
                      )}
                    </Botao>
                  </div>
                </>
              )}
            </div>

            {regras && (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-[#34414D]/80 bg-[#0B141A] px-3 py-2 text-[11px] text-[#A2B6AC]">
                <span>RTP Teórico: <strong className="text-white">{regras.rtpTeoricoPercentual}%</strong></span>
                <button
                  type="button"
                  onClick={() => setModalRegrasAberto(true)}
                  className="font-bold text-[#FFB800] hover:underline"
                >
                  Ver Tabela
                </button>
              </div>
            )}
          </div>
        </div>
      </Cartao>

      {/* Modal de Tabela de Pagamentos e Regras */}
      <Modal
        aberto={modalRegrasAberto}
        aoFechar={() => setModalRegrasAberto(false)}
        titulo="Mico Olimpo — Tabela de Pagamentos e Regras"
        descricao="Paga com 8 ou mais símbolos iguais em qualquer posição da grade 6×5."
        larguraMaxClass="max-w-3xl"
        rodape={
          <Botao
            variante="primario"
            tamanho="sm"
            onClick={() => setModalRegrasAberto(false)}
          >
            Fechar
          </Botao>
        }
      >
        {regras && (
          <div className="space-y-4 text-xs text-[#C8D8D0]">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {regras.tabelaPagamentos.map((linha) => (
                <div
                  key={linha.simbolo}
                  className="flex items-center gap-2.5 rounded-xl border border-[#34414D] bg-[#0B141A] p-2.5"
                >
                  <IconeSimboloMicoOlimpo
                    simbolo={linha.simbolo}
                    className="h-10 w-10 shrink-0"
                  />
                  <div className="min-w-0 flex-1 font-mono text-[11px]">
                    <p className="truncate font-sans font-bold text-white">
                      {linha.rotulo}
                    </p>
                    <p>8–9: <strong className="text-[#01DA7F]">{linha.multiplicador8a9}×</strong></p>
                    <p>10–11: <strong className="text-[#01DA7F]">{linha.multiplicador10a11}×</strong></p>
                    <p>12+: <strong className="text-[#FFB800]">{linha.multiplicador12Mais}×</strong></p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-purple-500/40 bg-purple-950/30 p-3">
                <h4 className="font-bold text-purple-200">
                  Mico Rei (Scatter) & Rodadas Grátis
                </h4>
                <p className="mt-1">
                  4+ Scatters no jogo base concedem{' '}
                  <strong>{regras.rodadasGratis.rodadasIniciais} Rodadas Grátis</strong>{' '}
                  e pagam {regras.rodadasGratis.pagamentosScatter.quatro}× (4),{' '}
                  {regras.rodadasGratis.pagamentosScatter.cinco}× (5) ou{' '}
                  {regras.rodadasGratis.pagamentosScatter.seisOuMais}× (6+). No bônus, 3+
                  Scatters somam +{regras.rodadasGratis.rodadasRetrigger} giros.
                </p>
              </div>
              <div className="rounded-xl border border-[#FFB800]/40 bg-[#FFB800]/10 p-3">
                <h4 className="font-bold text-[#FFB800]">
                  Orbes Multiplicadores (2× a 500×)
                </h4>
                <p className="mt-1">
                  Os orbes que caem junto com ganhos somam seus valores ao final da cascata.
                  Durante as Rodadas Grátis, cada orbe ativado acumula no Multiplicador Global!
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[#34414D] bg-[#0B141A] p-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#01DA7F]" />
              <span>
                RTP teórico: <strong>{regras.rtpTeoricoPercentual}%</strong> • Margem da casa:{' '}
                <strong>{regras.margemCasaPercentual}%</strong> • Volatilidade:{' '}
                <strong>{regras.volatilidade}</strong> • Teto por rodada:{' '}
                <strong>{regras.multiplicadorMaximo}×</strong>.
              </span>
            </div>
          </div>
        )}
      </Modal>
    </ModalPalcoJogo>
  );
}
