'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  DepositoPixAdmin,
  ErroApiAdmin,
  listarDepositosAdmin,
  SaudeSistemaAdmin,
  verificarSaudeSistemaAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';

const PROVEDORES: {
  id: 'MERCADOPAGO' | 'ASAAS' | 'INFINITEPAY';
  nome: string;
  webhook: string;
}[] = [
  {
    id: 'MERCADOPAGO',
    nome: 'Mercado Pago PIX',
    webhook: '/api/depositos/webhook/mercadopago',
  },
  {
    id: 'ASAAS',
    nome: 'Asaas PIX',
    webhook: '/api/depositos/webhook/asaas',
  },
  {
    id: 'INFINITEPAY',
    nome: 'InfinitePay Checkout',
    webhook: '/api/depositos/webhook/infinitepay',
  },
];

export default function PaginaIntegracoesConfiguracoes() {
  const { token } = useAutenticacaoAdmin();
  const [saude, setSaude] = useState<SaudeSistemaAdmin | null>(null);
  const [depositos, setDepositos] = useState<DepositoPixAdmin[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const [saudeRes, depRes] = await Promise.all([
        verificarSaudeSistemaAdmin(),
        listarDepositosAdmin(token, { pagina: 1, limite: 100 }),
      ]);
      setSaude(saudeRes);
      setDepositos(depRes.itens);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Erro ao consultar métricas das integrações.',
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const resumoPorProvedor = useMemo(() => {
    return PROVEDORES.map((prov) => {
      const doProvedor = depositos.filter(
        (d) => (d.provedor ?? 'ASAAS') === prov.id,
      );
      const confirmados = doProvedor.filter((d) => d.status === 'CONFIRMADO');
      const pendentes = doProvedor.filter((d) => d.status === 'PENDENTE');
      const volumeConfirmado = confirmados.reduce((acc, d) => acc + d.valor, 0);
      const ultimo = doProvedor[0]?.criadoEm ?? null;

      return {
        ...prov,
        total: doProvedor.length,
        confirmados: confirmados.length,
        pendentes: pendentes.length,
        volumeConfirmado,
        ultimo,
      };
    });
  }, [depositos]);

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
          Testar Conexão &amp; Atualizar
        </button>
      </div>

      <BarraMetricas
        colunas={3}
        itens={[
          {
            rotulo: 'Health Check API + DB',
            valor: saude ? saude.status.toUpperCase() : '—',
            subtexto: saude ? formatarDataHora(saude.timestamp) : '—',
            tom: saude ? 'positivo' : 'padrao',
          },
          {
            rotulo: 'Amostra Analisada',
            valor: `${depositos.length} cobranças`,
            subtexto: 'Últimos 100 depósitos PIX',
          },
          {
            rotulo: 'Liquidação de Saques',
            valor: 'Manual Auditada',
            subtexto: 'Triagem e E2E pelo painel financeiro',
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
        titulo="Gateways de Pagamento PIX"
        subtitulo="Resumo apurado sobre as últimas 100 cobranças PIX geradas na plataforma"
        semPadding
        acoes={
          <Link
            href="/financeiro/depositos"
            className="text-xs font-medium text-amber-300 hover:underline"
          >
            Ver todos depósitos
          </Link>
        }
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Gateway</th>
                <th className="px-4 py-3 font-medium">Rota de Webhook</th>
                <th className="px-4 py-3 font-medium text-right">Cobranças</th>
                <th className="px-4 py-3 font-medium text-right">Confirmados</th>
                <th className="px-4 py-3 font-medium text-right">Pendentes</th>
                <th className="px-4 py-3 font-medium text-right">
                  Volume Confirmado
                </th>
                <th className="px-4 py-3 font-medium">Último Evento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {resumoPorProvedor.map((g) => (
                <tr key={g.id} className="hover:bg-stone-900/40">
                  <td className="px-4 py-3 font-medium text-white">
                    {g.nome}
                    <span className="ml-2 rounded border border-stone-800 bg-[#0e0c11] px-1.5 py-0.5 font-mono text-[10px] text-stone-400">
                      {g.id}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-stone-400">
                    {g.webhook}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-mono text-stone-200">
                    {g.total}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-mono text-emerald-400">
                    {g.confirmados}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-mono text-amber-300">
                    {g.pendentes}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-mono font-semibold text-white">
                    {formatarBrl(g.volumeConfirmado)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-stone-400">
                    {g.ultimo ? formatarDataHora(g.ultimo) : 'Sem eventos recentes'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PainelSecao>
    </div>
  );
}
