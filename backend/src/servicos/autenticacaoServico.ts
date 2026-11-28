import { createHash, randomBytes } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import type { RepositorioIndicacao } from '../modelos/indicacaoModelo';
import type { RepositorioSessao } from '../modelos/sessaoModelo';
import {
  paraUsuarioPublico,
  RepositorioUsuario,
  UsuarioPublico,
  UsuarioRegistro,
} from '../modelos/usuarioModelo';
import { normalizarCodigoIndicacao } from '../utilitarios/indicacao';
import { assinarTokenAcesso } from '../utilitarios/jwt';
import { gerarHashSenha, verificarSenha } from '../utilitarios/senha';
import {
  ehMaiorDeIdade,
  normalizarCpf,
  validarCpf,
} from '../utilitarios/validacoesBrasil';

export interface DependenciasAutenticacaoServico {
  repositorioUsuario: RepositorioUsuario;
  repositorioSessao: RepositorioSessao;
  repositorioIndicacao?: RepositorioIndicacao;
  jwtSecret: string;
  jwtExpiracao: string;
  /** Validade (deslizante) da sessão persistente em dias. Padrão: 30. */
  duracaoSessaoDias?: number;
}

export interface EntradaCadastro {
  nomeCompleto: string;
  email: string;
  cpf: string;
  dataNascimento: string;
  senha: string;
  codigoIndicacao?: string;
}

export interface EntradaLogin {
  email: string;
  senha: string;
}

/** Metadados do dispositivo registrados na sessão (auditoria). */
export interface MetadadosSessao {
  ip?: string | null;
  agenteUsuario?: string | null;
}

/** Corpo JSON público devolvido ao cliente. */
export interface RespostaAutenticacao {
  token: string;
  usuario: UsuarioPublico;
}

/** Resultado interno: inclui o token de renovação, que só trafega em cookie HttpOnly. */
export interface ResultadoAutenticacao extends RespostaAutenticacao {
  renovacao: { token: string; expiraEm: Date };
}

export interface AutenticacaoServico {
  cadastrar(entrada: EntradaCadastro, meta?: MetadadosSessao): Promise<ResultadoAutenticacao>;
  entrar(entrada: EntradaLogin, meta?: MetadadosSessao): Promise<ResultadoAutenticacao>;
  renovar(tokenRenovacao: string | undefined, meta?: MetadadosSessao): Promise<ResultadoAutenticacao>;
  sair(tokenRenovacao: string | undefined): Promise<void>;
  encerrarSessoesUsuario(usuarioId: string): Promise<number>;
  contarSessoesAtivas(usuarioId: string): Promise<number>;
  obterPerfil(usuarioId: string): Promise<UsuarioPublico>;
}

// Hash fictício no mesmo formato do scrypt para mitigar ataques de temporização no login.
const HASH_FICTICIO_TIMING = `scrypt$${'00'.repeat(16)}$${'00'.repeat(64)}`;

// Janela em que o reuso de um token recém-rotacionado é tratado como corrida entre abas.
const JANELA_RENOVACAO_CONCORRENTE_MS = 30_000;

function gerarHashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function erroSessaoInvalida(): ErroAplicacao {
  return new ErroAplicacao('Sua sessão expirou. Entre novamente.', 401, 'SESSAO_INVALIDA');
}

/**
 * Cria o serviço de autenticação: cadastro (CPF + maioridade), login, sessões persistentes
 * com refresh token rotativo, detecção de reuso de token e logout real.
 */
