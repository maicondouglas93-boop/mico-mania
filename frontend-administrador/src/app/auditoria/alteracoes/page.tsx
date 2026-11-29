'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ativarConfiguracaoJogoAdmin,
  ConfiguracaoIndicacaoAdmin,
  ConfiguracaoMatematicaJogo,
  ErroApiAdmin,
  listarConfiguracoesJogosAdmin,
  obterConfiguracaoIndicacaoAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_JOGO } from '@/servicos/rotulosAdmin';

export default function PaginaAlteracoesAuditoria() {
  const { token } = useAutenticacaoAdmin();
  const [configs, setConfigs] = useState<ConfiguracaoMatematicaJogo[]>([]);
  const [configInd, setConfigInd] =
    useState<ConfiguracaoIndicacaoAdmin | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [ativandoId, setAtivandoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [cfgs, ind] = await Promise.all([
        listarConfiguracoesJogosAdmin(token),
        obterConfiguracaoIndicacaoAdmin(token),
      ]);
      setConfigs(cfgs.itens);
      setConfigInd(ind.configuracao);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar histórico de alterações.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function reverterVersao(id: string) {
    if (!token) return;
    setAtivandoId(id);
    setErro(null);
    setSucesso(null);
    try {
      const resp = await ativarConfiguracaoJogoAdmin(token, id);
      setSucesso(
        `Versão v${resp.configuracao.versao} de ${ROTULOS_JOGO[resp.configuracao.tipoJogo]} ativada.`,
      );
      await carregar();
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao ativar versão anterior.',
      );
    } finally {
      setAtivandoId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void carregar()}
          disabled={carregando}
          className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
          />
          Atualizar
        </button>
      </div>

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}
      {sucesso && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
          {sucesso}
        </div>
      )}

      {configInd && (
        <PainelSecao
          titulo="Última Alteração na Campanha Indique e Ganhe"
          subtitulo="Registro auditável da regra comercial vigente"
          acoes={
            <Link
              href="/bonus"
              className="text-xs font-medium text-amber-300 hover:underline"
            >
              Editar campanha
            </Link>
          }
        >
          <div className="grid gap-3 text-xs sm:grid-cols-4">
            <div>
              <span className="text-stone-400">Status</span>
              <p className="mt-0.5 font-semibold text-white">
                {configInd.ativa ? 'Ativa' : 'Pausada'}
              </p>
            </div>
            <div>
              <span className="text-stone-400">Bônus Indicador / Indicado</span>
              <p className="mt-0.5 font-mono text-emerald-400">
                {formatarBrl(configInd.valorBonusIndicador)} /{' '}
                {formatarBrl(configInd.valorBonusIndicado)}
              </p>
            </div>
            <div>
              <span className="text-stone-400">Responsável (UUID)</span>
              <p className="mt-0.5 font-mono text-stone-300">
                {configInd.atualizadoPorId
                  ? `${configInd.atualizadoPorId.slice(0, 8)}...`
                  : 'Sistema'}
              </p>
            </div>
            <div>
              <span className="text-stone-400">Atualizado em</span>
              <p className="mt-0.5 font-mono text-stone-300">
                {formatarDataHora(configInd.atualizadoEm)}
              </p>
            </div>
          </div>
        </PainelSecao>
      )}

      <PainelSecao
        titulo="Histórico Versionado de Configurações Matemáticas"
        subtitulo={`${configs.length} versões publicadas com autoria, RTP e rollback imediato`}
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Publicado em</th>
                <th className="px-4 py-3 font-medium">Jogo</th>
                <th className="px-4 py-3 font-medium">Versão</th>
                <th className="px-4 py-3 font-medium text-right">RTP / Margem</th>
                <th className="px-4 py-3 font-medium text-right">Limites</th>
                <th className="px-4 py-3 font-medium">Autor</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {configs.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    Nenhuma versão publicada encontrada.
                  </td>
                </tr>
              ) : (
                configs.map((cfg) => (
                  <tr key={cfg.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(cfg.criadoEm)}
                    </td>
                    <td className="px-4 py-3 font-medium text-white">
                      {ROTULOS_JOGO[cfg.tipoJogo] ?? cfg.tipoJogo}
                    </td>
                    <td className="px-4 py-3 font-mono text-amber-300">
                      v{cfg.versao}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
                      {cfg.rtpTeoricoPercentual.toFixed(2)}% /{' '}
                      {cfg.margemCasaPercentual.toFixed(2)}%
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                      {formatarBrl(cfg.apostaMinima)} –{' '}
                      {formatarBrl(cfg.apostaMaxima)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-stone-400">
                      {cfg.criadoPorId ? (
                        <Link
                          href={`/usuarios/${cfg.criadoPorId}`}
                          className="text-amber-300 hover:underline"
                        >
                          {cfg.criadoPorId.slice(0, 8)}...
                        </Link>
                      ) : (
                        'Sistema'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          cfg.ativa
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-stone-700 bg-stone-900 text-stone-400'
                        }`}
                      >
                        {cfg.ativa ? 'Ativa' : 'Inativa'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!cfg.ativa && (
                        <button
                          type="button"
                          onClick={() => void reverterVersao(cfg.id)}
                          disabled={ativandoId === cfg.id}
                          className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-200 hover:border-amber-400/40 hover:text-amber-300 disabled:opacity-40"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Ativar versão
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PainelSecao>
    </div>
  );
}
