import { randomUUID } from 'node:crypto';
import {
  DificuldadeTorre as DificuldadePrisma,
  PartidaTorre as PartidaPrisma,
  Prisma,
  PrismaClient,
  RodadaJogo as RodadaPrisma,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  calcularMultiplicadorTorre,
  calcularValorPremioTorreCentavos,
  CONFIG_DIFICULDADES_TORRE,
  DificuldadeTorreSistema,
  TOTAL_ANDARES_TORRE,
  validarPortaTorre,
} from '../utilitarios/torreMico';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';

export type StatusPartidaTorreSistema =
  | 'EM_ANDAMENTO'
  | 'CASHOUT'
  | 'VITORIA_COMPLETA'
  | 'DERROTA_ARMADILHA';

export interface PartidaTorrePublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaTorreSistema;
  dificuldade: DificuldadeTorreSistema;
  portas: number;
  valorApostado: number;
  escolhas: number[];
  andarAtual: number;
  portaArmadilhaAtingida: number | null;
  armadilhas: number[][] | null;
  sementeVerificacao: string | null;
  hashTorre: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  proximoMultiplicador: number | null;
  valorPremioAtual: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaTorreRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'TORRE_MICO';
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

export interface TorreGerada {
  armadilhas: number[][];
  sementeVerificacao: string;
  hashTorre: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export interface ComandoIniciarTorre {
  usuarioId: string;
  valorApostadoCentavos: number;
  dificuldade: DificuldadeTorreSistema;
  chaveIdempotencia: string;
  gerarTorre: () => TorreGerada;
}

export interface ComandoEscolherPortaTorre {
  usuarioId: string;
  partidaId?: string;
  porta: number;
}

export interface ComandoCashoutTorre {
  usuarioId: string;
  partidaId?: string;
}

export interface ResultadoAcaoTorre {
  partida: PartidaTorrePublica;
  rodada: RodadaTorreRegistro | null;
  saldo: ResumoSaldo;
  idempotente?: boolean;
}

export interface RepositorioTorre {
  obterPartidaAtiva(usuarioId: string): Promise<PartidaTorrePublica | null>;
  iniciarPartida(comando: ComandoIniciarTorre): Promise<ResultadoAcaoTorre>;
  escolherPorta(comando: ComandoEscolherPortaTorre): Promise<ResultadoAcaoTorre>;
  realizarCashout(comando: ComandoCashoutTorre): Promise<ResultadoAcaoTorre>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaTorreRegistro>>;
}

export function construirPartidaTorrePublica(dados: {
  id: string;
  usuarioId: string;
  status: StatusPartidaTorreSistema;
  dificuldade: DificuldadeTorreSistema;
  valorApostadoCentavos: number;
  armadilhas: number[][];
  escolhas: number[];
  portaArmadilhaAtingida: number | null;
  sementeVerificacao: string;
  hashTorre: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  valorPremioCentavos: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}): PartidaTorrePublica {
  const emAndamento = dados.status === 'EM_ANDAMENTO';
  const andarAtual = dados.escolhas.length;
  const { portas } = CONFIG_DIFICULDADES_TORRE[dados.dificuldade];
  const proximoMultiplicador =
    emAndamento && andarAtual < TOTAL_ANDARES_TORRE
      ? calcularMultiplicadorTorre(
          dados.dificuldade,
          andarAtual + 1,
          dados.rtpTeoricoPercentual,
        )
      : null;

  const valorPremioAtual = emAndamento
    ? andarAtual === 0
      ? deCentavos(dados.valorApostadoCentavos)
      : deCentavos(
          calcularValorPremioTorreCentavos(
            dados.valorApostadoCentavos,
            dados.multiplicadorAtual,
          ),
        )
    : deCentavos(dados.valorPremioCentavos);

  return {
    id: dados.id,
    usuarioId: dados.usuarioId,
    status: dados.status,
    dificuldade: dados.dificuldade,
    portas,
    valorApostado: deCentavos(dados.valorApostadoCentavos),
    escolhas: dados.escolhas,
    andarAtual,
    portaArmadilhaAtingida: dados.portaArmadilhaAtingida,
    armadilhas: emAndamento ? null : dados.armadilhas,
    sementeVerificacao: emAndamento ? null : dados.sementeVerificacao,
    hashTorre: dados.hashTorre,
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

function mapearPartidaPrisma(registro: PartidaPrisma): PartidaTorrePublica {
  return construirPartidaTorrePublica({
    id: registro.id,
    usuarioId: registro.usuarioId,
    status: registro.status,
    dificuldade: registro.dificuldade,
    valorApostadoCentavos: paraCentavos(registro.valorApostado),
    armadilhas: Array.isArray(registro.armadilhasJson)
      ? (registro.armadilhasJson as number[][])
      : [],
    escolhas: Array.isArray(registro.escolhasJson)
      ? (registro.escolhasJson as number[])
      : [],
    portaArmadilhaAtingida: registro.portaArmadilhaAtingida,
    sementeVerificacao: registro.sementeVerificacao,
    hashTorre: registro.hashTorre,
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    multiplicadorAtual: Number(registro.multiplicadorAtual.toString()),
    valorPremioCentavos: paraCentavos(registro.valorPremio),
    chaveIdempotencia: registro.chaveIdempotencia,
    criadoEm: registro.criadoEm.toISOString(),
    encerradaEm: registro.encerradaEm ? registro.encerradaEm.toISOString() : null,
  });
}

function mapearRodadaTorrePrisma(registro: RodadaPrisma): RodadaTorreRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'TORRE_MICO',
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
    escolhas: number[];
    armadilhas: number[][];
    statusFinal: 'CASHOUT' | 'VITORIA_COMPLETA';
    multiplicadorFinal: number;
  },
): Promise<ResultadoAcaoTorre> {
  const {
    partida,
    usuarioId,
    saldoAtualCentavos,
    saldoBloqueadoCentavos,
    escolhas,
    armadilhas,
    statusFinal,
    multiplicadorFinal,
  } = params;

  const valorApostadoCentavos = paraCentavos(partida.valorApostado);
  const valorPremioCentavos = calcularValorPremioTorreCentavos(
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
        tipoJogo: 'TORRE_MICO',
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
          andaresSuperados: escolhas.length,
          escolhas,
          armadilhas,
          portaArmadilhaAtingida: null,
          hashTorre: partida.hashTorre,
          sementeVerificacao: partida.sementeVerificacao,
        } as unknown as Prisma.InputJsonValue,
        chaveIdempotencia: `torre-mico:rodada:${partida.id}`,
      },
    }),
    tx.partidaTorre.update({
      where: { id: partida.id },
      data: {
        status: statusFinal,
        escolhasJson: escolhas as unknown as Prisma.InputJsonValue,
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
                ? `Prêmio Mico Tower (Topo alcançado — ${multiplicadorFinal}x)`
                : `Prêmio Mico Tower (${escolhas.length} andar(es) — ${multiplicadorFinal}x)`,
            metadados: {
              rodadaId,
              partidaId: partida.id,
              status: statusFinal,
              dificuldade: partida.dificuldade,
              andaresSuperados: escolhas.length,
              multiplicador: multiplicadorFinal,
            },
          },
        })
      : Promise.resolve(null),
  ]);

  return {
    partida: mapearPartidaPrisma(partidaAtualizada),
    rodada: mapearRodadaTorrePrisma(rodada),
    saldo: {
      saldoDisponivel: deCentavos(saldoFinalCentavos),
      saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
      moeda: 'BRL',
    },
  };
}

