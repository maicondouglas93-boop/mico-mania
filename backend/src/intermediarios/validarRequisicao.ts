import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

/**
 * Esquemas Zod opcionais para validar corpo, consulta (query) e parâmetros de rota.
 */
export interface EsquemasValidacaoRequisicao<
  TCorpo = unknown,
  TConsulta = unknown,
  TParametros = unknown,
> {
  corpo?: z.ZodType<TCorpo>;
  consulta?: z.ZodType<TConsulta>;
  parametros?: z.ZodType<TParametros>;
}

interface DadosValidadosArmazenados {
  corpo?: unknown;
  consulta?: unknown;
  parametros?: unknown;
}

/**
 * Valida partes da requisição HTTP com Zod e armazena o resultado tipado em `resposta.locals.validado`.
 * Evita reatribuir `req.query` diretamente por compatibilidade com Express 5.
 */
export function validarRequisicao<
  TCorpo = unknown,
  TConsulta = unknown,
  TParametros = unknown,
>(esquemas: EsquemasValidacaoRequisicao<TCorpo, TConsulta, TParametros>) {
  return (requisicao: Request, resposta: Response, proximo: NextFunction): void => {
    try {
      const armazenado: DadosValidadosArmazenados =
        (resposta.locals.validado as DadosValidadosArmazenados | undefined) ?? {};

      if (esquemas.corpo) {
        armazenado.corpo = esquemas.corpo.parse(requisicao.body);
      }

      if (esquemas.consulta) {
        armazenado.consulta = esquemas.consulta.parse(requisicao.query);
      }

      if (esquemas.parametros) {
        armazenado.parametros = esquemas.parametros.parse(requisicao.params);
      }

      resposta.locals.validado = armazenado;
      proximo();
    } catch (erro) {
      proximo(erro);
    }
  };
}

/**
 * Recupera os parâmetros de consulta já validados pelo intermediário `validarRequisicao`.
 */
export function obterConsultaValidada<TConsulta>(resposta: Response): TConsulta {
  const armazenado = resposta.locals.validado as DadosValidadosArmazenados | undefined;
  return armazenado?.consulta as TConsulta;
}

/**
 * Recupera o corpo da requisição já validado pelo intermediário `validarRequisicao`.
 */
export function obterCorpoValidado<TCorpo>(resposta: Response): TCorpo {
  const armazenado = resposta.locals.validado as DadosValidadosArmazenados | undefined;
  return armazenado?.corpo as TCorpo;
}

/**
 * Recupera os parâmetros de rota já validados pelo intermediário `validarRequisicao`.
 */
export function obterParametrosValidados<TParametros>(resposta: Response): TParametros {
  const armazenado = resposta.locals.validado as DadosValidadosArmazenados | undefined;
  return armazenado?.parametros as TParametros;
}
