import { Prisma, PrismaClient, Usuario as UsuarioPrisma } from '@prisma/client';
import {
  gerarCodigoIndicacao,
  normalizarCodigoIndicacao,
} from '../utilitarios/indicacao';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';

export type PapelUsuarioSistema = 'JOGADOR' | 'ADMINISTRADOR';

export interface PreferenciasAudioUsuario {
  ativo: boolean;
  musicaAtiva: boolean;
  efeitosAtivos: boolean;
  volumeMusica: number;
  volumeEfeitos: number;
}

export const PREFERENCIAS_AUDIO_PADRAO: PreferenciasAudioUsuario = {
  ativo: true,
  musicaAtiva: true,
  efeitosAtivos: true,
  volumeMusica: 0.45,
  volumeEfeitos: 0.85,
};

function normalizarVolumeAudio(valor: unknown, fallback: number): number {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return fallback;
  const limitado = Math.max(0, Math.min(1, valor));
  return Math.round(limitado * 100) / 100;
}

/**
 * Normaliza e aplica fallback seguro nas preferências de áudio do usuário.
 */
export function normalizarPreferenciasAudio(
  bruto: unknown,
  base: PreferenciasAudioUsuario = PREFERENCIAS_AUDIO_PADRAO,
): PreferenciasAudioUsuario {
  const obj =
    bruto && typeof bruto === 'object' && !Array.isArray(bruto)
      ? (bruto as Record<string, unknown>)
      : {};

  return {
    ativo: typeof obj.ativo === 'boolean' ? obj.ativo : base.ativo,
    musicaAtiva:
      typeof obj.musicaAtiva === 'boolean' ? obj.musicaAtiva : base.musicaAtiva,
    efeitosAtivos:
      typeof obj.efeitosAtivos === 'boolean'
        ? obj.efeitosAtivos
        : base.efeitosAtivos,
    volumeMusica: normalizarVolumeAudio(obj.volumeMusica, base.volumeMusica),
    volumeEfeitos: normalizarVolumeAudio(obj.volumeEfeitos, base.volumeEfeitos),
  };
}

/**
 * Representação interna completa de um usuário com saldos em centavos inteiros.
 */
export interface UsuarioRegistro {
  id: string;
  nomeCompleto: string;
  email: string;
  cpf: string | null;
  dataNascimento: Date | null;
  senhaHash: string;
  papel: PapelUsuarioSistema;
  ativo: boolean;
  asaasClienteId: string | null;
  codigoIndicacao: string;
  indicadoPorId: string | null;
  saldoDisponivelCentavos: number;
  saldoBloqueadoCentavos: number;
  preferenciasAudio: PreferenciasAudioUsuario;
  chaveRecuperacaoHash?: string | null;
  chaveRecuperacaoGeradaEm?: Date | null;
  criadoEm: Date;
  atualizadoEm: Date;
}

/**
 * Dados públicos do usuário expostos pela API (sem senhaHash nem chaveRecuperacaoHash).
 */
export interface UsuarioPublico {
  id: string;
  nomeCompleto: string;
  email: string;
  cpf: string | null;
  dataNascimento: string | null;
  papel: PapelUsuarioSistema;
  ativo: boolean;
  codigoIndicacao: string;
  saldoDisponivel: number;
  saldoBloqueado: number;
  preferenciasAudio: PreferenciasAudioUsuario;
  possuiChaveRecuperacao: boolean;
  chaveRecuperacaoGeradaEm: string | null;
  moeda: 'BRL';
  criadoEm: string;
}

export interface DadosCriacaoUsuario {
  nomeCompleto: string;
  email: string;
  cpf: string;
  dataNascimento: Date;
  senhaHash: string;
  papel?: PapelUsuarioSistema;
  saldoInicialCentavos?: number;
  codigoIndicacao?: string;
  indicadoPorId?: string | null;
  chaveRecuperacaoHash?: string | null;
  chaveRecuperacaoGeradaEm?: Date | null;
}

export interface DadosAtualizacaoCredenciaisUsuario {
  senhaHash?: string;
  chaveRecuperacaoHash?: string | null;
  chaveRecuperacaoGeradaEm?: Date | null;
}

export interface RepositorioUsuario {
  buscarPorId(id: string): Promise<UsuarioRegistro | null>;
  buscarPorEmail(email: string): Promise<UsuarioRegistro | null>;
  buscarPorCpf(cpf: string): Promise<UsuarioRegistro | null>;
  buscarPorCodigoIndicacao(codigoIndicacao: string): Promise<UsuarioRegistro | null>;
  criar(dados: DadosCriacaoUsuario): Promise<UsuarioRegistro>;
  atualizarPreferenciasAudio(
    usuarioId: string,
    preferencias: PreferenciasAudioUsuario,
  ): Promise<UsuarioRegistro>;
  atualizarSenhaEChaveRecuperacao(
    usuarioId: string,
    dados: DadosAtualizacaoCredenciaisUsuario,
  ): Promise<UsuarioRegistro>;
}

/**
 * Converte um registro interno de usuário para o formato seguro retornado pelas rotas HTTP.
 */