interface LinhaIniciarTorreCte {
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

interface LinhaUsuarioPartidaTorre {
  usuario_ativo: boolean;
  saldo_disponivel: string;
  saldo_bloqueado: string;
  partida_id: string | null;
  partida_usuario_id: string | null;
  partida_status: StatusPartidaTorreSistema | null;
  partida_dificuldade: DificuldadePrisma | null;
  partida_valor_apostado: string | null;
  partida_armadilhas_json: unknown;
  partida_escolhas_json: unknown;
  partida_porta_armadilha_atingida: number | null;
  partida_semente_verificacao: string | null;
  partida_hash_torre: string | null;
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
 * Implementação transacional do repositório do Mico Tower em Prisma v6.
 */
export function criarRepositorioTorrePrisma(
  prisma: PrismaClient,
): RepositorioTorre {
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
    const linhas = await tx.$queryRaw<LinhaUsuarioPartidaTorre[]>`
      SELECT
        u.ativo AS usuario_ativo,
        u.saldo_disponivel::text AS saldo_disponivel,
        u.saldo_bloqueado::text AS saldo_bloqueado,
        p.id AS partida_id,
        p.usuario_id AS partida_usuario_id,
        p.status::text AS partida_status,
        p.dificuldade::text AS partida_dificuldade,
        p.valor_apostado::text AS partida_valor_apostado,
        p.armadilhas_json AS partida_armadilhas_json,
        p.escolhas_json AS partida_escolhas_json,
        p.porta_armadilha_atingida AS partida_porta_armadilha_atingida,
        p.semente_verificacao AS partida_semente_verificacao,
        p.hash_torre AS partida_hash_torre,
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
        FROM partidas_torre pt
        WHERE (
          (${partidaInformada}::text IS NOT NULL AND pt.id = ${partidaInformada})
          OR (${partidaInformada}::text IS NULL AND pt.usuario_id = u.id AND pt.status = 'EM_ANDAMENTO'::status_partida_torre)
        )
        ORDER BY pt.criado_em DESC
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
        'Nenhuma partida de Mico Tower em andamento encontrada.',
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
        'Esta partida de Mico Tower já foi encerrada.',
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
      armadilhasJson: linha.partida_armadilhas_json as Prisma.JsonValue,
      escolhasJson: linha.partida_escolhas_json as Prisma.JsonValue,
      portaArmadilhaAtingida: linha.partida_porta_armadilha_atingida,
      sementeVerificacao: linha.partida_semente_verificacao ?? '',
      hashTorre: linha.partida_hash_torre ?? '',
      rtpTeoricoPercentual: new Prisma.Decimal(linha.partida_rtp ?? '90'),
      margemCasaPercentual: new Prisma.Decimal(linha.partida_margem ?? '10'),
      multiplicadorAtual: new Prisma.Decimal(linha.partida_multiplicador_atual ?? '1'),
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
      const partida = await prisma.partidaTorre.findFirst({
        where: { usuarioId, status: 'EM_ANDAMENTO' },
        orderBy: { criadoEm: 'desc' },
      });

      return partida ? mapearPartidaPrisma(partida) : null;
    },

    async iniciarPartida(comando) {
      const torre = comando.gerarTorre();
      const partidaId = randomUUID();
      const ledgerId = randomUUID();
      const apostaBrl = formatarDecimalBrl(comando.valorApostadoCentavos);
      const debitoBrl = formatarDecimalBrl(-comando.valorApostadoCentavos);
      const armadilhasStr = JSON.stringify(torre.armadilhas);
      const rtpStr = torre.rtpTeoricoPercentual.toFixed(4);
      const margemStr = torre.margemCasaPercentual.toFixed(4);
      const metaApostaStr = JSON.stringify({
        partidaId,
        tipoJogo: 'TORRE_MICO',
        dificuldade: comando.dificuldade,
        hashTorre: torre.hashTorre,
      });
      const descricaoAposta = `Débito de aposta no Mico Tower (${comando.dificuldade})`;

      const linhas = await prisma.$queryRaw<LinhaIniciarTorreCte[]>`
        WITH
          existente AS (
            SELECT id, usuario_id
            FROM partidas_torre
            WHERE chave_idempotencia = ${comando.chaveIdempotencia}
            LIMIT 1
          ),
          ativa AS (
            SELECT EXISTS(
              SELECT 1
              FROM partidas_torre
              WHERE usuario_id = ${comando.usuarioId}
                AND status = 'EM_ANDAMENTO'::status_partida_torre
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
            INSERT INTO partidas_torre (
              id, usuario_id, status, dificuldade, valor_apostado,
              armadilhas_json, escolhas_json, semente_verificacao, hash_torre,
              rtp_teorico_percentual, margem_casa_percentual,
              multiplicador_atual, valor_premio, chave_idempotencia
            )
            SELECT
              ${partidaId},
              elig.id,
              'EM_ANDAMENTO'::status_partida_torre,
              ${comando.dificuldade}::dificuldade_torre,
              ${apostaBrl}::numeric(18,2),
              ${armadilhasStr}::jsonb,
              '[]'::jsonb,
              ${torre.sementeVerificacao},
              ${torre.hashTorre},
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
              'torre-mico:aposta:' || ins_p.id,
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
        throw new ErroAplicacao('Erro ao iniciar Mico Tower.', 500, 'ERRO_INTERNO');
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
          prisma.partidaTorre.findUnique({ where: { id: linha.existente_id } }),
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
          rodada: rodadaExistente ? mapearRodadaTorrePrisma(rodadaExistente) : null,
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
          'Você já possui uma partida de Mico Tower em andamento. Conclua ou faça cashout antes de iniciar outra.',
          409,
          'PARTIDA_EM_ANDAMENTO',
        );
      }
      if (!linha.criada_id || !linha.criada_em || linha.saldo_final === null) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para iniciar o Mico Tower.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const criadoEmIso =
        linha.criada_em instanceof Date
          ? linha.criada_em.toISOString()
          : new Date(linha.criada_em).toISOString();

      return {
        partida: construirPartidaTorrePublica({
          id: linha.criada_id,
          usuarioId: comando.usuarioId,
          status: 'EM_ANDAMENTO',
          dificuldade: comando.dificuldade,
          valorApostadoCentavos: comando.valorApostadoCentavos,
          armadilhas: torre.armadilhas,
          escolhas: [],
          portaArmadilhaAtingida: null,
          sementeVerificacao: torre.sementeVerificacao,
          hashTorre: torre.hashTorre,
          rtpTeoricoPercentual: torre.rtpTeoricoPercentual,
          margemCasaPercentual: torre.margemCasaPercentual,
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

    async escolherPorta(comando) {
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

        validarPortaTorre(partida.dificuldade, comando.porta);

        const armadilhas = Array.isArray(partida.armadilhasJson)
          ? (partida.armadilhasJson as number[][])
          : [];
        const escolhas = Array.isArray(partida.escolhasJson)
          ? (partida.escolhasJson as number[])
          : [];
        const andarIndice = escolhas.length;

        if (andarIndice >= TOTAL_ANDARES_TORRE) {
          throw new ErroAplicacao(
            'Todos os andares desta partida já foram concluídos.',
            409,
            'PARTIDA_JA_ENCERRADA',
          );
        }

        const armadilhasAndar = armadilhas[andarIndice] ?? [];
        const valorApostadoCentavos = paraCentavos(partida.valorApostado);
        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const margem = Number(partida.margemCasaPercentual.toString());

        if (armadilhasAndar.includes(comando.porta)) {
          const agora = new Date();
          const rodadaId = randomUUID();
          const [rodada, partidaAtualizada] = await Promise.all([
            tx.rodadaJogo.create({
              data: {
                id: rodadaId,
                usuarioId: comando.usuarioId,
                tipoJogo: 'TORRE_MICO',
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
                  status: 'DERROTA_ARMADILHA',
                  dificuldade: partida.dificuldade,
                  andaresSuperados: escolhas.length,
                  escolhas,
                  armadilhas,
                  portaArmadilhaAtingida: comando.porta,
                  hashTorre: partida.hashTorre,
                  sementeVerificacao: partida.sementeVerificacao,
                } as unknown as Prisma.InputJsonValue,
                chaveIdempotencia: `torre-mico:rodada:${partida.id}`,
              },
            }),
            tx.partidaTorre.update({
              where: { id: partida.id },
              data: {
                status: 'DERROTA_ARMADILHA',
                portaArmadilhaAtingida: comando.porta,
                multiplicadorAtual: '0.0000',
                valorPremio: '0.00',
                rodadaJogoId: rodadaId,
                encerradaEm: agora,
              },
            }),
          ]);

          return {
            partida: mapearPartidaPrisma(partidaAtualizada),
            rodada: mapearRodadaTorrePrisma(rodada),
            saldo: {
              saldoDisponivel: deCentavos(saldoAtualCentavos),
              saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
              moeda: 'BRL',
            },
          };
        }

        const novasEscolhas = [...escolhas, comando.porta];
        const novoMultiplicador = calcularMultiplicadorTorre(
          partida.dificuldade,
          novasEscolhas.length,
          rtp,
        );

        if (novasEscolhas.length >= TOTAL_ANDARES_TORRE) {
          return encerrarPartidaComPremioPrisma(tx, {
            partida,
            usuarioId: comando.usuarioId,
            saldoAtualCentavos,
            saldoBloqueadoCentavos,
            escolhas: novasEscolhas,
            armadilhas,
            statusFinal: 'VITORIA_COMPLETA',
            multiplicadorFinal: novoMultiplicador,
          });
        }

        const partidaAtualizada = await tx.partidaTorre.update({
          where: { id: partida.id },
          data: {
            escolhasJson: novasEscolhas as unknown as Prisma.InputJsonValue,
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

        const armadilhas = Array.isArray(partida.armadilhasJson)
          ? (partida.armadilhasJson as number[][])
          : [];
        const escolhas = Array.isArray(partida.escolhasJson)
          ? (partida.escolhasJson as number[])
          : [];

        if (escolhas.length < 1) {
          throw new ErroAplicacao(
            'Avance ao menos 1 andar antes de sacar.',
            409,
            'CASHOUT_INDISPONIVEL',
          );
        }

        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const multiplicadorFinal = calcularMultiplicadorTorre(
          partida.dificuldade,
          escolhas.length,
          rtp,
        );

        return encerrarPartidaComPremioPrisma(tx, {
          partida,
          usuarioId: comando.usuarioId,
          saldoAtualCentavos,
          saldoBloqueadoCentavos,
          escolhas,
          armadilhas,
          statusFinal: 'CASHOUT',
          multiplicadorFinal,
        });
      });
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;
      const onde = {
        usuarioId,
        tipoJogo: 'TORRE_MICO' as const,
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
        itens: registros.map(mapearRodadaTorrePrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
