import {
  PrismaClient,
  SolicitacaoSaque as SolicitacaoSaquePrisma,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';

export type TipoChavePixSistema =
  | 'CPF'
  | 'CNPJ'
  | 'EMAIL'
  | 'TELEFONE'
  | 'ALEATORIA';

export type StatusSaqueSistema =
  | 'PENDENTE'
  | 'EM_ANALISE'
  | 'PAGO'
  | 'REJEITADO'
  | 'CANCELADO';

export interface SolicitacaoSaqueRegistro {
  id: string;
  usuarioId: string;
  valor: number;
  tipoChavePix: TipoChavePixSistema;
  chavePix: string;
  nomeTitular: string;
  cpfTitular: string | null;
  status: StatusSaqueSistema;
  avaliadoPorId: string | null;
  avaliadoEm: string | null;
  pagoEm: string | null;
  identificadorPix: string | null;
  comprovanteUrl: string | null;
  observacaoAdmin: string | null;
  motivoRejeicao: string | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ComandoCriarSaque {
  usuarioId: string;
  valorCentavos: number;
  tipoChavePix: TipoChavePixSistema;
  chavePix: string;
  nomeTitular: string;
  cpfTitular?: string;
  chaveIdempotencia: string;
}

export interface ResultadoOperacaoSaque {
  solicitacao: SolicitacaoSaqueRegistro;
  saldo: ResumoSaldo;
}

export interface ComandoAprovarSaque {
  saqueId: string;
  adminId: string;
  identificadorPix?: string;
  comprovanteUrl?: string;
  observacaoAdmin?: string;
}

export interface ComandoRejeitarSaque {
  saqueId: string;
  adminId: string;
  motivoRejeicao: string;
  observacaoAdmin?: string;
}

export interface FiltroSaques extends PaginacaoEntrada {
  status?: StatusSaqueSistema;
}

export interface RepositorioSaque {
  solicitarSaque(comando: ComandoCriarSaque): Promise<ResultadoOperacaoSaque>;
  listarPorUsuario(
    usuarioId: string,
    filtro: FiltroSaques,
  ): Promise<ResultadoPaginado<SolicitacaoSaqueRegistro>>;
  listarTodos(
    filtro: FiltroSaques,
  ): Promise<ResultadoPaginado<SolicitacaoSaqueRegistro>>;
  marcarEmAnalise(
    saqueId: string,
    adminId: string,
  ): Promise<SolicitacaoSaqueRegistro>;
  cancelarPeloJogador(
    saqueId: string,
    usuarioId: string,
  ): Promise<ResultadoOperacaoSaque>;
  aprovarPagamentoManual(
    comando: ComandoAprovarSaque,
  ): Promise<ResultadoOperacaoSaque>;
  rejeitarSaque(comando: ComandoRejeitarSaque): Promise<ResultadoOperacaoSaque>;
}

function mapearSaquePrisma(
  registro: SolicitacaoSaquePrisma,
): SolicitacaoSaqueRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    valor: deCentavos(paraCentavos(registro.valor)),
    tipoChavePix: registro.tipoChavePix,
    chavePix: registro.chavePix,
    nomeTitular: registro.nomeTitular,
    cpfTitular: registro.cpfTitular,
    status: registro.status,
    avaliadoPorId: registro.avaliadoPorId,
    avaliadoEm: registro.avaliadoEm ? registro.avaliadoEm.toISOString() : null,
    pagoEm: registro.pagoEm ? registro.pagoEm.toISOString() : null,
    identificadorPix: registro.identificadorPix,
    comprovanteUrl: registro.comprovanteUrl,
    observacaoAdmin: registro.observacaoAdmin,
    motivoRejeicao: registro.motivoRejeicao,
    criadoEm: registro.criadoEm.toISOString(),
    atualizadoEm: registro.atualizadoEm.toISOString(),
  };
}

/**
 * Implementação transacional do repositório de saques manuais via Pix em Prisma v6.
 */
