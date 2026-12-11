'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { SubmenuFiltros } from '@/componentes/sistema/SubmenuFiltros';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  listarRodadasAdmin,
  RodadaJogoAdmin,
  TipoJogo,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_JOGO } from '@/servicos/rotulosAdmin';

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

export default function PaginaApostasOperacao() {
  const { token } = useAutenticacaoAdmin();
  const [filtroPremio, setFiltroPremio] = useState<'TODAS' | 'PREMIADAS'>(
    'TODAS',
  );
  const [tipoJogo, setTipoJogo] = useState<TipoJogo | ''>('');
  const [rodadas, setRodadas] = useState<RodadaJogoAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await listarRodadasAdmin(token, {
        tipoJogo: tipoJogo || undefined,
        apenasPremiadas: filtroPremio === 'PREMIADAS',
        pagina,
        limite: LIMITE_PAGINA,
      });
      setRodadas(res.itens);
      setTotal(res.total);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar apostas e resultados.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, tipoJogo, filtroPremio, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const apostadoPagina = rodadas.reduce((acc, r) => acc + r.valorApostado, 0);
  const premiosPagina = rodadas.reduce((acc, r) => acc + r.valorPremio, 0);
  const maiorMult = rodadas.reduce(
    (max, r) => Math.max(max, r.multiplicadorAplicado),
    0,
  );

  return (
    <div className="space-y-5">
      <SubmenuFiltros<'TODAS' | 'PREMIADAS'>
        valorAtivo={filtroPremio}
        aoSelecionar={(v) => {
          setFiltroPremio(v);
          setPagina(1);
        }}
        opcoes={[
          { valor: 'TODAS', rotulo: 'Todas as Apostas' },
          { valor: 'PREMIADAS', rotulo: 'Somente Premiadas' },
        ]}
        extrasDireita={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tipoJogo}
              onChange={(e) => {
                setTipoJogo(e.target.value as TipoJogo | '');
                setPagina(1);
              }}
              className="rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs text-stone-200 outline-none focus:border-amber-400/50"
            >
              <option value="">Todos os jogos</option>
              {JOGOS_LISTA.map((j) => (
                <option key={j} value={j}>
                  {ROTULOS_JOGO[j]}
                </option>
              ))}
            </select>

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
        }
      />

      <BarraMetricas
        colunas={4}
        itens={[
          { rotulo: 'Registros Filtrados', valor: total },
          { rotulo: 'Apostado (Página)', valor: formatarBrl(apostadoPagina) },
          {
            rotulo: 'Premiação (Página)',
            valor: formatarBrl(premiosPagina),
            tom: 'positivo',
          },
          {
            rotulo: 'Maior Multiplicador (Página)',
            valor: `${maiorMult.toFixed(2)}×`,
            tom: 'destaque',
          },
        ]}
      />

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Apostas e Resultados"
        subtitulo="Auditoria direta de entradas, multiplicadores e pagamentos por aposta"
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
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {rodadas.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    {carregando
                      ? 'Carregando apostas...'
                      : 'Nenhuma aposta localizada.'}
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
                    </td>
                    <td className="px-4 py-3 text-stone-300">
                      {ROTULOS_JOGO[r.tipoJogo] ?? r.tipoJogo}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
                      {formatarBrl(r.valorApostado)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                      {r.multiplicadorAplicado.toFixed(2)}×
                    </td>
                    <td
                      className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                        r.valorPremio > 0
                          ? 'text-emerald-400'
                          : 'text-stone-500'
                      }`}
                    >
                      {formatarBrl(r.valorPremio)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/operacao/rodadas/${r.id}`}
                        className="inline-flex items-center gap-1 text-stone-300 hover:text-amber-300"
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
