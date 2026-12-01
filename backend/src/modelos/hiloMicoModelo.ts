import { randomUUID } from 'node:crypto';
import {
  PartidaHiLo as PartidaHiLoPrisma,
  Prisma,
  PrismaClient,
  RodadaJogo as RodadaPrisma,
} from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  avaliarPalpiteHiLo,
  calcularMultiplicadorHiLo,
  calcularOpcoesPalpiteHiLo,
  calcularValorPremioHiLoCentavos,
  CartaHiLo,
  decodificarCartaHiLo,
  JogadaHiLoRegistro,
  MAX_ACERTOS_HILO,
  MAX_PULOS_HILO,
  MULTIPLICADOR_MAXIMO_HILO,
  OpcaoPalpiteHiLo,
  PalpiteHiLo,
  validarPalpiteHiLo,
} from '../utilitarios/hiloMico';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';

export type StatusPartidaHiLoSistema =
  | 'EM_ANDAMENTO'
  | 'CASHOUT'
  | 'VITORIA_COMPLETA'
  | 'DERROTA_PALPITE';

export interface PartidaHiLoPublica {
  id: string;
  usuarioId: string;
  status: StatusPartidaHiLoSistema;
  valorApostado: number;
  cartaAtual: CartaHiLo;
  cartasReveladas: CartaHiLo[];
  jogadas: JogadaHiLoRegistro[];
  acertos: number;
  maxAcertos: number;
  pulosUsados: number;
  pulosRestantes: number;
  opcoesPalpite: {
    maior: OpcaoPalpiteHiLo;
    menor: OpcaoPalpiteHiLo;
  } | null;
  cartas: CartaHiLo[] | null;
  sementeVerificacao: string | null;
  hashPartida: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  valorPremioAtual: number;
  podeSacar: boolean;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}

export interface RodadaHiLoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'HILO_MICO';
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

export interface HiLoGerado {
  cartas: number[];
  sementeVerificacao: string;
  hashPartida: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
}

export interface ComandoIniciarHiLo {
  usuarioId: string;
  valorApostadoCentavos: number;
  chaveIdempotencia: string;
  gerarPartida: () => HiLoGerado;
}

export interface ComandoPalpiteHiLo {
  usuarioId: string;
  partidaId?: string;
  palpite: PalpiteHiLo;
}

export interface ComandoPularHiLo {
  usuarioId: string;
  partidaId?: string;
}

export interface ComandoCashoutHiLo {
  usuarioId: string;
  partidaId?: string;
}

export interface ResultadoAcaoHiLo {
  partida: PartidaHiLoPublica;
  rodada: RodadaHiLoRegistro | null;
  saldo: ResumoSaldo;
  idempotente?: boolean;
}

export interface RepositorioHiLo {
  obterPartidaAtiva(usuarioId: string): Promise<PartidaHiLoPublica | null>;
  iniciarPartida(comando: ComandoIniciarHiLo): Promise<ResultadoAcaoHiLo>;
  palpitar(comando: ComandoPalpiteHiLo): Promise<ResultadoAcaoHiLo>;
  pular(comando: ComandoPularHiLo): Promise<ResultadoAcaoHiLo>;
  realizarCashout(comando: ComandoCashoutHiLo): Promise<ResultadoAcaoHiLo>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaHiLoRegistro>>;
}

