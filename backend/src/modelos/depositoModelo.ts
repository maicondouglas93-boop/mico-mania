import {
  DepositoPix as DepositoPrisma,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';

export type StatusDepositoSistema =
  | 'PENDENTE'
  | 'CONFIRMADO'
  | 'VENCIDO'
  | 'CANCELADO'
  | 'ESTORNADO';

export type ProvedorDepositoSistema = 'MERCADOPAGO' | 'ASAAS' | 'INFINITEPAY';

export interface DepositoPixRegistro {
  id: string;
  usuarioId: string;
  provedor: ProvedorDepositoSistema;
  provedorPagamentoId: string;
  asaasCobrancaId: string;
  asaasClienteId: string;
  valor: number;
  status: StatusDepositoSistema;
  pixCopiaECola: string | null;
  qrCodeBase64: string | null;
  ticketUrl: string | null;
  expiraEm: string | null;
  confirmadoEm: string | null;
  chaveIdempotencia: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ComandoCriarDeposito {
  usuarioId: string;
  provedor?: ProvedorDepositoSistema;
  asaasCobrancaId: string;
  asaasClienteId: string;
  valorCentavos: number;
  pixCopiaECola: string | null;
  qrCodeBase64: string | null;
  ticketUrl?: string | null;
  expiraEm: Date | null;
  chaveIdempotencia: string;
}

export interface ResultadoConfirmacaoDeposito {
  encontrado: boolean;
  jaConfirmado: boolean;
  deposito: DepositoPixRegistro | null;
  saldo: ResumoSaldo | null;
}

export interface FiltroDepositos extends PaginacaoEntrada {
  status?: StatusDepositoSistema;
}

export interface RepositorioDeposito {
  buscarPorId(id: string): Promise<DepositoPixRegistro | null>;
  buscarPorChaveIdempotencia(
    chaveIdempotencia: string,
  ): Promise<DepositoPixRegistro | null>;
  buscarPorAsaasCobrancaId(
    asaasCobrancaId: string,
  ): Promise<DepositoPixRegistro | null>;
  buscarPorSlugInfinitePay(
    slug: string,
  ): Promise<DepositoPixRegistro | null>;
  atualizarAsaasClienteIdUsuario(
    usuarioId: string,
    asaasClienteId: string,
  ): Promise<void>;
  criarDepositoPendente(
    comando: ComandoCriarDeposito,
  ): Promise<DepositoPixRegistro>;
  confirmarDepositoECreditarSaldo(dados: {
    asaasCobrancaId: string;
    metadadosWebhook?: Record<string, unknown>;
  }): Promise<ResultadoConfirmacaoDeposito>;
  atualizarStatusSemCredito(
    asaasCobrancaId: string,
    novoStatus: 'VENCIDO' | 'CANCELADO',
    metadadosWebhook?: Record<string, unknown>,
  ): Promise<DepositoPixRegistro | null>;
  listarPorUsuario(
    usuarioId: string,
    filtro: FiltroDepositos,
  ): Promise<ResultadoPaginado<DepositoPixRegistro>>;
  listarTodos(
    filtro: FiltroDepositos,
  ): Promise<ResultadoPaginado<DepositoPixRegistro>>;
}

function normalizarProvedorDeposito(valor?: string | null): ProvedorDepositoSistema {
  if (valor === 'MERCADOPAGO') return 'MERCADOPAGO';
  if (valor === 'INFINITEPAY') return 'INFINITEPAY';
  return 'ASAAS';
}

function mapearDepositoPrisma(registro: DepositoPrisma): DepositoPixRegistro {
  const provedor = normalizarProvedorDeposito(
    (registro as DepositoPrisma & { provedor?: string | null }).provedor,
  );
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    provedor,
    provedorPagamentoId: registro.asaasCobrancaId,
    asaasCobrancaId: registro.asaasCobrancaId,
    asaasClienteId: registro.asaasClienteId,
    valor: deCentavos(paraCentavos(registro.valor)),
    status: registro.status,
    pixCopiaECola: registro.pixCopiaECola,
    qrCodeBase64: registro.qrCodeBase64,
    ticketUrl:
      (registro as DepositoPrisma & { ticketUrl?: string | null }).ticketUrl ??
      null,
    expiraEm: registro.expiraEm ? registro.expiraEm.toISOString() : null,
    confirmadoEm: registro.confirmadoEm
      ? registro.confirmadoEm.toISOString()
      : null,
    chaveIdempotencia: registro.chaveIdempotencia,
    criadoEm: registro.criadoEm.toISOString(),
    atualizadoEm: registro.atualizadoEm.toISOString(),
  };
}

/**
 * Implementação transacional do repositório de depósitos Pix (Mercado Pago e Asaas) em Prisma v6.
 */
export function criarRepositorioDepositoPrisma(
  prisma: PrismaClient,
): RepositorioDeposito {
  return {
    async buscarPorId(id) {
      const registro = await prisma.depositoPix.findUnique({
        where: { id },
      });
      return registro ? mapearDepositoPrisma(registro) : null;
    },

    async buscarPorChaveIdempotencia(chaveIdempotencia) {
      const registro = await prisma.depositoPix.findUnique({
        where: { chaveIdempotencia },
      });
      return registro ? mapearDepositoPrisma(registro) : null;
    },

    async buscarPorAsaasCobrancaId(asaasCobrancaId) {
      const registro = await prisma.depositoPix.findUnique({
        where: { asaasCobrancaId },
      });
      return registro ? mapearDepositoPrisma(registro) : null;
    },

    async buscarPorSlugInfinitePay(slug) {
      const slugLimpo = slug.trim();
      if (!slugLimpo) return null;
      const registro = await prisma.depositoPix.findFirst({
        where: {
          provedor: 'INFINITEPAY',
          asaasClienteId: slugLimpo,
        },
        orderBy: { criadoEm: 'desc' },
      });
      return registro ? mapearDepositoPrisma(registro) : null;
    },

    async atualizarAsaasClienteIdUsuario(usuarioId, asaasClienteId) {
      await prisma.usuario.update({
        where: { id: usuarioId },
        data: { asaasClienteId },
      });
    },

    async criarDepositoPendente(comando) {
      const registro = await prisma.depositoPix.create({
        data: {
          usuarioId: comando.usuarioId,
          provedor: comando.provedor ?? 'ASAAS',
          asaasCobrancaId: comando.asaasCobrancaId,
          asaasClienteId: comando.asaasClienteId,
          valor: formatarDecimalBrl(comando.valorCentavos),
          status: 'PENDENTE',
          pixCopiaECola: comando.pixCopiaECola,
          qrCodeBase64: comando.qrCodeBase64,
          ticketUrl: comando.ticketUrl ?? null,
          expiraEm: comando.expiraEm,
          chaveIdempotencia: comando.chaveIdempotencia,
        },
      });
      return mapearDepositoPrisma(registro);
    },

    async confirmarDepositoECreditarSaldo({ asaasCobrancaId, metadadosWebhook }) {
      const referenciaInicial = await prisma.depositoPix.findUnique({
        where: { asaasCobrancaId },
        select: { usuarioId: true },
      });

      if (!referenciaInicial) {
        return {
          encontrado: false,
          jaConfirmado: false,
          deposito: null,
          saldo: null,
        };
      }

      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${referenciaInicial.usuarioId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM depositos_pix WHERE asaas_cobranca_id = ${asaasCobrancaId} FOR UPDATE`;

        const deposito = await tx.depositoPix.findUnique({
          where: { asaasCobrancaId },
        });

        if (!deposito) {
          return {
            encontrado: false,
            jaConfirmado: false,
            deposito: null,
            saldo: null,
          };
        }

        const usuario = await tx.usuario.findUnique({
          where: { id: deposito.usuarioId },
          select: { saldoDisponivel: true, saldoBloqueado: true },
        });

        if (!usuario) {
          throw new ErroAplicacao(
            'Usuário do depósito não encontrado.',
            404,
            'USUARIO_NAO_ENCONTRADO',
          );
        }

        if (deposito.status === 'CONFIRMADO') {
          return {
            encontrado: true,
            jaConfirmado: true,
            deposito: mapearDepositoPrisma(deposito),
            saldo: {
              saldoDisponivel: deCentavos(paraCentavos(usuario.saldoDisponivel)),
              saldoBloqueado: deCentavos(paraCentavos(usuario.saldoBloqueado)),
              moeda: 'BRL',
            },
          };
        }

        if (deposito.status !== 'PENDENTE') {
          throw new ErroAplicacao(
            `Depósito não pode ser confirmado no status atual (${deposito.status}).`,
            409,
            'TRANSICAO_DEPOSITO_INVALIDA',
          );
        }

        const valorCentavos = paraCentavos(deposito.valor);
        const saldoAnteriorCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoPosteriorCentavos = saldoAnteriorCentavos + valorCentavos;
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);

        await tx.usuario.update({
          where: { id: deposito.usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoPosteriorCentavos),
          },
        });

        const atualizado = await tx.depositoPix.update({
          where: { id: deposito.id },
          data: {
            status: 'CONFIRMADO',
            confirmadoEm: new Date(),
            metadadosWebhook: metadadosWebhook as Prisma.InputJsonValue | undefined,
          },
        });

        const provedor = normalizarProvedorDeposito(
          (deposito as DepositoPrisma & { provedor?: string | null }).provedor,
        );
        const prefixoProvedor =
          provedor === 'MERCADOPAGO'
            ? 'mercadopago'
            : provedor === 'INFINITEPAY'
              ? 'infinitepay'
              : 'asaas';

        const nomeProvedor =
          provedor === 'INFINITEPAY'
            ? 'InfinitePay'
            : provedor === 'MERCADOPAGO'
              ? 'Mercado Pago'
              : 'Asaas';

        await tx.lancamentoLedger.create({
          data: {
            usuarioId: deposito.usuarioId,
            tipo: 'DEPOSITO_PIX',
            valor: formatarDecimalBrl(valorCentavos),
            saldoAnterior: formatarDecimalBrl(saldoAnteriorCentavos),
            saldoPosterior: formatarDecimalBrl(saldoPosteriorCentavos),
            referenciaId: deposito.id,
            chaveIdempotencia: `deposito:${prefixoProvedor}:${asaasCobrancaId}`,
            descricao: `Depósito confirmado (${nomeProvedor} • R$ ${formatarDecimalBrl(valorCentavos)})`,
            metadados: {
              depositoId: deposito.id,
              provedor,
              asaasCobrancaId,
            },
          },
        });

        return {
          encontrado: true,
          jaConfirmado: false,
          deposito: mapearDepositoPrisma(atualizado),
          saldo: {
            saldoDisponivel: deCentavos(saldoPosteriorCentavos),
            saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
        };
      });
    },

    async atualizarStatusSemCredito(
      asaasCobrancaId,
      novoStatus,
      metadadosWebhook,
    ) {
      const deposito = await prisma.depositoPix.findUnique({
        where: { asaasCobrancaId },
      });

      if (!deposito || deposito.status !== 'PENDENTE') {
        return deposito ? mapearDepositoPrisma(deposito) : null;
      }

      const atualizado = await prisma.depositoPix.update({
        where: { id: deposito.id },
        data: {
          status: novoStatus,
          metadadosWebhook: metadadosWebhook as Prisma.InputJsonValue | undefined,
        },
      });

      return mapearDepositoPrisma(atualizado);
    },

    async listarPorUsuario(usuarioId, filtro) {
      const pular = (filtro.pagina - 1) * filtro.limite;
      const onde = {
        usuarioId,
        ...(filtro.status ? { status: filtro.status } : {}),
      };

      const [registros, total] = await Promise.all([
        prisma.depositoPix.findMany({
          where: onde,
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: filtro.limite,
        }),
        prisma.depositoPix.count({ where: onde }),
      ]);

      return {
        itens: registros.map(mapearDepositoPrisma),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total,
      };
    },

    async listarTodos(filtro) {
      const pular = (filtro.pagina - 1) * filtro.limite;
      const onde = filtro.status ? { status: filtro.status } : {};

      const [registros, total] = await Promise.all([
        prisma.depositoPix.findMany({
          where: onde,
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: filtro.limite,
        }),
        prisma.depositoPix.count({ where: onde }),
      ]);

      return {
        itens: registros.map(mapearDepositoPrisma),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total,
      };
    },
  };
}
