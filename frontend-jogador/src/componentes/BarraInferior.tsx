'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { Gift, Home, Share2, User, Wallet } from 'lucide-react';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import { useModalDeposito } from '@/contextos/ModalDepositoContexto';
import { cn } from '@/utilitarios/cn';
import { tocarCliqueBotao } from '@/utilitarios/somJogo';

export function BarraInferior() {
  const caminhoAtual = usePathname();
  const { usuario } = useAutenticacao();
  const { aberto: depositoAberto, abrirModalDeposito } = useModalDeposito();

  const ehLobby = caminhoAtual === '/';
  const hrefPerfil = usuario ? '/perfil' : '/entrar';

  return (
    <nav
      aria-label="Barra de navegação inferior"
      className={cn(
        'fixed bottom-0 left-0 right-0 z-40 pb-[env(safe-area-inset-bottom)]',
        ehLobby ? '' : 'md:hidden',
      )}
    >
      <div
        className={cn(
          'mx-auto flex h-16 items-center justify-around border-t border-[#34414D] bg-[#121713]/95 px-2 backdrop-blur-md',
          ehLobby ? 'max-w-[520px] md:border-x md:border-[#34414D]/60' : 'w-full',
        )}
      >
        <Link
          href="/"
          onClick={() => tocarCliqueBotao()}
          className={cn(
            'flex min-w-[56px] flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition',
            caminhoAtual === '/'
              ? 'font-semibold text-[#01DA7F]'
              : 'text-white/50 hover:text-white',
          )}
        >
          <Home className="h-5 w-5" aria-hidden="true" />
          <span>Início</span>
        </Link>

        <Link
          href="/indicacoes"
          onClick={() => tocarCliqueBotao()}
          className={cn(
            'flex min-w-[56px] flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition',
            caminhoAtual.startsWith('/indicacoes')
              ? 'font-semibold text-[#01DA7F]'
              : 'text-white/50 hover:text-white',
          )}
        >
          <Gift className="h-5 w-5" aria-hidden="true" />
          <span>Bônus</span>
        </Link>

        <Link
          href="/indicacoes"
          aria-label="Indique e Ganhe"
          onClick={() => tocarCliqueBotao()}
          className="-mt-6 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#178C5B] via-[#01DA7F] to-[#9BE308] text-[#090F1F] shadow-[0_6px_20px_rgba(1,218,127,0.45)] ring-4 ring-[#162229] transition hover:scale-105 active:scale-95"
        >
          <Share2 className="h-6 w-6" aria-hidden="true" />
        </Link>

        <button
          type="button"
          onClick={() => {
            tocarCliqueBotao();
            abrirModalDeposito();
          }}
          className={cn(
            'flex min-w-[56px] flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition',
            depositoAberto || caminhoAtual.startsWith('/carteira')
              ? 'font-semibold text-[#01DA7F]'
              : 'text-white/50 hover:text-white',
          )}
        >
          <Wallet className="h-5 w-5" aria-hidden="true" />
          <span>Depósito</span>
        </button>

        <Link
          href={hrefPerfil}
          onClick={() => tocarCliqueBotao()}
          className={cn(
            'flex min-w-[56px] flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition',
            caminhoAtual.startsWith('/perfil') ||
              caminhoAtual.startsWith('/seguranca') ||
              caminhoAtual.startsWith('/entrar') ||
              caminhoAtual.startsWith('/cadastro')
              ? 'font-semibold text-[#01DA7F]'
              : 'text-white/50 hover:text-white',
          )}
        >
          <User className="h-5 w-5" aria-hidden="true" />
          <span>Perfil</span>
        </Link>
      </div>
    </nav>
  );
}
