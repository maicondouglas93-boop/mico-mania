import { createHash, randomBytes } from 'node:crypto';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import type { RepositorioIndicacao } from '../modelos/indicacaoModelo';
import {
  criarRepositorioRecuperacaoSenhaMemoria,
  type RepositorioRecuperacaoSenha,
} from '../modelos/recuperacaoSenhaModelo';
import type { RepositorioSessao } from '../modelos/sessaoModelo';
import {
  normalizarPreferenciasAudio,
  paraUsuarioPublico,
  PreferenciasAudioUsuario,
  RepositorioUsuario,
  UsuarioPublico,
  UsuarioRegistro,
} from '../modelos/usuarioModelo';
import { normalizarCodigoIndicacao } from '../utilitarios/indicacao';
import { assinarTokenAcesso } from '../utilitarios/jwt';
import {
  gerarChaveRecuperacaoPessoal,
  gerarCodigoTemporarioAdmin,
  normalizarCodigoRecuperacao,
} from '../utilitarios/recuperacaoSenha';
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
  repositorioRecuperacaoSenha?: RepositorioRecuperacaoSenha;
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

export interface ResultadoCadastro extends ResultadoAutenticacao {
  chaveRecuperacao: string;
}

export interface EntradaRecuperarSenha {
  email: string;
  cpf: string;
  codigoRecuperacao: string;
  novaSenha: string;
}

export interface EntradaGerarChaveRecuperacao {
  senhaAtual: string;
}

export interface EntradaAlterarSenha {
  senhaAtual: string;
  novaSenha: string;
}

export interface ResultadoCodigoTemporarioAdmin {
  codigoTemporario: string;
  expiraEm: string;
  validadeMinutos: number;
  usuario: {
    id: string;
    nomeCompleto: string;
    email: string;
  };
}

export type EntradaPreferenciasAudio = Partial<PreferenciasAudioUsuario>;

export interface AutenticacaoServico {
  cadastrar(entrada: EntradaCadastro, meta?: MetadadosSessao): Promise<ResultadoCadastro>;
  entrar(entrada: EntradaLogin, meta?: MetadadosSessao): Promise<ResultadoAutenticacao>;
  renovar(tokenRenovacao: string | undefined, meta?: MetadadosSessao): Promise<ResultadoAutenticacao>;
  sair(tokenRenovacao: string | undefined): Promise<void>;
  encerrarSessoesUsuario(usuarioId: string): Promise<number>;
  contarSessoesAtivas(usuarioId: string): Promise<number>;
  obterPerfil(usuarioId: string): Promise<UsuarioPublico>;
  atualizarPreferenciasAudio(
    usuarioId: string,
    entrada: EntradaPreferenciasAudio,
  ): Promise<{ preferenciasAudio: PreferenciasAudioUsuario; usuario: UsuarioPublico }>;
  gerarChaveRecuperacaoPessoalUsuario(
    usuarioId: string,
    entrada: EntradaGerarChaveRecuperacao,
  ): Promise<{ chaveRecuperacao: string; usuario: UsuarioPublico }>;
  alterarSenha(
    usuarioId: string,
    entrada: EntradaAlterarSenha,
    meta?: MetadadosSessao,
  ): Promise<ResultadoAutenticacao>;
  gerarCodigoRecuperacaoAdmin(
    adminId: string,
    usuarioAlvoId: string,
    validadeMinutos?: number,
  ): Promise<ResultadoCodigoTemporarioAdmin>;
  recuperarSenha(
    entrada: EntradaRecuperarSenha,
    meta?: MetadadosSessao,
  ): Promise<{ novaChaveRecuperacao: string }>;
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
  const repositorioRecuperacaoSenha =
    dependencias.repositorioRecuperacaoSenha ??
    criarRepositorioRecuperacaoSenhaMemoria();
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

      const chaveRecuperacao = gerarChaveRecuperacaoPessoal();
      const [senhaHash, chaveRecuperacaoHash] = await Promise.all([
        gerarHashSenha(entrada.senha),
        gerarHashSenha(chaveRecuperacao),
      ]);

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
        chaveRecuperacaoHash,
        chaveRecuperacaoGeradaEm: new Date(),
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

