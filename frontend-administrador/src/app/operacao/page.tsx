'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { SubmenuFiltros } from '@/componentes/sistema/SubmenuFiltros';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ConfiguracaoMatematicaJogo,
  ErroApiAdmin,
  listarConfiguracoesJogosAdmin,
  obterResumoAuditoria,
  ResumoAuditoriaPlataforma,
  TipoJogo,
} from '@/servicos/apiAdmin';
import { formatarBrl } from '@/servicos/formatacao';
import { ROTULOS_JOGO } from '@/servicos/rotulosAdmin';

type ModalidadeJogo = 'TODOS' | 'SLOTS_MESA' | 'INSTANTANEOS_CRASH' | 'ESPECIAIS_MICO';

const CATALOGO_MODALIDADES: {
  tipoJogo: TipoJogo;
  modalidade: Exclude<ModalidadeJogo, 'TODOS'>;
  rotuloModalidade: string;
}[] = [
  { tipoJogo: 'TIGRE_DA_SORTE', modalidade: 'SLOTS_MESA', rotuloModalidade: 'Slots & Mesa' },
  { tipoJogo: 'CACA_NIQUEL', modalidade: 'SLOTS_MESA', rotuloModalidade: 'Slots & Mesa' },
  { tipoJogo: 'ROLETA_EUROPEIA', modalidade: 'SLOTS_MESA', rotuloModalidade: 'Slots & Mesa' },
  { tipoJogo: 'DADO_JUSTO', modalidade: 'SLOTS_MESA', rotuloModalidade: 'Slots & Mesa' },
  { tipoJogo: 'CRASH_FOGUETE', modalidade: 'INSTANTANEOS_CRASH', rotuloModalidade: 'Instantâneos & Crash' },
  { tipoJogo: 'CAMPO_MINADO', modalidade: 'INSTANTANEOS_CRASH', rotuloModalidade: 'Instantâneos & Crash' },
  { tipoJogo: 'PLINKO', modalidade: 'INSTANTANEOS_CRASH', rotuloModalidade: 'Instantâneos & Crash' },
  { tipoJogo: 'TORRE_MICO', modalidade: 'ESPECIAIS_MICO', rotuloModalidade: 'Especiais Mico' },
  { tipoJogo: 'RODA_MICO', modalidade: 'ESPECIAIS_MICO', rotuloModalidade: 'Especiais Mico' },
  { tipoJogo: 'PENALTI_MICO', modalidade: 'ESPECIAIS_MICO', rotuloModalidade: 'Especiais Mico' },
  { tipoJogo: 'KENO_MICO', modalidade: 'ESPECIAIS_MICO', rotuloModalidade: 'Especiais Mico' },
  { tipoJogo: 'RASPADINHA_MICO', modalidade: 'ESPECIAIS_MICO', rotuloModalidade: 'Especiais Mico' },
  { tipoJogo: 'HILO_MICO', modalidade: 'ESPECIAIS_MICO', rotuloModalidade: 'Especiais Mico' },
  { tipoJogo: 'MICO_OLIMPO', modalidade: 'SLOTS_MESA', rotuloModalidade: 'Slots & Mesa' },
  { tipoJogo: 'COFRE_MICO', modalidade: 'SLOTS_MESA', rotuloModalidade: 'Slots & Mesa' },
  { tipoJogo: 'CORRIDA_MICO', modalidade: 'ESPECIAIS_MICO', rotuloModalidade: 'Especiais Mico' },
  { tipoJogo: 'CODIGO_MICO', modalidade: 'ESPECIAIS_MICO', rotuloModalidade: 'Especiais Mico' },
];

