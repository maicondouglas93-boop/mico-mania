'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { useUsuarioDetalhe } from '@/componentes/modulos/ContextoUsuarioDetalhe';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { SubmenuFiltros } from '@/componentes/sistema/SubmenuFiltros';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  listarRodadasAdmin,
  RodadaJogoAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_JOGO } from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 25;

export default function PaginaApostasUsuario() {
  const { usuarioId } = useUsuarioDetalhe();
  const { token } = useAutenticacaoAdmin();
  const [filtroPremio, setFiltroPremio] = useState<'TODAS' | 'PREMIADAS'>(
    'TODAS',
  );
  const [rodadas, setRodadas] = useState<RodadaJogoAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token || !usuarioId) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await listarRodadasAdmin(token, {
        usuarioId,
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
          : 'Erro ao carregar apostas do usuário.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, usuarioId, filtroPremio, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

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

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Histórico de Apostas"
        subtitulo={`${total} rodadas encontradas para este usuário`}
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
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
                    colSpan={7}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    {carregando
                      ? 'Carregando apostas...'
                      : 'Nenhuma aposta registrada para este filtro.'}
                  </td>
                </tr>
              ) : (
                rodadas.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-stone-400">
                      {formatarDataHora(r.criadoEm)}
                    </td>
                    <td className="px-4 py-3 font-medium text-stone-200">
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
