import { randomUUID } from 'node:crypto';
import {
  DificuldadePenalti as DificuldadePrisma,
  PartidaPenalti as PartidaPrisma,
  Prisma,
  PrismaClient,
  RodadaJogo as RodadaPrisma,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  calcularMultiplicadorPenalti,
  calcularValorPremioPenaltiCentavos,
  CONFIG_DIFICULDADES_PENALTI,
  DificuldadePenaltiSistema,
  TOTAL_CHUTES_PENALTI,
  validarAlvoPenalti,
} from '../utilitarios/penaltiMico';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';

export type StatusPartidaPenaltiSistema =
  | 'EM_ANDAMENTO'
  | 'CASHOUT'
  | 'VITORIA_COMPLETA'
  | 'DERROTA_DEFESA';

export interface PartidaPenaltiPublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaPenaltiSistema;
  dificuldade: DificuldadePenaltiSistema;
  alvos: number;
  valorApostado: number;
  chutes: number[];
  golsMarcados: number;
  alvoDefendido: number | null;
  defesasReveladas: number[][];
  defesas: number[][] | null;
  sementeVerificacao: string | null;
  hashPartida: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  proximoMultiplicador: number | null;
  valorPremioAtual: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaPenaltiRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'PENALTI_MICO';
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

export interface PenaltiGerado {
  defesas: number[][];
  sementeVerificacao: string;
  hashPartida: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export interface ComandoIniciarPenalti {
  usuarioId: string;
  valorApostadoCentavos: number;
  dificuldade: DificuldadePenaltiSistema;
  chaveIdempotencia: string;
  gerarPartida: () => PenaltiGerado;
}

export interface ComandoChutarPenalti {
  usuarioId: string;
  partidaId?: string;
  alvo: number;
}

export interface ComandoCashoutPenalti {
  usuarioId: string;
  partidaId?: string;
}

export interface ResultadoAcaoPenalti {
  partida: PartidaPenaltiPublica;
  rodada: RodadaPenaltiRegistro | null;
  saldo: ResumoSaldo;
  idempotente?: boolean;
}

export interface RepositorioPenalti {
  obterPartidaAtiva(usuarioId: string): Promise<PartidaPenaltiPublica | null>;
  iniciarPartida(comando: ComandoIniciarPenalti): Promise<ResultadoAcaoPenalti>;
  chutar(comando: ComandoChutarPenalti): Promise<ResultadoAcaoPenalti>;
  realizarCashout(comando: ComandoCashoutPenalti): Promise<ResultadoAcaoPenalti>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaPenaltiRegistro>>;
}

export function construirPartidaPenaltiPublica(dados: {
  id: string;
  usuarioId: string;
  status: StatusPartidaPenaltiSistema;
  dificuldade: DificuldadePenaltiSistema;
  valorApostadoCentavos: number;
  defesas: number[][];
  chutes: number[];
  alvoDefendido: number | null;
  sementeVerificacao: string;
  hashPartida: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  valorPremioCentavos: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}): PartidaPenaltiPublica {
  const emAndamento = dados.status === 'EM_ANDAMENTO';
  const golsMarcados = dados.chutes.length;
  const { alvos } = CONFIG_DIFICULDADES_PENALTI[dados.dificuldade];
  const proximoMultiplicador =
    emAndamento && golsMarcados < TOTAL_CHUTES_PENALTI
      ? calcularMultiplicadorPenalti(
          dados.dificuldade,
          golsMarcados + 1,
          dados.rtpTeoricoPercentual,
        )
      : null;

  const valorPremioAtual = emAndamento
    ? golsMarcados === 0
      ? deCentavos(dados.valorApostadoCentavos)
      : deCentavos(
          calcularValorPremioPenaltiCentavos(
            dados.valorApostadoCentavos,
            dados.multiplicadorAtual,
          ),
        )
    : deCentavos(dados.valorPremioCentavos);

  // Revela apenas os mergulhos do goleiro nas cobranças já executadas (ou na cobrança que defendeu).
  const quantidadeDefesasReveladas =
    dados.status === 'DERROTA_DEFESA'
      ? Math.min(dados.defesas.length, golsMarcados + 1)
      : Math.min(dados.defesas.length, golsMarcados);
  const defesasReveladas = dados.defesas.slice(0, quantidadeDefesasReveladas);

  return {
    id: dados.id,
    usuarioId: dados.usuarioId,
    status: dados.status,
    dificuldade: dados.dificuldade,
    alvos,
    valorApostado: deCentavos(dados.valorApostadoCentavos),
    chutes: dados.chutes,
    golsMarcados,
    alvoDefendido: dados.alvoDefendido,
    defesasReveladas,
    defesas: emAndamento ? null : dados.defesas,
    sementeVerificacao: emAndamento ? null : dados.sementeVerificacao,
    hashPartida: dados.hashPartida,
    rtpTeoricoPercentual: dados.rtpTeoricoPercentual,
    margemCasaPercentual: dados.margemCasaPercentual,
    multiplicadorAtual: dados.multiplicadorAtual,
    proximoMultiplicador,
    valorPremioAtual,
    chaveIdempotencia: dados.chaveIdempotencia,
    criadoEm: dados.criadoEm,
    encerradaEm: dados.encerradaEm,
  };
}

function mapearPartidaPrisma(registro: PartidaPrisma): PartidaPenaltiPublica {
  return construirPartidaPenaltiPublica({
    id: registro.id,
    usuarioId: registro.usuarioId,
    status: registro.status,
    dificuldade: registro.dificuldade,
    valorApostadoCentavos: paraCentavos(registro.valorApostado),
    defesas: Array.isArray(registro.defesasJson)
      ? (registro.defesasJson as number[][])
      : [],
    chutes: Array.isArray(registro.chutesJson)
      ? (registro.chutesJson as number[])
      : [],
    alvoDefendido: registro.alvoDefendido,
    sementeVerificacao: registro.sementeVerificacao,
    hashPartida: registro.hashPartida,
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    multiplicadorAtual: Number(registro.multiplicadorAtual.toString()),
    valorPremioCentavos: paraCentavos(registro.valorPremio),
    chaveIdempotencia: registro.chaveIdempotencia,
    criadoEm: registro.criadoEm.toISOString(),
    encerradaEm: registro.encerradaEm ? registro.encerradaEm.toISOString() : null,
  });
}

function mapearRodadaPenaltiPrisma(
  registro: RodadaPrisma,
): RodadaPenaltiRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'PENALTI_MICO',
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

async function encerrarPartidaComPremioPrisma(
  tx: Prisma.TransactionClient,
  params: {
    partida: PartidaPrisma;
    usuarioId: string;
    saldoAtualCentavos: number;
    saldoBloqueadoCentavos: number;
    chutes: number[];
    defesas: number[][];
    statusFinal: 'CASHOUT' | 'VITORIA_COMPLETA';
    multiplicadorFinal: number;
  },
): Promise<ResultadoAcaoPenalti> {
  const {
    partida,
    usuarioId,
    saldoAtualCentavos,
    saldoBloqueadoCentavos,
    chutes,
    defesas,
    statusFinal,
    multiplicadorFinal,
  } = params;

  const valorApostadoCentavos = paraCentavos(partida.valorApostado);
  const valorPremioCentavos = calcularValorPremioPenaltiCentavos(
    valorApostadoCentavos,
    multiplicadorFinal,
  );
  const lucroLiquidoCentavos = valorPremioCentavos - valorApostadoCentavos;
  const saldoFinalCentavos = saldoAtualCentavos + valorPremioCentavos;
  const rtp = Number(partida.rtpTeoricoPercentual.toString());
  const margem = Number(partida.margemCasaPercentual.toString());
  const agora = new Date();

  const rodadaId = randomUUID();

  const [, rodada, partidaAtualizada] = await Promise.all([
    tx.usuario.update({
      where: { id: usuarioId },
      data: {
        saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
      },
    }),
    tx.rodadaJogo.create({
      data: {
        id: rodadaId,
        usuarioId,
        tipoJogo: 'PENALTI_MICO',
        valorApostado: formatarDecimalBrl(valorApostadoCentavos),
        multiplicadorAplicado: multiplicadorFinal.toFixed(4),
        valorPremio: formatarDecimalBrl(valorPremioCentavos),
        lucroLiquido: formatarDecimalBrl(lucroLiquidoCentavos),
        rtpTeoricoPercentual: rtp.toFixed(4),
        margemCasaPercentual: margem.toFixed(4),
        entradaApostaJson: {
          valorApostado: deCentavos(valorApostadoCentavos),
          dificuldade: partida.dificuldade,
        } as Prisma.InputJsonValue,
        resultadoSorteioJson: {
          ganhou: true,
          status: statusFinal,
          dificuldade: partida.dificuldade,
          golsMarcados: chutes.length,
          chutes,
          defesas,
          alvoDefendido: null,
          hashPartida: partida.hashPartida,
          sementeVerificacao: partida.sementeVerificacao,
        } as unknown as Prisma.InputJsonValue,
        chaveIdempotencia: `penalti-mico:rodada:${partida.id}`,
      },
    }),
    tx.partidaPenalti.update({
      where: { id: partida.id },
      data: {
        status: statusFinal,
        chutesJson: chutes as unknown as Prisma.InputJsonValue,
        multiplicadorAtual: multiplicadorFinal.toFixed(4),
        valorPremio: formatarDecimalBrl(valorPremioCentavos),
        rodadaJogoId: rodadaId,
        encerradaEm: agora,
      },
    }),
    valorPremioCentavos > 0
      ? tx.lancamentoLedger.create({
          data: {
            usuarioId,
            tipo: 'PREMIO_CREDITADO',
            valor: formatarDecimalBrl(valorPremioCentavos),
            saldoAnterior: formatarDecimalBrl(saldoAtualCentavos),
            saldoPosterior: formatarDecimalBrl(saldoFinalCentavos),
            referenciaId: rodadaId,
            chaveIdempotencia: `rodada:premio:${rodadaId}`,
            descricao:
              statusFinal === 'VITORIA_COMPLETA'
                ? `Prêmio Pênalti do Mico (5/5 gols — ${multiplicadorFinal}x)`
                : `Prêmio Pênalti do Mico (${chutes.length} gol(s) — ${multiplicadorFinal}x)`,
            metadados: {
              rodadaId,
              partidaId: partida.id,
              status: statusFinal,
              dificuldade: partida.dificuldade,
              golsMarcados: chutes.length,
              multiplicador: multiplicadorFinal,
            },
          },
        })
      : Promise.resolve(null),
  ]);

  return {
    partida: mapearPartidaPrisma(partidaAtualizada),
    rodada: mapearRodadaPenaltiPrisma(rodada),
    saldo: {
      saldoDisponivel: deCentavos(saldoFinalCentavos),
      saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
      moeda: 'BRL',
    },
  };
}

interface LinhaIniciarPenaltiCte {
  existente_id: string | null;
  existente_usuario_id: string | null;
  possui_partida_ativa: boolean | null;
  usuario_encontrado_id: string | null;
  usuario_ativo: boolean | null;
  saldo_bloqueado: string | null;
  saldo_final: string | null;
  criada_id: string | null;
  criada_em: Date | null;
}

interface LinhaUsuarioPartidaPenalti {
  usuario_ativo: boolean;
  saldo_disponivel: string;
  saldo_bloqueado: string;
  partida_id: string | null;
  partida_usuario_id: string | null;
  partida_status: StatusPartidaPenaltiSistema | null;
  partida_dificuldade: DificuldadePrisma | null;
  partida_valor_apostado: string | null;
  partida_defesas_json: unknown;
  partida_chutes_json: unknown;
  partida_alvo_defendido: number | null;
  partida_semente_verificacao: string | null;
  partida_hash_partida: string | null;
  partida_rtp: string | null;
  partida_margem: string | null;
  partida_multiplicador_atual: string | null;
  partida_valor_premio: string | null;
  partida_chave_idempotencia: string | null;
  partida_rodada_jogo_id: string | null;
  partida_criado_em: Date | null;
  partida_encerrada_em: Date | null;
}

/**
 * Implementação transacional do repositório do Pênalti do Mico em Prisma v6.
 */
export function criarRepositorioPenaltiPrisma(
  prisma: PrismaClient,
): RepositorioPenalti {
  async function travarUsuarioECarregarPartida(
    tx: Prisma.TransactionClient,
    usuarioId: string,
    partidaId?: string,
  ): Promise<{
    saldoAtualCentavos: number;
    saldoBloqueadoCentavos: number;
    partida: PartidaPrisma;
  }> {
    const partidaInformada = partidaId ?? null;
    const linhas = await tx.$queryRaw<LinhaUsuarioPartidaPenalti[]>`
      SELECT
        u.ativo AS usuario_ativo,
        u.saldo_disponivel::text AS saldo_disponivel,
        u.saldo_bloqueado::text AS saldo_bloqueado,
        p.id AS partida_id,
        p.usuario_id AS partida_usuario_id,
        p.status::text AS partida_status,
        p.dificuldade::text AS partida_dificuldade,
        p.valor_apostado::text AS partida_valor_apostado,
        p.defesas_json AS partida_defesas_json,
        p.chutes_json AS partida_chutes_json,
        p.alvo_defendido AS partida_alvo_defendido,
        p.semente_verificacao AS partida_semente_verificacao,
        p.hash_partida AS partida_hash_partida,
        p.rtp_teorico_percentual::text AS partida_rtp,
        p.margem_casa_percentual::text AS partida_margem,
        p.multiplicador_atual::text AS partida_multiplicador_atual,
        p.valor_premio::text AS partida_valor_premio,
        p.chave_idempotencia AS partida_chave_idempotencia,
        p.rodada_jogo_id AS partida_rodada_jogo_id,
        p.criado_em AS partida_criado_em,
        p.encerrada_em AS partida_encerrada_em
      FROM usuarios u
      LEFT JOIN LATERAL (
        SELECT *
        FROM partidas_penalti pp
        WHERE (
          (${partidaInformada}::text IS NOT NULL AND pp.id = ${partidaInformada})
          OR (${partidaInformada}::text IS NULL AND pp.usuario_id = u.id AND pp.status = 'EM_ANDAMENTO'::status_partida_penalti)
        )
        ORDER BY pp.criado_em DESC
        LIMIT 1
      ) p ON true
      WHERE u.id = ${usuarioId}
      FOR UPDATE OF u;
    `;

    const linha = linhas[0];
    if (!linha) {
      throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
    }
    if (!linha.usuario_ativo) {
      throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
    }
    if (!linha.partida_id || !linha.partida_criado_em || !linha.partida_status) {
      throw new ErroAplicacao(
        'Nenhuma partida de Pênalti do Mico em andamento encontrada.',
        404,
        'PARTIDA_NAO_ENCONTRADA',
      );
    }
    if (linha.partida_usuario_id !== usuarioId) {
      throw new ErroAplicacao(
        'Você não tem permissão para acessar esta partida.',
        403,
        'ACESSO_NEGADO',
      );
    }
    if (linha.partida_status !== 'EM_ANDAMENTO') {
      throw new ErroAplicacao(
        'Esta partida de Pênalti do Mico já foi encerrada.',
        409,
        'PARTIDA_JA_ENCERRADA',
      );
    }

    const partida = {
      id: linha.partida_id,
      usuarioId,
      status: linha.partida_status,
      dificuldade: (linha.partida_dificuldade ?? 'MEDIO') as DificuldadePrisma,
      valorApostado: new Prisma.Decimal(linha.partida_valor_apostado ?? '0'),
      defesasJson: linha.partida_defesas_json as Prisma.JsonValue,
      chutesJson: linha.partida_chutes_json as Prisma.JsonValue,
      alvoDefendido: linha.partida_alvo_defendido,
      sementeVerificacao: linha.partida_semente_verificacao ?? '',
      hashPartida: linha.partida_hash_partida ?? '',
      rtpTeoricoPercentual: new Prisma.Decimal(linha.partida_rtp ?? '90'),
      margemCasaPercentual: new Prisma.Decimal(linha.partida_margem ?? '10'),
      multiplicadorAtual: new Prisma.Decimal(
        linha.partida_multiplicador_atual ?? '1',
      ),
      valorPremio: new Prisma.Decimal(linha.partida_valor_premio ?? '0'),
      chaveIdempotencia: linha.partida_chave_idempotencia ?? '',
      rodadaJogoId: linha.partida_rodada_jogo_id,
      criadoEm:
        linha.partida_criado_em instanceof Date
          ? linha.partida_criado_em
          : new Date(linha.partida_criado_em),
      encerradaEm: linha.partida_encerrada_em
        ? linha.partida_encerrada_em instanceof Date
          ? linha.partida_encerrada_em
          : new Date(linha.partida_encerrada_em)
        : null,
    } as PartidaPrisma;

    return {
      saldoAtualCentavos: paraCentavos(linha.saldo_disponivel),
      saldoBloqueadoCentavos: paraCentavos(linha.saldo_bloqueado),
      partida,
    };
  }

  return {
    async obterPartidaAtiva(usuarioId) {
      const partida = await prisma.partidaPenalti.findFirst({
        where: { usuarioId, status: 'EM_ANDAMENTO' },
        orderBy: { criadoEm: 'desc' },
      });

      return partida ? mapearPartidaPrisma(partida) : null;
    },

    async iniciarPartida(comando) {
      const gerada = comando.gerarPartida();
      const partidaId = randomUUID();
      const ledgerId = randomUUID();
      const apostaBrl = formatarDecimalBrl(comando.valorApostadoCentavos);
      const debitoBrl = formatarDecimalBrl(-comando.valorApostadoCentavos);
      const defesasStr = JSON.stringify(gerada.defesas);
      const rtpStr = gerada.rtpTeoricoPercentual.toFixed(4);
      const margemStr = gerada.margemCasaPercentual.toFixed(4);
      const metaApostaStr = JSON.stringify({
        partidaId,
        tipoJogo: 'PENALTI_MICO',
        dificuldade: comando.dificuldade,
        hashPartida: gerada.hashPartida,
      });
      const descricaoAposta = `Débito de aposta no Pênalti do Mico (${comando.dificuldade})`;

      const linhas = await prisma.$queryRaw<LinhaIniciarPenaltiCte[]>`
        WITH
          existente AS (
            SELECT id, usuario_id
            FROM partidas_penalti
            WHERE chave_idempotencia = ${comando.chaveIdempotencia}
            LIMIT 1
          ),
          ativa AS (
            SELECT EXISTS(
              SELECT 1
              FROM partidas_penalti
              WHERE usuario_id = ${comando.usuarioId}
                AND status = 'EM_ANDAMENTO'::status_partida_penalti
            ) AS em_andamento
          ),
          u_lock AS (
            SELECT id, ativo, saldo_disponivel, saldo_bloqueado
            FROM usuarios
            WHERE id = ${comando.usuarioId}
              AND NOT EXISTS (SELECT 1 FROM existente)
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
              AND NOT (SELECT em_andamento FROM ativa)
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
          ins_p AS (
            INSERT INTO partidas_penalti (
              id, usuario_id, status, dificuldade, valor_apostado,
              defesas_json, chutes_json, semente_verificacao, hash_partida,
              rtp_teorico_percentual, margem_casa_percentual,
              multiplicador_atual, valor_premio, chave_idempotencia
            )
            SELECT
              ${partidaId},
              elig.id,
              'EM_ANDAMENTO'::status_partida_penalti,
              ${comando.dificuldade}::dificuldade_penalti,
              ${apostaBrl}::numeric(18,2),
              ${defesasStr}::jsonb,
              '[]'::jsonb,
              ${gerada.sementeVerificacao},
              ${gerada.hashPartida},
              ${rtpStr}::numeric(7,4),
              ${margemStr}::numeric(7,4),
              1.0000::numeric(10,4),
              0.00::numeric(18,2),
              ${comando.chaveIdempotencia}
            FROM elig
            RETURNING id, criado_em
          ),
          ins_l AS (
            INSERT INTO lancamentos_ledger (
              id, usuario_id, tipo, valor, saldo_anterior, saldo_posterior,
              referencia_id, chave_idempotencia, descricao, metadados
            )
            SELECT
              ${ledgerId},
              elig.id,
              'APOSTA_DEBITADA'::tipos_lancamento_ledger,
              ${debitoBrl}::numeric(18,2),
              elig.saldo_inicial,
              elig.saldo_final,
              ins_p.id,
              'penalti-mico:aposta:' || ins_p.id,
              ${descricaoAposta},
              ${metaApostaStr}::jsonb
            FROM elig
            CROSS JOIN ins_p
            RETURNING id
          )
        SELECT
          (SELECT id FROM existente LIMIT 1) AS existente_id,
          (SELECT usuario_id FROM existente LIMIT 1) AS existente_usuario_id,
          (SELECT em_andamento FROM ativa) AS possui_partida_ativa,
          u.id AS usuario_encontrado_id,
          u.ativo AS usuario_ativo,
          u.saldo_bloqueado::text AS saldo_bloqueado,
          e.saldo_final::text AS saldo_final,
          p.id AS criada_id,
          p.criado_em AS criada_em,
          uu.id AS _uu_ok,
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
        throw new ErroAplicacao(
          'Erro ao iniciar Pênalti do Mico.',
          500,
          'ERRO_INTERNO',
        );
      }

      if (linha.existente_id) {
        if (linha.existente_usuario_id !== comando.usuarioId) {
          throw new ErroAplicacao(
            'Chave de idempotência já utilizada por outro usuário.',
            409,
            'IDEMPOTENCIA_CONFLITO',
          );
        }

        const [existente, usuarioAtual] = await Promise.all([
          prisma.partidaPenalti.findUnique({ where: { id: linha.existente_id } }),
          prisma.usuario.findUnique({
            where: { id: comando.usuarioId },
            select: { saldoDisponivel: true, saldoBloqueado: true },
          }),
        ]);

        if (!usuarioAtual) {
          throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
        }
        if (!existente) {
          throw new ErroAplicacao('Partida não encontrada.', 404, 'PARTIDA_NAO_ENCONTRADA');
        }

        const rodadaExistente = existente.rodadaJogoId
          ? await prisma.rodadaJogo.findUnique({ where: { id: existente.rodadaJogoId } })
          : null;

        return {
          partida: mapearPartidaPrisma(existente),
          rodada: rodadaExistente ? mapearRodadaPenaltiPrisma(rodadaExistente) : null,
          saldo: {
            saldoDisponivel: deCentavos(paraCentavos(usuarioAtual.saldoDisponivel)),
            saldoBloqueado: deCentavos(paraCentavos(usuarioAtual.saldoBloqueado)),
            moeda: 'BRL',
          },
          idempotente: true,
        };
      }

      if (!linha.usuario_encontrado_id) {
        throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
      }
      if (!linha.usuario_ativo) {
        throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
      }
      if (linha.possui_partida_ativa) {
        throw new ErroAplicacao(
          'Você já possui uma disputa de Pênalti do Mico em andamento. Conclua ou saque antes de iniciar outra.',
          409,
          'PARTIDA_EM_ANDAMENTO',
        );
      }
      if (!linha.criada_id || !linha.criada_em || linha.saldo_final === null) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para iniciar o Pênalti do Mico.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const criadoEmIso =
        linha.criada_em instanceof Date
          ? linha.criada_em.toISOString()
          : new Date(linha.criada_em).toISOString();

      return {
        partida: construirPartidaPenaltiPublica({
          id: linha.criada_id,
          usuarioId: comando.usuarioId,
          status: 'EM_ANDAMENTO',
          dificuldade: comando.dificuldade,
          valorApostadoCentavos: comando.valorApostadoCentavos,
          defesas: gerada.defesas,
          chutes: [],
          alvoDefendido: null,
          sementeVerificacao: gerada.sementeVerificacao,
          hashPartida: gerada.hashPartida,
          rtpTeoricoPercentual: gerada.rtpTeoricoPercentual,
          margemCasaPercentual: gerada.margemCasaPercentual,
          multiplicadorAtual: 1,
          valorPremioCentavos: 0,
          chaveIdempotencia: comando.chaveIdempotencia,
          criadoEm: criadoEmIso,
          encerradaEm: null,
        }),
        rodada: null,
        saldo: {
          saldoDisponivel: deCentavos(paraCentavos(linha.saldo_final)),
          saldoBloqueado: deCentavos(paraCentavos(linha.saldo_bloqueado ?? '0')),
          moeda: 'BRL',
        },
        idempotente: false,
      };
    },

    async chutar(comando) {
      return prisma.$transaction(async (tx) => {
        const {
          saldoAtualCentavos,
          saldoBloqueadoCentavos,
          partida,
        } = await travarUsuarioECarregarPartida(
          tx,
          comando.usuarioId,
          comando.partidaId,
        );

        validarAlvoPenalti(comando.alvo);

        const defesas = Array.isArray(partida.defesasJson)
          ? (partida.defesasJson as number[][])
          : [];
        const chutes = Array.isArray(partida.chutesJson)
          ? (partida.chutesJson as number[])
          : [];
        const chuteIndice = chutes.length;

        if (chuteIndice >= TOTAL_CHUTES_PENALTI) {
          throw new ErroAplicacao(
            'Todas as cobranças desta disputa já foram concluídas.',
            409,
            'PARTIDA_JA_ENCERRADA',
          );
        }

        const defesasCobranca = defesas[chuteIndice] ?? [];
        const valorApostadoCentavos = paraCentavos(partida.valorApostado);
        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const margem = Number(partida.margemCasaPercentual.toString());

        if (defesasCobranca.includes(comando.alvo)) {
          const agora = new Date();
          const rodadaId = randomUUID();
          const [rodada, partidaAtualizada] = await Promise.all([
            tx.rodadaJogo.create({
              data: {
                id: rodadaId,
                usuarioId: comando.usuarioId,
                tipoJogo: 'PENALTI_MICO',
                valorApostado: formatarDecimalBrl(valorApostadoCentavos),
                multiplicadorAplicado: '0.0000',
                valorPremio: '0.00',
                lucroLiquido: formatarDecimalBrl(-valorApostadoCentavos),
                rtpTeoricoPercentual: rtp.toFixed(4),
                margemCasaPercentual: margem.toFixed(4),
                entradaApostaJson: {
                  valorApostado: deCentavos(valorApostadoCentavos),
                  dificuldade: partida.dificuldade,
                } as Prisma.InputJsonValue,
                resultadoSorteioJson: {
                  ganhou: false,
                  status: 'DERROTA_DEFESA',
                  dificuldade: partida.dificuldade,
                  golsMarcados: chutes.length,
                  chutes,
                  defesas,
                  alvoDefendido: comando.alvo,
                  hashPartida: partida.hashPartida,
                  sementeVerificacao: partida.sementeVerificacao,
                } as unknown as Prisma.InputJsonValue,
                chaveIdempotencia: `penalti-mico:rodada:${partida.id}`,
              },
            }),
            tx.partidaPenalti.update({
              where: { id: partida.id },
              data: {
                status: 'DERROTA_DEFESA',
                alvoDefendido: comando.alvo,
                multiplicadorAtual: '0.0000',
                valorPremio: '0.00',
                rodadaJogoId: rodadaId,
                encerradaEm: agora,
              },
            }),
          ]);

          return {
            partida: mapearPartidaPrisma(partidaAtualizada),
            rodada: mapearRodadaPenaltiPrisma(rodada),
            saldo: {
              saldoDisponivel: deCentavos(saldoAtualCentavos),
              saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
              moeda: 'BRL',
            },
          };
        }

        const novosChutes = [...chutes, comando.alvo];
        const novoMultiplicador = calcularMultiplicadorPenalti(
          partida.dificuldade,
          novosChutes.length,
          rtp,
        );

        if (novosChutes.length >= TOTAL_CHUTES_PENALTI) {
          return encerrarPartidaComPremioPrisma(tx, {
            partida,
            usuarioId: comando.usuarioId,
            saldoAtualCentavos,
            saldoBloqueadoCentavos,
            chutes: novosChutes,
            defesas,
            statusFinal: 'VITORIA_COMPLETA',
            multiplicadorFinal: novoMultiplicador,
          });
        }

        const partidaAtualizada = await tx.partidaPenalti.update({
          where: { id: partida.id },
          data: {
            chutesJson: novosChutes as unknown as Prisma.InputJsonValue,
            multiplicadorAtual: novoMultiplicador.toFixed(4),
          },
        });

        return {
          partida: mapearPartidaPrisma(partidaAtualizada),
          rodada: null,
          saldo: {
            saldoDisponivel: deCentavos(saldoAtualCentavos),
            saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
        };
      });
    },

    async realizarCashout(comando) {
      return prisma.$transaction(async (tx) => {
        const {
          saldoAtualCentavos,
          saldoBloqueadoCentavos,
          partida,
        } = await travarUsuarioECarregarPartida(
          tx,
          comando.usuarioId,
          comando.partidaId,
        );

        const defesas = Array.isArray(partida.defesasJson)
          ? (partida.defesasJson as number[][])
          : [];
        const chutes = Array.isArray(partida.chutesJson)
          ? (partida.chutesJson as number[])
          : [];

        if (chutes.length < 1) {
          throw new ErroAplicacao(
            'Marque ao menos 1 gol antes de sacar.',
            409,
            'CASHOUT_INDISPONIVEL',
          );
        }

        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const multiplicadorFinal = calcularMultiplicadorPenalti(
          partida.dificuldade,
          chutes.length,
          rtp,
        );

        return encerrarPartidaComPremioPrisma(tx, {
          partida,
          usuarioId: comando.usuarioId,
          saldoAtualCentavos,
          saldoBloqueadoCentavos,
          chutes,
          defesas,
          statusFinal: 'CASHOUT',
          multiplicadorFinal,
        });
      });
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;
      const onde = {
        usuarioId,
        tipoJogo: 'PENALTI_MICO' as const,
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
        itens: registros.map(mapearRodadaPenaltiPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
