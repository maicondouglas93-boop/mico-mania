'use client';

import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { PainelSecao } from '@/componentes/sistema/PainelSecao';

const REGRAS_RBAC = [
  {
    recurso: 'Painel Administrativo (/api/administracao/*)',
    jogador: 'Bloqueado (403)',
    admin: 'Acesso Total (exigirPapel("ADMINISTRADOR"))',
  },
  {
    recurso: 'Aprovação / Rejeição de Saques PIX',
    jogador: 'Somente criação/consulta própria',
    admin: 'Triagem, Aprovação com E2E e Estorno',
  },
  {
    recurso: 'Créditos Manuais & Bônus no Ledger',
    jogador: 'Bloqueado',
    admin: 'Emissão idempotente de AJUSTE_ADMINISTRATIVO / BONUS_CREDITO',
  },
  {
    recurso: 'Parâmetros Matemáticos & RTP dos Jogos',
    jogador: 'Leitura das regras ativas',
    admin: 'Publicação de novas versões e rollback auditado',
  },
  {
    recurso: 'Livro Caixa Empresa & DRE',
    jogador: 'Bloqueado',
    admin: 'Consulta de DRE e lançamento/exclusão no Livro Caixa',
  },
  {
    recurso: 'Bloqueio de Contas & Sessões',
    jogador: 'Bloqueado',
    admin: 'Bloqueio/reativação de terceiros, encerramento de sessões e código temporário',
  },
  {
    recurso: 'Auto-bloqueio da própria conta',
    jogador: 'Não aplicável',
    admin: 'Bloqueado por regra de segurança operacional',
  },
];

export default function PaginaPermissoesConfiguracoes() {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <PainelSecao
          titulo="Separação de Contexto e Sessão"
          subtitulo="Blindagem ativa no backend e proxy do painel administrativo"
        >
          <ul className="space-y-2.5 text-xs text-stone-300">
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Autenticação administrativa exige header{' '}
                <code className="font-mono text-amber-300">
                  X-Contexto-App: administrador
                </code>{' '}
                e cookie de renovação isolado.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Todas as rotas sob{' '}
                <code className="font-mono text-amber-300">
                  /api/administracao/*
                </code>{' '}
                validam JWT assinado + middleware{' '}
                <code className="font-mono text-stone-200">
                  exigirPapel(&apos;ADMINISTRADOR&apos;)
                </code>
                .
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                O ledger financeiro é estritamente append-only: nenhum papel
                pode editar ou apagar registros históricos.
              </span>
            </li>
          </ul>
        </PainelSecao>

        <PainelSecao
          titulo="Auditoria de Segurança de Contas"
          subtitulo="Controles de suporte e recuperação assistida"
        >
          <p className="text-xs leading-relaxed text-stone-300">
            Administradores podem encerrar todas as sessões ativas de um usuário
            em caso de suspeita de comprometimento, além de gerar códigos
            temporários de recuperação com validade limitada diretamente no
            perfil individual em{' '}
            <code className="font-mono text-amber-300">/usuarios/[id]</code>.
          </p>
        </PainelSecao>
      </div>

      <PainelSecao
        titulo="Matriz de Permissões (RBAC)"
        subtitulo="Política efetiva aplicada pelos controladores do backend"
        semPadding
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-800/80 text-left text-xs">
            <thead className="bg-[#0e0c11] text-[11px] uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3 font-medium">Recurso / Capacidade</th>
                <th className="px-4 py-3 font-medium">JOGADOR</th>
                <th className="px-4 py-3 font-medium">ADMINISTRADOR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60">
              {REGRAS_RBAC.map((regra) => (
                <tr key={regra.recurso} className="hover:bg-stone-900/40">
                  <td className="px-4 py-3 font-medium text-white">
                    {regra.recurso}
                  </td>
                  <td className="px-4 py-3 text-stone-400">{regra.jogador}</td>
                  <td className="px-4 py-3 text-emerald-400">{regra.admin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PainelSecao>
    </div>
  );
}
