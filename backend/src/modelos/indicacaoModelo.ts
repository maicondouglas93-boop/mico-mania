import {
  ConfiguracaoIndicacao as ConfigIndicacaoPrisma,
  GatilhoBonusIndicacao,
  Indicacao as IndicacaoPrisma,
  PrismaClient,
  StatusIndicacao,
} from '@prisma/client';
import {
  DEPOSITO_MINIMO_INDICACAO_PADRAO_CENTAVOS,
  VALOR_BONUS_INDICADO_PADRAO_CENTAVOS,
  VALOR_BONUS_INDICADOR_PADRAO_CENTAVOS,
} from '../utilitarios/indicacao';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado } from './carteiraModelo';

export type GatilhoBonusIndicacaoSistema = 'PRIMEIRO_DEPOSITO' | 'CADASTRO';
export type StatusIndicacaoSistema = 'PENDENTE' | 'CREDITADO' | 'CANCELADO';

export interface ConfiguracaoIndicacaoRegistro {
  id: string;
  ativa: boolean;
  valorBonusIndicador: number;
  valorBonusIndicado: number;
  depositoMinimo: number;
  gatilho: GatilhoBonusIndicacaoSistema;
  atualizadoPorId: string | null;
  atualizadoEm: string;
}

export interface IndicacaoRegistro {
  id: string;
  indicadorId: string;
  nomeIndicador: string;
  emailIndicador: string;
  indicadoId: string;
  nomeIndicado: string;
  emailIndicado: string;
  codigoUtilizado: string;
  status: StatusIndicacaoSistema;
  gatilhoAplicado: GatilhoBonusIndicacaoSistema | null;
  valorBonusIndicador: number;
  valorBonusIndicado: number;
  depositoQualificadorId: string | null;
  creditadoEm: string | null;
  criadoEm: string;
}

export interface ItemIndicacaoJogador {
  id: string;
  nomeIndicado: string;
  status: StatusIndicacaoSistema;
  valorBonusRecebido: number;
  criadoEm: string;
  creditadoEm: string | null;
}

export interface ResumoIndicacoesUsuario {
  codigoIndicacao: string;
  configuracao: {
    ativa: boolean;
    valorBonusIndicador: number;
    valorBonusIndicado: number;
    depositoMinimo: number;
    gatilho: GatilhoBonusIndicacaoSistema;
  };
  totalIndicados: number;
  indicadosCreditados: number;
  indicadosPendentes: number;
  totalBonusRecebido: number;
  indicacoes: ItemIndicacaoJogador[];
}

export interface ResumoIndicacoesAdmin {
  totalIndicacoes: number;
  totalCreditadas: number;
  totalPendentes: number;
  totalPagoIndicadores: number;
  totalPagoIndicados: number;
  totalPagoGeral: number;
}

export interface RepositorioIndicacao {
  obterConfiguracao(): Promise<ConfiguracaoIndicacaoRegistro>;
  atualizarConfiguracao(dados: {
    ativa: boolean;
    valorBonusIndicadorCentavos: number;
    valorBonusIndicadoCentavos: number;
    depositoMinimoCentavos: number;
    gatilho: GatilhoBonusIndicacaoSistema;
    atualizadoPorId: string;
  }): Promise<ConfiguracaoIndicacaoRegistro>;
  registrarIndicacao(dados: {
    indicadorId: string;
    indicadoId: string;
    codigoUtilizado: string;
  }): Promise<IndicacaoRegistro>;
  liquidarIndicacaoSeElegivel(dados: {
    indicadoId: string;
    gatilho: GatilhoBonusIndicacaoSistema;
    valorDepositoCentavos?: number;
    depositoQualificadorId?: string;
  }): Promise<{ liquidada: boolean; indicacao: IndicacaoRegistro | null }>;
  obterResumoUsuario(usuarioId: string): Promise<ResumoIndicacoesUsuario>;
  listarTodasAdmin(
    filtro: PaginacaoEntrada & { status?: StatusIndicacaoSistema },
  ): Promise<{
    resumo: ResumoIndicacoesAdmin;
    indicacoes: ResultadoPaginado<IndicacaoRegistro>;
  }>;
}

