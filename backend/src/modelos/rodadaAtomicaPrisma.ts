import { randomUUID } from 'node:crypto';
import { PrismaClient, RodadaJogo as RodadaPrisma } from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import type { ResumoSaldo } from './carteiraModelo';
import type { TipoJogoSistema } from './auditoriaModelo';

export interface DadosAvaliacaoRodadaInstantanea {
  valorApostadoCentavos: number;
  multiplicadorAplicado: number;
  valorPremioCentavos: number;
  lucroLiquidoCentavos: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  entradaApostaJson: Record<string, unknown>;
  resultadoSorteioJson: Record<string, unknown>;
  descricaoAposta: string;
  metadadosApostaExtras?: Record<string, unknown>;
  descricaoPremio: string;
  metadadosPremioExtras?: Record<string, unknown>;
}

export interface OpcoesRodadaAtomica<TRegistro> {
  usuarioId: string;
  tipoJogo: TipoJogoSistema;
  valorApostadoCentavos: number;
  chaveIdempotencia: string;
  codigoConflitoIdempotencia?: 'IDEMPOTENCIA_CONFLITO' | 'CONFLITO_IDEMPOTENCIA';
  mensagemConflitoIdempotencia?: string;
  mensagemSaldoInsuficiente: string;
  verificarTipoJogoNaIdempotencia?: boolean;
  avaliar: () => DadosAvaliacaoRodadaInstantanea;
  mapearExistente: (registro: RodadaPrisma) => TRegistro;
  construirNova: (dados: {
    id: string;
    criadoEmIso: string;
    avaliacao: DadosAvaliacaoRodadaInstantanea;
  }) => TRegistro;
}

interface LinhaResultadoCte {
  existente_id: string | null;
  existente_usuario_id: string | null;
  existente_tipo_jogo: string | null;
  usuario_encontrado_id: string | null;
  usuario_ativo: boolean | null;
  saldo_bloqueado: string | null;
  saldo_final: string | null;
  criada_id: string | null;
  criada_em: Date | null;
}

/**
 * Executa a verificação de idempotência, lock da conta, débito/crédito atômico de saldo,
 * inserção da rodada e até 2 lançamentos no ledger em 1 único RTT ao PostgreSQL.
 */
