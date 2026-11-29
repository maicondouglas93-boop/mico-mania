'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw, Search } from 'lucide-react';
import { PaginacaoAdmin } from '@/componentes/PaginacaoAdmin';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ErroApiAdmin,
  listarUsuariosAdmin,
  obterResumoAuditoria,
  UsuarioPublico,
} from '@/servicos/apiAdmin';
import { formatarBrl } from '@/servicos/formatacao';
import { ROTULOS_PAPEL } from '@/servicos/rotulosAdmin';

const LIMITE_PAGINA = 25;

export default function PaginaCarteirasFinanceiro() {
  const { token } = useAutenticacaoAdmin();
  const [usuarios, setUsuarios] = useState<UsuarioPublico[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [busca, setBusca] = useState('');
  const [resumo, setResumo] = useState<Awaited<
    ReturnType<typeof obterResumoAuditoria>
  > | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [lista, resAud] = await Promise.all([
        listarUsuariosAdmin(token, {
          pagina,
          limite: LIMITE_PAGINA,
          busca: busca.trim() || undefined,
        }),
        obterResumoAuditoria(token),
      ]);
      setUsuarios(lista.itens);
      setTotal(lista.total);
      setResumo(resAud);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível carregar as carteiras dos usuários.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, pagina, busca]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const somaDisponivelPagina = usuarios.reduce(
    (acc, u) => acc + u.saldoDisponivel,
    0,
  );
  const somaBloqueadoPagina = usuarios.reduce(
    (acc, u) => acc + u.saldoBloqueado,
    0,
  );

  return (
    <div className="space-y-5">
      <BarraMetricas
        colunas={4}
        itens={[
          {
            rotulo: 'Passivo Global Disponível',
            valor: resumo ? formatarBrl(resumo.saldoTotalDisponivel) : '—',
            subtexto: resumo ? `${resumo.totalUsuarios} contas na base` : '—',
            tom: 'destaque',
          },
          {
            rotulo: 'Passivo Global Bloqueado',
            valor: resumo ? formatarBrl(resumo.saldoTotalBloqueado) : '—',
            subtexto: 'Valores retidos em solicitação de saque',
          },
          {
            rotulo: 'Disponível na Página',
            valor: formatarBrl(somaDisponivelPagina),
            tom: 'positivo',
          },
          {
            rotulo: 'Bloqueado na Página',
            valor: formatarBrl(somaBloqueadoPagina),
          },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800/90 bg-[#131117] px-3.5 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-500" />
          <input
            type="text"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setPagina(1);
            }}
            placeholder="Buscar carteira por nome, e-mail ou CPF"
            className="w-72 rounded-md border border-stone-800 bg-[#0e0c11] py-1.5 pl-8 pr-3 text-xs text-stone-200 outline-none focus:border-amber-400/50"
          />
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/usuarios/creditos"
            className="rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-300"
          >
            Creditar Carteira
          </Link>
          <button
            type="button"
            onClick={() => void carregar()}
            disabled={carregando}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-50"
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
        titulo="Saldos por Carteira"
        subtitulo="Auditoria do saldo disponível, saldo bloqueado em saque e acesso direto ao financeiro do jogador"
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Titular</th>
                <th className="px-4 py-3 font-medium">Papel</th>
                <th className="px-4 py-3 font-medium text-right">
                  Saldo Disponível
                </th>
                <th className="px-4 py-3 font-medium text-right">
                  Saldo Bloqueado
                </th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {usuarios.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    {carregando
                      ? 'Carregando carteiras...'
                      : 'Nenhuma carteira encontrada.'}
                  </td>
                </tr>
              )}
              {usuarios.map((u) => {
                const disp = u.saldoDisponivel;
                const bloq = u.saldoBloqueado;
                return (
                  <tr key={u.id} className="transition hover:bg-stone-900/40">
                    <td className="px-4 py-3">
                      <Link
                        href={`/usuarios/${u.id}`}
                        className="font-medium text-stone-100 hover:text-amber-300"
                      >
                        {u.nomeCompleto}
                      </Link>
                      <p className="text-[11px] text-stone-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-stone-300">
                      {ROTULOS_PAPEL[u.papel]}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-emerald-400">
                      {formatarBrl(disp)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                      {formatarBrl(bloq)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
                      {formatarBrl(disp + bloq)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/usuarios/${u.id}/financeiro`}
                        className="inline-flex items-center gap-1 rounded border border-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-300 transition hover:border-amber-400/40 hover:text-amber-300"
                      >
                        Financeiro
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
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
