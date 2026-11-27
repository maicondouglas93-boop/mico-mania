import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

/**
 * Erro padronizado da aplicação com código HTTP e código interno rastreável.
 */
export class ErroAplicacao extends Error {
  public readonly codigoHttp: number;
  public readonly codigoInterno: string;
  public readonly detalhes?: unknown;

  constructor(
    mensagem: string,
    codigoHttp = 400,
    codigoInterno = 'ERRO_APLICACAO',
    detalhes?: unknown,
  ) {
    super(mensagem);
    this.name = 'ErroAplicacao';
    this.codigoHttp = codigoHttp;
    this.codigoInterno = codigoInterno;
    this.detalhes = detalhes;
  }
}

/**
 * Erro específico para bloqueios de origem não autorizada pela política de CORS.
 */
export class ErroCors extends ErroAplicacao {
  constructor(mensagem = 'Origem não autorizada pela política de CORS.') {
    super(mensagem, 403, 'CORS_NAO_AUTORIZADO');
    this.name = 'ErroCors';
  }
}

/**
 * Intermediário para rotas inexistentes (404) sem refletir o caminho requisitado.
 */
export function rotaNaoEncontrada(_requisicao: Request, resposta: Response): void {
  resposta.status(404).json({
    erro: 'Recurso não encontrado.',
    codigo: 'ROTA_NAO_ENCONTRADA',
  });
}

/**
 * Intermediário global de tratamento de erros do Express.
 * Garante respostas JSON consistentes em português sem expor detalhes internos sensíveis.
 */
export function tratadorErros(
  erro: unknown,
  _requisicao: Request,
  resposta: Response,
  _proximo: NextFunction,
): void {
  if (erro instanceof ErroAplicacao) {
    resposta.status(erro.codigoHttp).json({
      erro: erro.message,
      codigo: erro.codigoInterno,
      ...(erro.detalhes !== undefined ? { detalhes: erro.detalhes } : {}),
    });
    return;
  }

  if (erro instanceof ZodError) {
    resposta.status(400).json({
      erro: 'Dados de entrada inválidos.',
      codigo: 'VALIDACAO_INVALIDA',
      detalhes: erro.issues.map((issue) => ({
        campo: issue.path.join('.') || 'requisicao',
        mensagem: issue.message,
      })),
    });
    return;
  }

  if (erro instanceof SyntaxError && 'body' in erro) {
    resposta.status(400).json({
      erro: 'Corpo da requisição JSON inválido.',
      codigo: 'JSON_MALFORMADO',
    });
    return;
  }

  if (process.env.NODE_ENV === 'production') {
    console.error(
      '[Erro Interno]',
      erro instanceof Error ? erro.message : 'Erro desconhecido',
    );
  } else {
    console.error('[Erro Interno]', erro);
  }

  resposta.status(500).json({
    erro: 'Erro interno inesperado. Tente novamente.',
    codigo: 'ERRO_INTERNO',
  });
}
