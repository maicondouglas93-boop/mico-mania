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

export default function PaginaCadastro() {
  const roteador = useRouter();
  const { cadastrar } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [nomeCompleto, setNomeCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function lidarComEnvio(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    setEnviando(true);

    try {
      await cadastrar({
        nomeCompleto,
        email,
        cpf,
        dataNascimento,
        senha,
      });
      notificar({
        tipo: 'sucesso',
        titulo: 'Conta criada com sucesso!',
        descricao: 'Você já pode explorar o Salão e gerenciar sua carteira.',
      });
      roteador.push('/');
    } catch (err) {
      setErro(
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível concluir o cadastro.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="anim-entrada mx-auto max-w-md py-6">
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
              Criar Conta no Mico Mania (+18)
            </h1>
            <p className="text-xs text-[#9e9386]">
              Cadastro com validação de CPF e maioridade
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
            id="nomeCompleto"
            rotulo="Nome completo"
            type="text"
            required
            minLength={3}
            value={nomeCompleto}
            onChange={(e) => setNomeCompleto(e.target.value)}
            placeholder="Maria da Silva"
          />

          <CampoEntrada
            id="email"
            rotulo="E-mail"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="maria@exemplo.com"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CampoEntrada
              id="cpf"
              rotulo="CPF"
              type="text"
              required
              value={cpf}
              onChange={(e) => setCpf(e.target.value)}
              placeholder="000.000.000-00"
            />

            <CampoEntrada
              id="dataNascimento"
              rotulo="Nascimento"
              type="date"
              required
              value={dataNascimento}
              onChange={(e) => setDataNascimento(e.target.value)}
            />
          </div>

          <CampoEntrada
            id="senha"
            rotulo="Senha"
            dica="Mínimo de 8 caracteres, com letras e números."
            type={mostrarSenha ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="new-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Crie uma senha forte"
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

          <Botao
            type="submit"
            variante="primario"
            tamanho="lg"
            larguraTotal
            carregando={enviando}
          >
            {enviando ? 'Criando conta...' : 'Cadastrar e Entrar'}
          </Botao>
        </form>

        <p className="mt-6 text-center text-xs text-[#9e9386]">
          Já possui cadastro?{' '}
          <Link
            href="/entrar"
            className="font-semibold text-amber-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
          >
            Faça login
          </Link>
        </p>
      </Cartao>
    </div>
  );
}