export function criarAutenticacaoServico(
  dependencias: DependenciasAutenticacaoServico,
): AutenticacaoServico {
  const {
    repositorioUsuario,
    repositorioSessao,
    repositorioIndicacao,
    jwtSecret,
    jwtExpiracao,
  } = dependencias;
  const duracaoSessaoMs = (dependencias.duracaoSessaoDias ?? 30) * 24 * 60 * 60 * 1000;

  async function abrirSessao(
    usuario: UsuarioRegistro,
    meta: MetadadosSessao = {},
  ): Promise<ResultadoAutenticacao & { sessaoId: string }> {
    const tokenRenovacao = randomBytes(32).toString('base64url');
    const expiraEm = new Date(Date.now() + duracaoSessaoMs);
    const sessao = await repositorioSessao.criar({
      usuarioId: usuario.id,
      tokenHash: gerarHashToken(tokenRenovacao),
      expiraEm,
      ip: meta.ip?.slice(0, 64) ?? null,
      agenteUsuario: meta.agenteUsuario?.slice(0, 255) ?? null,
    });

    const token = assinarTokenAcesso(
      { sub: usuario.id, email: usuario.email, papel: usuario.papel, sid: sessao.id },
      jwtSecret,
      jwtExpiracao,
    );

    return {
      token,
      usuario: paraUsuarioPublico(usuario),
      renovacao: { token: tokenRenovacao, expiraEm },
      sessaoId: sessao.id,
    };
  }

  function semIdSessao(resultado: ResultadoAutenticacao & { sessaoId: string }): ResultadoAutenticacao {
    const { sessaoId: _ignorado, ...publico } = resultado;
    return publico;
  }

  return {
    async cadastrar(entrada, meta) {
      const emailNormalizado = entrada.email.trim().toLowerCase();
      const cpfLimpo = normalizarCpf(entrada.cpf);

      if (!validarCpf(cpfLimpo)) {
        throw new ErroAplicacao('CPF informado é inválido.', 400, 'CPF_INVALIDO');
      }

      const dataNascimento = new Date(`${entrada.dataNascimento}T00:00:00.000Z`);
      if (!ehMaiorDeIdade(dataNascimento)) {
        throw new ErroAplicacao(
          'Cadastro permitido apenas para maiores de 18 anos.',
          400,
          'MENOR_DE_IDADE',
        );
      }

      const [emailExistente, cpfExistente] = await Promise.all([
        repositorioUsuario.buscarPorEmail(emailNormalizado),
        repositorioUsuario.buscarPorCpf(cpfLimpo),
      ]);

      if (emailExistente) {
        throw new ErroAplicacao(
          'Já existe uma conta cadastrada com este e-mail.',
          409,
          'EMAIL_JA_CADASTRADO',
        );
      }

      if (cpfExistente) {
        throw new ErroAplicacao(
          'Já existe uma conta cadastrada com este CPF.',
          409,
          'CPF_JA_CADASTRADO',
        );
      }

      const senhaHash = await gerarHashSenha(entrada.senha);

      let indicador: UsuarioRegistro | null = null;
      const codigoInformado = entrada.codigoIndicacao?.trim();
      if (codigoInformado) {
        const codigoNormalizado = normalizarCodigoIndicacao(codigoInformado);
        indicador = await repositorioUsuario.buscarPorCodigoIndicacao(codigoNormalizado);
        if (!indicador || !indicador.ativo) {
          throw new ErroAplicacao(
            'Código de indicação inválido ou inexistente.',
            400,
            'CODIGO_INDICACAO_INVALIDO',
          );
        }
      }

      let usuario = await repositorioUsuario.criar({
        nomeCompleto: entrada.nomeCompleto.trim(),
        email: emailNormalizado,
        cpf: cpfLimpo,
        dataNascimento,
        senhaHash,
        papel: 'JOGADOR',
        indicadoPorId: indicador?.id ?? null,
      });

      if (indicador && repositorioIndicacao) {
        await repositorioIndicacao.registrarIndicacao({
          indicadorId: indicador.id,
          indicadoId: usuario.id,
          codigoUtilizado: indicador.codigoIndicacao,
        });

        const liquidacao = await repositorioIndicacao.liquidarIndicacaoSeElegivel({
          indicadoId: usuario.id,
          gatilho: 'CADASTRO',
        });

        if (liquidacao.liquidada) {
          usuario = (await repositorioUsuario.buscarPorId(usuario.id)) ?? usuario;
        }
      }

      return semIdSessao(await abrirSessao(usuario, meta));
    },

    async entrar(entrada, meta) {
      const emailNormalizado = entrada.email.trim().toLowerCase();
      const usuario = await repositorioUsuario.buscarPorEmail(emailNormalizado);

      if (!usuario) {
        await verificarSenha(entrada.senha, HASH_FICTICIO_TIMING);
        throw new ErroAplicacao(
          'E-mail ou senha inválidos.',
          401,
          'CREDENCIAIS_INVALIDAS',
        );
      }

      const senhaValida = await verificarSenha(entrada.senha, usuario.senhaHash);
      if (!senhaValida) {
        throw new ErroAplicacao(
          'E-mail ou senha inválidos.',
          401,
          'CREDENCIAIS_INVALIDAS',
        );
      }

      if (!usuario.ativo) {
        throw new ErroAplicacao(
          'Esta conta encontra-se desativada.',
          403,
          'USUARIO_INATIVO',
        );
      }

      return semIdSessao(await abrirSessao(usuario, meta));
    },

    async renovar(tokenRenovacao, meta) {
      if (!tokenRenovacao || tokenRenovacao.length > 200) {
        throw new ErroAplicacao('Nenhuma sessão ativa.', 401, 'SESSAO_AUSENTE');
      }

      const sessao = await repositorioSessao.buscarPorHash(gerarHashToken(tokenRenovacao));
      if (!sessao) {
        throw erroSessaoInvalida();
      }

      if (sessao.revogadaEm) {
        if (sessao.substituidaPorId) {
          const decorrido = Date.now() - sessao.revogadaEm.getTime();
          if (decorrido < JANELA_RENOVACAO_CONCORRENTE_MS) {
            // Outra aba acabou de renovar; o cookie novo já está no navegador.
            throw new ErroAplicacao(
              'Sessão renovada em outra aba. Tente novamente.',
              409,
              'RENOVACAO_CONCORRENTE',
            );
          }
          // Token antigo reapresentado após a rotação: possível roubo. Encerra tudo.
          await repositorioSessao.revogarTodasDoUsuario(sessao.usuarioId);
          throw new ErroAplicacao(
            'Detectamos um uso suspeito da sua sessão. Entre novamente.',
            401,
            'SESSAO_REUTILIZADA',
          );
        }
        throw erroSessaoInvalida();
      }

      if (sessao.expiraEm.getTime() <= Date.now()) {
        await repositorioSessao.revogarSeAtiva(sessao.id);
        throw erroSessaoInvalida();
      }

      const usuario = await repositorioUsuario.buscarPorId(sessao.usuarioId);
      if (!usuario || !usuario.ativo) {
        await repositorioSessao.revogarTodasDoUsuario(sessao.usuarioId);
        throw new ErroAplicacao(
          'Esta conta encontra-se bloqueada.',
          usuario ? 403 : 401,
          usuario ? 'USUARIO_INATIVO' : 'SESSAO_INVALIDA',
        );
      }

      const nova = await abrirSessao(usuario, meta);
      const revogou = await repositorioSessao.revogarSeAtiva(sessao.id, nova.sessaoId);
      if (!revogou) {
        // Corrida: outra requisição rotacionou primeiro. Descarta a sessão recém-criada.
        await repositorioSessao.revogarSeAtiva(nova.sessaoId);
        throw new ErroAplicacao(
          'Sessão renovada em outra aba. Tente novamente.',
          409,
          'RENOVACAO_CONCORRENTE',
        );
      }

      return semIdSessao(nova);
    },

    async sair(tokenRenovacao) {
      if (!tokenRenovacao || tokenRenovacao.length > 200) return;
      const sessao = await repositorioSessao.buscarPorHash(gerarHashToken(tokenRenovacao));
      if (sessao) {
        await repositorioSessao.revogarSeAtiva(sessao.id);
      }
    },

    encerrarSessoesUsuario(usuarioId) {
      return repositorioSessao.revogarTodasDoUsuario(usuarioId);
    },

    contarSessoesAtivas(usuarioId) {
      return repositorioSessao.contarAtivasDoUsuario(usuarioId);
    },

    async obterPerfil(usuarioId) {
      const usuario = await repositorioUsuario.buscarPorId(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }

      return paraUsuarioPublico(usuario);
    },
  };
}