const ID_CONFIG_PADRAO = 'padrao';

function abreviarNomeAmigo(nomeCompleto: string): string {
  const partes = nomeCompleto.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'Jogador';
  if (partes.length === 1) return partes[0]!;
  return `${partes[0]} ${partes[partes.length - 1]![0]!.toUpperCase()}.`;
}

function mapearConfiguracaoPrisma(
  registro: ConfigIndicacaoPrisma,
): ConfiguracaoIndicacaoRegistro {
  return {
    id: registro.id,
    ativa: registro.ativa,
    valorBonusIndicador: deCentavos(paraCentavos(registro.valorBonusIndicador)),
    valorBonusIndicado: deCentavos(paraCentavos(registro.valorBonusIndicado)),
    depositoMinimo: deCentavos(paraCentavos(registro.depositoMinimo)),
    gatilho: registro.gatilho,
    atualizadoPorId: registro.atualizadoPorId,
    atualizadoEm: registro.atualizadoEm.toISOString(),
  };
}

type IndicacaoComUsuarios = IndicacaoPrisma & {
  indicador: { nomeCompleto: string; email: string };
  indicado: { nomeCompleto: string; email: string };
};

function mapearIndicacaoPrisma(registro: IndicacaoComUsuarios): IndicacaoRegistro {
  return {
    id: registro.id,
    indicadorId: registro.indicadorId,
    nomeIndicador: registro.indicador.nomeCompleto,
    emailIndicador: registro.indicador.email,
    indicadoId: registro.indicadoId,
    nomeIndicado: registro.indicado.nomeCompleto,
    emailIndicado: registro.indicado.email,
    codigoUtilizado: registro.codigoUtilizado,
    status: registro.status,
    gatilhoAplicado: registro.gatilhoAplicado,
    valorBonusIndicador: deCentavos(paraCentavos(registro.valorBonusIndicador)),
    valorBonusIndicado: deCentavos(paraCentavos(registro.valorBonusIndicado)),
    depositoQualificadorId: registro.depositoQualificadorId,
    creditadoEm: registro.creditadoEm ? registro.creditadoEm.toISOString() : null,
    criadoEm: registro.criadoEm.toISOString(),
  };
}

/**
 * Implementação transacional do repositório de indicações e bônus configurável em Prisma v6.
 */
