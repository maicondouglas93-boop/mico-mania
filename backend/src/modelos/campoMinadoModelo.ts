import { randomUUID } from 'node:crypto';
import { Prisma, PrismaClient, RodadaJogo as RodadaPrisma, PartidaCampoMinado as PartidaPrisma } from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  calcularMultiplicadorCampoMinado,
  calcularValorPremioCampoMinadoCentavos,
  TOTAL_CELULAS_CAMPO_MINADO,
} from '../utilitarios/campoMinado';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';

export type StatusPartidaCampoMinadoSistema =
  | 'EM_ANDAMENTO'
  | 'CASHOUT'
  | 'VITORIA_COMPLETA'
  | 'DERROTA_MINA';

export interface PartidaCampoMinadoPublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaCampoMinadoSistema;
  valorApostado: number;
  quantidadeMinas: number;
  celulasReveladas: number[];
  celulaMinaAtingida: number | null;
  posicoesMinas: number[] | null;
  sementeVerificacao: string | null;
  hashTabuleiro: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  proximoMultiplicador: number | null;
  valorPremioAtual: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaCampoMinadoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'CAMPO_MINADO';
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

export interface TabuleiroCampoMinadoGerado {
  posicoesMinas: number[];
  sementeVerificacao: string;
  hashTabuleiro: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export interface ComandoIniciarCampoMinado {
  usuarioId: string;
  valorApostadoCentavos: number;
  quantidadeMinas: number;
  chaveIdempotencia: string;
  gerarTabuleiro: () => TabuleiroCampoMinadoGerado;
}

export interface ComandoRevelarCampoMinado {
  usuarioId: string;
  partidaId?: string;
  posicao: number;
}

export interface ComandoCashoutCampoMinado {
  usuarioId: string;
  partidaId?: string;
}

export interface ResultadoAcaoCampoMinado {
  partida: PartidaCampoMinadoPublica;
  rodada: RodadaCampoMinadoRegistro | null;
  saldo: ResumoSaldo;
  idempotente?: boolean;
}

export interface RepositorioCampoMinado {
  obterPartidaAtiva(usuarioId: string): Promise<PartidaCampoMinadoPublica | null>;
  iniciarPartida(comando: ComandoIniciarCampoMinado): Promise<ResultadoAcaoCampoMinado>;
  revelarCelula(comando: ComandoRevelarCampoMinado): Promise<ResultadoAcaoCampoMinado>;
  realizarCashout(comando: ComandoCashoutCampoMinado): Promise<ResultadoAcaoCampoMinado>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaCampoMinadoRegistro>>;
}

export function construirPartidaCampoMinadoPublica(dados: {
  id: string;
  usuarioId: string;
  status: StatusPartidaCampoMinadoSistema;
  valorApostadoCentavos: number;
  quantidadeMinas: number;
  posicoesMinas: number[];
  celulasReveladas: number[];
  celulaMinaAtingida: number | null;
  sementeVerificacao: string;
  hashTabuleiro: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  valorPremioCentavos: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}): PartidaCampoMinadoPublica {
  const emAndamento = dados.status === 'EM_ANDAMENTO';
  const maximoGemas = TOTAL_CELULAS_CAMPO_MINADO - dados.quantidadeMinas;
  const proximoMultiplicador =
    emAndamento && dados.celulasReveladas.length < maximoGemas
      ? calcularMultiplicadorCampoMinado(
          dados.quantidadeMinas,
          dados.celulasReveladas.length + 1,
          dados.rtpTeoricoPercentual,
        )
      : null;

  const valorPremioAtual = emAndamento
    ? dados.celulasReveladas.length === 0
      ? deCentavos(dados.valorApostadoCentavos)
      : deCentavos(
          calcularValorPremioCampoMinadoCentavos(
            dados.valorApostadoCentavos,
            dados.multiplicadorAtual,
          ),
        )
    : deCentavos(dados.valorPremioCentavos);

  return {
    id: dados.id,
    usuarioId: dados.usuarioId,
    status: dados.status,
    valorApostado: deCentavos(dados.valorApostadoCentavos),
    quantidadeMinas: dados.quantidadeMinas,
    celulasReveladas: dados.celulasReveladas,
    celulaMinaAtingida: dados.celulaMinaAtingida,
    posicoesMinas: emAndamento ? null : dados.posicoesMinas,
    sementeVerificacao: emAndamento ? null : dados.sementeVerificacao,
    hashTabuleiro: dados.hashTabuleiro,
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

function mapearPartidaPrisma(registro: PartidaPrisma): PartidaCampoMinadoPublica {
  return construirPartidaCampoMinadoPublica({
    id: registro.id,
    usuarioId: registro.usuarioId,
    status: registro.status,
    valorApostadoCentavos: paraCentavos(registro.valorApostado),
    quantidadeMinas: registro.quantidadeMinas,
    posicoesMinas: Array.isArray(registro.posicoesMinasJson)
      ? (registro.posicoesMinasJson as number[])
      : [],
    celulasReveladas: Array.isArray(registro.celulasReveladasJson)
      ? (registro.celulasReveladasJson as number[])
      : [],
    celulaMinaAtingida: registro.celulaMinaAtingida,
    sementeVerificacao: registro.sementeVerificacao,
    hashTabuleiro: registro.hashTabuleiro,
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    multiplicadorAtual: Number(registro.multiplicadorAtual.toString()),
    valorPremioCentavos: paraCentavos(registro.valorPremio),
    chaveIdempotencia: registro.chaveIdempotencia,
    criadoEm: registro.criadoEm.toISOString(),
    encerradaEm: registro.encerradaEm ? registro.encerradaEm.toISOString() : null,
  });
}

function mapearRodadaCampoMinadoPrisma(
  registro: RodadaPrisma,
): RodadaCampoMinadoRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'CAMPO_MINADO',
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
    celulasReveladas: number[];
    posicoesMinas: number[];
    statusFinal: 'CASHOUT' | 'VITORIA_COMPLETA';
    multiplicadorFinal: number;
  },
): Promise<ResultadoAcaoCampoMinado> {
  const {
    partida,
    usuarioId,
    saldoAtualCentavos,
    saldoBloqueadoCentavos,
    celulasReveladas,
    posicoesMinas,
    statusFinal,
    multiplicadorFinal,
  } = params;

  const valorApostadoCentavos = paraCentavos(partida.valorApostado);
  const valorPremioCentavos = calcularValorPremioCampoMinadoCentavos(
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
        tipoJogo: 'CAMPO_MINADO',
        valorApostado: formatarDecimalBrl(valorApostadoCentavos),
        multiplicadorAplicado: multiplicadorFinal.toFixed(4),
        valorPremio: formatarDecimalBrl(valorPremioCentavos),
        lucroLiquido: formatarDecimalBrl(lucroLiquidoCentavos),
        rtpTeoricoPercentual: rtp.toFixed(4),
        margemCasaPercentual: margem.toFixed(4),
        entradaApostaJson: {
          valorApostado: deCentavos(valorApostadoCentavos),
          quantidadeMinas: partida.quantidadeMinas,
        } as Prisma.InputJsonValue,
        resultadoSorteioJson: {
          ganhou: true,
          status: statusFinal,
          quantidadeMinas: partida.quantidadeMinas,
          gemasReveladas: celulasReveladas.length,
          celulasReveladas,
          posicoesMinas,
          celulaMinaAtingida: null,
          hashTabuleiro: partida.hashTabuleiro,
          sementeVerificacao: partida.sementeVerificacao,
        } as unknown as Prisma.InputJsonValue,
        chaveIdempotencia: `campo-minado:rodada:${partida.id}`,
      },
    }),
    tx.partidaCampoMinado.update({
      where: { id: partida.id },
      data: {
        status: statusFinal,
        celulasReveladasJson: celulasReveladas as unknown as Prisma.InputJsonValue,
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
                ? `Prêmio Campo Minado 5x5 (Tabuleiro completo — ${multiplicadorFinal}x)`
                : `Prêmio Campo Minado 5x5 (${celulasReveladas.length} gema(s) — ${multiplicadorFinal}x)`,
            metadados: {
              rodadaId,
              partidaId: partida.id,
              status: statusFinal,
              quantidadeMinas: partida.quantidadeMinas,
              gemasReveladas: celulasReveladas.length,
              multiplicador: multiplicadorFinal,
            },
          },
        })
      : Promise.resolve(null),
  ]);

  return {
    partida: mapearPartidaPrisma(partidaAtualizada),
    rodada: mapearRodadaCampoMinadoPrisma(rodada),
    saldo: {
      saldoDisponivel: deCentavos(saldoFinalCentavos),
      saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
      moeda: 'BRL',
    },
  };
}