export async function executarRodadaInstantaneaAtomicaPrisma<TRegistro>(
  prisma: PrismaClient,
  opcoes: OpcoesRodadaAtomica<TRegistro>,
): Promise<{
  rodada: TRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}> {
  const avaliacao = opcoes.avaliar();
  const rodadaId = randomUUID();
  const ledgerApostaId = randomUUID();
  const ledgerPremioId = randomUUID();

  const apostaBrl = formatarDecimalBrl(avaliacao.valorApostadoCentavos);
  const debitoBrl = formatarDecimalBrl(-avaliacao.valorApostadoCentavos);
  const premioBrl = formatarDecimalBrl(avaliacao.valorPremioCentavos);
  const lucroBrl = formatarDecimalBrl(avaliacao.lucroLiquidoCentavos);
  const multiplicadorStr = avaliacao.multiplicadorAplicado.toFixed(4);
  const rtpStr = avaliacao.rtpTeoricoPercentual.toFixed(4);
  const margemStr = avaliacao.margemCasaPercentual.toFixed(4);

  const entradaJsonStr = JSON.stringify(avaliacao.entradaApostaJson);
  const resultadoJsonStr = JSON.stringify(avaliacao.resultadoSorteioJson);
  const metaApostaStr = JSON.stringify({
    ...(avaliacao.metadadosApostaExtras ?? { tipoJogo: opcoes.tipoJogo }),
    rodadaId,
  });
  const metaPremioStr = JSON.stringify({
    ...(avaliacao.metadadosPremioExtras ?? {}),
    rodadaId,
  });

  const linhas = await prisma.$queryRaw<LinhaResultadoCte[]>`
    WITH
      existente AS (
        SELECT id, usuario_id, tipo_jogo::text AS tipo_jogo
        FROM rodadas_jogos
        WHERE chave_idempotencia = ${opcoes.chaveIdempotencia}
        LIMIT 1
      ),
      u_lock AS (
        SELECT id, ativo, saldo_disponivel, saldo_bloqueado
        FROM usuarios
        WHERE id = ${opcoes.usuarioId}
          AND NOT EXISTS (SELECT 1 FROM existente)
        FOR UPDATE
      ),
      elig AS (
        SELECT
          id,
          saldo_disponivel AS saldo_inicial,
          saldo_bloqueado,
          (saldo_disponivel - ${apostaBrl}::numeric(18,2)) AS saldo_apos_debito,
          (saldo_disponivel - ${apostaBrl}::numeric(18,2) + ${premioBrl}::numeric(18,2)) AS saldo_final
        FROM u_lock
        WHERE ativo = true
          AND ROUND(saldo_disponivel * 100)::bigint >= ${BigInt(opcoes.valorApostadoCentavos)}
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
          entrada_aposta_json, resultado_sorteio_json, chave_idempotencia
        )
        SELECT
          ${rodadaId},
          elig.id,
          ${opcoes.tipoJogo}::tipos_jogo,
          ${apostaBrl}::numeric(18,2),
          ${multiplicadorStr}::numeric(10,4),
          ${premioBrl}::numeric(18,2),
          ${lucroBrl}::numeric(18,2),
          ${rtpStr}::numeric(7,4),
          ${margemStr}::numeric(7,4),
          ${entradaJsonStr}::jsonb,
          ${resultadoJsonStr}::jsonb,
          ${opcoes.chaveIdempotencia}
        FROM elig
        RETURNING id, criado_em
      ),
      ins_l_aposta AS (
        INSERT INTO lancamentos_ledger (
          id, usuario_id, tipo, valor, saldo_anterior, saldo_posterior,
          referencia_id, chave_idempotencia, descricao, metadados
        )
        SELECT
          ${ledgerApostaId},
          elig.id,
          'APOSTA_DEBITADA'::tipos_lancamento_ledger,
          ${debitoBrl}::numeric(18,2),
          elig.saldo_inicial,
          elig.saldo_apos_debito,
          ins_r.id,
          'rodada:aposta:' || ins_r.id,
          ${avaliacao.descricaoAposta},
          ${metaApostaStr}::jsonb
        FROM elig
        CROSS JOIN ins_r
        RETURNING id
      ),
      ins_l_premio AS (
        INSERT INTO lancamentos_ledger (
          id, usuario_id, tipo, valor, saldo_anterior, saldo_posterior,
          referencia_id, chave_idempotencia, descricao, metadados
        )
        SELECT
          ${ledgerPremioId},
          elig.id,
          'PREMIO_CREDITADO'::tipos_lancamento_ledger,
          ${premioBrl}::numeric(18,2),
          elig.saldo_apos_debito,
          elig.saldo_final,
          ins_r.id,
          'rodada:premio:' || ins_r.id,
          ${avaliacao.descricaoPremio},
          ${metaPremioStr}::jsonb
        FROM elig
        CROSS JOIN ins_r
        WHERE ${BigInt(avaliacao.valorPremioCentavos)} > 0
        RETURNING id
      )
    SELECT
      (SELECT id FROM existente LIMIT 1) AS existente_id,
      (SELECT usuario_id FROM existente LIMIT 1) AS existente_usuario_id,
      (SELECT tipo_jogo FROM existente LIMIT 1) AS existente_tipo_jogo,
      u.id AS usuario_encontrado_id,
      u.ativo AS usuario_ativo,
      u.saldo_bloqueado::text AS saldo_bloqueado,
      e.saldo_final::text AS saldo_final,
      r.id AS criada_id,
      r.criado_em AS criada_em,
      uu.id AS _upd_ok,
      la.id AS _la_ok
    FROM (SELECT 1) AS _base
    LEFT JOIN u_lock u ON true
    LEFT JOIN elig e ON true
    LEFT JOIN upd_u uu ON true
    LEFT JOIN ins_r r ON true
    LEFT JOIN ins_l_aposta la ON true;
  `;

  const linha = linhas[0];
  if (!linha) {
    throw new ErroAplicacao(
      'Erro interno ao registrar rodada.',
      500,
      'ERRO_INTERNO',
    );
  }

  if (linha.existente_id) {
    const conflitoUsuario = linha.existente_usuario_id !== opcoes.usuarioId;
    const conflitoTipo =
      opcoes.verificarTipoJogoNaIdempotencia &&
      linha.existente_tipo_jogo !== opcoes.tipoJogo;

    if (conflitoUsuario || conflitoTipo) {
      throw new ErroAplicacao(
        opcoes.mensagemConflitoIdempotencia ??
          'Chave de idempotência já utilizada por outro usuário.',
        409,
        opcoes.codigoConflitoIdempotencia ?? 'IDEMPOTENCIA_CONFLITO',
      );
    }

    const [rodadaExistente, usuarioAtual] = await Promise.all([
      prisma.rodadaJogo.findUnique({ where: { id: linha.existente_id } }),
      prisma.usuario.findUnique({
        where: { id: opcoes.usuarioId },
        select: { saldoDisponivel: true, saldoBloqueado: true },
      }),
    ]);

    if (!usuarioAtual) {
      throw new ErroAplicacao(
        'Usuário não encontrado.',
        404,
        'USUARIO_NAO_ENCONTRADO',
      );
    }
    if (!rodadaExistente) {
      throw new ErroAplicacao(
        'Rodada idempotente não encontrada.',
        404,
        'RODADA_NAO_ENCONTRADA',
      );
    }

    return {
      rodada: opcoes.mapearExistente(rodadaExistente),
      saldo: {
        saldoDisponivel: deCentavos(paraCentavos(usuarioAtual.saldoDisponivel)),
        saldoBloqueado: deCentavos(paraCentavos(usuarioAtual.saldoBloqueado)),
        moeda: 'BRL',
      },
      idempotente: true,
    };
  }

  if (!linha.usuario_encontrado_id) {
    throw new ErroAplicacao(
      'Usuário não encontrado.',
      404,
      'USUARIO_NAO_ENCONTRADO',
    );
  }

  if (!linha.usuario_ativo) {
    throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
  }

  if (!linha.criada_id || !linha.criada_em || linha.saldo_final === null) {
    throw new ErroAplicacao(
      opcoes.mensagemSaldoInsuficiente,
      422,
      'SALDO_INSUFICIENTE',
    );
  }

  const criadoEmIso =
    linha.criada_em instanceof Date
      ? linha.criada_em.toISOString()
      : new Date(linha.criada_em).toISOString();

  return {
    rodada: opcoes.construirNova({
      id: linha.criada_id,
      criadoEmIso,
      avaliacao,
    }),
    saldo: {
      saldoDisponivel: deCentavos(paraCentavos(linha.saldo_final)),
      saldoBloqueado: deCentavos(paraCentavos(linha.saldo_bloqueado ?? '0')),
      moeda: 'BRL',
    },
    idempotente: false,
  };
}
