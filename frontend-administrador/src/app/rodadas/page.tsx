'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  listarRodadasAdmin,
  RodadaJogoAdmin,
  TipoJogo,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { exportarParaCsv, ROTULOS_JOGO } from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 25;

export default function PaginaRodadasAdmin() {
  const { token } = useAutenticacaoAdmin();

  const [rodadas, setRodadas] = useState<RodadaJogoAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [filtroJogo, setFiltroJogo] = useState<TipoJogo | 'TODOS'>('TODOS');
  const [usuarioIdFiltro, setUsuarioIdFiltro] = useState('');
  const [apenasPremiadas, setApenasPremiadas] = useState(false);

  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregarRodadas = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);

    try {
      const resp = await listarRodadasAdmin(token, {
        tipoJogo: filtroJogo === 'TODOS' ? undefined : filtroJogo,
        usuarioId: usuarioIdFiltro.trim() || undefined,
        apenasPremiadas,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setRodadas(resp.itens);
      setTotal(resp.total);
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao consultar histórico global de rodadas.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, filtroJogo, usuarioIdFiltro, apenasPremiadas, pagina]);

  useEffect(() => {
    void carregarRodadas();
  }, [carregarRodadas]);

  const apostadoPagina = rodadas.reduce((acc, r) => acc + r.valorApostado, 0);
  const premiosPagina = rodadas.reduce((acc, r) => acc + r.valorPremio, 0);
  const resultadoCasaPagina = apostadoPagina - premiosPagina;

  function lidarComExportarCsv() {
    exportarParaCsv(
      `rodadas-mico-mania-p${pagina}.csv`,
      [
        'Data',
        'Jogador',
        'E-mail',
        'Jogo',
        'Aposta (BRL)',
        'Multiplicador',
        'Prêmio (BRL)',
        'Lucro Jogador (BRL)',
        'RTP Teórico (%)',
      ],
      rodadas.map((r) => [
        formatarDataHora(r.criadoEm),
        r.nomeUsuario,
        r.emailUsuario,
        ROTULOS_JOGO[r.tipoJogo],
        r.valorApostado.toFixed(2),
        `${r.multiplicadorAplicado}x`,
        r.valorPremio.toFixed(2),
        r.lucroLiquido.toFixed(2),
        r.rtpTeoricoPercentual,
      ]),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Monitor Global de Rodadas &amp; Apostas
          </h1>
          <p className="text-sm text-stone-400">
            Auditoria em tempo real de todas as apostas, multiplicadores e prêmios
            pagos na plataforma.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={lidarComExportarCsv}
            disabled={rodadas.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-3.5 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50 disabled:opacity-40"
          >
            <Download className="h-4 w-4 text-amber-300" />
            Exportar CSV
          </button>

          <button
            type="button"
            onClick={() => void carregarRodadas()}
            disabled={carregando}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-[#141218] px-4 py-2 text-xs font-medium text-stone-200 hover:border-amber-400/50"
          >
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* KPIs da consulta */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
          <span className="text-xs text-stone-400">Apostado (página)</span>
          <p className="tabular-nums mt-1 font-mono text-xl font-bold text-white">
            {formatarBrl(apostadoPagina)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
          <span className="text-xs text-stone-400">Prêmios (página)</span>
          <p className="tabular-nums mt-1 font-mono text-xl font-bold text-amber-300">
            {formatarBrl(premiosPagina)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-800 bg-[#141218]/90 p-4">
          <span className="text-xs text-stone-400">Resultado Casa (página)</span>
          <p
            className={`tabular-nums mt-1 font-mono text-xl font-bold ${
              resultadoCasaPagina >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatarBrl(resultadoCasaPagina)}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="grid gap-3 rounded-2xl border border-stone-800 bg-[#141218]/90 p-4 md:grid-cols-4">
        <select
          value={filtroJogo}
          onChange={(e) => {
            setFiltroJogo(e.target.value as TipoJogo | 'TODOS');
            setPagina(1);
          }}
          className="rounded-xl border border-stone-700 bg-[#0b0a0d] px-3 py-2 text-xs text-white"
        >
          <option value="TODOS">Todas as modalidades</option>
          <option value="TIGRE_DA_SORTE">Tigre da Sorte 3×3</option>
          <option value="CRASH_FOGUETE">Crash Foguete</option>
          <option value="PLINKO">Plinko Mico</option>
          <option value="TORRE_MICO">Mico Tower</option>
          <option value="RODA_MICO">Roda do Mico</option>
          <option value="PENALTI_MICO">Pênalti do Mico</option>
          <option value="CAMPO_MINADO">Campo Minado 5×5</option>
          <option value="CACA_NIQUEL">Caça-Níquel 777</option>
          <option value="ROLETA_EUROPEIA">Roleta Europeia</option>
          <option value="DADO_JUSTO">Dado Justo</option>
        </select>

        <input
          type="text"
          placeholder="Filtrar por ID do usuário (opcional)"
          value={usuarioIdFiltro}
          onChange={(e) => {
            setUsuarioIdFiltro(e.target.value);
            setPagina(1);
          }}
          className="rounded-xl border border-stone-700 bg-[#0b0a0d] px-3.5 py-2 font-mono text-xs text-white md:col-span-2"
        />

        <label className="flex items-center gap-2 rounded-xl border border-stone-700 bg-[#0b0a0d] px-3.5 py-2 text-xs text-stone-200">
          <input
            type="checkbox"
            checked={apenasPremiadas}
            onChange={(e) => {
              setApenasPremiadas(e.target.checked);
              setPagina(1);
            }}
            className="accent-amber-400"
          />
          Somente rodadas premiadas
        </label>
      </div>

      {erro && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {erro}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-stone-800 bg-[#141218]/90 p-6">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-stone-800 text-stone-400">
              <th className="py-2.5 pr-3">Data</th>
              <th className="py-2.5 pr-3">Jogador</th>
              <th className="py-2.5 pr-3">Modalidade</th>
              <th className="py-2.5 pr-3 text-right">Aposta</th>
              <th className="py-2.5 pr-3 text-right">Mult.</th>
              <th className="py-2.5 pr-3 text-right">Prêmio</th>
              <th className="py-2.5 pr-3 text-right">Resultado Casa</th>
              <th className="py-2.5 text-right">RTP Teórico</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/70">
            {rodadas.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-4 text-center text-stone-400">
                  Nenhuma rodada encontrada para os filtros aplicados.
                </td>
              </tr>
            ) : (
              rodadas.map((r) => {
                const resultadoCasa = r.valorApostado - r.valorPremio;
                return (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-stone-400">
                      {formatarDataHora(r.criadoEm)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="block font-medium text-white">
                        {r.nomeUsuario}
                      </span>
                      <span className="text-[11px] text-stone-400">
                        {r.emailUsuario}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-amber-200">
                      {ROTULOS_JOGO[r.tipoJogo]}
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 pr-3 text-right font-mono text-stone-200">
                      {formatarBrl(r.valorApostado)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 pr-3 text-right font-mono text-stone-300">
                      {r.multiplicadorAplicado}×
                    </td>
                    <td
                      className={`tabular-nums whitespace-nowrap py-2.5 pr-3 text-right font-mono font-semibold ${
                        r.valorPremio > 0 ? 'text-amber-300' : 'text-stone-500'
                      }`}
                    >
                      {formatarBrl(r.valorPremio)}
                    </td>
                    <td
                      className={`tabular-nums whitespace-nowrap py-2.5 pr-3 text-right font-mono font-semibold ${
                        resultadoCasa >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatarBrl(resultadoCasa)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap py-2.5 text-right font-mono text-stone-400">
                      {r.rtpTeoricoPercentual}%
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PaginacaoAdmin
        pagina={pagina}
        limite={LIMITE_PAGINA}
        total={total}
        aoMudarPagina={setPagina}
      />
    </div>
  );
}
