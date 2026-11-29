'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, Download, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { SubmenuFiltros } from '@/componentes/sistema/SubmenuFiltros';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  CategoriaLancamentoCaixa,
  criarLancamentoCaixaAdmin,
  ErroApiAdmin,
  excluirLancamentoCaixaAdmin,
  obterResumoFinanceiroAdmin,
  TipoLancamentoCaixa,
} from '@/servicos/apiAdmin';
import {
  formatarDiaCurto,
  obterDataHojeBr,
  subtrairDiasBr,
} from '@/servicos/datasFinanceiro';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import {
  ESTILOS_TIPO_CAIXA,
  exportarParaCsv,
  ROTULOS_CATEGORIA_CAIXA,
  ROTULOS_ORIGEM_FLUXO,
  ROTULOS_TIPO_CAIXA,
} from '@/servicos/rotulosAdmin';

type ResumoFinanceiro = Awaited<ReturnType<typeof obterResumoFinanceiroAdmin>>;

const CATEGORIAS_POR_TIPO: Record<
  TipoLancamentoCaixa,
  CategoriaLancamentoCaixa[]
> = {
  SAIDA: [
    'INFRAESTRUTURA',
    'MARKETING',
    'IMPOSTOS',
    'EQUIPE',
    'TAXAS_GATEWAY',
    'OUTROS',
  ],
  RETIRADA_LUCRO: ['RETIRADA_SOCIO', 'OUTROS'],
  ENTRADA: ['APORTE_CAIXA', 'RECEITA_EXTRA', 'OUTROS'],
};