export function construirPartidaHiLoPublica(dados: {
  id: string;
  usuarioId: string;
  status: StatusPartidaHiLoSistema;
  valorApostadoCentavos: number;
  cartas: number[];
  jogadas: JogadaHiLoRegistro[];
  indiceCartaAtual: number;
  acertos: number;
  pulosUsados: number;
  probabilidadeAcumulada: number;
  sementeVerificacao: string;
  hashPartida: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  multiplicadorAtual: number;
  valorPremioCentavos: number;
  chaveIdempotencia: string;
  criadoEm: string;
  encerradaEm: string | null;
}): PartidaHiLoPublica {
  const emAndamento = dados.status === 'EM_ANDAMENTO';
  const indiceSeguro = Math.max(
    0,
    Math.min(dados.cartas.length - 1, dados.indiceCartaAtual),
  );
  const cartaAtualCodigo = dados.cartas[indiceSeguro] ?? 0;
  const cartaAtual = decodificarCartaHiLo(cartaAtualCodigo);
  const cartasReveladas = dados.cartas
    .slice(0, indiceSeguro + 1)
    .map(decodificarCartaHiLo);

  const opcoesPalpite = emAndamento
    ? calcularOpcoesPalpiteHiLo(
        cartaAtualCodigo,
        dados.probabilidadeAcumulada,
        dados.rtpTeoricoPercentual,
        dados.acertos,
      )
    : null;

  const valorPremioAtual = emAndamento
    ? dados.acertos === 0
      ? deCentavos(dados.valorApostadoCentavos)
      : deCentavos(
          calcularValorPremioHiLoCentavos(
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
    cartaAtual,
    cartasReveladas,
    jogadas: dados.jogadas,
    acertos: dados.acertos,
    maxAcertos: MAX_ACERTOS_HILO,
    pulosUsados: dados.pulosUsados,
    pulosRestantes: Math.max(0, MAX_PULOS_HILO - dados.pulosUsados),
    opcoesPalpite,
    cartas: emAndamento ? null : dados.cartas.map(decodificarCartaHiLo),
    sementeVerificacao: emAndamento ? null : dados.sementeVerificacao,
    hashPartida: dados.hashPartida,
    rtpTeoricoPercentual: dados.rtpTeoricoPercentual,
    margemCasaPercentual: dados.margemCasaPercentual,
    multiplicadorAtual: dados.multiplicadorAtual,
    valorPremioAtual,
    podeSacar: emAndamento && dados.acertos > 0,
    chaveIdempotencia: dados.chaveIdempotencia,
    criadoEm: dados.criadoEm,
    encerradaEm: dados.encerradaEm,
  };
}

function mapearPartidaPrisma(registro: PartidaHiLoPrisma): PartidaHiLoPublica {
  return construirPartidaHiLoPublica({
    id: registro.id,
    usuarioId: registro.usuarioId,
    status: registro.status,
    valorApostadoCentavos: paraCentavos(registro.valorApostado),
    cartas: Array.isArray(registro.cartasJson)
      ? (registro.cartasJson as number[])
      : [],
    jogadas: Array.isArray(registro.jogadasJson)
      ? (registro.jogadasJson as unknown as JogadaHiLoRegistro[])
      : [],
    indiceCartaAtual: registro.indiceCartaAtual,
    acertos: registro.acertos,
    pulosUsados: registro.pulosUsados,
    probabilidadeAcumulada: Number(registro.probabilidadeAcumulada.toString()),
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

function mapearRodadaHiLoPrisma(registro: RodadaPrisma): RodadaHiLoRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'HILO_MICO',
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
    partida: PartidaHiLoPrisma;
    usuarioId: string;
    saldoAtualCentavos: number;
    saldoBloqueadoCentavos: number;
    cartas: number[];
    jogadas: JogadaHiLoRegistro[];
    indiceCartaAtual: number;
    acertos: number;
    pulosUsados: number;
    probabilidadeAcumulada: number;
    statusFinal: 'CASHOUT' | 'VITORIA_COMPLETA';
    multiplicadorFinal: number;
  },
): Promise<ResultadoAcaoHiLo> {
  const {
    partida,
    usuarioId,
    saldoAtualCentavos,
    saldoBloqueadoCentavos,
    cartas,
    jogadas,
    indiceCartaAtual,
    acertos,
    pulosUsados,
    probabilidadeAcumulada,
    statusFinal,
    multiplicadorFinal,
  } = params;

  const valorApostadoCentavos = paraCentavos(partida.valorApostado);
  const valorPremioCentavos = calcularValorPremioHiLoCentavos(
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
        tipoJogo: 'HILO_MICO',
        valorApostado: formatarDecimalBrl(valorApostadoCentavos),
        multiplicadorAplicado: multiplicadorFinal.toFixed(4),
        valorPremio: formatarDecimalBrl(valorPremioCentavos),
        lucroLiquido: formatarDecimalBrl(lucroLiquidoCentavos),
        rtpTeoricoPercentual: rtp.toFixed(4),
        margemCasaPercentual: margem.toFixed(4),
        entradaApostaJson: {
          valorApostado: deCentavos(valorApostadoCentavos),
        } as Prisma.InputJsonValue,
        resultadoSorteioJson: {
          ganhou: true,
          status: statusFinal,
          acertos,
          pulosUsados,
          jogadas,
          cartas,
          hashPartida: partida.hashPartida,
          sementeVerificacao: partida.sementeVerificacao,
        } as unknown as Prisma.InputJsonValue,
        chaveIdempotencia: `hilo-mico:rodada:${partida.id}`,
      },
    }),
    tx.partidaHiLo.update({
      where: { id: partida.id },
      data: {
        status: statusFinal,
        jogadasJson: jogadas as unknown as Prisma.InputJsonValue,
        indiceCartaAtual,
        acertos,
        pulosUsados,
        probabilidadeAcumulada: probabilidadeAcumulada.toFixed(10),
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
                ? `Prêmio Hi-Lo do Mico (${acertos}/${MAX_ACERTOS_HILO} acertos — ${multiplicadorFinal}x)`
                : `Prêmio Hi-Lo do Mico (${acertos} acerto(s) — ${multiplicadorFinal}x)`,
            metadados: {
              rodadaId,
              partidaId: partida.id,
              status: statusFinal,
              acertos,
              pulosUsados,
              multiplicador: multiplicadorFinal,
            },
          },
        })
      : Promise.resolve(null),
  ]);

  return {
    partida: mapearPartidaPrisma(partidaAtualizada),
    rodada: mapearRodadaHiLoPrisma(rodada),
    saldo: {
      saldoDisponivel: deCentavos(saldoFinalCentavos),
      saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
      moeda: 'BRL',
    },
  };
}

