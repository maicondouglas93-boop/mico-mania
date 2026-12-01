import { randomUUID } from 'node:crypto';
import {
  Prisma,
  PrismaClient,
  RodadaJogo as RodadaPrisma,
  SessaoBonusMicoOlimpo as SessaoBonusPrisma,
  StatusBonusMicoOlimpo as StatusBonusPrisma,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  deCentavos,
  formatarDecimalBrl,
  paraCentavos,
} from '../utilitarios/moeda';
import {
  ModoGiroMicoOlimpo,
  ResultadoGiroMotorOlimpo,
} from '../utilitarios/micoOlimpo';
import {
  PaginacaoEntrada,
  ResultadoPaginado,
  ResumoSaldo,
} from './carteiraModelo';

export type StatusBonusMicoOlimpoSistema = 'ATIVO' | 'CONCLUIDO';

export interface GiroBonusResumo {
  numeroGiro: number;
  totalCascatas: number;
  ganhoCascatasCentavos: number;
  somaOrbesGiro: number;
  multiplicadorAcumuladoApos: number;
  ganhoTotalCentavos: number;
  retriggerRodadas: number;
  criadoEm: string;
}

export interface SessaoBonusMicoOlimpoPublica {
  id: string;
  usuarioId: string;
  status: StatusBonusMicoOlimpoSistema;
  valorApostaBase: number;
  rodadasTotais: number;
  rodadasRestantes: number;
  rodadasExecutadas: number;
  multiplicadorAcumulado: number;
  ganhoTotalAcumulado: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  rodadaOrigemId: string;
  girosBonus: GiroBonusResumo[];
  criadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaMicoOlimpoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'MICO_OLIMPO';
  modo: ModoGiroMicoOlimpo;
  valorApostado: number;
  valorApostaBase: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  resultado: ResultadoGiroMotorOlimpo;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoGiroMicoOlimpo {
  rodada: RodadaMicoOlimpoRegistro;
  sessaoBonus: SessaoBonusMicoOlimpoPublica | null;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface FiltroHistoricoMicoOlimpo {
  modo?: 'TODOS' | ModoGiroMicoOlimpo;
}

export interface ComandoExecutarGiroBaseOlimpo {
  usuarioId: string;
  valorApostadoCentavos: number;
  chaveIdempotencia: string;
  avaliarGiro: () => ResultadoGiroMotorOlimpo;
}

export interface ComandoExecutarGiroBonusOlimpo {
  usuarioId: string;
  sessaoBonusId?: string;
  chaveIdempotencia: string;
  avaliarGiro: (contexto: {
    valorApostaBaseCentavos: number;
    multiplicadorBonusAtual: number;
    rtpTeoricoPercentual: number;
  }) => ResultadoGiroMotorOlimpo;
}

export interface RepositorioMicoOlimpo {
  obterBonusAtivo(usuarioId: string): Promise<SessaoBonusMicoOlimpoPublica | null>;
  executarGiroBase(
    comando: ComandoExecutarGiroBaseOlimpo,
  ): Promise<ResultadoGiroMicoOlimpo>;
  executarGiroBonus(
    comando: ComandoExecutarGiroBonusOlimpo,
  ): Promise<ResultadoGiroMicoOlimpo>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
    filtro?: FiltroHistoricoMicoOlimpo,
  ): Promise<ResultadoPaginado<RodadaMicoOlimpoRegistro>>;
}

interface EntradaJsonOlimpo {
  modo?: ModoGiroMicoOlimpo;
  sessaoBonusId?: string;
  valorApostaBase?: number;
}

export function mapearSessaoBonusOlimpoPrisma(
  registro: SessaoBonusPrisma,
): SessaoBonusMicoOlimpoPublica {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    status: registro.status,
    valorApostaBase: deCentavos(paraCentavos(registro.valorApostaBase)),
    rodadasTotais: registro.rodadasTotais,
    rodadasRestantes: registro.rodadasRestantes,
    rodadasExecutadas: registro.rodadasExecutadas,
    multiplicadorAcumulado: registro.multiplicadorAcumulado,
    ganhoTotalAcumulado: deCentavos(paraCentavos(registro.ganhoTotalAcumulado)),
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    rodadaOrigemId: registro.rodadaOrigemId,
    girosBonus: Array.isArray(registro.girosBonusJson)
      ? (registro.girosBonusJson as unknown as GiroBonusResumo[])
      : [],
    criadoEm: registro.criadoEm.toISOString(),
    encerradaEm: registro.encerradaEm ? registro.encerradaEm.toISOString() : null,
  };
}