      const sessaoAberta = semIdSessao(await abrirSessao(usuario, meta));
      return {
        ...sessaoAberta,
        chaveRecuperacao,
      };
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

    async atualizarPreferenciasAudio(usuarioId, entrada) {
      const usuario = await repositorioUsuario.buscarPorId(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao(
          'Esta conta encontra-se desativada.',
          403,
          'USUARIO_INATIVO',
        );
      }

      const mescladas = normalizarPreferenciasAudio(entrada, usuario.preferenciasAudio);
      const atualizado = await repositorioUsuario.atualizarPreferenciasAudio(
        usuarioId,
        mescladas,
      );

      return {
        preferenciasAudio: atualizado.preferenciasAudio,
        usuario: paraUsuarioPublico(atualizado),
      };
    },

    async gerarChaveRecuperacaoPessoalUsuario(usuarioId, entrada) {
      const usuario = await repositorioUsuario.buscarPorId(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao(
          'Esta conta encontra-se desativada.',
          403,
          'USUARIO_INATIVO',
        );
      }

      const senhaValida = await verificarSenha(entrada.senhaAtual, usuario.senhaHash);
      if (!senhaValida) {
        throw new ErroAplicacao(
          'A senha atual informada está incorreta.',
          401,
          'SENHA_ATUAL_INCORRETA',
        );
      }

      const chaveRecuperacao = gerarChaveRecuperacaoPessoal();
      const chaveRecuperacaoHash = await gerarHashSenha(chaveRecuperacao);

      const atualizado = await repositorioUsuario.atualizarSenhaEChaveRecuperacao(
        usuarioId,
        {
          chaveRecuperacaoHash,
          chaveRecuperacaoGeradaEm: new Date(),
        },
      );
      await repositorioRecuperacaoSenha.revogarAtivosDoUsuario(usuarioId);

      return {
        chaveRecuperacao,
        usuario: paraUsuarioPublico(atualizado),
      };
    },

    async alterarSenha(usuarioId, entrada, meta) {
      const usuario = await repositorioUsuario.buscarPorId(usuarioId);
      if (!usuario) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }
      if (!usuario.ativo) {
        throw new ErroAplicacao(
          'Esta conta encontra-se desativada.',
          403,
          'USUARIO_INATIVO',
        );
      }

      const senhaValida = await verificarSenha(entrada.senhaAtual, usuario.senhaHash);
      if (!senhaValida) {
        throw new ErroAplicacao(
          'A senha atual informada está incorreta.',
          401,
          'SENHA_ATUAL_INCORRETA',
        );
      }

      const igualAtual = await verificarSenha(entrada.novaSenha, usuario.senhaHash);
      if (igualAtual) {
        throw new ErroAplicacao(
          'A nova senha deve ser diferente da senha atual.',
          400,
          'SENHA_IGUAL_ATUAL',
        );
      }

      const novaSenhaHash = await gerarHashSenha(entrada.novaSenha);
      const atualizado = await repositorioUsuario.atualizarSenhaEChaveRecuperacao(
        usuarioId,
        { senhaHash: novaSenhaHash },
      );

      await Promise.all([
        repositorioSessao.revogarTodasDoUsuario(usuarioId),
        repositorioRecuperacaoSenha.revogarAtivosDoUsuario(usuarioId),
      ]);