interface LinhaIniciarHiLoCte {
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

interface LinhaUsuarioPartidaHiLo {
  usuario_ativo: boolean;
  saldo_disponivel: string;
  saldo_bloqueado: string;
  partida_id: string | null;
  partida_usuario_id: string | null;
  partida_status: StatusPartidaHiLoSistema | null;
  partida_valor_apostado: string | null;
  partida_cartas_json: unknown;
  partida_jogadas_json: unknown;
  partida_indice_carta_atual: number | null;
  partida_acertos: number | null;
  partida_pulos_usados: number | null;
  partida_probabilidade_acumulada: string | null;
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
 * Implementação transacional do repositório do Hi-Lo do Mico em Prisma v6.
 */
export function criarRepositorioHiLoPrisma(
  prisma: PrismaClient,
): RepositorioHiLo {
  async function travarUsuarioECarregarPartida(
    tx: Prisma.TransactionClient,
    usuarioId: string,
    partidaId?: string,
  ): Promise<{
    saldoAtualCentavos: number;
    saldoBloqueadoCentavos: number;
    partida: PartidaHiLoPrisma;
  }> {
    const partidaInformada = partidaId ?? null;
    const linhas = await tx.$queryRaw<LinhaUsuarioPartidaHiLo[]>`
      SELECT
        u.ativo AS usuario_ativo,
        u.saldo_disponivel::text AS saldo_disponivel,
        u.saldo_bloqueado::text AS saldo_bloqueado,
        p.id AS partida_id,
        p.usuario_id AS partida_usuario_id,
        p.status::text AS partida_status,
        p.valor_apostado::text AS partida_valor_apostado,
        p.cartas_json AS partida_cartas_json,
        p.jogadas_json AS partida_jogadas_json,
        p.indice_carta_atual AS partida_indice_carta_atual,
        p.acertos AS partida_acertos,
        p.pulos_usados AS partida_pulos_usados,
        p.probabilidade_acumulada::text AS partida_probabilidade_acumulada,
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
        FROM partidas_hilo ph
        WHERE (
          (${partidaInformada}::text IS NOT NULL AND ph.id = ${partidaInformada})
          OR (${partidaInformada}::text IS NULL AND ph.usuario_id = u.id AND ph.status = 'EM_ANDAMENTO'::status_partida_hilo)
        )
        ORDER BY ph.criado_em DESC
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
        'Nenhuma partida de Hi-Lo do Mico em andamento encontrada.',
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
        'Esta partida de Hi-Lo do Mico já foi encerrada.',
        409,
        'PARTIDA_JA_ENCERRADA',
      );
    }

    const partida = {
      id: linha.partida_id,
      usuarioId,
      status: linha.partida_status,
      valorApostado: new Prisma.Decimal(linha.partida_valor_apostado ?? '0'),
      cartasJson: linha.partida_cartas_json as Prisma.JsonValue,
      jogadasJson: linha.partida_jogadas_json as Prisma.JsonValue,
      indiceCartaAtual: linha.partida_indice_carta_atual ?? 0,
      acertos: linha.partida_acertos ?? 0,
      pulosUsados: linha.partida_pulos_usados ?? 0,
      probabilidadeAcumulada: new Prisma.Decimal(
        linha.partida_probabilidade_acumulada ?? '1',
      ),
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
    } as PartidaHiLoPrisma;

    return {
      saldoAtualCentavos: paraCentavos(linha.saldo_disponivel),
      saldoBloqueadoCentavos: paraCentavos(linha.saldo_bloqueado),
      partida,
    };
  }

  return {
    async obterPartidaAtiva(usuarioId) {
      const partida = await prisma.partidaHiLo.findFirst({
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
      const cartasStr = JSON.stringify(gerada.cartas);
      const rtpStr = gerada.rtpTeoricoPercentual.toFixed(4);
      const margemStr = gerada.margemCasaPercentual.toFixed(4);
      const metaApostaStr = JSON.stringify({
        partidaId,
        tipoJogo: 'HILO_MICO',
        hashPartida: gerada.hashPartida,
      });
      const descricaoAposta = 'Débito de aposta no Hi-Lo do Mico';

      const linhas = await prisma.$queryRaw<LinhaIniciarHiLoCte[]>`
        WITH
          existente AS (
            SELECT id, usuario_id
            FROM partidas_hilo
            WHERE chave_idempotencia = ${comando.chaveIdempotencia}
            LIMIT 1
          ),
          ativa AS (
            SELECT EXISTS(
              SELECT 1
              FROM partidas_hilo
              WHERE usuario_id = ${comando.usuarioId}
                AND status = 'EM_ANDAMENTO'::status_partida_hilo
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
            INSERT INTO partidas_hilo (
              id, usuario_id, status, valor_apostado,
              cartas_json, jogadas_json, indice_carta_atual, acertos, pulos_usados,
              probabilidade_acumulada, semente_verificacao, hash_partida,
              rtp_teorico_percentual, margem_casa_percentual,
              multiplicador_atual, valor_premio, chave_idempotencia
            )
            SELECT
              ${partidaId},
              elig.id,
              'EM_ANDAMENTO'::status_partida_hilo,
              ${apostaBrl}::numeric(18,2),
              ${cartasStr}::jsonb,
              '[]'::jsonb,
              0,
              0,
              0,
              1.0000000000::numeric(14,10),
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
              'hilo-mico:aposta:' || ins_p.id,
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
          'Erro ao iniciar Hi-Lo do Mico.',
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
          prisma.partidaHiLo.findUnique({ where: { id: linha.existente_id } }),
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
          rodada: rodadaExistente ? mapearRodadaHiLoPrisma(rodadaExistente) : null,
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
          'Você já possui uma partida de Hi-Lo do Mico em andamento. Conclua ou saque antes de iniciar outra.',
          409,
          'PARTIDA_EM_ANDAMENTO',
        );
      }
      if (!linha.criada_id || !linha.criada_em || linha.saldo_final === null) {
        throw new ErroAplicacao(
          'Saldo disponível insuficiente para iniciar o Hi-Lo do Mico.',
          422,
          'SALDO_INSUFICIENTE',
        );
      }

      const criadoEmIso =
        linha.criada_em instanceof Date
          ? linha.criada_em.toISOString()
          : new Date(linha.criada_em).toISOString();

      return {
        partida: construirPartidaHiLoPublica({
          id: linha.criada_id,
          usuarioId: comando.usuarioId,
          status: 'EM_ANDAMENTO',
          valorApostadoCentavos: comando.valorApostadoCentavos,
          cartas: gerada.cartas,
          jogadas: [],
          indiceCartaAtual: 0,
          acertos: 0,
          pulosUsados: 0,
          probabilidadeAcumulada: 1,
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

    async palpitar(comando) {
      validarPalpiteHiLo(comando.palpite);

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

        const cartas = Array.isArray(partida.cartasJson)
          ? (partida.cartasJson as number[])
          : [];
        const jogadas = Array.isArray(partida.jogadasJson)
          ? (partida.jogadasJson as unknown as JogadaHiLoRegistro[])
          : [];
        const indiceAtual = partida.indiceCartaAtual;

        if (
          partida.acertos >= MAX_ACERTOS_HILO ||
          indiceAtual + 1 >= cartas.length
        ) {
          throw new ErroAplicacao(
            'Todas as jogadas desta partida já foram concluídas.',
            409,
            'PARTIDA_JA_ENCERRADA',
          );
        }

        const codigoAtual = cartas[indiceAtual]!;
        const codigoProximo = cartas[indiceAtual + 1]!;
        const cartaAtual = decodificarCartaHiLo(codigoAtual);
        const cartaNova = decodificarCartaHiLo(codigoProximo);

        const avaliacao = avaliarPalpiteHiLo(
          cartaAtual.valor,
          cartaNova.valor,
          comando.palpite,
        );

        const valorApostadoCentavos = paraCentavos(partida.valorApostado);
        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const margem = Number(partida.margemCasaPercentual.toString());
        const probAtual = Number(partida.probabilidadeAcumulada.toString());

        if (!avaliacao.acertou) {
          const novoIndice = indiceAtual + 1;
          const novasJogadas: JogadaHiLoRegistro[] = [
            ...jogadas,
            {
              indicePasso: jogadas.length + 1,
              tipo: comando.palpite,
              cartaAnterior: codigoAtual,
              cartaNova: codigoProximo,
              acertou: false,
              probabilidadePasso: avaliacao.probabilidadePasso,
              multiplicadorApos: 0,
            },
          ];

          const agora = new Date();
          const rodadaId = randomUUID();
          const [rodada, partidaAtualizada] = await Promise.all([
            tx.rodadaJogo.create({
              data: {
                id: rodadaId,
                usuarioId: comando.usuarioId,
                tipoJogo: 'HILO_MICO',
                valorApostado: formatarDecimalBrl(valorApostadoCentavos),
                multiplicadorAplicado: '0.0000',
                valorPremio: '0.00',
                lucroLiquido: formatarDecimalBrl(-valorApostadoCentavos),
                rtpTeoricoPercentual: rtp.toFixed(4),
                margemCasaPercentual: margem.toFixed(4),
                entradaApostaJson: {
                  valorApostado: deCentavos(valorApostadoCentavos),
                } as Prisma.InputJsonValue,
                resultadoSorteioJson: {
                  ganhou: false,
                  status: 'DERROTA_PALPITE',
                  acertos: partida.acertos,
                  pulosUsados: partida.pulosUsados,
                  jogadas: novasJogadas,
                  cartas,
                  hashPartida: partida.hashPartida,
                  sementeVerificacao: partida.sementeVerificacao,
                } as unknown as Prisma.InputJsonValue,
                chaveIdempotencia: `hilo-mico:rodada:${partida.id}`,
              },
            }),
            tx.partidaHiLo.update({
              where: { id: partida.id },
              data: {
                status: 'DERROTA_PALPITE',
                jogadasJson: novasJogadas as unknown as Prisma.InputJsonValue,
                indiceCartaAtual: novoIndice,
                multiplicadorAtual: '0.0000',
                valorPremio: '0.00',
                rodadaJogoId: rodadaId,
                encerradaEm: agora,
              },
            }),
          ]);

          return {
            partida: mapearPartidaPrisma(partidaAtualizada),
            rodada: mapearRodadaHiLoPrisma(rodada),
            saldo: {
              saldoDisponivel: deCentavos(saldoAtualCentavos),
              saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
              moeda: 'BRL',
            },
          };
        }

        const novosAcertos = partida.acertos + 1;
        const novoIndice = indiceAtual + 1;
        const novaProbAcumulada = Number(
          (probAtual * avaliacao.probabilidadePasso).toFixed(10),
        );
        const novoMultiplicador = calcularMultiplicadorHiLo(
          novaProbAcumulada,
          novosAcertos,
          rtp,
        );
        const novoPremioCentavos = calcularValorPremioHiLoCentavos(
          valorApostadoCentavos,
          novoMultiplicador,
        );

        const novasJogadas: JogadaHiLoRegistro[] = [
          ...jogadas,
          {
            indicePasso: jogadas.length + 1,
            tipo: comando.palpite,
            cartaAnterior: codigoAtual,
            cartaNova: codigoProximo,
            acertou: true,
            probabilidadePasso: avaliacao.probabilidadePasso,
            multiplicadorApos: novoMultiplicador,
          },
        ];

        if (
          novosAcertos >= MAX_ACERTOS_HILO ||
          novoMultiplicador >= MULTIPLICADOR_MAXIMO_HILO
        ) {
          return encerrarPartidaComPremioPrisma(tx, {
            partida,
            usuarioId: comando.usuarioId,
            saldoAtualCentavos,
            saldoBloqueadoCentavos,
            cartas,
            jogadas: novasJogadas,
            indiceCartaAtual: novoIndice,
            acertos: novosAcertos,
            pulosUsados: partida.pulosUsados,
            probabilidadeAcumulada: novaProbAcumulada,
            statusFinal: 'VITORIA_COMPLETA',
            multiplicadorFinal: novoMultiplicador,
          });
        }

        const partidaAtualizada = await tx.partidaHiLo.update({
          where: { id: partida.id },
          data: {
            jogadasJson: novasJogadas as unknown as Prisma.InputJsonValue,
            indiceCartaAtual: novoIndice,
            acertos: novosAcertos,
            probabilidadeAcumulada: novaProbAcumulada.toFixed(10),
            multiplicadorAtual: novoMultiplicador.toFixed(4),
            valorPremio: formatarDecimalBrl(novoPremioCentavos),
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

    async pular(comando) {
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

        if (partida.pulosUsados >= MAX_PULOS_HILO) {
          throw new ErroAplicacao(
            `Você já atingiu o limite de ${MAX_PULOS_HILO} pulos nesta partida.`,
            400,
            'LIMITE_PULOS_ATINGIDO',
          );
        }

        const cartas = Array.isArray(partida.cartasJson)
          ? (partida.cartasJson as number[])
          : [];
        const jogadas = Array.isArray(partida.jogadasJson)
          ? (partida.jogadasJson as unknown as JogadaHiLoRegistro[])
          : [];
        const indiceAtual = partida.indiceCartaAtual;

        if (indiceAtual + 1 >= cartas.length) {
          throw new ErroAplicacao(
            'Não há mais cartas disponíveis nesta sequência.',
            409,
            'PARTIDA_JA_ENCERRADA',
          );
        }

        const codigoAtual = cartas[indiceAtual]!;
        const codigoProximo = cartas[indiceAtual + 1]!;
        const multiplicadorAtual = Number(partida.multiplicadorAtual.toString());

        const novasJogadas: JogadaHiLoRegistro[] = [
          ...jogadas,
          {
            indicePasso: jogadas.length + 1,
            tipo: 'PULAR',
            cartaAnterior: codigoAtual,
            cartaNova: codigoProximo,
            acertou: true,
            probabilidadePasso: 1,
            multiplicadorApos: multiplicadorAtual,
          },
        ];

        const partidaAtualizada = await tx.partidaHiLo.update({
          where: { id: partida.id },
          data: {
            jogadasJson: novasJogadas as unknown as Prisma.InputJsonValue,
            indiceCartaAtual: indiceAtual + 1,
            pulosUsados: partida.pulosUsados + 1,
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

        if (partida.acertos < 1) {
          throw new ErroAplicacao(
            'Faça ao menos 1 acerto antes de sacar.',
            400,
            'SEM_ACERTOS_PARA_SAQUE',
          );
        }

        const cartas = Array.isArray(partida.cartasJson)
          ? (partida.cartasJson as number[])
          : [];
        const jogadas = Array.isArray(partida.jogadasJson)
          ? (partida.jogadasJson as unknown as JogadaHiLoRegistro[])
          : [];
        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const probAtual = Number(partida.probabilidadeAcumulada.toString());
        const multiplicadorFinal = calcularMultiplicadorHiLo(
          probAtual,
          partida.acertos,
          rtp,
        );

        return encerrarPartidaComPremioPrisma(tx, {
          partida,
          usuarioId: comando.usuarioId,
          saldoAtualCentavos,
          saldoBloqueadoCentavos,
          cartas,
          jogadas,
          indiceCartaAtual: partida.indiceCartaAtual,
          acertos: partida.acertos,
          pulosUsados: partida.pulosUsados,
          probabilidadeAcumulada: probAtual,
          statusFinal: 'CASHOUT',
          multiplicadorFinal,
        });
      });
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;
      const onde = {
        usuarioId,
        tipoJogo: 'HILO_MICO' as const,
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
        itens: registros.map(mapearRodadaHiLoPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