export default function PaginaCatalogoOperacao() {
  const { token } = useAutenticacaoAdmin();
  const [modalidade, setModalidade] = useState<ModalidadeJogo>('TODOS');
  const [resumo, setResumo] = useState<ResumoAuditoriaPlataforma | null>(null);
  const [configs, setConfigs] = useState<ConfiguracaoMatematicaJogo[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [aud, cfgs] = await Promise.all([
        obterResumoAuditoria(token),
        listarConfiguracoesJogosAdmin(token, { apenasAtivas: true }),
      ]);
      setResumo(aud);
      setConfigs(cfgs.itens);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar catálogo operacional dos jogos.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const jogosFiltrados = useMemo(() => {
    const base =
      modalidade === 'TODOS'
        ? CATALOGO_MODALIDADES
        : CATALOGO_MODALIDADES.filter((c) => c.modalidade === modalidade);

    return base.map((item) => {
      const cfg = configs.find((c) => c.tipoJogo === item.tipoJogo);
      const stat = resumo?.estatisticasJogos.find(
        (s) => s.tipoJogo === item.tipoJogo,
      );
      return {
        ...item,
        cfg,
        stat,
      };
    });
  }, [modalidade, configs, resumo]);

  return (
    <div className="space-y-5">
      <SubmenuFiltros<ModalidadeJogo>
        valorAtivo={modalidade}
        aoSelecionar={setModalidade}
        opcoes={[
          { valor: 'TODOS', rotulo: 'Todos os Jogos (14)' },
          { valor: 'SLOTS_MESA', rotulo: 'Slots & Mesa (5)' },
          { valor: 'INSTANTANEOS_CRASH', rotulo: 'Instantâneos & Crash (3)' },
          { valor: 'ESPECIAIS_MICO', rotulo: 'Especiais Mico (6)' },
        ]}
        extrasDireita={
          <button
            type="button"
            onClick={() => void carregar()}
            disabled={carregando}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
            />
            Atualizar
          </button>
        }
      />

      {resumo && (
        <BarraMetricas
          colunas={4}
          itens={[
            {
              rotulo: 'Jogos no Catálogo',
              valor: CATALOGO_MODALIDADES.length,
              subtexto: `${configs.length} versões ativas publicadas`,
            },
            {
              rotulo: 'Volume Global Apostado',
              valor: formatarBrl(resumo.totalApostadoGlobal),
            },
            {
              rotulo: 'Prêmios Pagos',
              valor: formatarBrl(resumo.totalPremiosGlobal),
            },
            {
              rotulo: 'GGR Consolidado',
              valor: formatarBrl(resumo.ggrTotal),
              tom: resumo.ggrTotal >= 0 ? 'positivo' : 'negativo',
            },
          ]}
        />
      )}

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Catálogo de Jogos e Modalidades"
        subtitulo="Configuração matemática ativa, faixa de aposta e resultado operacional por título"
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Jogo</th>
                <th className="px-4 py-3 font-medium">Modalidade</th>
                <th className="px-4 py-3 font-medium text-right">RTP Ativo</th>
                <th className="px-4 py-3 font-medium text-right">Limites</th>
                <th className="px-4 py-3 font-medium text-right">Rodadas</th>
                <th className="px-4 py-3 font-medium text-right">Apostado</th>
                <th className="px-4 py-3 font-medium text-right">GGR</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {jogosFiltrados.map(({ tipoJogo, rotuloModalidade, cfg, stat }) => (
                <tr key={tipoJogo} className="hover:bg-stone-900/40">
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">
                      {cfg?.nomeExibicao ?? ROTULOS_JOGO[tipoJogo]}
                    </p>
                    <p className="font-mono text-[10px] text-stone-500">
                      {tipoJogo} {cfg ? `| v${cfg.versao}` : '| Padrão'}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded border border-stone-800 bg-[#0e0c11] px-2 py-0.5 text-[11px] text-stone-300">
                      {rotuloModalidade}
                    </span>
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                    {cfg ? `${cfg.rtpTeoricoPercentual.toFixed(2)}%` : 'Padrão'}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                    {cfg
                      ? `${formatarBrl(cfg.apostaMinima)} – ${formatarBrl(cfg.apostaMaxima)}`
                      : '—'}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
                    {stat?.totalRodadas ?? 0}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
                    {formatarBrl(stat?.totalApostado ?? 0)}
                  </td>
                  <td
                    className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                      (stat?.resultadoLiquidoCasa ?? 0) >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {formatarBrl(stat?.resultadoLiquidoCasa ?? 0)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/operacao/rodadas?jogo=${tipoJogo}`}
                        className="text-stone-300 hover:text-amber-300"
                      >
                        Rodadas
                      </Link>
                      <span className="text-stone-700">|</span>
                      <Link
                        href={`/operacao/configuracoes?jogo=${tipoJogo}`}
                        className="text-stone-400 hover:text-amber-300"
                      >
                        Configurar
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PainelSecao>
    </div>
  );
}
