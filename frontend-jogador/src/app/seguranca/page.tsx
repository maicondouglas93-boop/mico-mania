'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { CartaoChaveRecuperacao } from '@/componentes/CartaoChaveRecuperacao';
import {
  Alerta,
  Badge,
  Botao,
  CabecalhoCartao,
  CampoEntrada,
  Cartao,
  classesBotao,
  DescricaoCartao,
  Esqueleto,
  EstadoVazio,
  TituloCartao,
  useNotificacoes,
} from '@/componentes/ui/indice';
import { useAutenticacao } from '@/contextos/AutenticacaoContexto';
import {
  alterarSenhaUsuario,
  ErroApi,
  gerarChaveRecuperacaoUsuario,
} from '@/servicos/api';
import { formatarDataHora } from '@/servicos/formatacao';

export default function PaginaSegurancaConta() {
  const {
    usuario,
    token,
    carregando,
    atualizarSessaoLocal,
    recarregarPerfil,
  } = useAutenticacao();
  const { notificar } = useNotificacoes();

  const [senhaParaChave, setSenhaParaChave] = useState('');
  const [gerandoChave, setGerandoChave] = useState(false);
  const [erroChave, setErroChave] = useState<string | null>(null);
  const [chaveRecemGerada, setChaveRecemGerada] = useState<string | null>(null);

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [mostrarNovaSenha, setMostrarNovaSenha] = useState(false);
  const [alterandoSenha, setAlterandoSenha] = useState(false);
  const [erroSenha, setErroSenha] = useState<string | null>(null);

  async function lidarComGerarChave(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) return;
    setErroChave(null);
    setGerandoChave(true);

    try {
      const resposta = await gerarChaveRecuperacaoUsuario(token, senhaParaChave);
      setChaveRecemGerada(resposta.chaveRecuperacao);
      setSenhaParaChave('');
      await recarregarPerfil();
      notificar({
        tipo: 'sucesso',
        titulo: 'Nova Chave de Recuperação emitida!',
        descricao: 'Guarde-a em local seguro. Qualquer chave anterior foi invalidada.',
      });
    } catch (err) {
      setErroChave(
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível gerar a Chave de Recuperação.',
      );
    } finally {
      setGerandoChave(false);
    }
  }

  async function lidarComAlterarSenha(evento: React.FormEvent) {
    evento.preventDefault();
    if (!token) return;
    setErroSenha(null);
    setAlterandoSenha(true);

    try {
      const resposta = await alterarSenhaUsuario(token, {
        senhaAtual,
        novaSenha,
      });
      atualizarSessaoLocal(resposta);
      setSenhaAtual('');
      setNovaSenha('');
      notificar({
        tipo: 'sucesso',
        titulo: 'Senha atualizada com sucesso!',
        descricao: 'Sessões abertas em outros dispositivos foram encerradas.',
      });
    } catch (err) {
      setErroSenha(
        err instanceof ErroApi
          ? err.message
          : 'Não foi possível alterar sua senha.',
      );
    } finally {
      setAlterandoSenha(false);
    }
  }

  if (carregando) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 py-6">
        <Esqueleto className="h-10 w-64" />
        <Esqueleto className="h-64 w-full rounded-3xl" />
      </div>
    );
  }

  if (!usuario || !token) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Cartao variante="padrao">
          <EstadoVazio
            icone={<ShieldCheck className="h-6 w-6" aria-hidden="true" />}
            titulo="Entre para gerenciar sua segurança"
            descricao="Gere sua Chave de Recuperação Pessoal ou altere sua senha."
            acao={
              <Link
                href="/entrar"
                className={classesBotao({ variante: 'primario', tamanho: 'md' })}
              >
                Fazer Login
              </Link>
            }
          />
        </Cartao>
      </div>
    );
  }

  return (
    <div className="anim-entrada mx-auto max-w-3xl space-y-6 py-4 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/perfil"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#A2B6AC] transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Voltar ao Perfil
          </Link>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white">
            Segurança e Recuperação
          </h1>
          <p className="text-xs text-[#A2B6AC]">
            Gerencie sua Chave de Recuperação Pessoal e sua senha de acesso.
          </p>
        </div>

        <Badge
          variante={usuario.possuiChaveRecuperacao ? 'positivo' : 'alerta'}
          className="font-mono"
        >
          {usuario.possuiChaveRecuperacao ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Chave Configurada
            </>
          ) : (
            <>
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Chave Pendente
            </>
          )}
        </Badge>
      </div>

      {/* Bloco 1: Chave de Recuperação Pessoal */}
      <Cartao variante="destaque" className="rounded-3xl">
        <CabecalhoCartao>
          <div>
            <TituloCartao className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#D5F108]" aria-hidden="true" />
              Chave Pessoal de Recuperação
            </TituloCartao>
            <DescricaoCartao>
              Permite recuperar o acesso em{' '}
              <Link href="/recuperar-senha" className="text-[#01DA7F] underline">
                /recuperar-senha
              </Link>{' '}
              sem depender de envio de e-mail ou SMS.
            </DescricaoCartao>
          </div>
        </CabecalhoCartao>

        {chaveRecemGerada ? (
          <CartaoChaveRecuperacao
            chaveRecuperacao={chaveRecemGerada}
            emailConta={usuario.email}
            titulo="Nova Chave Emitida!"
            subtitulo="Copie ou baixe o arquivo .txt abaixo. Qualquer chave anterior deixou de valer."
            acaoPrimaria={
              <Botao
                type="button"
                variante="secundario"
                tamanho="md"
                larguraTotal
                onClick={() => setChaveRecemGerada(null)}
              >
                Concluir
              </Botao>
            }
          />
        ) : (
          <div className="space-y-4">
            {usuario.possuiChaveRecuperacao ? (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
                Sua conta já possui uma Chave de Recuperação ativa
                {usuario.chaveRecuperacaoGeradaEm
                  ? ` (gerada em ${formatarDataHora(usuario.chaveRecuperacaoGeradaEm)})`
                  : ''}
                . Caso tenha perdido a anotação, gere uma substituta abaixo.
              </div>
            ) : (
              <Alerta variante="aviso">
                Sua conta ainda não possui uma Chave de Recuperação Pessoal
                ativa. Confirme sua senha atual abaixo para gerar a sua agora!
              </Alerta>
            )}

            {erroChave && <Alerta variante="erro">{erroChave}</Alerta>}

            <form onSubmit={lidarComGerarChave} className="space-y-3">
              <CampoEntrada
                id="senhaParaChave"
                rotulo="Confirme sua senha atual"
                type="password"
                required
                autoComplete="current-password"
                value={senhaParaChave}
                onChange={(e) => setSenhaParaChave(e.target.value)}
                placeholder="Digite sua senha atual"
              />

              <Botao
                type="submit"
                variante="primario"
                tamanho="md"
                carregando={gerandoChave}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {usuario.possuiChaveRecuperacao
                  ? 'Gerar Nova Chave (Invalidar Anterior)'
                  : 'Gerar Minha Chave de Recuperação'}
              </Botao>
            </form>
          </div>
        )}
      </Cartao>

      {/* Bloco 2: Alteração de Senha */}
      <Cartao variante="padrao" className="rounded-3xl">
        <CabecalhoCartao>
          <div>
            <TituloCartao className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#01DA7F]" aria-hidden="true" />
              Alterar Senha de Acesso
            </TituloCartao>
            <DescricaoCartao>
              Ao alterar sua senha, outros dispositivos conectados são
              desconectados automaticamente.
            </DescricaoCartao>
          </div>
        </CabecalhoCartao>

        {erroSenha && (
          <Alerta variante="erro" className="mb-4">
            {erroSenha}
          </Alerta>
        )}

        <form onSubmit={lidarComAlterarSenha} className="space-y-4">
          <CampoEntrada
            id="senhaAtual"
            rotulo="Senha atual"
            type="password"
            required
            autoComplete="current-password"
            value={senhaAtual}
            onChange={(e) => setSenhaAtual(e.target.value)}
            placeholder="Sua senha atual"
          />

          <CampoEntrada
            id="novaSenhaSeguranca"
            rotulo="Nova senha"
            dica="Mínimo de 8 caracteres, com letras e números."
            type={mostrarNovaSenha ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="new-password"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            placeholder="Digite a nova senha"
            sufixo={
              <button
                type="button"
                onClick={() => setMostrarNovaSenha((v) => !v)}
                aria-label={
                  mostrarNovaSenha ? 'Ocultar nova senha' : 'Mostrar nova senha'
                }
                className="rounded-md p-1 text-[#9e9386] transition hover:text-amber-300"
              >
                {mostrarNovaSenha ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            }
          />

          <Botao
            type="submit"
            variante="secundario"
            tamanho="md"
            carregando={alterandoSenha}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Salvar Nova Senha
          </Botao>
        </form>
      </Cartao>
    </div>
  );
}
