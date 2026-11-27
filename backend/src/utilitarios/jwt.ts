import jwt, { SignOptions } from 'jsonwebtoken';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import type { PapelUsuarioSistema } from '../modelos/usuarioModelo';

/**
 * Dados gravados no payload do token JWT de acesso.
 */
export interface PayloadTokenJwt {
  sub: string;
  email: string;
  papel: PapelUsuarioSistema;
  /** Identificador da sessão persistente que originou o token (permite logout imediato). */
  sid?: string;
}

/**
 * Identidade do usuário autenticado extraída após validação do JWT.
 */
export interface UsuarioAutenticado {
  usuarioId: string;
  email: string;
  papel: PapelUsuarioSistema;
  sessaoId?: string;
}

const EMISSOR_JWT = 'mico-mania';
const AUDIENCIA_JWT = 'mico-mania-app';

/**
 * Assina um token JWT HS256 para autenticação do usuário.
 */
export function assinarTokenAcesso(
  payload: PayloadTokenJwt,
  segredo: string,
  expiracao: string,
): string {
  const opcoes: SignOptions = {
    algorithm: 'HS256',
    expiresIn: expiracao as SignOptions['expiresIn'],
    issuer: EMISSOR_JWT,
    audience: AUDIENCIA_JWT,
  };

  return jwt.sign(payload, segredo, opcoes);
}

/**
 * Valida a assinatura e a estrutura de um token JWT HS256.
 */
export function verificarTokenAcesso(
  token: string,
  segredo: string,
): UsuarioAutenticado {
  try {
    const decodificado = jwt.verify(token, segredo, {
      algorithms: ['HS256'],
      issuer: EMISSOR_JWT,
      audience: AUDIENCIA_JWT,
    });

    if (
      typeof decodificado !== 'object' ||
      decodificado === null ||
      typeof decodificado.sub !== 'string' ||
      typeof decodificado.email !== 'string' ||
      (decodificado.papel !== 'JOGADOR' && decodificado.papel !== 'ADMINISTRADOR')
    ) {
      throw new ErroAplicacao(
        'Token de autenticação inválido ou expirado.',
        401,
        'TOKEN_INVALIDO',
      );
    }

    return {
      usuarioId: decodificado.sub,
      email: decodificado.email,
      papel: decodificado.papel,
      sessaoId: typeof decodificado.sid === 'string' ? decodificado.sid : undefined,
    };
  } catch (erro) {
    if (erro instanceof ErroAplicacao) {
      throw erro;
    }

    throw new ErroAplicacao(
      'Token de autenticação inválido ou expirado.',
      401,
      'TOKEN_INVALIDO',
    );
  }
}
