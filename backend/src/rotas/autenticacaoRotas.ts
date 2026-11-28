import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import {
  criarAutenticacaoControlador,
  esquemaAlterarSenha,
  esquemaCadastro,
  esquemaGerarChaveRecuperacao,
  esquemaLogin,
  esquemaPreferenciasAudio,
  esquemaRecuperarSenha,
} from '../controladores/autenticacaoControlador';
import { validarRequisicao } from '../intermediarios/validarRequisicao';
import { AutenticacaoServico } from '../servicos/autenticacaoServico';

const PASSAR_DIRETO: RequestHandler = (
  _requisicao: Request,
  _resposta: Response,
  proximo: NextFunction,
) => {
  proximo();
};

/**
 * Define as rotas de autenticação montadas em /api/autenticacao.
 */
export function criarAutenticacaoRotas(
  autenticacaoServico: AutenticacaoServico,
  autenticacaoObrigatoria: RequestHandler,
  limitadorAutenticacao: RequestHandler = PASSAR_DIRETO,
  opcoes: { cookieSeguro?: boolean; limitadorRenovacao?: RequestHandler } = {},
): Router {
  const roteador = Router();
  const controlador = criarAutenticacaoControlador(autenticacaoServico, {
    cookieSeguro: opcoes.cookieSeguro,
  });

  roteador.post(
    '/cadastro',
    limitadorAutenticacao,
    validarRequisicao({ corpo: esquemaCadastro }),
    controlador.cadastrar,
  );

  roteador.post(
    '/entrar',
    limitadorAutenticacao,
    validarRequisicao({ corpo: esquemaLogin }),
    controlador.entrar,
  );

  roteador.post(
    '/renovar',
    opcoes.limitadorRenovacao ?? PASSAR_DIRETO,
    controlador.renovar,
  );

  roteador.post('/sair', controlador.sair);

  roteador.get('/perfil', autenticacaoObrigatoria, controlador.perfil);

  roteador.patch(
    '/preferencias-audio',
    autenticacaoObrigatoria,
    validarRequisicao({ corpo: esquemaPreferenciasAudio }),
    controlador.atualizarPreferenciasAudio,
  );

  roteador.post(
    '/recuperar-senha',
    limitadorAutenticacao,
    validarRequisicao({ corpo: esquemaRecuperarSenha }),
    controlador.recuperarSenha,
  );

  roteador.post(
    '/chave-recuperacao/gerar',
    autenticacaoObrigatoria,
    limitadorAutenticacao,
    validarRequisicao({ corpo: esquemaGerarChaveRecuperacao }),
    controlador.gerarChaveRecuperacao,
  );

  roteador.post(
    '/alterar-senha',
    autenticacaoObrigatoria,
    limitadorAutenticacao,
    validarRequisicao({ corpo: esquemaAlterarSenha }),
    controlador.alterarSenha,
  );

  return roteador;
}
