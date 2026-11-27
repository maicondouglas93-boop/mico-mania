import {
  PartidaCrash as PartidaCrashPrisma,
  Prisma,
  PrismaClient,
  RodadaJogo as RodadaPrisma,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  calcularDuracaoParaMultiplicadorMs,
  calcularMultiplicadorNoInstante,
  calcularValorPremioCrashCentavos,
  MULTIPLICADOR_MINIMO_SAQUE_CRASH,
} from '../utilitarios/crashFoguete';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';

export type StatusPartidaCrashSistema = 'EM_VOO' | 'CASHOUT' | 'CRASH';

export interface PartidaCrashPublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaCrashSistema;
  valorApostado: number;
  autoCashout: number | null;
  pontoCrash: number | null;
  multiplicadorSaque: number | null;
  valorPremio: number;
  multiplicadorServidorAtual: number;
  sementeVerificacao: string | null;
  hashRodada: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  chaveIdempotencia: string;
  iniciadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaCrashRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'CRASH_FOGUETE';
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  entradaAposta: unknown;
  resultadoSorteio: unknown;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface VooCrashGerado {
  pontoCrash: number;
  sementeVerificacao: string;
  hashRodada: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export interface ComandoIniciarCrash {
  usuarioId: string;
  valorApostadoCentavos: number;
  autoCashout: number | null;
  chaveIdempotencia: string;
  gerarVoo: () => VooCrashGerado;
}

export interface ComandoCashoutCrash {
  usuarioId: string;
  partidaId?: string;
}

export interface ResultadoAcaoCrash {
  partida: PartidaCrashPublica | null;
  rodada: RodadaCrashRegistro | null;
  saldo: ResumoSaldo;
  servidorAgoraIso: string;
  idempotente?: boolean;
}

export interface RepositorioCrashFoguete {
  obterEstadoAtivo(usuarioId: string): Promise<ResultadoAcaoCrash>;
  iniciarPartida(comando: ComandoIniciarCrash): Promise<ResultadoAcaoCrash>;
  realizarCashout(comando: ComandoCashoutCrash): Promise<ResultadoAcaoCrash>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaCrashRegistro>>;
}

export function construirPartidaCrashPublica(
  dados: {
    id: string;
    usuarioId: string;
    status: StatusPartidaCrashSistema;
    valorApostadoCentavos: number;
    autoCashout: number | null;
    pontoCrash: number;
    multiplicadorSaque: number | null;
    valorPremioCentavos: number;
    sementeVerificacao: string;
    hashRodada: string;
    rtpTeoricoPercentual: number;
    margemCasaPercentual: number;
    chaveIdempotencia: string;
    iniciadoEm: string;
    encerradaEm: string | null;
  },
  agoraMs: number,
): PartidaCrashPublica {
  const emVoo = dados.status === 'EM_VOO';
  const decorridoMs = agoraMs - new Date(dados.iniciadoEm).getTime();
  const multiplicadorServidorAtual = emVoo
    ? calcularMultiplicadorNoInstante(decorridoMs)
    : (dados.multiplicadorSaque ?? dados.pontoCrash);

  return {
    id: dados.id,
    usuarioId: dados.usuarioId,
    status: dados.status,
    valorApostado: deCentavos(dados.valorApostadoCentavos),
    autoCashout: dados.autoCashout,
    pontoCrash: emVoo ? null : dados.pontoCrash,
    multiplicadorSaque: dados.multiplicadorSaque,
    valorPremio: deCentavos(dados.valorPremioCentavos),
    multiplicadorServidorAtual,
    sementeVerificacao: emVoo ? null : dados.sementeVerificacao,
    hashRodada: dados.hashRodada,
    rtpTeoricoPercentual: dados.rtpTeoricoPercentual,
    margemCasaPercentual: dados.margemCasaPercentual,
    chaveIdempotencia: dados.chaveIdempotencia,
    iniciadoEm: dados.iniciadoEm,
    encerradaEm: dados.encerradaEm,
  };
}

function mapearPartidaCrashPrisma(
  registro: PartidaCrashPrisma,
  agoraMs: number,
): PartidaCrashPublica {
  return construirPartidaCrashPublica(
    {
      id: registro.id,
      usuarioId: registro.usuarioId,
      status: registro.status,
      valorApostadoCentavos: paraCentavos(registro.valorApostado),
      autoCashout: registro.autoCashout
        ? Number(registro.autoCashout.toString())
        : null,
      pontoCrash: Number(registro.pontoCrash.toString()),
      multiplicadorSaque: registro.multiplicadorSaque
        ? Number(registro.multiplicadorSaque.toString())
        : null,
      valorPremioCentavos: paraCentavos(registro.valorPremio),
      sementeVerificacao: registro.sementeVerificacao,
      hashRodada: registro.hashRodada,
      rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
      margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
      chaveIdempotencia: registro.chaveIdempotencia,
      iniciadoEm: registro.iniciadoEm.toISOString(),
      encerradaEm: registro.encerradaEm
        ? registro.encerradaEm.toISOString()
        : null,
    },
    agoraMs,
  );
}

function mapearRodadaCrashPrisma(registro: RodadaPrisma): RodadaCrashRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'CRASH_FOGUETE',
    valorApostado: deCentavos(paraCentavos(registro.valorApostado)),
    multiplicadorAplicado: Number(registro.multiplicadorAplicado.toString()),
    valorPremio: deCentavos(paraCentavos(registro.valorPremio)),
    lucroLiquido: deCentavos(paraCentavos(registro.lucroLiquido)),
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    entradaAposta: registro.entradaApostaJson,
    resultadoSorteio: registro.resultadoSorteioJson,
    chaveIdempotencia: registro.chaveIdempotencia,
    criadoEm: registro.criadoEm.toISOString(),
  };
}