export function mapearRodadaMicoOlimpoPrisma(
  registro: RodadaPrisma,
): RodadaMicoOlimpoRegistro {
  const entrada =
    (registro.entradaApostaJson as unknown as EntradaJsonOlimpo) ?? {};
  const resultado =
    registro.resultadoSorteioJson as unknown as ResultadoGiroMotorOlimpo;
  const valorApostado = deCentavos(paraCentavos(registro.valorApostado));

  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'MICO_OLIMPO',
    modo: resultado?.modo ?? entrada?.modo ?? 'BASE',
    valorApostado,
    valorApostaBase:
      typeof entrada?.valorApostaBase === 'number'
        ? entrada.valorApostaBase
        : deCentavos(resultado?.valorApostaBaseCentavos ?? paraCentavos(registro.valorApostado)),
    multiplicadorAplicado: Number(registro.multiplicadorAplicado.toString()),
    valorPremio: deCentavos(paraCentavos(registro.valorPremio)),
    lucroLiquido: deCentavos(paraCentavos(registro.lucroLiquido)),
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    resultado,
    chaveIdempotencia: registro.chaveIdempotencia,
    criadoEm: registro.criadoEm.toISOString(),
  };
}

interface LinhaUsuarioLock {
  id: string;
  ativo: boolean;
  saldo_disponivel: string;
  saldo_bloqueado: string;
}

interface LinhaSessaoBonusLock {
  id: string;
  usuario_id: string;
  status: StatusBonusPrisma;
  valor_aposta_base: string;
  rodadas_totais: number;
  rodadas_restantes: number;
  rodadas_executadas: number;
  multiplicador_acumulado: number;
  ganho_total_acumulado: string;
  rtp_teorico_percentual: string;
  margem_casa_percentual: string;
  rodada_origem_id: string;
  giros_bonus_json: unknown;
  criado_em: Date;
  encerrada_em: Date | null;
}

/**
 * Repositório transacional do Mico Olimpo em Prisma v6 com lock de usuário,
 * persistência de Rodadas Grátis e ledger contábil imutável.
 */