export function criarRepositorioIndicacaoPrisma(
  prisma: PrismaClient,
): RepositorioIndicacao {
  async function garantirConfiguracaoPrisma(): Promise<ConfigIndicacaoPrisma> {
    return prisma.configuracaoIndicacao.upsert({
      where: { id: ID_CONFIG_PADRAO },
      update: {},
      create: {
        id: ID_CONFIG_PADRAO,
        ativa: true,
        valorBonusIndicador: formatarDecimalBrl(VALOR_BONUS_INDICADOR_PADRAO_CENTAVOS),
        valorBonusIndicado: formatarDecimalBrl(VALOR_BONUS_INDICADO_PADRAO_CENTAVOS),
        depositoMinimo: formatarDecimalBrl(DEPOSITO_MINIMO_INDICACAO_PADRAO_CENTAVOS),
        gatilho: 'PRIMEIRO_DEPOSITO',
      },
    });
  }

  return {
    async obterConfiguracao() {
      const registro = await garantirConfiguracaoPrisma();
      return mapearConfiguracaoPrisma(registro);
    },

    async atualizarConfiguracao(dados) {
      const registro = await prisma.configuracaoIndicacao.upsert({
        where: { id: ID_CONFIG_PADRAO },
        update: {
          ativa: dados.ativa,
          valorBonusIndicador: formatarDecimalBrl(dados.valorBonusIndicadorCentavos),
          valorBonusIndicado: formatarDecimalBrl(dados.valorBonusIndicadoCentavos),
          depositoMinimo: formatarDecimalBrl(dados.depositoMinimoCentavos),
          gatilho: dados.gatilho as GatilhoBonusIndicacao,
          atualizadoPorId: dados.atualizadoPorId,
        },
        create: {
          id: ID_CONFIG_PADRAO,
          ativa: dados.ativa,
          valorBonusIndicador: formatarDecimalBrl(dados.valorBonusIndicadorCentavos),
          valorBonusIndicado: formatarDecimalBrl(dados.valorBonusIndicadoCentavos),
          depositoMinimo: formatarDecimalBrl(dados.depositoMinimoCentavos),
          gatilho: dados.gatilho as GatilhoBonusIndicacao,
          atualizadoPorId: dados.atualizadoPorId,
        },
      });
      return mapearConfiguracaoPrisma(registro);
    },

    async registrarIndicacao(dados) {
      const registro = await prisma.indicacao.create({
        data: {
          indicadorId: dados.indicadorId,
          indicadoId: dados.indicadoId,
          codigoUtilizado: dados.codigoUtilizado,
          status: 'PENDENTE',
        },
        include: {
          indicador: { select: { nomeCompleto: true, email: true } },
          indicado: { select: { nomeCompleto: true, email: true } },
        },
      });
      return mapearIndicacaoPrisma(registro);
    },

    async liquidarIndicacaoSeElegivel(dados) {
      return prisma.$transaction(async (tx) => {
        const configRegistro =
          (await tx.configuracaoIndicacao.findUnique({
            where: { id: ID_CONFIG_PADRAO },
          })) ??
          (await tx.configuracaoIndicacao.create({
            data: {
              id: ID_CONFIG_PADRAO,
              ativa: true,
              valorBonusIndicador: formatarDecimalBrl(
                VALOR_BONUS_INDICADOR_PADRAO_CENTAVOS,
              ),
              valorBonusIndicado: formatarDecimalBrl(
                VALOR_BONUS_INDICADO_PADRAO_CENTAVOS,
              ),
              depositoMinimo: formatarDecimalBrl(
                DEPOSITO_MINIMO_INDICACAO_PADRAO_CENTAVOS,
              ),
              gatilho: 'PRIMEIRO_DEPOSITO',
            },
          }));

        if (!configRegistro.ativa || configRegistro.gatilho !== dados.gatilho) {
          return { liquidada: false, indicacao: null };
        }

        const depositoMinimoCentavos = paraCentavos(configRegistro.depositoMinimo);
        if (
          dados.gatilho === 'PRIMEIRO_DEPOSITO' &&
          (dados.valorDepositoCentavos ?? 0) < depositoMinimoCentavos
        ) {
          return { liquidada: false, indicacao: null };
        }

        await tx.$queryRaw`SELECT id FROM indicacoes WHERE indicado_id = ${dados.indicadoId} FOR UPDATE`;

        const indicacao = await tx.indicacao.findUnique({
          where: { indicadoId: dados.indicadoId },
          include: {
            indicador: {
              select: {
                id: true,
                nomeCompleto: true,
                email: true,
                ativo: true,
                saldoDisponivel: true,
              },
            },
            indicado: {
              select: {
                id: true,
                nomeCompleto: true,
                email: true,
                ativo: true,
                saldoDisponivel: true,
              },
            },
          },
        });

        if (
          !indicacao ||
          indicacao.status !== 'PENDENTE' ||
          indicacao.indicadorId === indicacao.indicadoId
        ) {
          return { liquidada: false, indicacao: null };
        }

        const bonusIndicadorCentavos = paraCentavos(
          configRegistro.valorBonusIndicador,
        );
        const bonusIndicadoCentavos = paraCentavos(
          configRegistro.valorBonusIndicado,
        );

        if (bonusIndicadorCentavos <= 0 && bonusIndicadoCentavos <= 0) {
          return { liquidada: false, indicacao: null };
        }

        const idsOrdenados = [
          ...new Set([indicacao.indicadorId, indicacao.indicadoId]),
        ].sort();
        for (const id of idsOrdenados) {
          await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${id} FOR UPDATE`;
        }

        const indicadorAtual = await tx.usuario.findUnique({
          where: { id: indicacao.indicadorId },
          select: { id: true, ativo: true, saldoDisponivel: true, nomeCompleto: true },
        });
        const indicadoAtual = await tx.usuario.findUnique({
          where: { id: indicacao.indicadoId },
          select: { id: true, ativo: true, saldoDisponivel: true, nomeCompleto: true },
        });

        let creditadoIndicadorCentavos = 0;
        let creditadoIndicadoCentavos = 0;

        if (bonusIndicadorCentavos > 0 && indicadorAtual?.ativo) {
          const saldoAnt = paraCentavos(indicadorAtual.saldoDisponivel);
          const saldoPos = saldoAnt + bonusIndicadorCentavos;
          await tx.usuario.update({
            where: { id: indicadorAtual.id },
            data: { saldoDisponivel: formatarDecimalBrl(saldoPos) },
          });
          await tx.lancamentoLedger.create({
            data: {
              usuarioId: indicadorAtual.id,
              tipo: 'BONUS_CREDITO',
              valor: formatarDecimalBrl(bonusIndicadorCentavos),
              saldoAnterior: formatarDecimalBrl(saldoAnt),
              saldoPosterior: formatarDecimalBrl(saldoPos),
              referenciaId: indicacao.id,
              chaveIdempotencia: `indicacao:bonus-indicador:${indicacao.id}`,
              descricao: `Bônus por indicação (${abreviarNomeAmigo(
                indicadoAtual?.nomeCompleto ?? indicacao.indicado.nomeCompleto,
              )})`,
              metadados: {
                indicacaoId: indicacao.id,
                indicadoId: indicacao.indicadoId,
                papel: 'INDICADOR',
                gatilho: dados.gatilho,
              },
            },
          });
          creditadoIndicadorCentavos = bonusIndicadorCentavos;
        }

        if (bonusIndicadoCentavos > 0 && indicadoAtual?.ativo) {
          const saldoAnt = paraCentavos(indicadoAtual.saldoDisponivel);
          const saldoPos = saldoAnt + bonusIndicadoCentavos;
          await tx.usuario.update({
            where: { id: indicadoAtual.id },
            data: { saldoDisponivel: formatarDecimalBrl(saldoPos) },
          });
          await tx.lancamentoLedger.create({
            data: {
              usuarioId: indicadoAtual.id,
              tipo: 'BONUS_CREDITO',
              valor: formatarDecimalBrl(bonusIndicadoCentavos),
              saldoAnterior: formatarDecimalBrl(saldoAnt),
              saldoPosterior: formatarDecimalBrl(saldoPos),
              referenciaId: indicacao.id,
              chaveIdempotencia: `indicacao:bonus-indicado:${indicacao.id}`,
              descricao: 'Bônus de boas-vindas por indicação',
              metadados: {
                indicacaoId: indicacao.id,
                indicadorId: indicacao.indicadorId,
                papel: 'INDICADO',
                gatilho: dados.gatilho,
              },
            },
          });
          creditadoIndicadoCentavos = bonusIndicadoCentavos;
        }

        const atualizada = await tx.indicacao.update({
          where: { id: indicacao.id },
          data: {
            status: 'CREDITADO',
            gatilhoAplicado: dados.gatilho as GatilhoBonusIndicacao,
            valorBonusIndicador: formatarDecimalBrl(creditadoIndicadorCentavos),
            valorBonusIndicado: formatarDecimalBrl(creditadoIndicadoCentavos),
            depositoQualificadorId: dados.depositoQualificadorId ?? null,
            creditadoEm: new Date(),
          },
          include: {
            indicador: { select: { nomeCompleto: true, email: true } },
            indicado: { select: { nomeCompleto: true, email: true } },
          },
        });

        return {
          liquidada: true,
          indicacao: mapearIndicacaoPrisma(atualizada),
        };
      });
    },

    async obterResumoUsuario(usuarioId) {
      const [usuario, config, registros] = await Promise.all([
        prisma.usuario.findUnique({
          where: { id: usuarioId },
          select: { codigoIndicacao: true },
        }),
        garantirConfiguracaoPrisma(),
        prisma.indicacao.findMany({
          where: { indicadorId: usuarioId },
          orderBy: { criadoEm: 'desc' },
          take: 50,
          include: {
            indicado: { select: { nomeCompleto: true } },
          },
        }),
      ]);

      const [totalIndicados, indicadosCreditados, indicadosPendentes, somaBonus] =
        await Promise.all([
          prisma.indicacao.count({ where: { indicadorId: usuarioId } }),
          prisma.indicacao.count({
            where: { indicadorId: usuarioId, status: 'CREDITADO' },
          }),
          prisma.indicacao.count({
            where: { indicadorId: usuarioId, status: 'PENDENTE' },
          }),
          prisma.indicacao.aggregate({
            where: { indicadorId: usuarioId, status: 'CREDITADO' },
            _sum: { valorBonusIndicador: true },
          }),
        ]);

      const configMapeada = mapearConfiguracaoPrisma(config);

      return {
        codigoIndicacao: usuario?.codigoIndicacao ?? '',
        configuracao: {
          ativa: configMapeada.ativa,
          valorBonusIndicador: configMapeada.valorBonusIndicador,
          valorBonusIndicado: configMapeada.valorBonusIndicado,
          depositoMinimo: configMapeada.depositoMinimo,
          gatilho: configMapeada.gatilho,
        },
        totalIndicados,
        indicadosCreditados,
        indicadosPendentes,
        totalBonusRecebido: deCentavos(
          paraCentavos(somaBonus._sum.valorBonusIndicador ?? 0),
        ),
        indicacoes: registros.map((item) => ({
          id: item.id,
          nomeIndicado: abreviarNomeAmigo(item.indicado.nomeCompleto),
          status: item.status,
          valorBonusRecebido: deCentavos(paraCentavos(item.valorBonusIndicador)),
          criadoEm: item.criadoEm.toISOString(),
          creditadoEm: item.creditadoEm ? item.creditadoEm.toISOString() : null,
        })),
      };
    },

    async listarTodasAdmin(filtro) {
      const pular = (filtro.pagina - 1) * filtro.limite;
      const onde = filtro.status
        ? { status: filtro.status as StatusIndicacao }
        : {};

      const [
        registros,
        total,
        totalIndicacoes,
        totalCreditadas,
        totalPendentes,
        somas,
      ] = await Promise.all([
        prisma.indicacao.findMany({
          where: onde,
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: filtro.limite,
          include: {
            indicador: { select: { nomeCompleto: true, email: true } },
            indicado: { select: { nomeCompleto: true, email: true } },
          },
        }),
        prisma.indicacao.count({ where: onde }),
        prisma.indicacao.count(),
        prisma.indicacao.count({ where: { status: 'CREDITADO' } }),
        prisma.indicacao.count({ where: { status: 'PENDENTE' } }),
        prisma.indicacao.aggregate({
          where: { status: 'CREDITADO' },
          _sum: {
            valorBonusIndicador: true,
            valorBonusIndicado: true,
          },
        }),
      ]);

      const totalPagoIndicadoresCent = paraCentavos(
        somas._sum.valorBonusIndicador ?? 0,
      );
      const totalPagoIndicadosCent = paraCentavos(
        somas._sum.valorBonusIndicado ?? 0,
      );

      return {
        resumo: {
          totalIndicacoes,
          totalCreditadas,
          totalPendentes,
          totalPagoIndicadores: deCentavos(totalPagoIndicadoresCent),
          totalPagoIndicados: deCentavos(totalPagoIndicadosCent),
          totalPagoGeral: deCentavos(
            totalPagoIndicadoresCent + totalPagoIndicadosCent,
          ),
        },
        indicacoes: {
          itens: registros.map(mapearIndicacaoPrisma),
          pagina: filtro.pagina,
          limite: filtro.limite,
          total,
        },
      };
    },
  };
}