async function encerrarVooPrisma(
  tx: Prisma.TransactionClient,
  params: {
    partida: PartidaCrashPrisma;
    usuarioId: string;
    saldoAtualCentavos: number;
    saldoBloqueadoCentavos: number;
    statusFinal: 'CASHOUT' | 'CRASH';
    multiplicadorSaque: number | null;
    agoraMs: number;
  },
): Promise<{
  partida: PartidaCrashPublica;
  rodada: RodadaCrashRegistro;
  saldo: ResumoSaldo;
  encerrada: boolean;
}> {
  const {
    partida,
    usuarioId,
    saldoAtualCentavos,
    saldoBloqueadoCentavos,
    statusFinal,
    multiplicadorSaque,
    agoraMs,
  } = params;

  const valorApostadoCentavos = paraCentavos(partida.valorApostado);
  const pontoCrash = Number(partida.pontoCrash.toString());
  const autoCashout = partida.autoCashout
    ? Number(partida.autoCashout.toString())
    : null;
  const rtp = Number(partida.rtpTeoricoPercentual.toString());
  const margem = Number(partida.margemCasaPercentual.toString());

  const multAplicado =
    statusFinal === 'CASHOUT' && multiplicadorSaque !== null
      ? multiplicadorSaque
      : 0;
  const valorPremioCentavos =
    statusFinal === 'CASHOUT' && multiplicadorSaque !== null
      ? calcularValorPremioCrashCentavos(valorApostadoCentavos, multiplicadorSaque)
      : 0;
  const lucroLiquidoCentavos = valorPremioCentavos - valorApostadoCentavos;
  const saldoFinalCentavos = saldoAtualCentavos + valorPremioCentavos;
  const momentoEncerramento = new Date(agoraMs);

  if (valorPremioCentavos > 0) {
    await tx.usuario.update({
      where: { id: usuarioId },
      data: {
        saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
      },
    });
  }

  const rodada = await tx.rodadaJogo.create({
    data: {
      usuarioId,
      tipoJogo: 'CRASH_FOGUETE',
      valorApostado: formatarDecimalBrl(valorApostadoCentavos),
      multiplicadorAplicado: multAplicado.toFixed(4),
      valorPremio: formatarDecimalBrl(valorPremioCentavos),
      lucroLiquido: formatarDecimalBrl(lucroLiquidoCentavos),
      rtpTeoricoPercentual: rtp.toFixed(4),
      margemCasaPercentual: margem.toFixed(4),
      entradaApostaJson: {
        valorApostado: deCentavos(valorApostadoCentavos),
        autoCashout,
      } as Prisma.InputJsonValue,
      resultadoSorteioJson: {
        ganhou: statusFinal === 'CASHOUT',
        status: statusFinal,
        pontoCrash,
        multiplicadorSaque,
        autoCashout,
        hashRodada: partida.hashRodada,
        sementeVerificacao: partida.sementeVerificacao,
      } as unknown as Prisma.InputJsonValue,
      chaveIdempotencia: `crash:rodada:${partida.id}`,
    },
  });

  const partidaAtualizada = await tx.partidaCrash.update({
    where: { id: partida.id },
    data: {
      status: statusFinal,
      multiplicadorSaque:
        multiplicadorSaque !== null ? multiplicadorSaque.toFixed(4) : null,
      valorPremio: formatarDecimalBrl(valorPremioCentavos),
      rodadaJogoId: rodada.id,
      encerradaEm: momentoEncerramento,
    },
  });

  if (valorPremioCentavos > 0) {
    await tx.lancamentoLedger.create({
      data: {
        usuarioId,
        tipo: 'PREMIO_CREDITADO',
        valor: formatarDecimalBrl(valorPremioCentavos),
        saldoAnterior: formatarDecimalBrl(saldoAtualCentavos),
        saldoPosterior: formatarDecimalBrl(saldoFinalCentavos),
        referenciaId: rodada.id,
        chaveIdempotencia: `rodada:premio:${rodada.id}`,
        descricao: `Prêmio Crash Foguete (${multAplicado.toFixed(2)}x)`,
        metadados: {
          rodadaId: rodada.id,
          partidaId: partida.id,
          pontoCrash,
          multiplicadorSaque: multAplicado,
        },
      },
    });
  }

  return {
    partida: mapearPartidaCrashPrisma(partidaAtualizada, agoraMs),
    rodada: mapearRodadaCrashPrisma(rodada),
    saldo: {
      saldoDisponivel: deCentavos(saldoFinalCentavos),
      saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
      moeda: 'BRL',
    },
    encerrada: true,
  };
}

