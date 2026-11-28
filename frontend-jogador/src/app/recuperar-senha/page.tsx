'use client';

import Image from 'next/image';
import Link from 'next/link';
import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { CartaoChaveRecuperacao } from '@/componentes/CartaoChaveRecuperacao';
import {
  Alerta,
  Botao,
  CampoEntrada,
  Cartao,
  classesBotao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { ErroApi, recuperarSenhaUsuario } from '@/servicos/api';

export default function PaginaRecuperarSenha() {
  const { notificar } = useNotificacoes();

  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [codigoRecuperacao, setCodigoRecuperacao] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [novaChaveGerada, setNovaChaveGerada] = useState<string | null>(null);

  async function lidarComEnvio(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    setEnviando(true);

    try {
      const resposta = await recuperarSenhaUsuario({
        email,
        cpf,
        codigoRecuperacao,
        novaSenha,
      });
      setNovaChaveGerada(resposta.novaChaveRecuperacao);
      notificar({
        tipo: 'sucesso',
        titulo: 'Senha redefinida com sucesso!',
        descricao:
          'Todas as sessões anteriores foram encerradas. Salve sua nova chave.',
      });
    } catch (err) {
      setErro(
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível redefinir sua senha.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="anim-entrada mx-auto max-w-md py-6 sm:py-10">
      <Cartao variante="destaque" preenchimento="lg" className="rounded-3xl">
        {novaChaveGerada ? (
          <CartaoChaveRecuperacao
            chaveRecuperacao={novaChaveGerada}
            emailConta={email}
            titulo="Senha Redefinida com Sucesso!"
            subtitulo="Sua chave anterior foi invalidada. Guarde sua nova Chave de Recuperação abaixo:"
            acaoPrimaria={
              <Link
                href="/entrar"
                className={classesBotao({
                  variante: 'primario',
                  tamanho: 'lg',
                  larguraTotal: true,
                })}
              >
                Entrar com a nova senha
              </Link>
            }
          />
        ) : (
          <>
            <div className="mb-4">
              <Link
                href="/entrar"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A2B6AC] transition hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Voltar para o Login
              </Link>
            </div>

            <div className="mb-5 flex items-center gap-3.5">
              <Image
                src="/imagens/mico-mania.jpg"
                alt="Mascote Mico Mania"
                width={48}
                height={48}
                className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-[#01DA7F]/60"
              />
              <div>
                <h1 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                  Recuperar Senha
                </h1>
                <p className="text-xs text-[#A2B6AC]">
                  Redefinição imediata com sua Chave Pessoal ou Código do Suporte
                </p>
              </div>
            </div>

            <div className="mb-4 rounded-2xl border border-[#34414D] bg-[#0B141A]/90 p-3.5 text-xs text-[#C8D8D0]">
              <p className="flex items-center gap-1.5 font-bold text-[#01DA7F]">
                <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Como recuperar sem e-mail ou SMS:
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-[#A2B6AC]">
                <li>
                  Informe sua <strong className="text-white">Chave de Recuperação</strong>{' '}
                  (<code className="text-[#D5F108]">MICO-XXXX-XXXX-XXXX</code>) recebida no cadastro; <strong>ou</strong>
                </li>
                <li>
                  Caso tenha perdido sua chave, solicite ao suporte administrativo um{' '}
                  <strong className="text-white">Código Temporário</strong>{' '}
                  (<code className="text-[#D5F108]">TEMP-XXXX-XXXX</code>) de uso único.
                </li>
              </ul>
            </div>

            {erro && (
              <Alerta variante="erro" className="mb-4">
                {erro}
              </Alerta>
            )}

            <form onSubmit={lidarComEnvio} className="space-y-4">
              <CampoEntrada
                id="email"
                rotulo="E-mail da conta"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
              />

              <CampoEntrada
                id="cpf"
                rotulo="CPF do titular"
                type="text"
                required
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
                placeholder="000.000.000-00"
              />

              <CampoEntrada
                id="codigoRecuperacao"
                rotulo="Chave de Recuperação ou Código Temporário"
                type="text"
                required
                value={codigoRecuperacao}
                onChange={(e) =>
                  setCodigoRecuperacao(e.target.value.toUpperCase())
                }
                placeholder="MICO-XXXX-XXXX-XXXX ou TEMP-XXXX-XXXX"
                className="font-mono uppercase tracking-wider"
              />

              <CampoEntrada
                id="novaSenha"
                rotulo="Nova senha"
                dica="Mínimo de 8 caracteres, com letras e números."
                type={mostrarSenha ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                placeholder="Crie uma nova senha forte"
                sufixo={
                  <button
                    type="button"
                    onClick={() => setMostrarSenha((v) => !v)}
                    aria-label={
                      mostrarSenha ? 'Ocultar nova senha' : 'Mostrar nova senha'
                    }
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
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {enviando ? 'Validando e redefinindo...' : 'Redefinir Senha'}
              </Botao>
            </form>
          </>
        )}
      </Cartao>
    </div>
  );
}
