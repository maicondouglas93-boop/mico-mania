'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import {
  ConfiguracaoIndicacaoAdmin,
  ErroApiAdmin,
  obterConfiguracaoIndicacaoAdmin,
} from '@/servicos/apiAdmin';
import { formatarBrl } from '@/servicos/formatacao';

export default function PaginaBonusDisponiveis() {
  const { token } = useAutenticacaoAdmin();
  const [config, setConfig] = useState<ConfiguracaoIndicacaoAdmin | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!token) return;
    setCarregando(true);
    setErro(null);
    try {
      const res = await obterConfiguracaoIndicacaoAdmin(token);
      setConfig(res.configuracao);
    } catch (e) {
      setErro(
        e instanceof ErroApiAdmin
          ? e.message
          : 'Não foi possível consultar os programas de bônus.',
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
          className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`}
          />
          Atualizar
        </button>
      </div>

      {erro && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {erro}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <PainelSecao
          titulo="Programa Indique e Ganhe"
          subtitulo="Bonificação automática por convite e depósito qualificado"
          acoes={
            <Link
              href="/bonus"
              className="text-xs font-medium text-amber-300 hover:underline"
            >
              Editar campanha
            </Link>
          }
        >
          {config ? (
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-stone-800/70 pb-2">
                <dt className="text-stone-400">Situação</dt>
                <dd
                  className={`font-semibold ${
                    config.ativa ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {config.ativa ? 'Ativa' : 'Pausada'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-stone-800/70 pb-2">
                <dt className="text-stone-400">Gatilho</dt>
                <dd className="text-stone-200">
                  {config.gatilho === 'PRIMEIRO_DEPOSITO'
                    ? 'Primeiro depósito confirmado'
                    : 'Imediato no cadastro'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-stone-800/70 pb-2">
                <dt className="text-stone-400">Recompensa do Indicador</dt>
                <dd className="tabular-nums font-mono font-semibold text-emerald-400">
                  {formatarBrl(config.valorBonusIndicador)}
                </dd>
              </div>
              <div className="flex justify-between border-b border-stone-800/70 pb-2">
                <dt className="text-stone-400">Recompensa do Indicado</dt>
                <dd className="tabular-nums font-mono font-semibold text-amber-300">
                  {formatarBrl(config.valorBonusIndicado)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-400">Depósito Mínimo Exigido</dt>
                <dd className="tabular-nums font-mono text-stone-200">
                  {formatarBrl(config.depositoMinimo)}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-stone-500">Carregando regras...</p>
          )}
        </PainelSecao>

        <PainelSecao
          titulo="Bônus Promocional Manual (BONUS_CREDITO)"
          subtitulo="Concessão individual auditável via ledger imutável"
          acoes={
            <Link
              href="/bonus/concessoes"
              className="text-xs font-medium text-amber-300 hover:underline"
            >
              Nova concessão
            </Link>
          }
        >
          <div className="space-y-3 text-xs text-stone-300">
            <p>
              Permite creditar saldo promocional diretamente na carteira de
              qualquer jogador com registro idempotente do motivo, responsável
              administrativo e impacto direto no cálculo de NGR.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/bonus/concessoes"
                className="rounded-md bg-amber-400 px-3 py-1.5 font-semibold text-stone-950 hover:bg-amber-300"
              >
                Conceder Bônus Agora
              </Link>
              <Link
                href="/bonus/historico"
                className="rounded-md border border-stone-800 px-3 py-1.5 font-medium text-stone-200 hover:border-amber-400/40"
              >
                Ver Histórico de Bônus
              </Link>
            </div>
          </div>
        </PainelSecao>
      </div>
    </div>
  );
}
