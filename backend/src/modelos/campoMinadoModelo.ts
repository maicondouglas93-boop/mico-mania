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

  await tx.usuario.update({
    where: { id: usuarioId },
    data: {
      saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
    },
  });

  const rodada = await tx.rodadaJogo.create({
    data: {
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
  });

  const partidaAtualizada = await tx.partidaCampoMinado.update({
    where: { id: partida.id },
    data: {
      status: statusFinal,
      celulasReveladasJson: celulasReveladas as unknown as Prisma.InputJsonValue,
      multiplicadorAtual: multiplicadorFinal.toFixed(4),
      valorPremio: formatarDecimalBrl(valorPremioCentavos),
      rodadaJogoId: rodada.id,
      encerradaEm: agora,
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
        descricao:
          statusFinal === 'VITORIA_COMPLETA'
            ? `Prêmio Campo Minado 5x5 (Tabuleiro completo — ${multiplicadorFinal}x)`
            : `Prêmio Campo Minado 5x5 (${celulasReveladas.length} gema(s) — ${multiplicadorFinal}x)`,
        metadados: {
          rodadaId: rodada.id,
          partidaId: partida.id,
          status: statusFinal,
          quantidadeMinas: partida.quantidadeMinas,
          gemasReveladas: celulasReveladas.length,
          multiplicador: multiplicadorFinal,
        },
      },
    });
  }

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

/**
 * Implementação transacional do repositório do Campo Minado 5x5 em Prisma v6.
 */
export function criarRepositorioCampoMinadoPrisma(
  prisma: PrismaClient,
): RepositorioCampoMinado {
  async function buscarPartidaParaAcao(
    tx: Prisma.TransactionClient,
    usuarioId: string,
    partidaId?: string,
  ): Promise<PartidaPrisma> {
    const partida = partidaId
      ? await tx.partidaCampoMinado.findUnique({ where: { id: partidaId } })
      : await tx.partidaCampoMinado.findFirst({
          where: { usuarioId, status: 'EM_ANDAMENTO' },
          orderBy: { criadoEm: 'desc' },
        });

    if (!partida) {
      throw new ErroAplicacao(
        'Nenhuma partida de Campo Minado em andamento encontrada.',
        404,
        'PARTIDA_NAO_ENCONTRADA',
      );
    }

    if (partida.usuarioId !== usuarioId) {
      throw new ErroAplicacao(
        'Você não tem permissão para acessar esta partida.',
        403,
        'ACESSO_NEGADO',
      );
    }

    if (partida.status !== 'EM_ANDAMENTO') {
      throw new ErroAplicacao(
        'Esta partida de Campo Minado já foi encerrada.',
        409,
        'PARTIDA_JA_ENCERRADA',
      );
    }

    return partida;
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
      return prisma.$transaction(async (tx) => {
        const existente = await tx.partidaCampoMinado.findUnique({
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
            ? await tx.rodadaJogo.findUnique({ where: { id: existente.rodadaJogoId } })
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

        const partidaEmAndamento = await tx.partidaCampoMinado.findFirst({
          where: { usuarioId: comando.usuarioId, status: 'EM_ANDAMENTO' },
          select: { id: true },
        });

        if (partidaEmAndamento) {
          throw new ErroAplicacao(
            'Você já possui uma partida de Campo Minado em andamento. Conclua ou faça cashout antes de iniciar outra.',
            409,
            'PARTIDA_EM_ANDAMENTO',
          );
        }

        const saldoInicialCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);

        if (saldoInicialCentavos < comando.valorApostadoCentavos) {
          throw new ErroAplicacao(
            'Saldo disponível insuficiente para iniciar o Campo Minado.',
            422,
            'SALDO_INSUFICIENTE',
          );
        }

        const tabuleiro = comando.gerarTabuleiro();
        const saldoFinalCentavos =
          saldoInicialCentavos - comando.valorApostadoCentavos;

        await tx.usuario.update({
          where: { id: comando.usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
          },
        });

        const partida = await tx.partidaCampoMinado.create({
          data: {
            usuarioId: comando.usuarioId,
            status: 'EM_ANDAMENTO',
            valorApostado: formatarDecimalBrl(comando.valorApostadoCentavos),
            quantidadeMinas: comando.quantidadeMinas,
            posicoesMinasJson: tabuleiro.posicoesMinas as unknown as Prisma.InputJsonValue,
            celulasReveladasJson: [] as Prisma.InputJsonValue,
            sementeVerificacao: tabuleiro.sementeVerificacao,
            hashTabuleiro: tabuleiro.hashTabuleiro,
            rtpTeoricoPercentual: tabuleiro.rtpTeoricoPercentual.toFixed(4),
            margemCasaPercentual: tabuleiro.margemCasaPercentual.toFixed(4),
            multiplicadorAtual: '1.0000',
            valorPremio: '0.00',
            chaveIdempotencia: comando.chaveIdempotencia,
          },
        });

        await tx.lancamentoLedger.create({
          data: {
            usuarioId: comando.usuarioId,
            tipo: 'APOSTA_DEBITADA',
            valor: formatarDecimalBrl(-comando.valorApostadoCentavos),
            saldoAnterior: formatarDecimalBrl(saldoInicialCentavos),
            saldoPosterior: formatarDecimalBrl(saldoFinalCentavos),
            referenciaId: partida.id,
            chaveIdempotencia: `campo-minado:aposta:${partida.id}`,
            descricao: `Débito de aposta no Campo Minado 5x5 (${comando.quantidadeMinas} mina(s))`,
            metadados: {
              partidaId: partida.id,
              tipoJogo: 'CAMPO_MINADO',
              quantidadeMinas: comando.quantidadeMinas,
              hashTabuleiro: tabuleiro.hashTabuleiro,
            },
          },
        });

        return {
          partida: mapearPartidaPrisma(partida),
          rodada: null,
          saldo: {
            saldoDisponivel: deCentavos(saldoFinalCentavos),
            saldoBloqueado: deCentavos(saldoBloqueadoCentavos),
            moeda: 'BRL',
          },
          idempotente: false,
        };
      });
    },

    async revelarCelula(comando) {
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

        const partida = await buscarPartidaParaAcao(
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

        const saldoAtualCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);
        const valorApostadoCentavos = paraCentavos(partida.valorApostado);
        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const margem = Number(partida.margemCasaPercentual.toString());

        if (posicoesMinas.includes(comando.posicao)) {
          const agora = new Date();
          const rodada = await tx.rodadaJogo.create({
            data: {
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
          });

          const partidaAtualizada = await tx.partidaCampoMinado.update({
            where: { id: partida.id },
            data: {
              status: 'DERROTA_MINA',
              celulaMinaAtingida: comando.posicao,
              multiplicadorAtual: '0.0000',
              valorPremio: '0.00',
              rodadaJogoId: rodada.id,
              encerradaEm: agora,
            },
          });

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

        const partida = await buscarPartidaParaAcao(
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
          saldoAtualCentavos: paraCentavos(usuario.saldoDisponivel),
          saldoBloqueadoCentavos: paraCentavos(usuario.saldoBloqueado),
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
