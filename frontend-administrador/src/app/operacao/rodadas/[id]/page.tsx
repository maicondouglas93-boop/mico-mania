'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, User } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { CabecalhoModulo } from '@/componentes/sistema/CabecalhoModulo';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { VisualizadorJsonAuditoria } from '@/componentes/sistema/VisualizadorJsonAuditoria';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  DetalhesRodadaAdmin,
  ErroApiAdmin,
  obterDetalhesRodadaAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ROTULOS_JOGO,
  ROTULOS_TIPO_LANCAMENTO,
} from '@/servicos/rotulosAdmin';

export default function PaginaDetalheRodada() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAutenticacaoAdmin();
  const [detalhes, setDetalhes] = useState<DetalhesRodadaAdmin | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token || !id) return;
    setCarregando(true);
    setErro(null);
    try {
      const dados = await obterDetalhesRodadaAdmin(token, id);
      setDetalhes(dados);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível carregar os detalhes da rodada.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, id]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const r = detalhes?.rodada;

  return (
    <div className="space-y-6">
      <CabecalhoModulo
        breadcrumbs={[
          { rotulo: 'Início', href: '/' },
          { rotulo: 'Operação e Jogos', href: '/operacao' },
          { rotulo: 'Rodadas', href: '/operacao/rodadas' },
          { rotulo: `#${id.slice(0, 8)}` },
        ]}
        titulo={
          r
            ? `Auditoria de Rodada — ${ROTULOS_JOGO[r.tipoJogo] ?? r.tipoJogo}`
            : 'Auditoria de Rodada'
        }
        descricao={`Registro completo de aposta, sorteio RNG e impacto financeiro (${id})`}
        acoes={
          <>
            <Link
              href="/operacao/rodadas"
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#131117] px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-amber-400/40 hover:text-amber-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para Rodadas
            </Link>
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
          </>
        }
      />

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      {r && (
        <>
          <BarraMetricas
            colunas={4}
            itens={[
              {
                rotulo: 'Valor Apostado',
                valor: formatarBrl(r.valorApostado),
              },
              {
                rotulo: 'Multiplicador',
                valor: `${r.multiplicadorAplicado.toFixed(2)}×`,
                tom: 'destaque',
              },
              {
                rotulo: 'Prêmio Pago',
                valor: formatarBrl(r.valorPremio),
                tom: r.valorPremio > 0 ? 'positivo' : 'padrao',
              },
              {
                rotulo: 'Lucro Líquido Jogador',
                valor: formatarBrl(r.lucroLiquido),
                tom: r.lucroLiquido >= 0 ? 'positivo' : 'negativo',
              },
            ]}
          />

          <div className="grid gap-5 lg:grid-cols-2">
            <PainelSecao
              titulo="Participante"
              subtitulo="Identificação do jogador que realizou a aposta"
            >
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Nome</dt>
                  <dd className="font-medium text-white">{r.nomeUsuario}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">E-mail</dt>
                  <dd className="text-stone-300">{r.emailUsuario}</dd>
                </div>
                <div className="flex justify-between gap-4 pb-2">
                  <dt className="text-stone-400">Data / Hora</dt>
                  <dd className="font-mono text-stone-300">
                    {formatarDataHora(r.criadoEm)}
                  </dd>
                </div>
              </dl>
              <div className="mt-3">
                <Link
                  href={`/usuarios/${r.usuarioId}/apostas`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20"
                >
                  <User className="h-3.5 w-3.5" />
                  Apostas do Usuário
                </Link>
              </div>
            </PainelSecao>

            <PainelSecao
              titulo="Parâmetros Matemáticos Aplicados"
              subtitulo="Snapshot auditável registrado no instante da execução"
            >
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Jogo</dt>
                  <dd className="font-semibold text-amber-300">
                    {ROTULOS_JOGO[r.tipoJogo] ?? r.tipoJogo}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">RTP Teórico</dt>
                  <dd className="font-mono text-stone-200">
                    {r.rtpTeoricoPercentual.toFixed(4)}%
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
                  <dt className="text-stone-400">Margem da Casa</dt>
                  <dd className="font-mono text-stone-200">
                    {r.margemCasaPercentual.toFixed(4)}%
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-stone-400">Chave de Idempotência</dt>
                  <dd className="max-w-xs break-all text-right font-mono text-stone-400">
                    {r.chaveIdempotencia}
                  </dd>
                </div>
              </dl>
            </PainelSecao>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <VisualizadorJsonAuditoria
              titulo="Entrada da Aposta (JSON)"
              dados={r.entradaAposta}
            />
            <VisualizadorJsonAuditoria
              titulo="Resultado do Sorteio RNG (JSON)"
              dados={r.resultadoSorteio}
            />
          </div>

          <PainelSecao
            titulo={`Lançamentos no Ledger (${detalhes.lancamentosRelacionados.length})`}
            subtitulo="Débito de aposta, crédito de prêmio ou estornos desta rodada"
            semPadding
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
                <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Data</th>
                    <th className="px-4 py-3 font-medium">Tipo</th>
                    <th className="px-4 py-3 font-medium">Descrição</th>
                    <th className="px-4 py-3 font-medium text-right">Valor</th>
                    <th className="px-4 py-3 font-medium text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60">
                  {detalhes.lancamentosRelacionados.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-stone-500"
                      >
                        Nenhum lançamento associado encontrado.
                      </td>
                    </tr>
                  ) : (
                    detalhes.lancamentosRelacionados.map((l) => (
                      <tr key={l.id} className="hover:bg-stone-900/40">
                        <td className="px-4 py-3 font-mono text-[11px] text-stone-400">
                          {formatarDataHora(l.criadoEm)}
                        </td>
                        <td className="px-4 py-3 text-stone-200">
                          {ROTULOS_TIPO_LANCAMENTO[l.tipo] ?? l.tipo}
                        </td>
                        <td className="px-4 py-3 text-stone-300">
                          {l.descricao}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-white">
                          {formatarBrl(l.valor)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/financeiro/transacoes/${l.id}`}
                            className="text-amber-300 hover:underline"
                          >
                            Detalhe
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </PainelSecao>
        </>
      )}
    </div>
  );
}
