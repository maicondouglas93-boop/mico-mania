import { PrismaClient, Usuario as UsuarioPrisma } from '@prisma/client';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';

export type PapelUsuarioSistema = 'JOGADOR' | 'ADMINISTRADOR';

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
  saldoDisponivelCentavos: number;
  saldoBloqueadoCentavos: number;
  criadoEm: Date;
  atualizadoEm: Date;
}

/**
 * Dados públicos do usuário expostos pela API (sem senhaHash).
 */
export interface UsuarioPublico {
  id: string;
  nomeCompleto: string;
  email: string;
  cpf: string | null;
  dataNascimento: string | null;
  papel: PapelUsuarioSistema;
  ativo: boolean;
  saldoDisponivel: number;
  saldoBloqueado: number;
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
}

export interface RepositorioUsuario {
  buscarPorId(id: string): Promise<UsuarioRegistro | null>;
  buscarPorEmail(email: string): Promise<UsuarioRegistro | null>;
  buscarPorCpf(cpf: string): Promise<UsuarioRegistro | null>;
  criar(dados: DadosCriacaoUsuario): Promise<UsuarioRegistro>;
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
    saldoDisponivel: deCentavos(usuario.saldoDisponivelCentavos),
    saldoBloqueado: deCentavos(usuario.saldoBloqueadoCentavos),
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
    saldoDisponivelCentavos: paraCentavos(registro.saldoDisponivel),
    saldoBloqueadoCentavos: paraCentavos(registro.saldoBloqueado),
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

    async criar(dados) {
      const registro = await prisma.usuario.create({
        data: {
          nomeCompleto: dados.nomeCompleto,
          email: dados.email,
          cpf: dados.cpf,
          dataNascimento: dados.dataNascimento,
          senhaHash: dados.senhaHash,
          papel: dados.papel ?? 'JOGADOR',
          saldoDisponivel: formatarDecimalBrl(dados.saldoInicialCentavos ?? 0),
          saldoBloqueado: '0.00',
        },
      });

      return mapearUsuarioPrisma(registro);
    },
  };
}
