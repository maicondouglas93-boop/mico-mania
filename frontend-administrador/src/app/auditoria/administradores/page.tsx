'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ConfiguracaoMatematicaJogo,
  ErroApiAdmin,
  LancamentoCaixaEmpresa,
  listarConfiguracoesJogosAdmin,
  listarUsuariosAdmin,
  obterResumoFinanceiroAdmin,
  UsuarioPublico,
} from '@/servicos/apiAdmin';
import { formatarDataHora } from '@/servicos/formatacao';

export default function PaginaAtividadesAdminsAuditoria() {
  const { token } = useAutenticacaoAdmin();
  const [admins, setAdmins] = useState<UsuarioPublico[]>([]);
  const [configs, setConfigs] = useState<ConfiguracaoMatematicaJogo[]>([]);
  const [lancamentosCaixa, setLancamentosCaixa] = useState<
    LancamentoCaixaEmpresa[]
  >([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [admRes, cfgRes, finRes] = await Promise.all([
        listarUsuariosAdmin(token, {
          papel: 'ADMINISTRADOR',
          pagina: 1,
          limite: 100,
        }),
        listarConfiguracoesJogosAdmin(token),
        obterResumoFinanceiroAdmin(token),
      ]);
      setAdmins(admRes.itens);
      setConfigs(cfgRes.itens);
      setLancamentosCaixa(finRes.lancamentosEmpresa);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar atividades dos administradores.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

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

      <BarraMetricas
        colunas={3}
        itens={[
          { rotulo: 'Contas Administradoras', valor: admins.length },
          {
            rotulo: 'Versões Matemáticas Publicadas',
            valor: configs.length,
            tom: 'destaque',
          },
          {
            rotulo: 'Lançamentos de Caixa Empresa',
            valor: lancamentosCaixa.length,
          },
        ]}
      />

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <PainelSecao
        titulo="Atividades por Administrador"
        subtitulo="Contas com privilégio ADMINISTRADOR e total de alterações matemáticas e lançamentos financeiros vinculados"
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Administrador</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">
                  Versões de Jogos
                </th>
                <th className="px-4 py-3 font-medium text-right">
                  Lançamentos Caixa
                </th>
                <th className="px-4 py-3 font-medium">Cadastro</th>
                <th className="px-4 py-3 font-medium text-right">Perfil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {admins.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-stone-500"
                  >
                    {carregando
                      ? 'Carregando administradores...'
                      : 'Nenhum administrador encontrado.'}
                  </td>
                </tr>
              ) : (
                admins.map((adm) => {
                  const qtdConfigs = configs.filter(
                    (c) => c.criadoPorId === adm.id,
                  ).length;
                  const qtdCaixa = lancamentosCaixa.filter(
                    (l) => l.criadoPorId === adm.id,
                  ).length;

                  return (
                    <tr key={adm.id} className="hover:bg-stone-900/40">
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">
                          {adm.nomeCompleto}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {adm.email}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            adm.ativo
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {adm.ativo ? 'Ativo' : 'Bloqueado'}
                        </span>
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                        {qtdConfigs}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
                        {qtdCaixa}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-stone-400">
                        {formatarDataHora(adm.criadoEm)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/usuarios/${adm.id}`}
                          className="inline-flex items-center gap-1 text-stone-300 hover:text-amber-300"
                        >
                          Abrir
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </PainelSecao>
    </div>
  );
}