export function paraUsuarioPublico(usuario: UsuarioRegistro): UsuarioPublico {
  return {
    id: usuario.id,
    nomeCompleto: usuario.nomeCompleto,
    email: usuario.email,
    cpf: usuario.cpf,
    dataNascimento: usuario.dataNascimento
      ? usuario.dataNascimento.toISOString().slice(0, 10)
      : null,
    papel: usuario.papel,
    ativo: usuario.ativo,
    codigoIndicacao: usuario.codigoIndicacao,
    saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
    saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
    preferenciasAudio: normalizarPreferenciasAudio(usuario.preferenciasAudio),
    possuiChaveRecuperacao: Boolean(usuario.chaveRecuperacaoHash),
    chaveRecuperacaoGeradaEm: usuario.chaveRecuperacaoGeradaEm
      ? usuario.chaveRecuperacaoGeradaEm.toISOString()
      : null,
    moeda: 'BRL',
    criadoEm: usuario.criadoEm.toISOString(),
  };
}

function mapearUsuarioPrisma(registro: UsuarioPrisma): UsuarioRegistro {
  return {
    id: registro.id,
    nomeCompleto: registro.nomeCompleto,
    email: registro.email,
    cpf: registro.cpf,
    dataNascimento: registro.dataNascimento,
    senhaHash: registro.senhaHash,
    papel: registro.papel,
    ativo: registro.ativo,
    asaasClienteId: registro.asaasClienteId,
    codigoIndicacao: registro.codigoIndicacao,
    indicadoPorId: registro.indicadoPorId,
    saldoDisponivelCentavos: paraCentavos(registro.saldoDisponivel),
    saldoBloqueadoCentavos: paraCentavos(registro.saldoBloqueado),
    preferenciasAudio: normalizarPreferenciasAudio(registro.preferenciasAudioJson),
    chaveRecuperacaoHash: registro.chaveRecuperacaoHash,
    chaveRecuperacaoGeradaEm: registro.chaveRecuperacaoGeradaEm,
    criadoEm: registro.criadoEm,
    atualizadoEm: registro.atualizadoEm,
  };
}

/**
 * Implementação do repositório de usuários utilizando Prisma v6 e PostgreSQL.
 */
export function criarRepositorioUsuarioPrisma(
  prisma: PrismaClient,
): RepositorioUsuario {
  return {
    async buscarPorId(id) {
      const registro = await prisma.usuario.findUnique({ where: { id } });
      return registro ? mapearUsuarioPrisma(registro) : null;
    },

    async buscarPorEmail(email) {
      const registro = await prisma.usuario.findUnique({ where: { email } });
      return registro ? mapearUsuarioPrisma(registro) : null;
    },

    async buscarPorCpf(cpf) {
      const registro = await prisma.usuario.findUnique({ where: { cpf } });
      return registro ? mapearUsuarioPrisma(registro) : null;
    },

    async buscarPorCodigoIndicacao(codigoIndicacao) {
      const codigoNormalizado = normalizarCodigoIndicacao(codigoIndicacao);
      if (!codigoNormalizado) return null;
      const registro = await prisma.usuario.findUnique({
        where: { codigoIndicacao: codigoNormalizado },
      });
      return registro ? mapearUsuarioPrisma(registro) : null;
    },

    async criar(dados) {
      let ultimoErro: unknown;

      for (let tentativa = 0; tentativa < 5; tentativa += 1) {
        const codigo =
          tentativa === 0 && dados.codigoIndicacao
            ? normalizarCodigoIndicacao(dados.codigoIndicacao)
            : gerarCodigoIndicacao();

        try {
          const registro = await prisma.usuario.create({
            data: {
              nomeCompleto: dados.nomeCompleto,
              email: dados.email,
              cpf: dados.cpf,
              dataNascimento: dados.dataNascimento,
              senhaHash: dados.senhaHash,
              papel: dados.papel ?? 'JOGADOR',
              codigoIndicacao: codigo,
              indicadoPorId: dados.indicadoPorId ?? null,
              chaveRecuperacaoHash: dados.chaveRecuperacaoHash ?? null,
              chaveRecuperacaoGeradaEm: dados.chaveRecuperacaoGeradaEm ?? null,
              saldoDisponivel: formatarDecimalBrl(dados.saldoInicialCentavos ?? 0),
              saldoBloqueado: '0.00',
            },
          });

          return mapearUsuarioPrisma(registro);
        } catch (erro) {
          ultimoErro = erro;
          const colisaoCodigo =
            erro instanceof Prisma.PrismaClientKnownRequestError &&
            erro.code === 'P2002' &&
            Array.isArray(erro.meta?.target) &&
            erro.meta.target.includes('codigo_indicacao');

          if (!colisaoCodigo || dados.codigoIndicacao) {
            throw erro;
          }
        }
      }

      throw ultimoErro;
    },

    async atualizarPreferenciasAudio(usuarioId, preferencias) {
      const normalizadas = normalizarPreferenciasAudio(preferencias);
      const registro = await prisma.usuario.update({
        where: { id: usuarioId },
        data: {
          preferenciasAudioJson: normalizadas as unknown as Prisma.InputJsonValue,
        },
      });
      return mapearUsuarioPrisma(registro);
    },

    async atualizarSenhaEChaveRecuperacao(usuarioId, dados) {
      const registro = await prisma.usuario.update({
        where: { id: usuarioId },
        data: {
          ...(dados.senhaHash !== undefined ? { senhaHash: dados.senhaHash } : {}),
          ...(dados.chaveRecuperacaoHash !== undefined
            ? { chaveRecuperacaoHash: dados.chaveRecuperacaoHash }
            : {}),
          ...(dados.chaveRecuperacaoGeradaEm !== undefined
            ? { chaveRecuperacaoGeradaEm: dados.chaveRecuperacaoGeradaEm }
            : {}),
        },
      });
      return mapearUsuarioPrisma(registro);
    },
  };
}
