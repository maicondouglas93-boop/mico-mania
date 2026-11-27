import { NextFunction, Request, Response } from 'express';
import type { RepositorioSessao } from '../modelos/sessaoModelo';
import { PapelUsuarioSistema, RepositorioUsuario } from '../modelos/usuarioModelo';
import { UsuarioAutenticado, verificarTokenAcesso } from '../utilitarios/jwt';
import { ErroAplicacao } from './tratadorErros';

/**
 * Intermediário que exige um token Bearer JWT válido, verifica conta ativa
 * quando o repositório é fornecido e anexa a identidade em `resposta.locals`.
 */
export function criarAutenticacaoObrigatoria(
  jwtSecret: string,
  repositorioUsuario?: RepositorioUsuario,
  repositorioSessao?: RepositorioSessao,
) {
  return async (
    requisicao: Request,
    resposta: Response,
    proximo: NextFunction,
  ): Promise<void> => {
    const cabecalhoAutorizacao = requisicao.headers.authorization;

    if (!cabecalhoAutorizacao || !cabecalhoAutorizacao.startsWith('Bearer ')) {
      proximo(
        new ErroAplicacao(
          'Token de autenticação ausente ou malformado.',
          401,
          'TOKEN_AUSENTE',
        ),
      );
      return;
    }

    const token = cabecalhoAutorizacao.slice('Bearer '.length).trim();
    if (!token) {
      proximo(
        new ErroAplicacao(
          'Token de autenticação ausente ou malformado.',
          401,
          'TOKEN_AUSENTE',
        ),
      );
      return;
    }

    try {
      const usuario = verificarTokenAcesso(token, jwtSecret);

      if (repositorioUsuario) {
        const registro = await repositorioUsuario.buscarPorId(usuario.usuarioId);
        if (!registro) {
          proximo(
            new ErroAplicacao(
              'Token de autenticação inválido ou expirado.',
              401,
              'TOKEN_INVALIDO',
            ),
          );
          return;
        }
        if (!registro.ativo) {
          proximo(
            new ErroAplicacao(
              'Esta conta encontra-se bloqueada.',
              403,
              'USUARIO_INATIVO',
            ),
          );
          return;
        }
      }

      // Tokens vinculados a uma sessão deixam de valer assim que ela é encerrada (logout real).
      if (repositorioSessao && usuario.sessaoId) {
        const sessao = await repositorioSessao.buscarPorId(usuario.sessaoId);
        if (
          !sessao ||
          sessao.revogadaEm ||
          sessao.expiraEm.getTime() <= Date.now() ||
          sessao.usuarioId !== usuario.usuarioId
        ) {
          proximo(
            new ErroAplicacao(
              'Sua sessão foi encerrada. Entre novamente.',
              401,
              'SESSAO_ENCERRADA',
            ),
          );
          return;
        }
      }

      resposta.locals.usuarioAutenticado = usuario;
      proximo();
    } catch (erro) {
      proximo(erro);
    }
  };
}

/**
 * Intermediário de autorização por papel (ex.: ADMINISTRADOR).
 */
export function exigirPapel(...papeisPermitidos: PapelUsuarioSistema[]) {
  return (_requisicao: Request, resposta: Response, proximo: NextFunction): void => {
    const usuario = resposta.locals.usuarioAutenticado as
      | UsuarioAutenticado
      | undefined;

    if (!usuario) {
      proximo(
        new ErroAplicacao(
          'Usuário não autenticado.',
          401,
          'NAO_AUTENTICADO',
        ),
      );
      return;
    }

    if (!papeisPermitidos.includes(usuario.papel)) {
      proximo(
        new ErroAplicacao(
          'Você não tem permissão para acessar este recurso.',
          403,
          'ACESSO_NEGADO',
        ),
      );
      return;
    }

    proximo();
  };
}

/**
 * Recupera o usuário autenticado validado pelo intermediário JWT.
 */
export function obterUsuarioAutenticado(resposta: Response): UsuarioAutenticado {
  const usuario = resposta.locals.usuarioAutenticado as
    | UsuarioAutenticado
    | undefined;

  if (!usuario) {
    throw new ErroAplicacao(
      'Usuário não autenticado.',
      401,
      'NAO_AUTENTICADO',
    );
  }

  return usuario;
}
