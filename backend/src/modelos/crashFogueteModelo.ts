import { randomUUID } from 'node:crypto';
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
  TAXA_CRESCIMENTO_CRASH_POR_SEG,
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

  const [partidaAtualizada] = await Promise.all([
    tx.partidaCrash.update({
      where: { id: partida.id },
      data: {
        status: statusFinal,
        multiplicadorSaque:
          multiplicadorSaque !== null ? multiplicadorSaque.toFixed(4) : null,
        valorPremio: formatarDecimalBrl(valorPremioCentavos),
        rodadaJogoId: rodada.id,
        encerradaEm: momentoEncerramento,
      },
    }),
    valorPremioCentavos > 0
      ? tx.usuario.update({
          where: { id: usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
          },
        })
      : Promise.resolve(null),
    valorPremioCentavos > 0
      ? tx.lancamentoLedger.create({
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
        })
      : Promise.resolve(null),
  ]);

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

interface LinhaEstadoAtivoCrash {
  usuario_id: string;
  saldo_disponivel: string;
  saldo_bloqueado: string;
  partida_id: string | null;
  partida_status: StatusPartidaCrashSistema | null;
  valor_apostado: string | null;
  auto_cashout: string | null;
  ponto_crash: string | null;
  multiplicador_saque: string | null;
  valor_premio: string | null;
  semente_verificacao: string | null;
  hash_rodada: string | null;
  rtp_teorico_percentual: string | null;
  margem_casa_percentual: string | null;
  chave_idempotencia: string | null;
  iniciado_em: Date | null;
  encerrada_em: Date | null;
}

interface LinhaIniciarCrashCte {
  existente_id: string | null;
  existente_usuario_id: string | null;
  usuario_encontrado_id: string | null;
  usuario_ativo: boolean | null;
  possui_voo_ativo: boolean | null;
  saldo_bloqueado: string | null;
  saldo_final: string | null;
  criada_id: string | null;
}

interface LinhaCashoutCrashCte {
  usuario_encontrado_id: string | null;
  usuario_ativo: boolean | null;
  saldo_bloqueado: string | null;
  partida_id: string | null;
  partida_usuario_id: string | null;
  partida_status: string | null;
  acao_calculada: string | null;
  status_final: string | null;
  valor_apostado_text: string | null;
  auto_cashout_num: number | null;
  ponto_crash_num: number | null;
  mult_final_num: number | null;
  premio_centavos: bigint | number | null;
  saldo_final_text: string | null;
  rtp_num: number | null;
  margem_num: number | null;
  hash_rodada: string | null;
  semente_verificacao: string | null;
  chave_idempotencia_partida: string | null;
  iniciado_em: Date | null;
  encerramento_ms: number | null;
  rodada_id: string | null;
  rodada_criada_em: Date | null;
}

/**
 * Implementação transacional do repositório do Crash Foguete em Prisma v6.
 */
