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

  await tx.usuario.update({
    where: { id: usuarioId },
    data: {
      saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
    },
  });

  const rodada = await tx.rodadaJogo.create({
    data: {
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
  });

  const partidaAtualizada = await tx.partidaTorre.update({
    where: { id: partida.id },
    data: {
      status: statusFinal,
      escolhasJson: escolhas as unknown as Prisma.InputJsonValue,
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
            ? `Prêmio Mico Tower (Topo alcançado — ${multiplicadorFinal}x)`
            : `Prêmio Mico Tower (${escolhas.length} andar(es) — ${multiplicadorFinal}x)`,
        metadados: {
          rodadaId: rodada.id,
          partidaId: partida.id,
          status: statusFinal,
          dificuldade: partida.dificuldade,
          andaresSuperados: escolhas.length,
          multiplicador: multiplicadorFinal,
        },
      },
    });
  }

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

/**
 * Implementação transacional do repositório do Mico Tower em Prisma v6.
 */
export function criarRepositorioTorrePrisma(
  prisma: PrismaClient,
): RepositorioTorre {
  async function buscarPartidaParaAcao(
    tx: Prisma.TransactionClient,
    usuarioId: string,
    partidaId?: string,
  ): Promise<PartidaPrisma> {
    const partida = partidaId
      ? await tx.partidaTorre.findUnique({ where: { id: partidaId } })
      : await tx.partidaTorre.findFirst({
          where: { usuarioId, status: 'EM_ANDAMENTO' },
          orderBy: { criadoEm: 'desc' },
        });

    if (!partida) {
      throw new ErroAplicacao(
        'Nenhuma partida de Mico Tower em andamento encontrada.',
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
        'Esta partida de Mico Tower já foi encerrada.',
        409,
        'PARTIDA_JA_ENCERRADA',
      );
    }

    return partida;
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
      return prisma.$transaction(async (tx) => {
        const existente = await tx.partidaTorre.findUnique({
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
            rodada: rodadaExistente ? mapearRodadaTorrePrisma(rodadaExistente) : null,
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

        const partidaEmAndamento = await tx.partidaTorre.findFirst({
          where: { usuarioId: comando.usuarioId, status: 'EM_ANDAMENTO' },
          select: { id: true },
        });

        if (partidaEmAndamento) {
          throw new ErroAplicacao(
            'Você já possui uma partida de Mico Tower em andamento. Conclua ou faça cashout antes de iniciar outra.',
            409,
            'PARTIDA_EM_ANDAMENTO',
          );
        }

        const saldoInicialCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);

        if (saldoInicialCentavos < comando.valorApostadoCentavos) {
          throw new ErroAplicacao(
            'Saldo disponível insuficiente para iniciar o Mico Tower.',
            422,
            'SALDO_INSUFICIENTE',
          );
        }

        const torre = comando.gerarTorre();
        const saldoFinalCentavos =
          saldoInicialCentavos - comando.valorApostadoCentavos;

        await tx.usuario.update({
          where: { id: comando.usuarioId },
          data: {
            saldoDisponivel: formatarDecimalBrl(saldoFinalCentavos),
          },
        });

        const partida = await tx.partidaTorre.create({
          data: {
            usuarioId: comando.usuarioId,
            status: 'EM_ANDAMENTO',
            dificuldade: comando.dificuldade as DificuldadePrisma,
            valorApostado: formatarDecimalBrl(comando.valorApostadoCentavos),
            armadilhasJson: torre.armadilhas as unknown as Prisma.InputJsonValue,
            escolhasJson: [] as Prisma.InputJsonValue,
            sementeVerificacao: torre.sementeVerificacao,
            hashTorre: torre.hashTorre,
            rtpTeoricoPercentual: torre.rtpTeoricoPercentual.toFixed(4),
            margemCasaPercentual: torre.margemCasaPercentual.toFixed(4),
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
            chaveIdempotencia: `torre-mico:aposta:${partida.id}`,
            descricao: `Débito de aposta no Mico Tower (${comando.dificuldade})`,
            metadados: {
              partidaId: partida.id,
              tipoJogo: 'TORRE_MICO',
              dificuldade: comando.dificuldade,
              hashTorre: torre.hashTorre,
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

    async escolherPorta(comando) {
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
        const saldoAtualCentavos = paraCentavos(usuario.saldoDisponivel);
        const saldoBloqueadoCentavos = paraCentavos(usuario.saldoBloqueado);
        const valorApostadoCentavos = paraCentavos(partida.valorApostado);
        const rtp = Number(partida.rtpTeoricoPercentual.toString());
        const margem = Number(partida.margemCasaPercentual.toString());

        if (armadilhasAndar.includes(comando.porta)) {
          const agora = new Date();
          const rodada = await tx.rodadaJogo.create({
            data: {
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
          });

          const partidaAtualizada = await tx.partidaTorre.update({
            where: { id: partida.id },
            data: {
              status: 'DERROTA_ARMADILHA',
              portaArmadilhaAtingida: comando.porta,
              multiplicadorAtual: '0.0000',
              valorPremio: '0.00',
              rodadaJogoId: rodada.id,
              encerradaEm: agora,
            },
          });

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
          saldoAtualCentavos: paraCentavos(usuario.saldoDisponivel),
          saldoBloqueadoCentavos: paraCentavos(usuario.saldoBloqueado),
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
