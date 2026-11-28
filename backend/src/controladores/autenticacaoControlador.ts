import { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';
import { obterUsuarioAutenticado } from '../intermediarios/autenticacao';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { obterCorpoValidado } from '../intermediarios/validarRequisicao';
import {
  AutenticacaoServico,
  MetadadosSessao,
  ResultadoAutenticacao,
} from '../servicos/autenticacaoServico';

export const esquemaCadastro = z.object({
  nomeCompleto: z
    .string({ error: 'Nome completo é obrigatório.' })
    .trim()
    .min(3, 'Nome completo deve ter ao menos 3 caracteres.')
    .max(120, 'Nome completo deve ter no máximo 120 caracteres.'),
  email: z
    .string({ error: 'E-mail é obrigatório.' })
    .trim()
    .email('E-mail inválido.'),
  cpf: z
    .string({ error: 'CPF é obrigatório.' })
    .trim()
    .min(11, 'CPF inválido.')
    .max(14, 'CPF inválido.'),
  dataNascimento: z
    .string({ error: 'Data de nascimento é obrigatória.' })
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data de nascimento deve estar no formato AAAA-MM-DD.'),
  senha: z
    .string({ error: 'Senha é obrigatória.' })
    .min(8, 'A senha deve conter no mínimo 8 caracteres.')
    .max(100, 'A senha deve conter no máximo 100 caracteres.')
    .regex(/[A-Za-z]/, 'A senha deve conter ao menos uma letra.')
    .regex(/\d/, 'A senha deve conter ao menos um número.'),
  codigoIndicacao: z
    .string()
    .trim()
    .max(24, 'Código de indicação inválido.')
    .optional(),
});

export const esquemaLogin = z.object({
  email: z
    .string({ error: 'E-mail é obrigatório.' })
    .trim()
    .email('E-mail inválido.'),
  senha: z
    .string({ error: 'Senha é obrigatória.' })
    .min(1, 'Senha é obrigatória.')
    .max(100, 'Senha excede o limite permitido.'),
});

type DadosCadastro = z.infer<typeof esquemaCadastro>;
type DadosLogin = z.infer<typeof esquemaLogin>;

/** Cabeçalho que identifica qual aplicação (jogador/admin) está chamando. */
export const CABECALHO_CONTEXTO_APP = 'x-contexto-app';
/** O cookie só é enviado pelo navegador às rotas de autenticação. */
const CAMINHO_COOKIE_SESSAO = '/api/autenticacao';
const COOKIE_JOGADOR = 'mm_sessao_jogador';
const COOKIE_ADMIN = 'mm_sessao_admin';

function nomeCookieSessao(requisicao: Request): string {
  return requisicao.get(CABECALHO_CONTEXTO_APP) === 'administrador'
    ? COOKIE_ADMIN
    : COOKIE_JOGADOR;
}

function lerCookie(requisicao: Request, nome: string): string | undefined {
  const bruto = requisicao.headers.cookie;
  if (!bruto) return undefined;
  for (const parte of bruto.split(';')) {
    const indice = parte.indexOf('=');
    if (indice === -1) continue;
    if (parte.slice(0, indice).trim() === nome) {
      try {
        return decodeURIComponent(parte.slice(indice + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

function obterMetadados(requisicao: Request): MetadadosSessao {
  return {
    ip: requisicao.ip ?? null,
    agenteUsuario: requisicao.get('user-agent') ?? null,
  };
}

/**
 * Exige o cabeçalho customizado em rotas que usam o cookie de sessão.
 * Navegadores não enviam cabeçalhos customizados em requisições cross-site sem preflight CORS,
 * o que bloqueia CSRF mesmo se o SameSite for contornado.
 */
function exigirContextoApp(requisicao: Request): void {
  const contexto = requisicao.get(CABECALHO_CONTEXTO_APP);
  if (contexto !== 'jogador' && contexto !== 'administrador') {
    throw new ErroAplicacao('Requisição inválida.', 400, 'CONTEXTO_INVALIDO');
  }
}

/**
 * Cria o controlador HTTP para cadastro, login, renovação de sessão, logout e perfil.
 */
export function criarAutenticacaoControlador(
  autenticacaoServico: AutenticacaoServico,
  opcoes: { cookieSeguro?: boolean } = {},
) {
  const opcoesCookieBase: CookieOptions = {
    httpOnly: true,
    secure: opcoes.cookieSeguro ?? false,
    sameSite: 'strict',
    path: CAMINHO_COOKIE_SESSAO,
  };

  function responderComSessao(
    requisicao: Request,
    resposta: Response,
    status: number,
    resultado: ResultadoAutenticacao,
  ): void {
    resposta.cookie(nomeCookieSessao(requisicao), resultado.renovacao.token, {
      ...opcoesCookieBase,
      expires: resultado.renovacao.expiraEm,
    });
    // O token de renovação nunca vai no corpo JSON (inacessível a JavaScript).
    resposta.status(status).json({ token: resultado.token, usuario: resultado.usuario });
  }

  function limparCookie(requisicao: Request, resposta: Response): void {
    resposta.clearCookie(nomeCookieSessao(requisicao), opcoesCookieBase);
  }

  return {
    async cadastrar(requisicao: Request, resposta: Response): Promise<void> {
      const dados = obterCorpoValidado<DadosCadastro>(resposta);
      const resultado = await autenticacaoServico.cadastrar(dados, obterMetadados(requisicao));
      responderComSessao(requisicao, resposta, 201, resultado);
    },

    async entrar(requisicao: Request, resposta: Response): Promise<void> {
      const dados = obterCorpoValidado<DadosLogin>(resposta);
      const resultado = await autenticacaoServico.entrar(dados, obterMetadados(requisicao));
      responderComSessao(requisicao, resposta, 200, resultado);
    },

    async renovar(requisicao: Request, resposta: Response): Promise<void> {
      exigirContextoApp(requisicao);
      const nome = nomeCookieSessao(requisicao);
      try {
        const resultado = await autenticacaoServico.renovar(
          lerCookie(requisicao, nome),
          obterMetadados(requisicao),
        );
        responderComSessao(requisicao, resposta, 200, resultado);
      } catch (erro) {
        // Em corrida entre abas o cookie novo já está no navegador; não apaga.
        if (!(erro instanceof ErroAplicacao && erro.codigoHttp === 409)) {
          limparCookie(requisicao, resposta);
        }
        throw erro;
      }
    },

    async sair(requisicao: Request, resposta: Response): Promise<void> {
      exigirContextoApp(requisicao);
      await autenticacaoServico.sair(lerCookie(requisicao, nomeCookieSessao(requisicao)));
      limparCookie(requisicao, resposta);
      resposta.status(204).end();
    },

    async perfil(_requisicao: Request, resposta: Response): Promise<void> {
      const { usuarioId } = obterUsuarioAutenticado(resposta);
      const usuario = await autenticacaoServico.obterPerfil(usuarioId);
      resposta.status(200).json({ usuario });
    },
  };
}