async function tentarLiquidarAutomaticamentePrisma(
  tx: Prisma.TransactionClient,
  params: {
    partida: PartidaCrashPrisma;
    usuarioId: string;
    saldoAtualCentavos: number;
    saldoBloqueadoCentavos: number;
    agoraMs: number;
  },
): Promise<
  | {
      partida: PartidaCrashPublica;
      rodada: RodadaCrashRegistro;
      saldo: ResumoSaldo;
      encerrada: true;
    }
  | {
      partida: PartidaCrashPublica;
      rodada: null;
      saldo: ResumoSaldo;
      encerrada: false;
      multAtual: number;
    }
> {
  const {
    partida,
    usuarioId,
    saldoAtualCentavos,
    saldoBloqueadoCentavos,
    agoraMs,
  } = params;
  const decorridoMs = agoraMs - partida.iniciadoEm.getTime();
  const multAtual = calcularMultiplicadorNoInstante(decorridoMs);
  const pontoCrash = Number(partida.pontoCrash.toString());
  const autoCashout = partida.autoCashout
    ? Number(partida.autoCashout.toString())
    : null;

  if (
    autoCashout !== null &&
    pontoCrash >= autoCashout &&
    multAtual >= autoCashout
  ) {
    const momentoSaqueMs =
      partida.iniciadoEm.getTime() +
      calcularDuracaoParaMultiplicadorMs(autoCashout);
    const enc = await encerrarVooPrisma(tx, {
      partida,
      usuarioId,
      saldoAtualCentavos,
      saldoBloqueadoCentavos,
      statusFinal: 'CASHOUT',
      multiplicadorSaque: autoCashout,
      agoraMs: Math.min(agoraMs, momentoSaqueMs),
    });
    return { ...enc, encerrada: true };
  }

  if (multAtual >= pontoCrash) {
    const enc = await encerrarVooPrisma(tx, {
      partida,
      usuarioId,
      saldoAtualCentavos,
      saldoBloqueadoCentavos,
      statusFinal: 'CRASH',
      multiplicadorSaque: null,
      agoraMs,
    });
    return { ...enc, encerrada: true };
  }

  return {
    partida: mapearPartidaCrashPrisma(partida, agoraMs),
    rodada: null,
    saldo: {
      saldoDisponivel: deCentavos(saldoAtualCentavos),
      saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
      moeda: 'BRL' as const,
    },
    encerrada: false,
    multAtual,
  };
}

