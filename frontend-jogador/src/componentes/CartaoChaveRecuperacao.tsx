'use client';

import React, { useState } from 'react';
import { Check, Copy, Download, KeyRound } from 'lucide-react';
import { Alerta, Botao } from '@/componentes/ui/indice';

export interface PropsCartaoChaveRecuperacao {
  chaveRecuperacao: string;
  emailConta?: string;
  titulo?: string;
  subtitulo?: string;
  acaoPrimaria?: React.ReactNode;
}

export function CartaoChaveRecuperacao({
  chaveRecuperacao,
  emailConta,
  titulo = 'Guarde sua Chave de Recuperação',
  subtitulo = 'Esta chave permite redefinir sua senha sem depender de e-mail ou SMS.',
  acaoPrimaria,
}: PropsCartaoChaveRecuperacao) {
  const [copiado, setCopiado] = useState(false);

  async function copiarChave() {
    try {
      await navigator.clipboard.writeText(chaveRecuperacao);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2400);
    } catch {
      // Fallback silencioso caso o navegador bloqueie clipboard
    }
  }

  function baixarArquivoTxt() {
    const linhas = [
      '=== MICO MANIA — CHAVE PESSOAL DE RECUPERAÇÃO ===',
      emailConta ? `Conta: ${emailConta}` : '',
      `Chave de Recuperação: ${chaveRecuperacao}`,
      `Gerada em: ${new Date().toLocaleString('pt-BR')}`,
      '',
      'IMPORTANTE:',
      '- Guarde este arquivo em local seguro.',
      '- Esta chave é de uso único: ao recuperar a senha em /recuperar-senha, uma nova chave será emitida.',
      '- Nunca compartilhe sua chave com terceiros.',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([linhas], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chave-recuperacao-mico-mania.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#01DA7F]/40 bg-[#01DA7F]/15 text-[#01DA7F]">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-lg font-extrabold text-white">
            {titulo}
          </h2>
          <p className="mt-0.5 text-xs text-[#A2B6AC]">{subtitulo}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#D5F108]/45 bg-[#090F1F] p-4 text-center shadow-inner">
        <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#A2B6AC]">
          Chave Pessoal de Uso Único
        </span>
        <p
          data-testid="valor-chave-recuperacao"
          className="mt-1.5 select-all font-mono text-base font-black tracking-wider text-[#D5F108] sm:text-xl"
        >
          {chaveRecuperacao}
        </p>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <Botao
            type="button"
            variante={copiado ? 'positivo' : 'secundario'}
            tamanho="sm"
            onClick={() => void copiarChave()}
          >
            {copiado ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                Copiada!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copiar Chave
              </>
            )}
          </Botao>

          <Botao
            type="button"
            variante="secundario"
            tamanho="sm"
            onClick={baixarArquivoTxt}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Baixar .txt
          </Botao>
        </div>
      </div>

      <Alerta variante="aviso">
        Por segurança, armazenamos apenas o hash criptográfico desta chave.{' '}
        <strong>Ela não será exibida novamente.</strong> Anote ou baixe o
        arquivo antes de continuar.
      </Alerta>

      {acaoPrimaria}
    </div>
  );
}