export default function PaginaConciliacaoFinanceiro() {
  const { token } = useAutenticacaoAdmin();
  const [dataInicio, setDataInicio] = useState(subtrairDiasBr(29));
  const [dataFim, setDataFim] = useState(obterDataHojeBr());
  const [resumo, setResumo] = useState<ResumoFinanceiro | null>(null);
  const [filtroDirecao, setFiltroDirecao] = useState<
    'TODAS' | 'ENTRADA' | 'SAIDA'
  >('TODAS');
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const [tipoNovo, setTipoNovo] = useState<TipoLancamentoCaixa>('SAIDA');
  const [categoriaNova, setCategoriaNova] =
    useState<CategoriaLancamentoCaixa>('INFRAESTRUTURA');
  const [valorNovo, setValorNovo] = useState('');
  const [descricaoNova, setDescricaoNova] = useState('');
  const [observacaoNova, setObservacaoNova] = useState('');
  const [dataReferenciaNova, setDataReferenciaNova] = useState(
    obterDataHojeBr(),
  );

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const dados = await obterResumoFinanceiroAdmin(token, {
        dataInicio: dataInicio || undefined,
        dataFim: dataFim || undefined,
      });
      setResumo(dados);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível carregar os dados de conciliação.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token, dataInicio, dataFim]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function aoAlterarTipo(tipo: TipoLancamentoCaixa) {
    setTipoNovo(tipo);
    setCategoriaNova(CATEGORIAS_POR_TIPO[tipo][0]);
  }

  async function criarLancamento(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    const valorNum = Number(valorNovo.replace(',', '.'));
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      setErro('Informe um valor positivo válido para o lançamento.');
      return;
    }

    setSalvando(true);
    setErro(null);
    setSucesso(null);
    try {
      await criarLancamentoCaixaAdmin(token, {
        tipo: tipoNovo,
        categoria: categoriaNova,
        valor: valorNum,
        descricao: descricaoNova.trim(),
        observacao: observacaoNova.trim() || undefined,
        dataReferencia: dataReferenciaNova,
      });
      setValorNovo('');
      setDescricaoNova('');
      setObservacaoNova('');
      setSucesso('Lançamento registrado no Livro Caixa.');
      await carregar();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao registrar lançamento.',
      );
    } finally {
      setSalvando(false);
    }
  }

  async function excluirLancamento(id: string) {
    if (!token) return;
    setExcluindoId(id);
    setErro(null);
    setSucesso(null);
    try {
      await excluirLancamentoCaixaAdmin(token, id);
      setSucesso('Lançamento removido do Livro Caixa.');
      await carregar();
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Erro ao excluir lançamento.',
      );
    } finally {
      setExcluindoId(null);
    }
  }

  const movimentacoesFiltradas = useMemo(() => {
    if (!resumo) return [];
    if (filtroDirecao === 'TODAS') return resumo.movimentacoesCaixa;
    return resumo.movimentacoesCaixa.filter((m) => m.direcao === filtroDirecao);
  }, [resumo, filtroDirecao]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-800/90 bg-[#131117] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-stone-400">Janela de conciliação:</span>
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1 text-white"
          />
          <span className="text-stone-500">até</span>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1 text-white"
          />
        </div>
        <button
          type="button"
          onClick={() => void carregar()}
          disabled={carregando}
          className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1 font-semibold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
          />
          Reconciliar Período
        </button>
      </div>

      {resumo && (
        <BarraMetricas
          colunas={4}
          itens={[
            {
              rotulo: 'Caixa Acumulado',
              valor: formatarBrl(resumo.lucros.saldoCaixaAcumuladoTotal),
              tom: 'positivo',
            },
            {
              rotulo: 'Passivo Carteiras',
              valor: formatarBrl(resumo.lucros.passivoCarteirasTotal),
              subtexto: `Livre ${formatarBrl(resumo.lucros.passivoCarteirasDisponivel)} | Bloq. ${formatarBrl(resumo.lucros.passivoCarteirasBloqueado)}`,
              tom: 'destaque',
            },
            {
              rotulo: 'Caixa Livre Estimado',
              valor: formatarBrl(resumo.lucros.caixaLivreEstimado),
              tom:
                resumo.lucros.caixaLivreEstimado >= 0
                  ? 'positivo'
                  : 'negativo',
            },
            {
              rotulo: 'Lançamentos Manuais',
              valor: resumo.lancamentosEmpresa.length,
              subtexto: `PIX líquido: ${formatarBrl(resumo.lucros.fluxoCaixaOperacional)}`,
            },
          ]}
        />
      )}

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

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <PainelSecao
            titulo="Novo Lançamento — Livro Caixa"
            subtitulo="Despesas operacionais, aportes de capital ou retiradas de lucro"
          >
            <form
              onSubmit={(e) => void criarLancamento(e)}
              className="space-y-3 text-xs"
            >
            <div>
              <label className="mb-1 block font-medium text-stone-300">
                Tipo de movimentação
              </label>
              <select
                value={tipoNovo}
                onChange={(e) =>
                  aoAlterarTipo(e.target.value as TipoLancamentoCaixa)
                }
                className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
              >
                <option value="SAIDA">Despesa Operacional (Saída)</option>
                <option value="RETIRADA_LUCRO">
                  Retirada de Lucro / Sócio (Saída)
                </option>
                <option value="ENTRADA">Aporte / Receita Extra (Entrada)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-stone-300">
                Categoria
              </label>
              <select
                value={categoriaNova}
                onChange={(e) =>
                  setCategoriaNova(e.target.value as CategoriaLancamentoCaixa)
                }
                className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
              >
                {CATEGORIAS_POR_TIPO[tipoNovo].map((cat) => (
                  <option key={cat} value={cat}>
                    {ROTULOS_CATEGORIA_CAIXA[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-stone-300">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="150.00"
                  value={valorNovo}
                  onChange={(e) => setValorNovo(e.target.value)}
                  className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-stone-300">
                  Data de referência
                </label>
                <input
                  type="date"
                  required
                  value={dataReferenciaNova}
                  onChange={(e) => setDataReferenciaNova(e.target.value)}
                  className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-medium text-stone-300">
                Descrição
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={200}
                placeholder="Ex.: Servidor / Tráfego / Aporte inicial"
                value={descricaoNova}
                onChange={(e) => setDescricaoNova(e.target.value)}
                className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-stone-300">
                Observação (opcional)
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={observacaoNova}
                onChange={(e) => setObservacaoNova(e.target.value)}
                className="w-full rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2 text-white outline-none focus:border-amber-400/50"
              />
            </div>

            <button
              type="submit"
              disabled={salvando}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-amber-400 px-4 py-2 font-semibold text-stone-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {salvando ? 'Registrando...' : 'Registrar no Livro Caixa'}
            </button>
          </form>
        </PainelSecao>
        </div>

        <div className="lg:col-span-3">
          <PainelSecao
            titulo="Lançamentos Manuais da Empresa"
            subtitulo="Registros do Livro Caixa dentro da janela filtrada"
            semPadding
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
                <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Data</th>
                    <th className="px-4 py-3 font-medium">Tipo</th>
                    <th className="px-4 py-3 font-medium">Categoria / Descrição</th>
                    <th className="px-4 py-3 font-medium text-right">Valor</th>
                    <th className="px-4 py-3 font-medium text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60">
                  {!resumo || resumo.lancamentosEmpresa.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-stone-500"
                      >
                        Nenhum lançamento manual no período selecionado.
                      </td>
                    </tr>
                  ) : (
                    resumo.lancamentosEmpresa.map((item) => (
                      <tr key={item.id} className="hover:bg-stone-900/40">
                        <td className="tabular-nums px-4 py-3 text-stone-400">
                          {formatarDiaCurto(item.dataReferencia.slice(0, 10))}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${ESTILOS_TIPO_CAIXA[item.tipo]}`}
                          >
                            {ROTULOS_TIPO_CAIXA[item.tipo]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-white">
                            {item.descricao}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {ROTULOS_CATEGORIA_CAIXA[item.categoria]}
                            {item.criadoPorNome ? ` | ${item.criadoPorNome}` : ''}
                          </p>
                        </td>
                        <td
                          className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                            item.tipo === 'ENTRADA'
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {item.tipo === 'ENTRADA' ? '+' : '−'}
                          {formatarBrl(item.valor)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void excluirLancamento(item.id)}
                            disabled={excluindoId === item.id}
                            aria-label={`Excluir ${item.descricao}`}
                            className="inline-flex rounded border border-stone-800 p-1.5 text-stone-400 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </PainelSecao>
        </div>
      </div>

      <SubmenuFiltros<'TODAS' | 'ENTRADA' | 'SAIDA'>
        valorAtivo={filtroDirecao}
        aoSelecionar={setFiltroDirecao}
        opcoes={[
          { valor: 'TODAS', rotulo: 'Todas Movimentações' },
          { valor: 'ENTRADA', rotulo: 'Somente Entradas' },
          { valor: 'SAIDA', rotulo: 'Somente Saídas' },
        ]}
        extrasDireita={
          <button
            type="button"
            disabled={!resumo || movimentacoesFiltradas.length === 0}
            onClick={() => {
              if (!resumo) return;
              exportarParaCsv(
                `conciliacao-${dataInicio || 'inicio'}-a-${dataFim || 'hoje'}.csv`,
                ['Data', 'Direção', 'Origem', 'Categoria', 'Descrição', 'Titular', 'Valor'],
                movimentacoesFiltradas.map((m) => [
                  formatarDataHora(m.data),
                  m.direcao,
                  ROTULOS_ORIGEM_FLUXO[m.origem] ?? m.origem,
                  ROTULOS_CATEGORIA_CAIXA[
                    m.categoria as CategoriaLancamentoCaixa
                  ] ?? m.categoria,
                  m.descricao,
                  m.usuarioNome ?? '',
                  (m.direcao === 'ENTRADA' ? m.valor : -m.valor).toFixed(2),
                ]),
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-800 bg-[#0e0c11] px-2.5 py-1.5 text-xs font-medium text-stone-300 hover:border-stone-700 hover:text-white disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar Conciliação CSV
          </button>
        }
      />

      <PainelSecao
        titulo="Extrato Unificado de Fluxo de Caixa"
        subtitulo={`${movimentacoesFiltradas.length} movimentações entre PIX, saques pagos e Livro Caixa`}
        semPadding
        acoes={
          <span className="inline-flex items-center gap-1.5 text-[11px] text-stone-400">
            <BookOpenCheck className="h-3.5 w-3.5 text-amber-400" />
            Conciliação bancária e operacional
          </span>
        }
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Origem</th>
                <th className="px-4 py-3 font-medium">Categoria</th>
                <th className="px-4 py-3 font-medium">Descrição</th>
                <th className="px-4 py-3 font-medium">Titular / Admin</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {movimentacoesFiltradas.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    Nenhuma movimentação encontrada.
                  </td>
                </tr>
              ) : (
                movimentacoesFiltradas.map((mov) => (
                  <tr key={mov.id} className="hover:bg-stone-900/40">
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-stone-400">
                      {formatarDataHora(mov.data)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          mov.direcao === 'ENTRADA'
                            ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                            : 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {ROTULOS_ORIGEM_FLUXO[mov.origem] ?? mov.origem}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-300">
                      {ROTULOS_CATEGORIA_CAIXA[
                        mov.categoria as CategoriaLancamentoCaixa
                      ] ?? mov.categoria}
                    </td>
                    <td className="px-4 py-3 text-white">{mov.descricao}</td>
                    <td className="px-4 py-3 text-stone-400">
                      {mov.usuarioNome ?? '—'}
                    </td>
                    <td
                      className={`tabular-nums px-4 py-3 text-right font-mono font-semibold ${
                        mov.direcao === 'ENTRADA'
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {mov.direcao === 'ENTRADA' ? '+' : '−'}
                      {formatarBrl(mov.valor)}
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
