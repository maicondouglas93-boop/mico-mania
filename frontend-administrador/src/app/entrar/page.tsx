'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useAutenticacaoAdmin } from '@/contextos/AutenticacaoAdminContexto';
import { ErroApiAdmin } from '@/servicos/apiAdmin';

export default function PaginaEntrarAdmin() {
  const roteador = useRouter();
  const { usuario, entrar } = useAutenticacaoAdmin();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (usuario) {
      roteador.replace('/');
    }
  }, [usuario, roteador]);

  async function lidarComLogin(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    setEnviando(true);

    try {
      await entrar(email, senha);
      roteador.replace('/');
    } catch (err) {
      setErro(
        err instanceof ErroApiAdmin
          ? err.message
          : 'Falha ao autenticar no painel administrativo.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="anim-entrada mx-auto max-w-md pt-10">
      <div className="rounded-3xl border border-amber-500/25 bg-[#141218]/95 p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3.5">
          <Image
            src="/imagens/mico-mania.jpg"
            alt="Mascote Mico Mania"
            width={48}
            height={48}
            className="h-12 w-12 rounded-xl object-cover ring-2 ring-amber-400/75"
          />
          <div>
            <h1 className="text-xl font-extrabold text-white">
              <span className="text-amber-400">Mico Mania</span> Admin
            </h1>
            <p className="text-xs text-stone-400">
              Acesso restrito a administradores autorizados
            </p>
          </div>
        </div>

        {erro && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {erro}
          </div>
        )}

        <form onSubmit={lidarComLogin} className="space-y-4">
          <div>
            <label
              htmlFor="emailAdmin"
              className="mb-1.5 block text-xs font-medium text-stone-300"
            >
              E-mail administrativo
            </label>
            <input
              id="emailAdmin"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@micomania.com.br"
              className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label
              htmlFor="senhaAdmin"
              className="mb-1.5 block text-xs font-medium text-stone-300"
            >
              Senha
            </label>
            <input
              id="senhaAdmin"
              type="password"
              required
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Sua senha"
              className="w-full rounded-xl border border-stone-700 bg-[#0b0a0d] px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          <button
            type="submit"
            disabled={enviando}
            className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-sm font-extrabold text-stone-950 transition hover:brightness-110 disabled:opacity-60"
          >
            {enviando ? 'Autenticando...' : 'Entrar no Painel'}
          </button>
        </form>
      </div>
    </div>
  );
}
