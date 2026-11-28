'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Gift } from 'lucide-react';
import { CartaoChaveRecuperacao } from '@/componentes/CartaoChaveRecuperacao';
import {
  Alerta,
  Botao,
  CampoEntrada,
  Cartao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  ConfiguracaoIndicacaoPublica,
  ErroApi,
  obterConfiguracaoIndicacaoPublica,
} from '@/servicos/api';
import { formatarBrl } from '@/servicos/formatacao';

export default function PaginaCadastro() {
  const roteador = useRouter();
  const { cadastrar } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [nomeCompleto, setNomeCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [senha, setSenha] = useState('');
  const [codigoIndicacao, setCodigoIndicacao] = useState('');
  const [configIndicacao, setConfigIndicacao] =
    useState<ConfiguracaoIndicacaoPublica | null>(null);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [chaveGerada, setChaveGerada] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref?.trim()) {
      setCodigoIndicacao(ref.trim().toUpperCase());
    }

    let ativo = true;
    void obterConfiguracaoIndicacaoPublica()
      .then((resp) => {
        if (ativo) setConfigIndicacao(resp.configuracao);
      })
      .catch(() => null);

    return () => {
      ativo = false;
    };
  }, []);

  async function lidarComEnvio(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    setEnviando(true);

    try {
      const codigoLimpo = codigoIndicacao.trim().toUpperCase();
      const resultado = await cadastrar({
        nomeCompleto,
        email,
        cpf,
        dataNascimento,
        senha,
        ...(codigoLimpo ? { codigoIndicacao: codigoLimpo } : {}),
      });
      notificar({
        tipo: 'sucesso',
        titulo: 'Conta criada com sucesso!',
        descricao: resultado.chaveRecuperacao
          ? 'Salve sua Chave de Recuperação antes de entrar no Salão.'
          : 'Você já pode explorar o Salão e gerenciar sua carteira.',
      });
      if (resultado.chaveRecuperacao) {
        setChaveGerada(resultado.chaveRecuperacao);
      } else {
        roteador.push('/');
      }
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

  if (chaveGerada) {
    return (
      <div className="anim-entrada mx-auto max-w-md py-6">
        <Cartao variante="destaque" preenchimento="lg" className="rounded-3xl">
          <CartaoChaveRecuperacao
            chaveRecuperacao={chaveGerada}
            emailConta={email}
            titulo="Conta criada! Guarde sua Chave"
            subtitulo="Use esta chave caso esqueça sua senha no futuro."
            acaoPrimaria={
              <Botao
                type="button"
                variante="primario"
                tamanho="lg"
                larguraTotal
                onClick={() => roteador.push('/')}
              >
                Já guardei minha chave — Ir para o Salão
              </Botao>
            }
          />
        </Cartao>
      </div>
    );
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

          <CampoEntrada
            id="codigoIndicacao"
            rotulo="Código de indicação (opcional)"
            type="text"
            maxLength={24}
            value={codigoIndicacao}
            onChange={(e) => setCodigoIndicacao(e.target.value.toUpperCase())}
            placeholder="Ex.: A1B2C3D4"
            className="font-mono uppercase tracking-wider"
          />

          {codigoIndicacao.trim() && configIndicacao?.ativa && (
            <Alerta variante="info">
              <span className="inline-flex items-start gap-2">
                <Gift
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                  aria-hidden="true"
                />
                <span>
                  Indicação aplicada!{' '}
                  {configIndicacao.valorBonusIndicado > 0
                    ? `Você recebe ${formatarBrl(configIndicacao.valorBonusIndicado)} de bônus `
                    : 'Seu amigo ganha bônus '}
                  {configIndicacao.gatilho === 'CADASTRO'
                    ? 'assim que finalizar o cadastro.'
                    : `após o 1º depósito Pix de ${formatarBrl(configIndicacao.depositoMinimo)}+.`}
                </span>
              </span>
            </Alerta>
          )}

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