export function criarRepositorioSaquePrisma(
  prisma: PrismaClient,
): RepositorioSaque {
  return {
    async solicitarSaque(comando) {
      return prisma.$transaction(async (tx) => {
        const lancamentoExistente = await tx.lancamentoLedger.findUnique({
          where: { chaveIdempotencia: comando.chaveIdempotencia },
        });

        if (lancamentoExistente) {
          if (lancamentoExistente.usuarioId !== comando.usuarioId) {
            throw new ErroAplicacao(
              'Chave de idempotência já utilizada para outro usuário.',
              409,
              'IDEMPOTENCIA_CONFLITO',
            );
          }

          if (lancamentoExistente.referenciaId) {
            const [saqueExistente, usuarioAtual] = await Promise.all([
              tx.solicitacaoSaque.findUnique({
                where: { id: lancamentoExistente.referenciaId },
              }),
              tx.usuario.findUnique({
                where: { id: comando.usuarioId },
                select: { saldoDisponivel: true, saldoBloqueado: true },
              }),
            ]);

            if (saqueExistente && usuarioAtual) {
              return {
                solicitacao: mapearSaquePrisma(saqueExistente),
                saldo: {
                  saldoDisponivel: deCentavos(paraCentavos(usuarioAtual.saldoDisponivel)),
                  saldoBloqueado: deCentavos(paraCentavos(usuarioAtual.saldoBloqueado)),
                  moeda: 'BRL',
                },
              };
            }
          }
        }

        await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${comando.usuarioId} FOR UPDATE`;

        const usuario = await tx.usuario.findUnique({
          where: { id: comando.usuarioId },
          select: { ativo: true, saldoDisponivel: true, saldoBloqueado: true },
        });

        if (!usuario) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }

        if (!usuario.ativo) {
          throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
        }

        const saldoDisponivelAnterior = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoAnterior = paraCentavos(usuario.saldoBloqueado);

        if (saldoDisponivelAnterior < comando.valorCentavos) {
          throw new ErroAplicacao(
            'Saldo disponível insuficiente para solicitar o saque.',
            422,
            'SALDO_INSUFICIENTE',
          );
        }

        const saldoDisponivelPosterior = saldoDisponivelAnterior - comando.valorCentavos;
        const saldoBloqueadoPosterior = saldoBloqueadoAnterior + comando.valorCentavos;

        await tx.usuario.update({
          where: { id: comando.usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoDisponivelPosterior),
            saldoBloqueado: formatarDecimalBrl(saldoBloqueadoPosterior),
          },
        });

        const solicitacao = await tx.solicitacaoSaque.create({
          data: {
            usuarioId: comando.usuarioId,
            valor: formatarDecimalBrl(comando.valorCentavos),
            tipoChavePix: comando.tipoChavePix,
            chavePix: comando.chavePix,
            nomeTitular: comando.nomeTitular,
            cpfTitular: comando.cpfTitular ?? null,
            status: 'PENDENTE',
          },
        });

        await tx.lancamentoLedger.create({
          data: {
            usuarioId: comando.usuarioId,
            tipo: 'SAQUE_BLOQUEIO',
            valor: formatarDecimalBrl(-comando.valorCentavos),
            saldoAnterior: formatarDecimalBrl(saldoDisponivelAnterior),
            saldoPosterior: formatarDecimalBrl(saldoDisponivelPosterior),
            referenciaId: solicitacao.id,
            chaveIdempotencia: comando.chaveIdempotencia,
            descricao: `Reserva de saldo para saque manual via Pix (${comando.tipoChavePix})`,
            metadados: {
              solicitacaoSaqueId: solicitacao.id,
              tipoChavePix: comando.tipoChavePix,
            },
          },
        });

        return {
          solicitacao: mapearSaquePrisma(solicitacao),
          saldo: {
            saldoDisponivel: deCentavos(saldoDisponivelPosterior),
            saldoBloqueado: deCentavos(saldoBloqueadoPosterior),
            moeda: 'BRL',
          },
        };
      });
    },

    async listarPorUsuario(usuarioId, filtro) {
      const pular = (filtro.pagina - 1) * filtro.limite;
      const onde = {
        usuarioId,
        ...(filtro.status ? { status: filtro.status } : {}),
      };

      const [registros, total] = await Promise.all([
        prisma.solicitacaoSaque.findMany({
          where: onde,
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: filtro.limite,
        }),
        prisma.solicitacaoSaque.count({ where: onde }),
      ]);

      return {
        itens: registros.map(mapearSaquePrisma),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total,
      };
    },

    async listarTodos(filtro) {
      const pular = (filtro.pagina - 1) * filtro.limite;
      const onde = filtro.status ? { status: filtro.status } : {};

      const [registros, total] = await Promise.all([
        prisma.solicitacaoSaque.findMany({
          where: onde,
          orderBy: { criadoEm: 'asc' },
          skip: pular,
          take: filtro.limite,
        }),
        prisma.solicitacaoSaque.count({ where: onde }),
      ]);

      return {
        itens: registros.map(mapearSaquePrisma),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total,
      };
    },

    async marcarEmAnalise(saqueId, adminId) {
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM solicitacoes_saque WHERE id = ${saqueId} FOR UPDATE`;

        const saque = await tx.solicitacaoSaque.findUnique({
          where: { id: saqueId },
        });

        if (!saque) {
          throw new ErroAplicacao(
            'Solicitação de saque não encontrada.',
            404,
            'SAQUE_NAO_ENCONTRADO',
          );
        }

        if (saque.status !== 'PENDENTE') {
          throw new ErroAplicacao(
            `Somente saques PENDENTE podem entrar em análise (status atual: ${saque.status}).`,
            409,
            'TRANSICAO_SAQUE_INVALIDA',
          );
        }

        const atualizado = await tx.solicitacaoSaque.update({
          where: { id: saqueId },
          data: {
            status: 'EM_ANALISE',
            avaliadoPorId: adminId,
            avaliadoEm: new Date(),
          },
        });

        return mapearSaquePrisma(atualizado);
      });
    },

    async cancelarPeloJogador(saqueId, usuarioId) {
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${usuarioId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM solicitacoes_saque WHERE id = ${saqueId} FOR UPDATE`;

        const saque = await tx.solicitacaoSaque.findUnique({
          where: { id: saqueId },
        });

        if (!saque) {
          throw new ErroAplicacao(
            'Solicitação de saque não encontrada.',
            404,
            'SAQUE_NAO_ENCONTRADO',
          );
        }

        if (saque.usuarioId !== usuarioId) {
          throw new ErroAplicacao(
            'Você não tem permissão para cancelar esta solicitação de saque.',
            403,
            'ACESSO_NEGADO',
          );
        }

        if (saque.status !== 'PENDENTE') {
          throw new ErroAplicacao(
            `Não é possível cancelar um saque com status ${saque.status}.`,
            409,
            'TRANSICAO_SAQUE_INVALIDA',
          );
        }

        const usuario = await tx.usuario.findUnique({
          where: { id: usuarioId },
          select: { saldoDisponivel: true, saldoBloqueado: true },
        });

        if (!usuario) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }

        const valorCentavos = paraCentavos(saque.valor);
        const saldoDisponivelAnterior = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoAnterior = paraCentavos(usuario.saldoBloqueado);

        if (saldoBloqueadoAnterior < valorCentavos) {
          throw new ErroAplicacao(
            'Inconsistência no saldo bloqueado para estorno.',
            409,
            'INCONSISTENCIA_SALDO',
          );
        }

        const saldoDisponivelPosterior = saldoDisponivelAnterior + valorCentavos;
        const saldoBloqueadoPosterior = saldoBloqueadoAnterior - valorCentavos;

        await tx.usuario.update({
          where: { id: usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoDisponivelPosterior),
            saldoBloqueado: formatarDecimalBrl(saldoBloqueadoPosterior),
          },
        });

        const atualizado = await tx.solicitacaoSaque.update({
          where: { id: saqueId },
          data: { status: 'CANCELADO' },
        });

        await tx.lancamentoLedger.create({
          data: {
            usuarioId,
            tipo: 'SAQUE_ESTORNADO',
            valor: formatarDecimalBrl(valorCentavos),
            saldoAnterior: formatarDecimalBrl(saldoDisponivelAnterior),
            saldoPosterior: formatarDecimalBrl(saldoDisponivelPosterior),
            referenciaId: saque.id,
            chaveIdempotencia: `saque:cancelamento:${saque.id}`,
            descricao: 'Estorno de saque cancelado pelo jogador',
            metadados: { solicitacaoSaqueId: saque.id },
          },
        });

        return {
          solicitacao: mapearSaquePrisma(atualizado),
          saldo: {
            saldoDisponivel: deCentavos(saldoDisponivelPosterior),
            saldoBloqueado: deCentavos(saldoBloqueadoPosterior),
            moeda: 'BRL',
          },
        };
      });
    },

    async aprovarPagamentoManual(comando) {
      const referenciaInicial = await prisma.solicitacaoSaque.findUnique({
        where: { id: comando.saqueId },
        select: { usuarioId: true },
      });

      if (!referenciaInicial) {
        throw new ErroAplicacao(
          'Solicitação de saque não encontrada.',
          404,
          'SAQUE_NAO_ENCONTRADO',
        );
      }

      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${referenciaInicial.usuarioId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM solicitacoes_saque WHERE id = ${comando.saqueId} FOR UPDATE`;

        const saque = await tx.solicitacaoSaque.findUnique({
          where: { id: comando.saqueId },
        });

        if (!saque) {
          throw new ErroAplicacao(
            'Solicitação de saque não encontrada.',
            404,
            'SAQUE_NAO_ENCONTRADO',
          );
        }

        if (saque.status !== 'PENDENTE' && saque.status !== 'EM_ANALISE') {
          throw new ErroAplicacao(
            `Saque não pode ser aprovado no status atual (${saque.status}).`,
            409,
            'TRANSICAO_SAQUE_INVALIDA',
          );
        }

        const usuario = await tx.usuario.findUnique({
          where: { id: saque.usuarioId },
          select: { saldoDisponivel: true, saldoBloqueado: true },
        });

        if (!usuario) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }

        const valorCentavos = paraCentavos(saque.valor);
        const saldoDisponivel = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoAnterior = paraCentavos(usuario.saldoBloqueado);

        if (saldoBloqueadoAnterior < valorCentavos) {
          throw new ErroAplicacao(
            'Saldo bloqueado insuficiente para concluir o saque.',
            409,
            'INCONSISTENCIA_SALDO',
          );
        }

        const saldoBloqueadoPosterior = saldoBloqueadoAnterior - valorCentavos;
        const agora = new Date();

        await tx.usuario.update({
          where: { id: saque.usuarioId },
          data: {
            saldoBloqueado: formatarDecimalBrl(saldoBloqueadoPosterior),
          },
        });

        const atualizado = await tx.solicitacaoSaque.update({
          where: { id: saque.id },
          data: {
            status: 'PAGO',
            avaliadoPorId: comando.adminId,
            avaliadoEm: saque.avaliadoEm ?? agora,
            pagoEm: agora,
            identificadorPix: comando.identificadorPix ?? null,
            comprovanteUrl: comando.comprovanteUrl ?? null,
            observacaoAdmin: comando.observacaoAdmin ?? null,
          },
        });

        await tx.lancamentoLedger.create({
          data: {
            usuarioId: saque.usuarioId,
            tipo: 'SAQUE_CONCLUIDO',
            valor: '0.00',
            saldoAnterior: formatarDecimalBrl(saldoDisponivel),
            saldoPosterior: formatarDecimalBrl(saldoDisponivel),
            referenciaId: saque.id,
            chaveIdempotencia: `saque:conclusao:${saque.id}`,
            descricao: `Saque manual via Pix liquidado (R$ ${formatarDecimalBrl(valorCentavos)})`,
            metadados: {
              solicitacaoSaqueId: saque.id,
              valorPago: deCentavos(valorCentavos),
              adminId: comando.adminId,
              identificadorPix: comando.identificadorPix ?? null,
            },
          },
        });

        return {
          solicitacao: mapearSaquePrisma(atualizado),
          saldo: {
            saldoDisponivel: deCentavos(saldoDisponivel),
            saldoBloqueado: deCentavos(saldoBloqueadoPosterior),
            moeda: 'BRL',
          },
        };
      });
    },

    async rejeitarSaque(comando) {
      const referenciaInicial = await prisma.solicitacaoSaque.findUnique({
        where: { id: comando.saqueId },
        select: { usuarioId: true },
      });

      if (!referenciaInicial) {
        throw new ErroAplicacao(
          'Solicitação de saque não encontrada.',
          404,
          'SAQUE_NAO_ENCONTRADO',
        );
      }

      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${referenciaInicial.usuarioId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM solicitacoes_saque WHERE id = ${comando.saqueId} FOR UPDATE`;

        const saque = await tx.solicitacaoSaque.findUnique({
          where: { id: comando.saqueId },
        });

        if (!saque) {
          throw new ErroAplicacao(
            'Solicitação de saque não encontrada.',
            404,
            'SAQUE_NAO_ENCONTRADO',
          );
        }

        if (saque.status !== 'PENDENTE' && saque.status !== 'EM_ANALISE') {
          throw new ErroAplicacao(
            `Saque não pode ser rejeitado no status atual (${saque.status}).`,
            409,
            'TRANSICAO_SAQUE_INVALIDA',
          );
        }

        const usuario = await tx.usuario.findUnique({
          where: { id: saque.usuarioId },
          select: { saldoDisponivel: true, saldoBloqueado: true },
        });

        if (!usuario) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }

        const valorCentavos = paraCentavos(saque.valor);
        const saldoDisponivelAnterior = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoAnterior = paraCentavos(usuario.saldoBloqueado);

        if (saldoBloqueadoAnterior < valorCentavos) {
          throw new ErroAplicacao(
            'Saldo bloqueado insuficiente para estornar o saque.',
            409,
            'INCONSISTENCIA_SALDO',
          );
        }

        const saldoDisponivelPosterior = saldoDisponivelAnterior + valorCentavos;
        const saldoBloqueadoPosterior = saldoBloqueadoAnterior - valorCentavos;
        const agora = new Date();

        await tx.usuario.update({
          where: { id: saque.usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoDisponivelPosterior),
            saldoBloqueado: formatarDecimalBrl(saldoBloqueadoPosterior),
          },
        });

        const atualizado = await tx.solicitacaoSaque.update({
          where: { id: saque.id },
          data: {
            status: 'REJEITADO',
            avaliadoPorId: comando.adminId,
            avaliadoEm: saque.avaliadoEm ?? agora,
            motivoRejeicao: comando.motivoRejeicao,
            observacaoAdmin: comando.observacaoAdmin ?? null,
          },
        });

        await tx.lancamentoLedger.create({
          data: {
            usuarioId: saque.usuarioId,
            tipo: 'SAQUE_ESTORNADO',
            valor: formatarDecimalBrl(valorCentavos),
            saldoAnterior: formatarDecimalBrl(saldoDisponivelAnterior),
            saldoPosterior: formatarDecimalBrl(saldoDisponivelPosterior),
            referenciaId: saque.id,
            chaveIdempotencia: `saque:rejeicao:${saque.id}`,
            descricao: `Estorno de saque rejeitado: ${comando.motivoRejeicao}`,
            metadados: {
              solicitacaoSaqueId: saque.id,
              adminId: comando.adminId,
              motivoRejeicao: comando.motivoRejeicao,
            },
          },
        });

        return {
          solicitacao: mapearSaquePrisma(atualizado),
          saldo: {
            saldoDisponivel: deCentavos(saldoDisponivelPosterior),
            saldoBloqueado: deCentavos(saldoBloqueadoPosterior),
            moeda: 'BRL',
          },
        };
      });
    },
  };
}
