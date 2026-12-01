'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ConfiguracaoIndicacaoAdmin,
  ConfiguracaoMatematicaJogo,
  ErroApiAdmin,
  listarConfiguracoesJogosAdmin,
  obterConfiguracaoIndicacaoAdmin,
  obterResumoAuditoria,
  ResumoAuditoriaPlataforma,
  SaudeSistemaAdmin,
  verificarSaudeSistemaAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';

export default function PaginaConfiguracoesGerais() {
  const { token } = useAutenticacaoAdmin();
  const [saude, setSaude] = useState<SaudeSistemaAdmin | null>(null);
  const [resumo, setResumo] = useState<ResumoAuditoriaPlataforma | null>(null);
  const [configs, setConfigs] = useState<ConfiguracaoMatematicaJogo[]>([]);
  const [indicacao, setIndicacao] =
    useState<ConfiguracaoIndicacaoAdmin | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [saudeRes, audRes, cfgRes, indRes] = await Promise.all([
        verificarSaudeSistemaAdmin(),
        obterResumoAuditoria(token),
        listarConfiguracoesJogosAdmin(token, { apenasAtivas: true }),
        obterConfiguracaoIndicacaoAdmin(token),
      ]);
      setSaude(saudeRes);
      setResumo(audRes);
      setConfigs(cfgRes.itens);
      setIndicacao(indRes.configuracao);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao carregar configurações gerais do sistema.',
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
          Verificar Sistema
        </button>
      </div>

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <BarraMetricas
        colunas={4}
        itens={[
          {
            rotulo: 'Status API & Banco',
            valor: saude ? saude.status.toUpperCase() : '—',
            subtexto: saude ? formatarDataHora(saude.timestamp) : 'Verificando...',
            tom: saude ? 'positivo' : 'padrao',
          },
          {
            rotulo: 'Moeda Base',
            valor: resumo?.moeda ?? 'BRL',
            subtexto: 'Operação em Real Brasileiro',
          },
          {
            rotulo: 'Jogos Configurados Ativos',
            valor: configs.length,
            subtexto: 'De 11 títulos disponíveis',
            tom: 'destaque',
          },
          {
            rotulo: 'Campanha Indique e Ganhe',
            valor: indicacao ? (indicacao.ativa ? 'Ativa' : 'Pausada') : '—',
            subtexto: indicacao
              ? `Mín. ${formatarBrl(indicacao.depositoMinimo)}`
              : '—',
            tom: indicacao?.ativa ? 'positivo' : 'padrao',
          },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <PainelSecao
          titulo="Parâmetros Globais da Plataforma"
          subtitulo="Estado atual consolidado a partir do backend"
        >
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Saúde Backend + PostgreSQL</dt>
              <dd className="font-mono font-semibold text-emerald-400">
                {saude ? `${saude.status} (${formatarDataHora(saude.timestamp)})` : '—'}
              </dd>
            </div>
            <div className="flex justify-between border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Contas Ativas / Bloqueadas</dt>
              <dd className="font-mono text-stone-200">
                {resumo
                  ? `${resumo.usuariosAtivos} ativas / ${resumo.usuariosBloqueados} bloqueadas`
                  : '—'}
              </dd>
            </div>
            <div className="flex justify-between border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Versões Matemáticas Ativas</dt>
              <dd className="font-mono text-amber-300">{configs.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-400">Sistema Contábil</dt>
              <dd className="text-stone-200">
                Ledger imutável append-only (BRL em centavos)
              </dd>
            </div>
          </dl>
        </PainelSecao>

        <PainelSecao
          titulo="Áreas de Configuração"
          subtitulo="Acesso rápido às divisões administrativas"
        >
          <div className="grid gap-2 text-xs">
            {[
              {
                href: '/configuracoes/integracoes',
                titulo: 'Integrações de Pagamento',
                desc: 'Mercado Pago, Asaas e InfinitePay com base em cobranças reais',
              },
              {
                href: '/configuracoes/jogos',
                titulo: 'Parâmetros dos Jogos & RTP',
                desc: 'Versionamento matemático, margem da casa e limites de aposta',
              },
              {
                href: '/configuracoes/permissoes',
                titulo: 'Matriz de Permissões (RBAC)',
                desc: 'Regras de acesso entre Administrador e Jogador',
              },
              {
                href: '/configuracoes/administradores',
                titulo: 'Equipe Administrativa',
                desc: 'Contas com privilégio ADMINISTRADOR e status de acesso',
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between rounded-md border border-stone-800 bg-[#0e0c11] px-3 py-2.5 transition hover:border-amber-400/40"
              >
                <div>
                  <p className="font-semibold text-white">{item.titulo}</p>
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    {item.desc}
                  </p>
                </div>
                <ShieldCheck className="h-4 w-4 shrink-0 text-stone-500" />
              </Link>
            ))}
          </div>
        </PainelSecao>
      </div>
    </div>
  );
}