interface LinhaIniciarCampoMinadoCte {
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

interface LinhaUsuarioPartidaCampoMinado {
  usuario_ativo: boolean;
  saldo_disponivel: string;
  saldo_bloqueado: string;
  partida_id: string | null;
  partida_usuario_id: string | null;
  partida_status: StatusPartidaCampoMinadoSistema | null;
  partida_valor_apostado: string | null;
  partida_quantidade_minas: number | null;
  partida_posicoes_minas_json: unknown;
  partida_celulas_reveladas_json: unknown;
  partida_celula_mina_atingida: number | null;
  partida_semente_verificacao: string | null;
  partida_hash_tabuleiro: string | null;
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
 * Implementação transacional do repositório do Campo Minado 5x5 em Prisma v6.
 */
export function criarRepositorioCampoMinadoPrisma(
  prisma: PrismaClient,
): RepositorioCampoMinado {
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
    const linhas = await tx.$queryRaw<LinhaUsuarioPartidaCampoMinado[]>`
      SELECT
        u.ativo AS usuario_ativo,
        u.saldo_disponivel::text AS saldo_disponivel,
        u.saldo_bloqueado::text AS saldo_bloqueado,
        p.id AS partida_id,
        p.usuario_id AS partida_usuario_id,
        p.status::text AS partida_status,
        p.valor_apostado::text AS partida_valor_apostado,
        p.quantidade_minas AS partida_quantidade_minas,
        p.posicoes_minas_json AS partida_posicoes_minas_json,
        p.celulas_reveladas_json AS partida_celulas_reveladas_json,
        p.celula_mina_atingida AS partida_celula_mina_atingida,
        p.semente_verificacao AS partida_semente_verificacao,
        p.hash_tabuleiro AS partida_hash_tabuleiro,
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
        FROM partidas_campo_minado pm
        WHERE (
          (${partidaInformada}::text IS NOT NULL AND pm.id = ${partidaInformada})
          OR (${partidaInformada}::text IS NULL AND pm.usuario_id = u.id AND pm.status = 'EM_ANDAMENTO'::status_partida_campo_minado)
        )
        ORDER BY pm.criado_em DESC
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
        'Nenhuma partida de Campo Minado em andamento encontrada.',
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
        'Esta partida de Campo Minado já foi encerrada.',
        409,
        'PARTIDA_JA_ENCERRADA',
      );
    }

    const partida = {
      id: linha.partida_id,
      usuarioId,
      status: linha.partida_status,
      valorApostado: new Prisma.Decimal(linha.partida_valor_apostado ?? '0'),
      quantidadeMinas: Number(linha.partida_quantidade_minas ?? 0),
      posicoesMinasJson: linha.partida_posicoes_minas_json as Prisma.JsonValue,
      celulasReveladasJson: linha.partida_celulas_reveladas_json as Prisma.JsonValue,
      celulaMinaAtingida: linha.partida_celula_mina_atingida,
      sementeVerificacao: linha.partida_semente_verificacao ?? '',
      hashTabuleiro: linha.partida_hash_tabuleiro ?? '',
      rtpTeoricoPercentual: new Prisma.Decimal(linha.partida_rtp ?? '95'),
      margemCasaPercentual: new Prisma.Decimal(linha.partida_margem ?? '5'),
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
      const partida = await prisma.partidaCampoMinado.findFirst({
        where: { usuarioId, status: 'EM_ANDAMENTO' },
        orderBy: { criadoEm: 'desc' },
      });

      return partida ? mapearPartidaPrisma(partida) : null;
    },

    async iniciarPartida(comando) {
      const tabuleiro = comando.gerarTabuleiro();
      const partidaId = randomUUID();
      const ledgerId = randomUUID();
      const apostaBrl = formatarDecimalBrl(comando.valorApostadoCentavos);
      const debitoBrl = formatarDecimalBrl(-comando.valorApostadoCentavos);
      const posicoesMinasStr = JSON.stringify(tabuleiro.posicoesMinas);
      const rtpStr = tabuleiro.rtpTeoricoPercentual.toFixed(4);
      const margemStr = tabuleiro.margemCasaPercentual.toFixed(4);
      const metaApostaStr = JSON.stringify({
        partidaId,
        tipoJogo: 'CAMPO_MINADO',
        quantidadeMinas: comando.quantidadeMinas,
        hashTabuleiro: tabuleiro.hashTabuleiro,
      });
      const descricaoAposta = `Débito de aposta no Campo Minado 5x5 (${comando.quantidadeMinas} mina(s))`;

      const linhas = await prisma.$queryRaw<LinhaIniciarCampoMinadoCte[]>`
        WITH
          existente AS (
            SELECT id, usuario_id
            FROM partidas_campo_minado
            WHERE chave_idempotencia = ${comando.chaveIdempotencia}
            LIMIT 1
          ),
          ativa AS (
            SELECT EXISTS(
              SELECT 1
              FROM partidas_campo_minado
              WHERE usuario_id = ${comando.usuarioId}
                AND status = 'EM_ANDAMENTO'::status_partida_campo_minado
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
            INSERT INTO partidas_campo_minado (
              id, usuario_id, status, valor_apostado, quantidade_minas,
              posicoes_minas_json, celulas_reveladas_json, semente_verificacao,
              hash_tabuleiro, rtp_teorico_percentual, margem_casa_percentual,
              multiplicador_atual, valor_premio, chave_idempotencia
            )
            SELECT
              ${partidaId},
              elig.id,
              'EM_ANDAMENTO'::status_partida_campo_minado,
              ${apostaBrl}::numeric(18,2),
              ${comando.quantidadeMinas},
              ${posicoesMinasStr}::jsonb,
              '[]'::jsonb,
              ${tabuleiro.sementeVerificacao},
              ${tabuleiro.hashTabuleiro},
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
              'campo-minado:aposta:' || ins_p.id,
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
        throw new ErroAplicacao('Erro ao iniciar Campo Minado.', 500, 'ERRO_INTERNO');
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
          prisma.partidaCampoMinado.findUnique({ where: { id: linha.existente_id } }),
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
          rodada: rodadaExistente ? mapearRodadaCampoMinadoPrisma(rodadaExistente) : null,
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
          'Você já possui uma partida de Campo Minado em andamento. Conclua ou faça cashout antes de iniciar outra.',
          409,
          'PARTIDA_EM_ANDAMENTO',
        );
      }
      if (!linha.criada_id || !linha.criada_em || linha.saldo_final === null) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para iniciar o Campo Minado.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const criadoEmIso =
        linha.criada_em instanceof Date
          ? linha.criada_em.toISOString()
          : new Date(linha.criada_em).toISOString();

      return {
        partida: construirPartidaCampoMinadoPublica({
          id: linha.criada_id,
          usuarioId: comando.usuarioId,
          status: 'EM_ANDAMENTO',
          valorApostadoCentavos: comando.valorApostadoCentavos,
          quantidadeMinas: comando.quantidadeMinas,
          posicoesMinas: tabuleiro.posicoesMinas,
          celulasReveladas: [],
          celulaMinaAtingida: null,
          sementeVerificacao: tabuleiro.sementeVerificacao,
          hashTabuleiro: tabuleiro.hashTabuleiro,
          rtpTeoricoPercentual: tabuleiro.rtpTeoricoPercentual,
          margemCasaPercentual: tabuleiro.margemCasaPercentual,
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

    async revelarCelula(comando) {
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

        const posicoesMinas = Array.isArray(partida.posicoesMinasJson)
          ? (partida.posicoesMinasJson as number[])
          : [];
        const celulasReveladas = Array.isArray(partida.celulasReveladasJson)
          ? (partida.celulasReveladasJson as number[])
          : [];

        if (celulasReveladas.includes(comando.posicao)) {
          throw new ErroAplicacao(
            'Esta casa do tabuleiro já foi revelada.',
            409,
            'CELULA_JA_REVELADA',
          );
        }

        const valorApostadoCentavos = paraCentavos(partida.valorApostado);
        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const margem = Number(partida.margemCasaPercentual.toString());

        if (posicoesMinas.includes(comando.posicao)) {
          const agora = new Date();
          const rodadaId = randomUUID();
          const [rodada, partidaAtualizada] = await Promise.all([
            tx.rodadaJogo.create({
              data: {
                id: rodadaId,
                usuarioId: comando.usuarioId,
                tipoJogo: 'CAMPO_MINADO',
                valorApostado: formatarDecimalBrl(valorApostadoCentavos),
                multiplicadorAplicado: '0.0000',
                valorPremio: '0.00',
                lucroLiquido: formatarDecimalBrl(-valorApostadoCentavos),
                rtpTeoricoPercentual: rtp.toFixed(4),
                margemCasaPercentual: margem.toFixed(4),
                entradaApostaJson: {
                  valorApostado: deCentavos(valorApostadoCentavos),
                  quantidadeMinas: partida.quantidadeMinas,
                } as Prisma.InputJsonValue,
                resultadoSorteioJson: {
                  ganhou: false,
                  status: 'DERROTA_MINA',
                  quantidadeMinas: partida.quantidadeMinas,
                  gemasReveladas: celulasReveladas.length,
                  celulasReveladas,
                  posicoesMinas,
                  celulaMinaAtingida: comando.posicao,
                  hashTabuleiro: partida.hashTabuleiro,
                  sementeVerificacao: partida.sementeVerificacao,
                } as unknown as Prisma.InputJsonValue,
                chaveIdempotencia: `campo-minado:rodada:${partida.id}`,
              },
            }),
            tx.partidaCampoMinado.update({
              where: { id: partida.id },
              data: {
                status: 'DERROTA_MINA',
                celulaMinaAtingida: comando.posicao,
                multiplicadorAtual: '0.0000',
                valorPremio: '0.00',
                rodadaJogoId: rodadaId,
                encerradaEm: agora,
              },
            }),
          ]);

          return {
            partida: mapearPartidaPrisma(partidaAtualizada),
            rodada: mapearRodadaCampoMinadoPrisma(rodada),
            saldo: {
              saldoDisponivel: deCentavos(saldoAtualCentavos),
              saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
              moeda: 'BRL',
            },
          };
        }

        const novasReveladas = [...celulasReveladas, comando.posicao];
        const novoMultiplicador = calcularMultiplicadorCampoMinado(
          partida.quantidadeMinas,
          novasReveladas.length,
          rtp,
        );
        const maximoGemas = TOTAL_CELULAS_CAMPO_MINADO - partida.quantidadeMinas;

        if (novasReveladas.length >= maximoGemas) {
          return encerrarPartidaComPremioPrisma(tx, {
            partida,
            usuarioId: comando.usuarioId,
            saldoAtualCentavos,
            saldoBloqueadoCentavos,
            celulasReveladas: novasReveladas,
            posicoesMinas,
            statusFinal: 'VITORIA_COMPLETA',
            multiplicadorFinal: novoMultiplicador,
          });
        }

        const partidaAtualizada = await tx.partidaCampoMinado.update({
          where: { id: partida.id },
          data: {
            celulasReveladasJson: novasReveladas as unknown as Prisma.InputJsonValue,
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

        const posicoesMinas = Array.isArray(partida.posicoesMinasJson)
          ? (partida.posicoesMinasJson as number[])
          : [];
        const celulasReveladas = Array.isArray(partida.celulasReveladasJson)
          ? (partida.celulasReveladasJson as number[])
          : [];

        if (celulasReveladas.length < 1) {
          throw new ErroAplicacao(
            'Revele ao menos 1 casa segura antes de realizar o cashout.',
            422,
            'NENHUMA_CELULA_REVELADA',
          );
        }

        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const multiplicadorFinal = calcularMultiplicadorCampoMinado(
          partida.quantidadeMinas,
          celulasReveladas.length,
          rtp,
        );

        return encerrarPartidaComPremioPrisma(tx, {
          partida,
          usuarioId: comando.usuarioId,
          saldoAtualCentavos,
          saldoBloqueadoCentavos,
          celulasReveladas,
          posicoesMinas,
          statusFinal: 'CASHOUT',
          multiplicadorFinal,
        });
      });
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;
      const onde = {
        usuarioId,
        tipoJogo: 'CAMPO_MINADO' as const,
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
        itens: registros.map(mapearRodadaCampoMinadoPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