      return semIdSessao(await abrirSessao(atualizado, meta));
    },

    async gerarCodigoRecuperacaoAdmin(adminId, usuarioAlvoId, validadeMinutos = 30) {
      const alvo = await repositorioUsuario.buscarPorId(usuarioAlvoId);
      if (!alvo) {
        throw new ErroAplicacao(
          'Usuário não encontrado.',
          404,
          'USUARIO_NAO_ENCONTRADO',
        );
      }
      if (!alvo.ativo) {
        throw new ErroAplicacao(
          'Reative a conta antes de gerar um código temporário de recuperação.',
          400,
          'USUARIO_INATIVO',
        );
      }
      if (alvo.papel === 'ADMINISTRADOR') {
        throw new ErroAplicacao(
          'Códigos temporários de contingência são exclusivos para contas de jogadores.',
          403,
          'OPERACAO_NAO_PERMITIDA',
        );
      }

      const minutos = Math.max(5, Math.min(120, Math.round(validadeMinutos)));
      const expiraEm = new Date(Date.now() + minutos * 60_000);
      const codigoTemporario = gerarCodigoTemporarioAdmin();
      const codigoHash = await gerarHashSenha(codigoTemporario);

      await repositorioRecuperacaoSenha.criarSubstituindoAtivos({
        usuarioId: alvo.id,
        geradoPorAdminId: adminId,
        codigoHash,
        expiraEm,
      });

      return {
        codigoTemporario,
        expiraEm: expiraEm.toISOString(),
        validadeMinutos: minutos,
        usuario: {
          id: alvo.id,
          nomeCompleto: alvo.nomeCompleto,
          email: alvo.email,
        },
      };
    },

    async recuperarSenha(entrada, meta) {
      const erroGenerico = () =>
        new ErroAplicacao(
          'Dados cadastrais ou código de recuperação inválidos ou expirados.',
          401,
          'CREDENCIAIS_RECUPERACAO_INVALIDAS',
        );

      const emailNormalizado = entrada.email.trim().toLowerCase();
      const cpfLimpo = normalizarCpf(entrada.cpf);
      if (!validarCpf(cpfLimpo)) {
        throw new ErroAplicacao('CPF informado é inválido.', 400, 'CPF_INVALIDO');
      }

      const codigoNorm = normalizarCodigoRecuperacao(entrada.codigoRecuperacao);
      if (codigoNorm.tipo === 'INVALIDO') {
        await verificarSenha('codigo-invalido', HASH_FICTICIO_TIMING);
        throw erroGenerico();
      }

      const usuario = await repositorioUsuario.buscarPorEmail(emailNormalizado);
      if (
        !usuario ||
        !usuario.ativo ||
        !usuario.cpf ||
        normalizarCpf(usuario.cpf) !== cpfLimpo
      ) {
        await verificarSenha(codigoNorm.canonico, HASH_FICTICIO_TIMING);
        throw erroGenerico();
      }

      if (codigoNorm.tipo === 'TEMPORARIO') {
        const codigoAtivo = await repositorioRecuperacaoSenha.buscarAtivoDoUsuario(
          usuario.id,
        );
        if (!codigoAtivo) {
          await verificarSenha(codigoNorm.canonico, HASH_FICTICIO_TIMING);
          throw erroGenerico();
        }

        const valido = await verificarSenha(
          codigoNorm.canonico,
          codigoAtivo.codigoHash,
        );
        if (!valido) {
          await repositorioRecuperacaoSenha.registrarTentativaFalha(
            codigoAtivo.id,
          );
          throw erroGenerico();
        }

        const consumiu = await repositorioRecuperacaoSenha.consumirSeAtivo(
          codigoAtivo.id,
          meta?.ip ?? null,
        );
        if (!consumiu) {
          throw erroGenerico();
        }
      } else {
        if (!usuario.chaveRecuperacaoHash) {
          await verificarSenha(codigoNorm.canonico, HASH_FICTICIO_TIMING);
          throw erroGenerico();
        }

        const chaveValida = await verificarSenha(
          codigoNorm.canonico,
          usuario.chaveRecuperacaoHash,
        );
        if (!chaveValida) {
          throw erroGenerico();
        }

        await repositorioRecuperacaoSenha.revogarAtivosDoUsuario(usuario.id);
      }

      const novaChaveRecuperacao = gerarChaveRecuperacaoPessoal();
      const [novaSenhaHash, novaChaveHash] = await Promise.all([
        gerarHashSenha(entrada.novaSenha),
        gerarHashSenha(novaChaveRecuperacao),
      ]);

      await repositorioUsuario.atualizarSenhaEChaveRecuperacao(usuario.id, {
        senhaHash: novaSenhaHash,
        chaveRecuperacaoHash: novaChaveHash,
        chaveRecuperacaoGeradaEm: new Date(),
      });

      await repositorioSessao.revogarTodasDoUsuario(usuario.id);

      return { novaChaveRecuperacao };
    },
  };
}
