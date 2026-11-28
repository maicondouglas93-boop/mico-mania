'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import {
  Alerta,
  Botao,
  CampoEntrada,
  Cartao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import { ErroApi } from '@/servicos/api';

export default function PaginaEntrar() {
  const roteador = useRouter();
  const { entrar } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function lidarComEnvio(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    setEnviando(true);

    try {
      await entrar(email, senha);
      notificar({
        tipo: 'sucesso',
        titulo: 'Bem-vindo de volta!',
        descricao: 'Sua sessão foi iniciada com segurança.',
      });
      roteador.push('/');
    } catch (err) {
      setErro(
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível realizar o login.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="anim-entrada mx-auto max-w-md py-6 sm:py-10">
      <Cartao variante="destaque" preenchimento="lg" className="rounded-3xl">
        <div className="mb-6 flex items-center gap-3.5">
          <Image
            src="/imagens/mico-mania.jpg"
            alt="Mascote Mico Mania"
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-amber-400/60"
          />
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-[#f6f1e9]">
              Entrar no Mico Mania
            </h1>
            <p className="text-xs text-[#9e9386]">
              Acesse sua carteira e histórico de apostas
            </p>
          </div>
        </div>

        {erro && (
          <Alerta variante="erro" className="mb-4">
            {erro}
          </Alerta>
        )}

        <form onSubmit={lidarComEnvio} className="space-y-4">
          <CampoEntrada
            id="email"
            rotulo="E-mail"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
          />

          <div className="space-y-1.5">
            <CampoEntrada
              id="senha"
              rotulo="Senha"
              type={mostrarSenha ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Sua senha"
              sufixo={
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  className="rounded-md p-1 text-[#9e9386] transition hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
                >
                  {mostrarSenha ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              }
            />

            <div className="flex justify-end">
              <Link
                href="/recuperar-senha"
                className="text-xs font-semibold text-[#01DA7F] transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01DA7F]/75"
              >
                Esqueceu sua senha?
              </Link>
            </div>
          </div>

          <Botao
            type="submit"
            variante="primario"
            tamanho="lg"
            larguraTotal
            carregando={enviando}
          >
            {enviando ? 'Entrando...' : 'Entrar'}
          </Botao>
        </form>

        <p className="mt-6 text-center text-xs text-[#9e9386]">
          Ainda não tem conta?{' '}
          <Link
            href="/cadastro"
            className="font-semibold text-amber-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
          >
            Cadastre-se gratuitamente
          </Link>
        </p>
      </Cartao>
    </div>
  );
}