export function criarRepositorioCrashFoguetePrisma(
  prisma: PrismaClient,
  obterAgoraMs: () => number = () => Date.now(),
): RepositorioCrashFoguete {
  async function iniciarPartidaTransacaoFallback(
    comando: ComandoIniciarCrash,
    voo: VooCrashGerado,
    agoraMs: number,
  ): Promise<ResultadoAcaoCrash> {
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
  }

  return {
    async obterEstadoAtivo(usuarioId) {
      const agoraMs = obterAgoraMs();
      const servidorAgoraIso = new Date(agoraMs).toISOString();

      const linhas = await prisma.$queryRaw<LinhaEstadoAtivoCrash[]>`
        SELECT
          u.id AS usuario_id,
          u.saldo_disponivel::text AS saldo_disponivel,
          u.saldo_bloqueado::text AS saldo_bloqueado,
          p.id AS partida_id,
          p.status::text AS partida_status,
          p.valor_apostado::text AS valor_apostado,
          p.auto_cashout::text AS auto_cashout,
          p.ponto_crash::text AS ponto_crash,
          p.multiplicador_saque::text AS multiplicador_saque,
          p.valor_premio::text AS valor_premio,
          p.semente_verificacao AS semente_verificacao,
          p.hash_rodada AS hash_rodada,
          p.rtp_teorico_percentual::text AS rtp_teorico_percentual,
          p.margem_casa_percentual::text AS margem_casa_percentual,
          p.chave_idempotencia AS chave_idempotencia,
          p.iniciado_em AS iniciado_em,
          p.encerrada_em AS encerrada_em
        FROM usuarios u
        LEFT JOIN LATERAL (
          SELECT *
          FROM partidas_crash
          WHERE usuario_id = u.id
            AND status = 'EM_VOO'::status_partida_crash
          ORDER BY iniciado_em DESC
          LIMIT 1
        ) p ON true
        WHERE u.id = ${usuarioId}
        LIMIT 1;
      `;

      const linha = linhas[0];
      if (!linha) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }

      const saldoBase: ResumoSaldo = {
        saldoDisponivel: deCentavos(paraCentavos(linha.saldo_disponivel)),
        saldoBloqueado: deCentavos(paraCentavos(linha.saldo_bloqueado)),
        moeda: 'BRL',
      };

      if (!linha.partida_id || !linha.iniciado_em) {
        return {
          partida: null,
          rodada: null,
          saldo: saldoBase,
          servidorAgoraIso,
        };
      }

      const iniciadoEmDate =
        linha.iniciado_em instanceof Date
          ? linha.iniciado_em
          : new Date(linha.iniciado_em);
      const decorridoMs = agoraMs - iniciadoEmDate.getTime();
      const multAtual = calcularMultiplicadorNoInstante(decorridoMs);
      const pontoCrash = Number(linha.ponto_crash ?? 1);
      const autoCashout =
        linha.auto_cashout !== null ? Number(linha.auto_cashout) : null;

      // Caminho lock-free em voo: sem transação nem FOR UPDATE enquanto não atingiu crash nem auto-cashout.
      if (
        multAtual < pontoCrash &&
        (autoCashout === null || multAtual < autoCashout)
      ) {
        return {
          partida: construirPartidaCrashPublica(
            {
              id: linha.partida_id,
              usuarioId,
              status: 'EM_VOO',
              valorApostadoCentavos: paraCentavos(linha.valor_apostado ?? '0'),
              autoCashout,
              pontoCrash,
              multiplicadorSaque: null,
              valorPremioCentavos: paraCentavos(linha.valor_premio ?? '0'),
              sementeVerificacao: linha.semente_verificacao ?? '',
              hashRodada: linha.hash_rodada ?? '',
              rtpTeoricoPercentual: Number(linha.rtp_teorico_percentual ?? 90),
              margemCasaPercentual: Number(linha.margem_casa_percentual ?? 10),
              chaveIdempotencia: linha.chave_idempotencia ?? '',
              iniciadoEm: iniciadoEmDate.toISOString(),
              encerradaEm: null,
            },
            agoraMs,
          ),
          rodada: null,
          saldo: saldoBase,
          servidorAgoraIso,
        };
      }

      // Somente quando o voo já atingiu o ponto de crash ou auto-cashout abrimos a transação de liquidação.
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${usuarioId} FOR UPDATE`;

        const [usuario, partidaAtual] = await Promise.all([
          tx.usuario.findUnique({
            where: { id: usuarioId },
            select: { saldoDisponivel: true, saldoBloqueado: true },
          }),
          tx.partidaCrash.findUnique({
            where: { id: linha.partida_id! },
          }),
        ]);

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
      const agoraDate = new Date(agoraMs);
      const servidorAgoraIso = agoraDate.toISOString();
      const voo = comando.gerarVoo();
      const crashInstantaneo = voo.pontoCrash <= 1;

      const partidaId = randomUUID();
      const ledgerApostaId = randomUUID();
      const rodadaId = randomUUID();

      const apostaBrl = formatarDecimalBrl(comando.valorApostadoCentavos);
      const debitoBrl = formatarDecimalBrl(-comando.valorApostadoCentavos);
      const autoCashoutStr =
        comando.autoCashout !== null ? comando.autoCashout.toFixed(4) : null;
      const pontoCrashStr = voo.pontoCrash.toFixed(4);
      const rtpStr = voo.rtpTeoricoPercentual.toFixed(4);
      const margemStr = voo.margemCasaPercentual.toFixed(4);
      const statusPartida = crashInstantaneo ? 'CRASH' : 'EM_VOO';

      const metaApostaStr = JSON.stringify({
        partidaId,
        tipoJogo: 'CRASH_FOGUETE',
        autoCashout: comando.autoCashout,
        hashRodada: voo.hashRodada,
      });
      const entradaJsonStr = JSON.stringify({
        valorApostado: deCentavos(comando.valorApostadoCentavos),
        autoCashout: comando.autoCashout,
      });
      const resultadoCrashInstStr = JSON.stringify({
        ganhou: false,
        status: 'CRASH',
        pontoCrash: voo.pontoCrash,
        multiplicadorSaque: null,
        autoCashout: comando.autoCashout,
        hashRodada: voo.hashRodada,
        sementeVerificacao: voo.sementeVerificacao,
      });

      const linhas = await prisma.$queryRaw<LinhaIniciarCrashCte[]>`
        WITH
          existente AS (
            SELECT id, usuario_id
            FROM partidas_crash
            WHERE chave_idempotencia = ${comando.chaveIdempotencia}
            LIMIT 1
          ),
          voo_ativo AS (
            SELECT EXISTS(
              SELECT 1
              FROM partidas_crash
              WHERE usuario_id = ${comando.usuarioId}
                AND status = 'EM_VOO'::status_partida_crash
            ) AS ativo
          ),
          u_lock AS (
            SELECT id, ativo, saldo_disponivel, saldo_bloqueado
            FROM usuarios
            WHERE id = ${comando.usuarioId}
              AND NOT EXISTS (SELECT 1 FROM existente)
              AND NOT (SELECT ativo FROM voo_ativo)
            FOR UPDATE
          ),
          elig AS (
            SELECT
              id,
              saldo_disponivel AS saldo_inicial,
              saldo_bloqueado,
              (saldo_disponivel - ${apostaBrl}::numeric(18,2)) AS saldo_final
            FROM u_lock
            WHERE ativo = true
              AND ROUND(saldo_disponivel * 100)::bigint >= ${BigInt(comando.valorApostadoCentavos)}
          ),
          upd_u AS (
            UPDATE usuarios u
            SET saldo_disponivel = elig.saldo_final,
                atualizado_em = NOW()
            FROM elig
            WHERE u.id = elig.id
            RETURNING u.id
          ),
          ins_r AS (
            INSERT INTO rodadas_jogos (
              id, usuario_id, tipo_jogo, valor_apostado, multiplicador_aplicado,
              valor_premio, lucro_liquido, rtp_teorico_percentual, margem_casa_percentual,
              entrada_aposta_json, resultado_sorteio_json, chave_idempotencia, criado_em
            )
            SELECT
              ${rodadaId},
              elig.id,
              'CRASH_FOGUETE'::tipos_jogo,
              ${apostaBrl}::numeric(18,2),
              0.0000::numeric(10,4),
              0.00::numeric(18,2),
              ${debitoBrl}::numeric(18,2),
              ${rtpStr}::numeric(7,4),
              ${margemStr}::numeric(7,4),
              ${entradaJsonStr}::jsonb,
              ${resultadoCrashInstStr}::jsonb,
              'crash:rodada:' || ${partidaId},
              ${agoraDate}
            FROM elig
            WHERE ${crashInstantaneo}
            RETURNING id
          ),
          ins_p AS (
            INSERT INTO partidas_crash (
              id, usuario_id, status, valor_apostado, auto_cashout, ponto_crash,
              multiplicador_saque, valor_premio, semente_verificacao, hash_rodada,
              rtp_teorico_percentual, margem_casa_percentual, chave_idempotencia,
              rodada_jogo_id, iniciado_em, encerrada_em
            )
            SELECT
              ${partidaId},
              elig.id,
              ${statusPartida}::status_partida_crash,
              ${apostaBrl}::numeric(18,2),
              ${autoCashoutStr}::numeric(10,4),
              ${pontoCrashStr}::numeric(10,4),
              NULL::numeric(10,4),
              0.00::numeric(18,2),
              ${voo.sementeVerificacao},
              ${voo.hashRodada},
              ${rtpStr}::numeric(7,4),
              ${margemStr}::numeric(7,4),
              ${comando.chaveIdempotencia},
              CASE WHEN ${crashInstantaneo} THEN ${rodadaId} ELSE NULL END,
              ${agoraDate},
              CASE WHEN ${crashInstantaneo} THEN ${agoraDate} ELSE NULL END
            FROM elig
            RETURNING id
          ),
          ins_l AS (
            INSERT INTO lancamentos_ledger (
              id, usuario_id, tipo, valor, saldo_anterior, saldo_posterior,
              referencia_id, chave_idempotencia, descricao, metadados, criado_em
            )
            SELECT
              ${ledgerApostaId},
              elig.id,
              'APOSTA_DEBITADA'::tipos_lancamento_ledger,
              ${debitoBrl}::numeric(18,2),
              elig.saldo_inicial,
              elig.saldo_final,
              ${partidaId},
              'crash:aposta:' || ${partidaId},
              'Débito de aposta no Crash Foguete',
              ${metaApostaStr}::jsonb,
              ${agoraDate}
            FROM elig
            RETURNING id
          )
        SELECT
          (SELECT id FROM existente LIMIT 1) AS existente_id,
          (SELECT usuario_id FROM existente LIMIT 1) AS existente_usuario_id,
          u.id AS usuario_encontrado_id,
          u.ativo AS usuario_ativo,
          (SELECT ativo FROM voo_ativo) AS possui_voo_ativo,
          u.saldo_bloqueado::text AS saldo_bloqueado,
          e.saldo_final::text AS saldo_final,
          p.id AS criada_id,
          uu.id AS _upd_ok,
          il.id AS _il_ok
        FROM (SELECT 1) AS _base
        LEFT JOIN u_lock u ON true
        LEFT JOIN elig e ON true
        LEFT JOIN upd_u uu ON true
        LEFT JOIN ins_p p ON true
        LEFT JOIN ins_l il ON true;
      `;

      const linha = linhas[0];
      if (!linha) {
        throw new ErroAplicacao('Erro ao iniciar voo do Crash Foguete.', 500, 'ERRO_INTERNO');
      }

      if (linha.existente_id || linha.possui_voo_ativo) {
        return iniciarPartidaTransacaoFallback(comando, voo, agoraMs);
      }

      if (!linha.usuario_encontrado_id) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!linha.usuario_ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (!linha.criada_id || linha.saldo_final === null) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para lançar o foguete.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const saldoFinal: ResumoSaldo = {
        saldoDisponivel: deCentavos(paraCentavos(linha.saldo_final)),
        saldoBloqueado: deCentavos(paraCentavos(linha.saldo_bloqueado ?? '0')),
        moeda: 'BRL',
      };

      const partidaPublica = construirPartidaCrashPublica(
        {
          id: partidaId,
          usuarioId: comando.usuarioId,
          status: statusPartida,
          valorApostadoCentavos: comando.valorApostadoCentavos,
          autoCashout: comando.autoCashout,
          pontoCrash: voo.pontoCrash,
          multiplicadorSaque: null,
          valorPremioCentavos: 0,
          sementeVerificacao: voo.sementeVerificacao,
          hashRodada: voo.hashRodada,
          rtpTeoricoPercentual: voo.rtpTeoricoPercentual,
          margemCasaPercentual: voo.margemCasaPercentual,
          chaveIdempotencia: comando.chaveIdempotencia,
          iniciadoEm: servidorAgoraIso,
          encerradaEm: crashInstantaneo ? servidorAgoraIso : null,
        },
        agoraMs,
      );

      const rodadaInstantanea: RodadaCrashRegistro | null = crashInstantaneo
        ? {
            id: rodadaId,
            usuarioId: comando.usuarioId,
            tipoJogo: 'CRASH_FOGUETE',
            valorApostado: deCentavos(comando.valorApostadoCentavos),
            multiplicadorAplicado: 0,
            valorPremio: 0,
            lucroLiquido: deCentavos(-comando.valorApostadoCentavos),
            rtpTeoricoPercentual: voo.rtpTeoricoPercentual,
            margemCasaPercentual: voo.margemCasaPercentual,
            entradaAposta: {
              valorApostado: deCentavos(comando.valorApostadoCentavos),
              autoCashout: comando.autoCashout,
            },
            resultadoSorteio: {
              ganhou: false,
              status: 'CRASH',
              pontoCrash: voo.pontoCrash,
              multiplicadorSaque: null,
              autoCashout: comando.autoCashout,
              hashRodada: voo.hashRodada,
              sementeVerificacao: voo.sementeVerificacao,
            },
            chaveIdempotencia: `crash:rodada:${partidaId}`,
            criadoEm: servidorAgoraIso,
          }
        : null;

      return {
        partida: partidaPublica,
        rodada: rodadaInstantanea,
        saldo: saldoFinal,
        servidorAgoraIso,
        idempotente: false,
      };
    },

    async realizarCashout(comando) {
      const agoraMs = obterAgoraMs();
      const servidorAgoraIso = new Date(agoraMs).toISOString();
      const rodadaId = randomUUID();
      const ledgerId = randomUUID();
      const partidaIdInformado = comando.partidaId ?? null;

      const linhas = await prisma.$queryRaw<LinhaCashoutCrashCte[]>`
        WITH
          u_lock AS (
            SELECT id, ativo, saldo_disponivel, saldo_bloqueado
            FROM usuarios
            WHERE id = ${comando.usuarioId}
            FOR UPDATE
          ),
          p_por_id AS (
            SELECT *
            FROM partidas_crash
            WHERE ${partidaIdInformado}::text IS NOT NULL
              AND id = ${partidaIdInformado}
              AND EXISTS (SELECT 1 FROM u_lock)
            LIMIT 1
            FOR UPDATE
          ),
          p_ultima_em_voo AS (
            SELECT *
            FROM partidas_crash
            WHERE ${partidaIdInformado}::text IS NULL
              AND usuario_id = ${comando.usuarioId}
              AND status = 'EM_VOO'::status_partida_crash
              AND EXISTS (SELECT 1 FROM u_lock)
            ORDER BY iniciado_em DESC
            LIMIT 1
            FOR UPDATE
          ),
          p_target AS (
            SELECT * FROM p_por_id
            UNION ALL
            SELECT * FROM p_ultima_em_voo
            LIMIT 1
          ),
          calc AS (
            SELECT
              u.id AS usuario_id,
              ROUND(u.saldo_disponivel * 100)::bigint AS saldo_atual_centavos,
              u.saldo_disponivel AS saldo_atual_decimal,
              u.saldo_bloqueado::text AS saldo_bloqueado,
              p.id AS partida_id,
              p.valor_apostado::text AS valor_apostado_text,
              ROUND(p.valor_apostado * 100)::bigint AS valor_apostado_centavos,
              p.auto_cashout::double precision AS auto_cashout_num,
              p.ponto_crash::double precision AS ponto_crash_num,
              p.rtp_teorico_percentual::double precision AS rtp_num,
              p.margem_casa_percentual::double precision AS margem_num,
              p.hash_rodada,
              p.semente_verificacao,
              p.chave_idempotencia AS chave_idempotencia_partida,
              p.iniciado_em,
              LEAST(
                10000.0::double precision,
                GREATEST(
                  1.0::double precision,
                  FLOOR(
                    EXP(
                      ${TAXA_CRESCIMENTO_CRASH_POR_SEG}::double precision *
                      (GREATEST(0.0::double precision, (${agoraMs}::double precision - EXTRACT(EPOCH FROM p.iniciado_em) * 1000.0)) / 1000.0)
                    ) * 100.0
                  ) / 100.0
                )
              ) AS mult_atual
            FROM u_lock u
            CROSS JOIN p_target p
            WHERE u.ativo = true
              AND p.usuario_id = u.id
              AND p.status = 'EM_VOO'::status_partida_crash
          ),
          decisao AS (
            SELECT
              *,
              CASE
                WHEN auto_cashout_num IS NOT NULL
                  AND ponto_crash_num >= auto_cashout_num
                  AND mult_atual >= auto_cashout_num
                  THEN 'AUTO_CASHOUT'
                WHEN mult_atual >= ponto_crash_num
                  THEN 'CRASH'
                WHEN mult_atual < ${MULTIPLICADOR_MINIMO_SAQUE_CRASH}::double precision
                  THEN 'MINIMO_NAO_ATINGIDO'
                ELSE 'CASHOUT'
              END AS acao_calculada
            FROM calc
          ),
          final AS (
            SELECT
              *,
              CASE
                WHEN acao_calculada = 'CRASH' THEN 'CRASH'
                WHEN acao_calculada IN ('AUTO_CASHOUT', 'CASHOUT') THEN 'CASHOUT'
                ELSE NULL
              END AS status_final,
              CASE
                WHEN acao_calculada = 'AUTO_CASHOUT' THEN auto_cashout_num
                WHEN acao_calculada = 'CASHOUT' THEN mult_atual
                ELSE NULL
              END AS mult_final_num,
              CASE
                WHEN acao_calculada = 'AUTO_CASHOUT' THEN
                  LEAST(
                    ${agoraMs}::double precision,
                    EXTRACT(EPOCH FROM iniciado_em) * 1000.0 +
                    CEIL((LN(GREATEST(1.0001::double precision, auto_cashout_num)) / ${TAXA_CRESCIMENTO_CRASH_POR_SEG}::double precision) * 1000.0)
                  )
                WHEN acao_calculada IN ('CRASH', 'CASHOUT') THEN ${agoraMs}::double precision
                ELSE NULL
              END AS encerramento_ms,
              CASE
                WHEN acao_calculada = 'AUTO_CASHOUT' THEN
                  FLOOR((valor_apostado_centavos::numeric * ROUND(auto_cashout_num::numeric * 10000)) / 10000)::bigint
                WHEN acao_calculada = 'CASHOUT' THEN
                  FLOOR((valor_apostado_centavos::numeric * ROUND(mult_atual::numeric * 10000)) / 10000)::bigint
                WHEN acao_calculada = 'CRASH' THEN 0::bigint
                ELSE NULL
              END AS premio_centavos
            FROM decisao
          ),
          final_exec AS (
            SELECT
              *,
              (premio_centavos::numeric / 100.0)::numeric(18,2) AS premio_decimal,
              ((premio_centavos - valor_apostado_centavos)::numeric / 100.0)::numeric(18,2) AS lucro_decimal,
              (saldo_atual_decimal + (premio_centavos::numeric / 100.0))::numeric(18,2) AS saldo_final_decimal
            FROM final
            WHERE status_final IS NOT NULL
          ),
          upd_u AS (
            UPDATE usuarios u
            SET saldo_disponivel = fe.saldo_final_decimal,
                atualizado_em = NOW()
            FROM final_exec fe
            WHERE u.id = fe.usuario_id
              AND fe.premio_centavos > 0
            RETURNING u.id
          ),
          ins_r AS (
            INSERT INTO rodadas_jogos (
              id, usuario_id, tipo_jogo, valor_apostado, multiplicador_aplicado,
              valor_premio, lucro_liquido, rtp_teorico_percentual, margem_casa_percentual,
              entrada_aposta_json, resultado_sorteio_json, chave_idempotencia
            )
            SELECT
              ${rodadaId},
              fe.usuario_id,
              'CRASH_FOGUETE'::tipos_jogo,
              fe.valor_apostado_text::numeric(18,2),
              COALESCE(fe.mult_final_num, 0.0)::numeric(10,4),
              fe.premio_decimal,
              fe.lucro_decimal,
              fe.rtp_num::numeric(7,4),
              fe.margem_num::numeric(7,4),
              jsonb_build_object(
                'valorApostado', fe.valor_apostado_text::float8,
                'autoCashout', fe.auto_cashout_num
              ),
              jsonb_build_object(
                'ganhou', fe.status_final = 'CASHOUT',
                'status', fe.status_final,
                'pontoCrash', fe.ponto_crash_num,
                'multiplicadorSaque', fe.mult_final_num,
                'autoCashout', fe.auto_cashout_num,
                'hashRodada', fe.hash_rodada,
                'sementeVerificacao', fe.semente_verificacao
              ),
              'crash:rodada:' || fe.partida_id
            FROM final_exec fe
            RETURNING id, criado_em
          ),
          upd_p AS (
            UPDATE partidas_crash p
            SET status = fe.status_final::status_partida_crash,
                multiplicador_saque = fe.mult_final_num::numeric(10,4),
                valor_premio = fe.premio_decimal,
                rodada_jogo_id = ins_r.id,
                encerrada_em = TO_TIMESTAMP(fe.encerramento_ms / 1000.0)
            FROM final_exec fe
            CROSS JOIN ins_r
            WHERE p.id = fe.partida_id
            RETURNING p.id
          ),
          ins_l AS (
            INSERT INTO lancamentos_ledger (
              id, usuario_id, tipo, valor, saldo_anterior, saldo_posterior,
              referencia_id, chave_idempotencia, descricao, metadados
            )
            SELECT
              ${ledgerId},
              fe.usuario_id,
              'PREMIO_CREDITADO'::tipos_lancamento_ledger,
              fe.premio_decimal,
              fe.saldo_atual_decimal,
              fe.saldo_final_decimal,
              ins_r.id,
              'rodada:premio:' || ins_r.id,
              'Prêmio Crash Foguete (' || TO_CHAR(ROUND(fe.mult_final_num::numeric, 2), 'FM999990.00') || 'x)',
              jsonb_build_object(
                'rodadaId', ins_r.id,
                'partidaId', fe.partida_id,
                'pontoCrash', fe.ponto_crash_num,
                'multiplicadorSaque', fe.mult_final_num
              )
            FROM final_exec fe
            CROSS JOIN ins_r
            WHERE fe.premio_centavos > 0
            RETURNING id
          )
        SELECT
          u.id AS usuario_encontrado_id,
          u.ativo AS usuario_ativo,
          u.saldo_bloqueado::text AS saldo_bloqueado,
          p.id AS partida_id,
          p.usuario_id AS partida_usuario_id,
          p.status::text AS partida_status,
          d.acao_calculada AS acao_calculada,
          fe.status_final AS status_final,
          fe.valor_apostado_text AS valor_apostado_text,
          fe.auto_cashout_num AS auto_cashout_num,
          fe.ponto_crash_num AS ponto_crash_num,
          fe.mult_final_num AS mult_final_num,
          fe.premio_centavos AS premio_centavos,
          fe.saldo_final_decimal::text AS saldo_final_text,
          fe.rtp_num AS rtp_num,
          fe.margem_num AS margem_num,
          fe.hash_rodada AS hash_rodada,
          fe.semente_verificacao AS semente_verificacao,
          fe.chave_idempotencia_partida AS chave_idempotencia_partida,
          fe.iniciado_em AS iniciado_em,
          fe.encerramento_ms AS encerramento_ms,
          ir.id AS rodada_id,
          ir.criado_em AS rodada_criada_em,
          uu.id AS _uu_ok,
          up.id AS _up_ok,
          il.id AS _il_ok
        FROM (SELECT 1) AS _base
        LEFT JOIN u_lock u ON true
        LEFT JOIN p_target p ON true
        LEFT JOIN decisao d ON true
        LEFT JOIN final_exec fe ON true
        LEFT JOIN upd_u uu ON true
        LEFT JOIN ins_r ir ON true
        LEFT JOIN upd_p up ON true
        LEFT JOIN ins_l il ON true;
      `;

      const linha = linhas[0];
      if (!linha || !linha.usuario_encontrado_id) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!linha.usuario_ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (!linha.partida_id) {
        throw new ErroAplicacao(
          'Nenhuma partida do Crash Foguete em voo encontrada.',
          404,
          'PARTIDA_NAO_ENCONTRADA',
        );
      }
      if (linha.partida_usuario_id !== comando.usuarioId) {
        throw new ErroAplicacao(
          'Você não tem permissão para acessar esta partida.',
          403,
          'ACESSO_NEGADO',
        );
      }
      if (linha.partida_status !== 'EM_VOO') {
        throw new ErroAplicacao(
          'Esta partida do Crash Foguete já foi encerrada.',
          409,
          'PARTIDA_JA_ENCERRADA',
        );
      }
      if (linha.acao_calculada === 'MINIMO_NAO_ATINGIDO') {
        throw new ErroAplicacao(
          `Aguarde o foguete atingir ${MULTIPLICADOR_MINIMO_SAQUE_CRASH.toFixed(2)}x para realizar o saque.`,
          422,
          'MULTIPLICADOR_MINIMO_NAO_ATINGIDO',
        );
      }

      if (
        !linha.status_final ||
        !linha.rodada_id ||
        !linha.iniciado_em ||
        linha.saldo_final_text === null
      ) {
        throw new ErroAplicacao(
          'Falha ao liquidar partida do Crash Foguete.',
          500,
          'ERRO_INTERNO',
        );
      }

      const statusFinal = linha.status_final as 'CASHOUT' | 'CRASH';
      const valorApostadoCentavos = paraCentavos(linha.valor_apostado_text ?? '0');
      const valorPremioCentavos = Number(linha.premio_centavos ?? 0);
      const multSaque =
        statusFinal === 'CASHOUT' ? Number(linha.mult_final_num ?? 0) : null;
      const multAplicado = multSaque ?? 0;
      const autoCashout =
        linha.auto_cashout_num !== null ? Number(linha.auto_cashout_num) : null;
      const pontoCrash = Number(linha.ponto_crash_num ?? 1);
      const rtp = Number(linha.rtp_num ?? 90);
      const margem = Number(linha.margem_num ?? 10);
      const iniciadoEmDate =
        linha.iniciado_em instanceof Date
          ? linha.iniciado_em
          : new Date(linha.iniciado_em);
      const encerradaEmIso = new Date(
        Math.round(Number(linha.encerramento_ms ?? agoraMs)),
      ).toISOString();
      const rodadaCriadoEmIso =
        linha.rodada_criada_em instanceof Date
          ? linha.rodada_criada_em.toISOString()
          : new Date(linha.rodada_criada_em ?? agoraMs).toISOString();

      const partidaPublica = construirPartidaCrashPublica(
        {
          id: linha.partida_id,
          usuarioId: comando.usuarioId,
          status: statusFinal,
          valorApostadoCentavos,
          autoCashout,
          pontoCrash,
          multiplicadorSaque: multSaque,
          valorPremioCentavos,
          sementeVerificacao: linha.semente_verificacao ?? '',
          hashRodada: linha.hash_rodada ?? '',
          rtpTeoricoPercentual: rtp,
          margemCasaPercentual: margem,
          chaveIdempotencia: linha.chave_idempotencia_partida ?? '',
          iniciadoEm: iniciadoEmDate.toISOString(),
          encerradaEm: encerradaEmIso,
        },
        agoraMs,
      );

      const rodadaRegistro: RodadaCrashRegistro = {
        id: linha.rodada_id,
        usuarioId: comando.usuarioId,
        tipoJogo: 'CRASH_FOGUETE',
        valorApostado: deCentavos(valorApostadoCentavos),
        multiplicadorAplicado: multAplicado,
        valorPremio: deCentavos(valorPremioCentavos),
        lucroLiquido: deCentavos(valorPremioCentavos - valorApostadoCentavos),
        rtpTeoricoPercentual: rtp,
        margemCasaPercentual: margem,
        entradaAposta: {
          valorApostado: deCentavos(valorApostadoCentavos),
          autoCashout,
        },
        resultadoSorteio: {
          ganhou: statusFinal === 'CASHOUT',
          status: statusFinal,
          pontoCrash,
          multiplicadorSaque: multSaque,
          autoCashout,
          hashRodada: linha.hash_rodada ?? '',
          sementeVerificacao: linha.semente_verificacao ?? '',
        },
        chaveIdempotencia: `crash:rodada:${linha.partida_id}`,
        criadoEm: rodadaCriadoEmIso,
      };

      return {
        partida: partidaPublica,
        rodada: rodadaRegistro,
        saldo: {
          saldoDisponivel: deCentavos(paraCentavos(linha.saldo_final_text)),
          saldoBloqueado: deCentavos(paraCentavos(linha.saldo_bloqueado ?? '0')),
          moeda: 'BRL',
        },
        servidorAgoraIso,
      };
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
