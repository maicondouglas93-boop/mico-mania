'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  listarRodadasAdmin,
  RodadaJogoAdmin,
  TipoJogo,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { exportarParaCsv, ROTULOS_JOGO } from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 30;
const JOGOS_LISTA: TipoJogo[] = [
  'TIGRE_DA_SORTE',
  'CRASH_FOGUETE',
  'PLINKO',
  'TORRE_MICO',
  'RODA_MICO',
  'PENALTI_MICO',
  'KENO_MICO',
  'RASPADINHA_MICO',
  'HILO_MICO',
  'MICO_OLIMPO',
  'COFRE_MICO',
  'CORRIDA_MICO',
  'CODIGO_MICO',
  'CAMPO_MINADO',
  'CACA_NIQUEL',
  'ROLETA_EUROPEIA',
  'DADO_JUSTO',
];

function MonitorRodadasInterno() {
  const { token } = useAutenticacaoAdmin();
  const searchParams = useSearchParams();
  const jogoParam = searchParams.get('jogo') as TipoJogo | null;
  const jogoInicial =
    jogoParam && JOGOS_LISTA.includes(jogoParam) ? jogoParam : '';

  const [tipoJogo, setTipoJogo] = useState<TipoJogo | ''>(jogoInicial);
  const [usuarioIdFiltro, setUsuarioIdFiltro] = useState('');
  const [rodadas, setRodadas] = useState<RodadaJogoAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (jogoParam && JOGOS_LISTA.includes(jogoParam)) {
      setTipoJogo(jogoParam);
      setPagina(1);
    }
  }, [jogoParam]);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await listarRodadasAdmin(token, {
        tipoJogo: tipoJogo || undefined,
        usuarioId: usuarioIdFiltro.trim() || undefined,
        pagina,
        limite: LIMITE_PAGINA,
      });
      setRodadas(res.itens);
      setTotal(res.total);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar rodadas monitoradas.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, tipoJogo, usuarioIdFiltro, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800/90 bg-[#131117] px-3.5 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={tipoJogo}
            onChange={(e) => {
              setTipoJogo(e.target.value as TipoJogo | '');
              setPagina(1);
            }}
            className="rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-1.5 text-xs text-stone-200 outline-none focus:border-amber-400/50"
          >
            <option value="">Todos os jogos</option>
            {JOGOS_LISTA.map((j) => (
              <option key={j} value={j}>
                {ROTULOS_JOGO[j]}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-500" />
            <input
              type="text"
              value={usuarioIdFiltro}
              onChange={(e) => {
                setUsuarioIdFiltro(e.target.value);
                setPagina(1);
              }}
              placeholder="Filtrar por UUID do jogador"
              className="w-60 rounded-md border border-stone-800 bg-[#0e0c11] py-1.5 pl-8 pr-3 font-mono text-xs text-white outline-none focus:border-amber-400/50"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={rodadas.length === 0}
            onClick={() =>
              exportarParaCsv(
                `rodadas-${new Date().toISOString().slice(0, 10)}.csv`,
                [
                  'ID',
                  'Data',
                  'Jogador',
                  'E-mail',
                  'Jogo',
                  'Apostado',
                  'Multiplicador',
                  'Prêmio',
                  'Lucro Líquido',
                ],
                rodadas.map((r) => [
                  r.id,
                  r.criadoEm,
                  r.nomeUsuario,
                  r.emailUsuario,
                  ROTULOS_JOGO[r.tipoJogo] ?? r.tipoJogo,
                  r.valorApostado.toFixed(2),
                  r.multiplicadorAplicado.toFixed(2),
                  r.valorPremio.toFixed(2),
                  r.lucroLiquido.toFixed(2),
                ]),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs font-medium text-stone-300 hover:border-stone-700 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>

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
        </div>
      </div>

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Monitoramento & Histórico de Rodadas"
        subtitulo={`${total} rodadas executadas com rastreabilidade completa`}
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Jogador</th>
                <th className="px-4 py-3 font-medium">Jogo</th>
                <th className="px-4 py-3 font-medium text-right">Aposta</th>
                <th className="px-4 py-3 font-medium text-right">Mult.</th>
                <th className="px-4 py-3 font-medium text-right">Prêmio</th>
                <th className="px-4 py-3 font-medium text-right">Resultado</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {rodadas.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    {carregando
                      ? 'Carregando rodadas...'
                      : 'Nenhuma rodada encontrada.'}
                  </td>
                </tr>
              ) : (
                rodadas.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(r.criadoEm)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/usuarios/${r.usuarioId}`}
                        className="font-medium text-stone-100 hover:text-amber-300"
                      >
                        {r.nomeUsuario}
                      </Link>
                      <p className="text-[11px] text-stone-500">
                        {r.emailUsuario}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-stone-200">
                      {ROTULOS_JOGO[r.tipoJogo] ?? r.tipoJogo}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-300">
                      {formatarBrl(r.valorApostado)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                      {r.multiplicadorAplicado.toFixed(2)}×
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-emerald-400">
                      {formatarBrl(r.valorPremio)}
                    </td>
                    <td
                      className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                        r.lucroLiquido >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {formatarBrl(r.lucroLiquido)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/operacao/rodadas/${r.id}`}
                        className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-300 hover:border-amber-400/40 hover:text-amber-300"
                      >
                        Auditar
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-stone-800/80 px-4 py-3">
          <PaginacaoAdmin
            pagina={pagina}
            limite={LIMITE_PAGINA}
            total={total}
            aoMudarPagina={setPagina}
          />
        </div>
      </PainelSecao>
    </div>
  );
}

export default function PaginaRodadasOperacao() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg border border-stone-800/80 bg-[#131117] p-6 text-xs text-stone-400">
          Carregando monitor de rodadas...
        </div>
      }
    >
      <MonitorRodadasInterno />
    </Suspense>
  );
}