/**
 * Implementação transacional do repositório do Crash Foguete em Prisma v6.
 */
export function criarRepositorioCrashFoguetePrisma(
  prisma: PrismaClient,
  obterAgoraMs: () => number = () => Date.now(),
): RepositorioCrashFoguete {
  return {
    async obterEstadoAtivo(usuarioId) {
      const agoraMs = obterAgoraMs();
      const servidorAgoraIso = new Date(agoraMs).toISOString();

      return prisma.$transaction(async (tx) => {
        const partida = await tx.partidaCrash.findFirst({
          where: { usuarioId, status: 'EM_VOO' },
          orderBy: { iniciadoEm: 'desc' },
        });

        if (!partida) {
          const usuario = await tx.usuario.findUnique({
            where: { id: usuarioId },
            select: { saldoDisponivel: true, saldoBloqueado: true },
          });
          if (!usuario) {
            throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
          }
          return {
            partida: null,
            rodada: null,
            saldo: {
              saldoDisponivel: deCentavos(paraCentavos(usuario.saldoDisponivel)),
              saldoBloqueado: deCentavos(paraCentavos(usuario.saldoBloqueado)),
              moeda: 'BRL',
            },
            servidorAgoraIso,
          };
        }

        await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${usuarioId} FOR UPDATE`;

        const usuario = await tx.usuario.findUnique({
          where: { id: usuarioId },
          select: { saldoDisponivel: true, saldoBloqueado: true },
        });
        const partidaAtual = await tx.partidaCrash.findUnique({
          where: { id: partida.id },
        });

        if (!usuario || !partidaAtual) {
          throw new ErroAplicacao('Usuário ou partida não encontrados.', 404, 'PARTIDA_NAO_ENCONTRADA');
        }

        const saldoAtualCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);

        if (partidaAtual.status !== 'EM_VOO') {
          const rodadaExistente = partidaAtual.rodadaJogoId
            ? await tx.rodadaJogo.findUnique({
                where: { id: partidaAtual.rodadaJogoId },
              })
            : null;
          return {
            partida: mapearPartidaCrashPrisma(partidaAtual, agoraMs),
            rodada: rodadaExistente ? mapearRodadaCrashPrisma(rodadaExistente) : null,
            saldo: {
              saldoDisponivel: deCentavos(saldoAtualCentavos),
              saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
              moeda: 'BRL',
            },
            servidorAgoraIso,
          };
        }

        const resultado = await tentarLiquidarAutomaticamentePrisma(tx, {
          partida: partidaAtual,
          usuarioId,
          saldoAtualCentavos,
          saldoBloqueadoCentavos,
          agoraMs,
        });

        return {
          partida: resultado.partida,
          rodada: resultado.rodada,
          saldo: resultado.saldo,
          servidorAgoraIso,
        };
      });
    },

    async iniciarPartida(comando) {
      const agoraMs = obterAgoraMs();
      const servidorAgoraIso = new Date(agoraMs).toISOString();

      return prisma.$transaction(async (tx) => {
        const existente = await tx.partidaCrash.findUnique({
          where: { chaveIdempotencia: comando.chaveIdempotencia },
        });

        if (existente) {
          if (existente.usuarioId !== comando.usuarioId) {
            throw new ErroAplicacao(
              'Chave de idempotência já utilizada por outro usuário.',
              409,
              'IDEMPOTENCIA_CONFLITO',
            );
          }

          const usuarioAtual = await tx.usuario.findUnique({
            where: { id: comando.usuarioId },
            select: { saldoDisponivel: true, saldoBloqueado: true },
          });
          if (!usuarioAtual) {
            throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
          }

          const rodadaExistente = existente.rodadaJogoId
            ? await tx.rodadaJogo.findUnique({
                where: { id: existente.rodadaJogoId },
              })
            : null;

          return {
            partida: mapearPartidaCrashPrisma(existente, agoraMs),
            rodada: rodadaExistente ? mapearRodadaCrashPrisma(rodadaExistente) : null,
            saldo: {
              saldoDisponivel: deCentavos(paraCentavos(usuarioAtual.saldoDisponivel)),
              saldoBloqueado: deCentavos(paraCentavos(usuarioAtual.saldoBloqueado)),
              moeda: 'BRL',
            },
            servidorAgoraIso,
            idempotente: true,
          };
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

        let saldoInicialCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);

        const vooEmAndamento = await tx.partidaCrash.findFirst({
          where: { usuarioId: comando.usuarioId, status: 'EM_VOO' },
          orderBy: { iniciadoEm: 'desc' },
        });

        if (vooEmAndamento) {
          const liquidacao = await tentarLiquidarAutomaticamentePrisma(tx, {
            partida: vooEmAndamento,
            usuarioId: comando.usuarioId,
            saldoAtualCentavos: saldoInicialCentavos,
            saldoBloqueadoCentavos,
            agoraMs,
          });
          if (!liquidacao.encerrada) {
            throw new ErroAplicacao(
              'Você já possui um voo em andamento. Aguarde ou retire antes de lançar novamente.',
              409,
              'PARTIDA_EM_ANDAMENTO',
            );
          }
          saldoInicialCentavos = paraCentavos(liquidacao.saldo.saldoDisponivel);
        }

        if (saldoInicialCentavos < comando.valorApostadoCentavos) {
          throw new ErroAplicacao(
            'Saldo disponível insuficiente para lançar o foguete.',
            422,
            'SALDO_INSUFICIENTE',
          );
        }

        const voo = comando.gerarVoo();
        const saldoAposDebito =
          saldoInicialCentavos - comando.valorApostadoCentavos;

        await tx.usuario.update({
          where: { id: comando.usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoAposDebito),
          },
        });

        const crashInstantaneo = voo.pontoCrash <= 1;
        const agora = new Date(agoraMs);

        const partida = await tx.partidaCrash.create({
          data: {
            usuarioId: comando.usuarioId,
            status: crashInstantaneo ? 'CRASH' : 'EM_VOO',
            valorApostado: formatarDecimalBrl(comando.valorApostadoCentavos),
            autoCashout:
              comando.autoCashout !== null
                ? comando.autoCashout.toFixed(4)
                : null,
            pontoCrash: voo.pontoCrash.toFixed(4),
            multiplicadorSaque: null,
            valorPremio: '0.00',
            sementeVerificacao: voo.sementeVerificacao,
            hashRodada: voo.hashRodada,
            rtpTeoricoPercentual: voo.rtpTeoricoPercentual.toFixed(4),
            margemCasaPercentual: voo.margemCasaPercentual.toFixed(4),
            chaveIdempotencia: comando.chaveIdempotencia,
            iniciadoEm: agora,
            encerradaEm: crashInstantaneo ? agora : null,
          },
        });

        await tx.lancamentoLedger.create({
          data: {
            usuarioId: comando.usuarioId,
            tipo: 'APOSTA_DEBITADA',
            valor: formatarDecimalBrl(-comando.valorApostadoCentavos),
            saldoAnterior: formatarDecimalBrl(saldoInicialCentavos),
            saldoPosterior: formatarDecimalBrl(saldoAposDebito),
            referenciaId: partida.id,
            chaveIdempotencia: `crash:aposta:${partida.id}`,
            descricao: 'Débito de aposta no Crash Foguete',
            metadados: {
              partidaId: partida.id,
              tipoJogo: 'CRASH_FOGUETE',
              autoCashout: comando.autoCashout,
              hashRodada: voo.hashRodada,
            },
          },
        });

        if (crashInstantaneo) {
          const rodada = await tx.rodadaJogo.create({
            data: {
              usuarioId: comando.usuarioId,
              tipoJogo: 'CRASH_FOGUETE',
              valorApostado: formatarDecimalBrl(comando.valorApostadoCentavos),
              multiplicadorAplicado: '0.0000',
              valorPremio: '0.00',
              lucroLiquido: formatarDecimalBrl(-comando.valorApostadoCentavos),
              rtpTeoricoPercentual: voo.rtpTeoricoPercentual.toFixed(4),
              margemCasaPercentual: voo.margemCasaPercentual.toFixed(4),
              entradaApostaJson: {
                valorApostado: deCentavos(comando.valorApostadoCentavos),
                autoCashout: comando.autoCashout,
              } as Prisma.InputJsonValue,
              resultadoSorteioJson: {
                ganhou: false,
                status: 'CRASH',
                pontoCrash: voo.pontoCrash,
                multiplicadorSaque: null,
                autoCashout: comando.autoCashout,
                hashRodada: voo.hashRodada,
                sementeVerificacao: voo.sementeVerificacao,
              } as unknown as Prisma.InputJsonValue,
              chaveIdempotencia: `crash:rodada:${partida.id}`,
            },
          });

          const partidaFinal = await tx.partidaCrash.update({
            where: { id: partida.id },
            data: { rodadaJogoId: rodada.id },
          });

          return {
            partida: mapearPartidaCrashPrisma(partidaFinal, agoraMs),
            rodada: mapearRodadaCrashPrisma(rodada),
            saldo: {
              saldoDisponivel: deCentavos(saldoAposDebito),
              saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
              moeda: 'BRL',
            },
            servidorAgoraIso,
            idempotente: false,
          };
        }

        return {
          partida: mapearPartidaCrashPrisma(partida, agoraMs),
          rodada: null,
          saldo: {
            saldoDisponivel: deCentavos(saldoAposDebito),
            saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          servidorAgoraIso,
          idempotente: false,
        };
      });
    },

    async realizarCashout(comando) {
      const agoraMs = obterAgoraMs();
      const servidorAgoraIso = new Date(agoraMs).toISOString();

      return prisma.$transaction(async (tx) => {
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

        const partida = comando.partidaId
          ? await tx.partidaCrash.findUnique({ where: { id: comando.partidaId } })
          : await tx.partidaCrash.findFirst({
              where: { usuarioId: comando.usuarioId, status: 'EM_VOO' },
              orderBy: { iniciadoEm: 'desc' },
            });

        if (!partida) {
          throw new ErroAplicacao(
            'Nenhuma partida do Crash Foguete em voo encontrada.',
            404,
            'PARTIDA_NAO_ENCONTRADA',
          );
        }
        if (partida.usuarioId !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Você não tem permissão para acessar esta partida.',
            403,
            'ACESSO_NEGADO',
          );
        }
        if (partida.status !== 'EM_VOO') {
          throw new ErroAplicacao(
            'Esta partida do Crash Foguete já foi encerrada.',
            409,
            'PARTIDA_JA_ENCERRADA',
          );
        }

        const saldoAtualCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);

        const liquidacao = await tentarLiquidarAutomaticamentePrisma(tx, {
          partida,
          usuarioId: comando.usuarioId,
          saldoAtualCentavos,
          saldoBloqueadoCentavos,
          agoraMs,
        });

        if (liquidacao.encerrada) {
          return {
            partida: liquidacao.partida,
            rodada: liquidacao.rodada,
            saldo: liquidacao.saldo,
            servidorAgoraIso,
          };
        }

        const multAtual = liquidacao.multAtual!;
        if (multAtual < MULTIPLICADOR_MINIMO_SAQUE_CRASH) {
          throw new ErroAplicacao(
            `Aguarde o foguete atingir ${MULTIPLICADOR_MINIMO_SAQUE_CRASH.toFixed(2)}x para realizar o saque.`,
            422,
            'MULTIPLICADOR_MINIMO_NAO_ATINGIDO',
          );
        }

        const saque = await encerrarVooPrisma(tx, {
          partida,
          usuarioId: comando.usuarioId,
          saldoAtualCentavos,
          saldoBloqueadoCentavos,
          statusFinal: 'CASHOUT',
          multiplicadorSaque: multAtual,
          agoraMs,
        });

        return {
          partida: saque.partida,
          rodada: saque.rodada,
          saldo: saque.saldo,
          servidorAgoraIso,
        };
      });
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;
      const onde = {
        usuarioId,
        tipoJogo: 'CRASH_FOGUETE' as const,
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
        itens: registros.map(mapearRodadaCrashPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