export function criarRepositorioMicoOlimpoPrisma(
  prisma: PrismaClient,
): RepositorioMicoOlimpo {
  async function carregarUsuarioTravado(
    tx: Prisma.TransactionClient,
    usuarioId: string,
  ): Promise<{
    saldoDisponivelCentavos: number;
    saldoBloqueadoCentavos: number;
  }> {
    const linhas = await tx.$queryRaw<LinhaUsuarioLock[]>`
      SELECT
        id,
        ativo,
        saldo_disponivel::text AS saldo_disponivel,
        saldo_bloqueado::text AS saldo_bloqueado
      FROM usuarios
      WHERE id = ${usuarioId}
      FOR UPDATE;
    `;
    const u = linhas[0];
    if (!u) {
      throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
    }
    if (!u.ativo) {
      throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
    }
    return {
      saldoDisponivelCentavos: paraCentavos(u.saldo_disponivel),
      saldoBloqueadoCentavos: paraCentavos(u.saldo_bloqueado),
    };
  }

  return {
    async obterBonusAtivo(usuarioId) {
      const sessao = await prisma.sessaoBonusMicoOlimpo.findFirst({
        where: { usuarioId, status: 'ATIVO' },
        orderBy: { criadoEm: 'desc' },
      });
      return sessao ? mapearSessaoBonusOlimpoPrisma(sessao) : null;
    },

    async executarGiroBase(comando) {
      return prisma.$transaction(async (tx) => {
        const existente = await tx.rodadaJogo.findUnique({
          where: { chaveIdempotencia: comando.chaveIdempotencia },
        });
        if (existente) {
          if (
            existente.usuarioId !== comando.usuarioId ||
            existente.tipoJogo !== 'MICO_OLIMPO'
          ) {
            throw new ErroAplicacao(
              'Chave de idempotência já utilizada por outra operação.',
              409,
              'CONFLITO_IDEMPOTENCIA',
            );
          }

          const [usuarioAtual, sessaoVinculada, sessaoAtiva] =
            await Promise.all([
              tx.usuario.findUnique({
                where: { id: comando.usuarioId },
                select: { saldoDisponivel: true, saldoBloqueado: true },
              }),
              tx.sessaoBonusMicoOlimpo.findUnique({
                where: { rodadaOrigemId: existente.id },
              }),
              tx.sessaoBonusMicoOlimpo.findFirst({
                where: { usuarioId: comando.usuarioId, status: 'ATIVO' },
                orderBy: { criadoEm: 'desc' },
              }),
            ]);

          if (!usuarioAtual) {
            throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
          }

          const sessaoFinal = sessaoVinculada ?? sessaoAtiva;
          return {
            rodada: mapearRodadaMicoOlimpoPrisma(existente),
            sessaoBonus: sessaoFinal
              ? mapearSessaoBonusOlimpoPrisma(sessaoFinal)
              : null,
            saldo: {
              saldoDisponivel: deCentavos(paraCentavos(usuarioAtual.saldoDisponivel)),
              saldoBloqueado: deCentavos(paraCentavos(usuarioAtual.saldoBloqueado)),
              moeda: 'BRL',
            },
            idempotente: true,
          };
        }

        const { saldoDisponivelCentavos, saldoBloqueadoCentavos } =
          await carregarUsuarioTravado(tx, comando.usuarioId);

        const sessaoEmAndamento = await tx.sessaoBonusMicoOlimpo.findFirst({
          where: { usuarioId: comando.usuarioId, status: 'ATIVO' },
        });
        if (sessaoEmAndamento) {
          throw new ErroAplicacao(
            'Você possui Rodadas Grátis ativas no Mico Olimpo. Conclua o bônus antes de realizar novos giros pagos.',
            409,
            'BONUS_ATIVO_EM_ANDAMENTO',
          );
        }

        if (saldoDisponivelCentavos < comando.valorApostadoCentavos) {
          throw new ErroAplicacao(
            'Saldo disponível insuficiente para girar no Mico Olimpo.',
            422,
            'SALDO_INSUFICIENTE',
          );
        }

        const resultado = comando.avaliarGiro();
        const saldoAposDebitoCentavos =
          saldoDisponivelCentavos - comando.valorApostadoCentavos;
        const saldoFinalCentavos =
          saldoAposDebitoCentavos + resultado.ganhoTotalCentavos;
        const lucroLiquidoCentavos =
          resultado.ganhoTotalCentavos - comando.valorApostadoCentavos;
        const rodadaId = randomUUID();

        await tx.usuario.update({
          where: { id: comando.usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
          },
        });

        const rodadaCriada = await tx.rodadaJogo.create({
          data: {
            id: rodadaId,
            usuarioId: comando.usuarioId,
            tipoJogo: 'MICO_OLIMPO',
            valorApostado: formatarDecimalBrl(comando.valorApostadoCentavos),
            multiplicadorAplicado: resultado.multiplicadorEfetivo.toFixed(4),
            valorPremio: formatarDecimalBrl(resultado.ganhoTotalCentavos),
            lucroLiquido: formatarDecimalBrl(lucroLiquidoCentavos),
            rtpTeoricoPercentual: resultado.rtpTeoricoPercentual.toFixed(4),
            margemCasaPercentual: resultado.margemCasaPercentual.toFixed(4),
            entradaApostaJson: {
              modo: 'BASE',
              valorApostaBase: deCentavos(comando.valorApostadoCentavos),
            } as Prisma.InputJsonValue,
            resultadoSorteioJson: {
              ...resultado,
              ganhou:
                resultado.ganhoTotalCentavos > 0 ||
                resultado.ativouRodadasGratis,
            } as unknown as Prisma.InputJsonValue,
            chaveIdempotencia: comando.chaveIdempotencia,
          },
        });

        await tx.lancamentoLedger.create({
          data: {
            usuarioId: comando.usuarioId,
            tipo: 'APOSTA_DEBITADA',
            valor: formatarDecimalBrl(-comando.valorApostadoCentavos),
            saldoAnterior: formatarDecimalBrl(saldoDisponivelCentavos),
            saldoPosterior: formatarDecimalBrl(saldoAposDebitoCentavos),
            referenciaId: rodadaId,
            chaveIdempotencia: `mico-olimpo:aposta:${rodadaId}`,
            descricao: 'Débito de giro no Mico Olimpo',
            metadados: {
              rodadaId,
              tipoJogo: 'MICO_OLIMPO',
              modo: 'BASE',
            },
          },
        });

        if (resultado.ganhoTotalCentavos > 0) {
          await tx.lancamentoLedger.create({
            data: {
              usuarioId: comando.usuarioId,
              tipo: 'PREMIO_CREDITADO',
              valor: formatarDecimalBrl(resultado.ganhoTotalCentavos),
              saldoAnterior: formatarDecimalBrl(saldoAposDebitoCentavos),
              saldoPosterior: formatarDecimalBrl(saldoFinalCentavos),
              referenciaId: rodadaId,
              chaveIdempotencia: `rodada:premio:${rodadaId}`,
              descricao: `Prêmio Mico Olimpo (${resultado.multiplicadorEfetivo.toFixed(2)}x)`,
              metadados: {
                rodadaId,
                tipoJogo: 'MICO_OLIMPO',
                modo: 'BASE',
                totalCascatas: resultado.totalCascatas,
                somaOrbesGiro: resultado.somaOrbesGiro,
              },
            },
          });
        }

        let sessaoBonus: SessaoBonusMicoOlimpoPublica | null = null;
        if (resultado.ativouRodadasGratis) {
          const criadaBonus = await tx.sessaoBonusMicoOlimpo.create({
            data: {
              usuarioId: comando.usuarioId,
              status: 'ATIVO',
              valorApostaBase: formatarDecimalBrl(comando.valorApostadoCentavos),
              rodadasTotais: resultado.rodadasGratisConcedidas,
              rodadasRestantes: resultado.rodadasGratisConcedidas,
              rodadasExecutadas: 0,
              multiplicadorAcumulado: 0,
              ganhoTotalAcumulado: formatarDecimalBrl(
                resultado.ganhoTotalCentavos,
              ),
              rtpTeoricoPercentual: resultado.rtpTeoricoPercentual.toFixed(4),
              margemCasaPercentual: resultado.margemCasaPercentual.toFixed(4),
              rodadaOrigemId: rodadaId,
              girosBonusJson: [] as Prisma.InputJsonValue,
            },
          });
          sessaoBonus = mapearSessaoBonusOlimpoPrisma(criadaBonus);
        }

        return {
          rodada: mapearRodadaMicoOlimpoPrisma(rodadaCriada),
          sessaoBonus,
          saldo: {
            saldoDisponivel: deCentavos(saldoFinalCentavos),
            saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: false,
        };
      });
    },

    async executarGiroBonus(comando) {
      return prisma.$transaction(async (tx) => {
        const existente = await tx.rodadaJogo.findUnique({
          where: { chaveIdempotencia: comando.chaveIdempotencia },
        });
        if (existente) {
          if (
            existente.usuarioId !== comando.usuarioId ||
            existente.tipoJogo !== 'MICO_OLIMPO'
          ) {
            throw new ErroAplicacao(
              'Chave de idempotência já utilizada por outra operação.',
              409,
              'CONFLITO_IDEMPOTENCIA',
            );
          }

          const entrada =
            (existente.entradaApostaJson as unknown as EntradaJsonOlimpo) ?? {};
          const [usuarioAtual, sessaoExistente] = await Promise.all([
            tx.usuario.findUnique({
              where: { id: comando.usuarioId },
              select: { saldoDisponivel: true, saldoBloqueado: true },
            }),
            entrada.sessaoBonusId
              ? tx.sessaoBonusMicoOlimpo.findUnique({
                  where: { id: entrada.sessaoBonusId },
                })
              : tx.sessaoBonusMicoOlimpo.findFirst({
                  where: { usuarioId: comando.usuarioId },
                  orderBy: { criadoEm: 'desc' },
                }),
          ]);

          if (!usuarioAtual) {
            throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
          }

          return {
            rodada: mapearRodadaMicoOlimpoPrisma(existente),
            sessaoBonus: sessaoExistente
              ? mapearSessaoBonusOlimpoPrisma(sessaoExistente)
              : null,
            saldo: {
              saldoDisponivel: deCentavos(paraCentavos(usuarioAtual.saldoDisponivel)),
              saldoBloqueado: deCentavos(paraCentavos(usuarioAtual.saldoBloqueado)),
              moeda: 'BRL',
            },
            idempotente: true,
          };
        }

        const { saldoDisponivelCentavos, saldoBloqueadoCentavos } =
          await carregarUsuarioTravado(tx, comando.usuarioId);

        const sessaoIdInformada = comando.sessaoBonusId ?? null;
        const sessoes = await tx.$queryRaw<LinhaSessaoBonusLock[]>`
          SELECT *
          FROM sessoes_bonus_mico_olimpo
          WHERE (
            (${sessaoIdInformada}::text IS NOT NULL AND id = ${sessaoIdInformada})
            OR (${sessaoIdInformada}::text IS NULL AND usuario_id = ${comando.usuarioId} AND status = 'ATIVO'::status_bonus_mico_olimpo)
          )
          ORDER BY criado_em DESC
          LIMIT 1
          FOR UPDATE;
        `;

        const sessao = sessoes[0];
        if (!sessao) {
          throw new ErroAplicacao(
            'Nenhuma sessão ativa de Rodadas Grátis do Mico Olimpo encontrada.',
            404,
            'BONUS_NAO_ENCONTRADO',
          );
        }
        if (sessao.usuario_id !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Você não tem permissão para acessar esta sessão bônus.',
            403,
            'ACESSO_NEGADO',
          );
        }
        if (sessao.status !== 'ATIVO' || sessao.rodadas_restantes <= 0) {
          throw new ErroAplicacao(
            'Esta sessão de Rodadas Grátis já foi encerrada.',
            409,
            'BONUS_JA_ENCERRADO',
          );
        }

        const valorApostaBaseCentavos = paraCentavos(sessao.valor_aposta_base);
        const rtpSessao = Number(sessao.rtp_teorico_percentual);
        const resultado = comando.avaliarGiro({
          valorApostaBaseCentavos,
          multiplicadorBonusAtual: sessao.multiplicador_acumulado,
          rtpTeoricoPercentual: rtpSessao,
        });

        const saldoFinalCentavos =
          saldoDisponivelCentavos + resultado.ganhoTotalCentavos;
        const rodadaId = randomUUID();
        const numeroGiroBonus = sessao.rodadas_executadas + 1;

        if (resultado.ganhoTotalCentavos > 0) {
          await tx.usuario.update({
            where: { id: comando.usuarioId },
            data: {
              saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
            },
          });
        }

        const rodadaCriada = await tx.rodadaJogo.create({
          data: {
            id: rodadaId,
            usuarioId: comando.usuarioId,
            tipoJogo: 'MICO_OLIMPO',
            valorApostado: '0.00',
            multiplicadorAplicado: resultado.multiplicadorEfetivo.toFixed(4),
            valorPremio: formatarDecimalBrl(resultado.ganhoTotalCentavos),
            lucroLiquido: formatarDecimalBrl(resultado.ganhoTotalCentavos),
            rtpTeoricoPercentual: resultado.rtpTeoricoPercentual.toFixed(4),
            margemCasaPercentual: resultado.margemCasaPercentual.toFixed(4),
            entradaApostaJson: {
              modo: 'BONUS',
              sessaoBonusId: sessao.id,
              numeroGiroBonus,
              valorApostaBase: deCentavos(valorApostaBaseCentavos),
            } as Prisma.InputJsonValue,
            resultadoSorteioJson: {
              ...resultado,
              ganhou: resultado.ganhoTotalCentavos > 0,
            } as unknown as Prisma.InputJsonValue,
            chaveIdempotencia: comando.chaveIdempotencia,
          },
        });

        if (resultado.ganhoTotalCentavos > 0) {
          await tx.lancamentoLedger.create({
            data: {
              usuarioId: comando.usuarioId,
              tipo: 'PREMIO_CREDITADO',
              valor: formatarDecimalBrl(resultado.ganhoTotalCentavos),
              saldoAnterior: formatarDecimalBrl(saldoDisponivelCentavos),
              saldoPosterior: formatarDecimalBrl(saldoFinalCentavos),
              referenciaId: rodadaId,
              chaveIdempotencia: `rodada:premio:${rodadaId}`,
              descricao: `Prêmio Bônus Mico Olimpo (#${numeroGiroBonus} — ${resultado.multiplicadorEfetivo.toFixed(2)}x)`,
              metadados: {
                rodadaId,
                sessaoBonusId: sessao.id,
                numeroGiroBonus,
                tipoJogo: 'MICO_OLIMPO',
                modo: 'BONUS',
              },
            },
          });
        }

        const retrigger = resultado.ativouRodadasGratis
          ? resultado.rodadasGratisConcedidas
          : 0;
        const novasRestantes = Math.max(
          0,
          sessao.rodadas_restantes - 1 + retrigger,
        );
        const novasTotais = sessao.rodadas_totais + retrigger;
        const novoGanhoTotalCentavos =
          paraCentavos(sessao.ganho_total_acumulado) +
          resultado.ganhoTotalCentavos;
        const statusFinal: StatusBonusPrisma =
          novasRestantes <= 0 ? 'CONCLUIDO' : 'ATIVO';
        const girosAnteriores = Array.isArray(sessao.giros_bonus_json)
          ? (sessao.giros_bonus_json as unknown as GiroBonusResumo[])
          : [];
        const novosGiros: GiroBonusResumo[] = [
          ...girosAnteriores,
          {
            numeroGiro: numeroGiroBonus,
            totalCascatas: resultado.totalCascatas,
            ganhoCascatasCentavos: resultado.ganhoCascatasCentavos,
            somaOrbesGiro: resultado.somaOrbesGiro,
            multiplicadorAcumuladoApos: resultado.multiplicadorBonusAtual,
            ganhoTotalCentavos: resultado.ganhoTotalCentavos,
            retriggerRodadas: retrigger,
            criadoEm: rodadaCriada.criadoEm.toISOString(),
          },
        ];

        const sessaoAtualizada = await tx.sessaoBonusMicoOlimpo.update({
          where: { id: sessao.id },
          data: {
            status: statusFinal,
            rodadasTotais: novasTotais,
            rodadasRestantes: novasRestantes,
            rodadasExecutadas: numeroGiroBonus,
            multiplicadorAcumulado: resultado.multiplicadorBonusAtual,
            ganhoTotalAcumulado: formatarDecimalBrl(novoGanhoTotalCentavos),
            girosBonusJson: novosGiros as unknown as Prisma.InputJsonValue,
            encerradaEm: statusFinal === 'CONCLUIDO' ? new Date() : null,
          },
        });

        return {
          rodada: mapearRodadaMicoOlimpoPrisma(rodadaCriada),
          sessaoBonus: mapearSessaoBonusOlimpoPrisma(sessaoAtualizada),
          saldo: {
            saldoDisponivel: deCentavos(saldoFinalCentavos),
            saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: false,
        };
      });
    },

    async listarHistoricoUsuario(usuarioId, paginacao, filtro) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;
      const onde: Prisma.RodadaJogoWhereInput = {
        usuarioId,
        tipoJogo: 'MICO_OLIMPO',
        ...(filtro?.modo && filtro.modo !== 'TODOS'
          ? {
              entradaApostaJson: {
                path: ['modo'],
                equals: filtro.modo,
              },
            }
          : {}),
      };

      const [registros, total] = await Promise.all([
        prisma.rodadaJogo.findMany({
          where: onde,
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: paginacao.limite,
        }),
        prisma.rodadaJogo.count({ where: onde }),
      ]);

      return {
        itens: registros.map(mapearRodadaMicoOlimpoPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
