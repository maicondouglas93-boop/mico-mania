'use client';

import { useUsuarioDetalhe } from '@/componentes/modulos/ContextoUsuarioDetalhe';
import { BarraMetricas } from '@/componentes/sistema/BarraMetricas';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';
import { formatarBrl, formatarDataHora } from '@/servicos/formatacao';
import { ROTULOS_PAPEL } from '@/servicos/rotulosAdmin';

export default function PaginaInformacoesUsuario() {
  const { detalhes, sessoesAtivas, carregando } = useUsuarioDetalhe();

  if (carregando && !detalhes) {
    return (
      <div className="rounded-lg border border-stone-800/80 bg-[#131117] p-6 text-xs text-stone-400">
        Carregando perfil completo...
      </div>
    );
  }

  if (!detalhes) {
    return null;
  }

  const { usuario: u, metricas } = detalhes;

  return (
    <div className="space-y-5">
      <BarraMetricas
        colunas={4}
        itens={[
          {
            rotulo: 'Saldo Disponível',
            valor: formatarBrl(u.saldoDisponivel),
            tom: 'positivo',
          },
          {
            rotulo: 'Saldo Bloqueado',
            valor: formatarBrl(u.saldoBloqueado),
            tom: u.saldoBloqueado > 0 ? 'destaque' : 'padrao',
          },
          {
            rotulo: 'Total Depositado',
            valor: formatarBrl(metricas.totalDepositado),
          },
          {
            rotulo: 'Total Sacado',
            valor: formatarBrl(metricas.totalSacado),
          },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <PainelSecao
          titulo="Dados Cadastrais e Segurança"
          subtitulo="Identificação do titular, status da conta e recuperação de acesso"
        >
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">UUID</dt>
              <dd className="font-mono text-stone-200">{u.id}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Nome Completo</dt>
              <dd className="font-medium text-white">{u.nomeCompleto}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">E-mail</dt>
              <dd className="text-stone-200">{u.email}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">CPF</dt>
              <dd className="font-mono text-stone-200">{u.cpf ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Data de Nascimento</dt>
              <dd className="font-mono text-stone-300">
                {u.dataNascimento ?? '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Papel / Permissão</dt>
              <dd className="font-semibold text-amber-300">
                {ROTULOS_PAPEL[u.papel]}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Chave de Recuperação</dt>
              <dd className="text-stone-300">
                {u.possuiChaveRecuperacao
                  ? u.chaveRecuperacaoGeradaEm
                    ? `Configurada em ${formatarDataHora(u.chaveRecuperacaoGeradaEm)}`
                    : 'Configurada'
                  : 'Não configurada'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Sessões Ativas</dt>
              <dd className="font-mono text-stone-200">
                {sessoesAtivas ?? 0}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-400">Cadastro em</dt>
              <dd className="font-mono text-stone-300">
                {formatarDataHora(u.criadoEm)}
              </dd>
            </div>
          </dl>
        </PainelSecao>

        <PainelSecao
          titulo="Desempenho Operacional em Jogos"
          subtitulo="Consolidado histórico do jogador na plataforma"
        >
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Total de Rodadas Jogadas</dt>
              <dd className="tabular-nums font-mono font-semibold text-white">
                {metricas.totalRodadas}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Volume Apostado</dt>
              <dd className="tabular-nums font-mono text-stone-200">
                {formatarBrl(metricas.totalApostado)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-stone-800/70 pb-2">
              <dt className="text-stone-400">Prêmios Recebidos</dt>
              <dd className="tabular-nums font-mono text-stone-200">
                {formatarBrl(metricas.totalPremios)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-400">Resultado Líquido para a Casa</dt>
              <dd
                className={`tabular-nums font-mono font-semibold ${
                  metricas.resultadoLiquidoCasa >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {formatarBrl(metricas.resultadoLiquidoCasa)}
              </dd>
            </div>
          </dl>
        </PainelSecao>
      </div>
    </div>
  );
}
