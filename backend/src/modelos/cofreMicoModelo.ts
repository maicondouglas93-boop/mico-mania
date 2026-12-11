import { PartidaCofre, Prisma, PrismaClient, RodadaJogo } from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  avaliarCofre,
  obterRegrasCofre,
  POSICOES_COFRE,
  sortearSimboloCofre,
  type MultiplicadoresCofre,
  type SimboloCofre,
} from '../utilitarios/cofreMico';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import type { PaginacaoEntrada } from './carteiraModelo';

const TIPO_JOGO = 'COFRE_MICO' as const;

type ResultadoCofre = {
  simbolos: SimboloCofre[];
  combinacao: ReturnType<typeof avaliarCofre>;
  ganhou: boolean;
};

function mapearPartida(partida: PartidaCofre) {
  return {
    id: partida.id,
    simbolos: partida.simbolosIniciais as SimboloCofre[],
    valorApostado: partida.valorApostado.toNumber(),
    rtpTeoricoPercentual: partida.rtpTeoricoPercentual.toNumber(),
    multiplicadores: partida.multiplicadores as MultiplicadoresCofre,
  };
}

function mapearRodada(rodada: RodadaJogo) {
  const resultado = rodada.resultadoSorteioJson as ResultadoCofre;
  return {
    id: rodada.id,
    ...resultado,
    valorApostado: rodada.valorApostado.toNumber(),
    valorPremio: rodada.valorPremio.toNumber(),
    lucroLiquido: rodada.lucroLiquido.toNumber(),
    multiplicadorAplicado: rodada.multiplicadorAplicado.toNumber(),
    criadoEm: rodada.criadoEm.toISOString(),
  };
}

async function bloquearUsuario(tx: Prisma.TransactionClient, usuarioId: string) {
  await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${usuarioId} FOR UPDATE`;
  const usuario = await tx.usuario.findUnique({
    where: { id: usuarioId },
    select: { ativo: true, saldoDisponivel: true, saldoBloqueado: true },
  });
  if (!usuario) throw new ErroAplicacao('Usuário não encontrado.', 404, 'USUARIO_NAO_ENCONTRADO');
  return usuario;
}

function montarSaldo(disponivelCentavos: number, bloqueado: Prisma.Decimal) {
  return {
    saldoDisponivel: deCentavos(disponivelCentavos),
    saldoBloqueado: bloqueado.toNumber(),
    moeda: 'BRL' as const,
  };
}

export function criarRepositorioCofrePrisma(prisma: PrismaClient) {
  async function obterConfiguracao() {
    const configuracao = await prisma.configuracaoMatematicaJogo.findFirst({
      where: { tipoJogo: TIPO_JOGO, ativa: true },
      orderBy: { versao: 'desc' },
    });
    const regras = obterRegrasCofre(configuracao?.rtpTeoricoPercentual.toNumber());
    if (configuracao) {
      regras.nomeExibicao = configuracao.nomeExibicao;
      regras.descricaoRegras = configuracao.descricaoRegras;
      regras.limitesAposta = {
        minima: configuracao.apostaMinima.toNumber(),
        maxima: configuracao.apostaMaxima.toNumber(),
      };
    }
    return { regras, configuracaoId: configuracao?.id };
  }

  return {
    async obterRegras() {
      return (await obterConfiguracao()).regras;
    },

    async obterAtiva(usuarioId: string) {
      const partida = await prisma.partidaCofre.findFirst({
        where: { usuarioId, rodadaJogoId: null },
      });
      return { partida: partida ? mapearPartida(partida) : null };
    },

    async iniciar(usuarioId: string, valorApostado: number, chaveIdempotencia: string) {
      const aposta = paraCentavos(valorApostado);
      const { regras, configuracaoId } = await obterConfiguracao();

      return prisma.$transaction(async (tx) => {
        const usuario = await bloquearUsuario(tx, usuarioId);
        const saldoAnterior = paraCentavos(usuario.saldoDisponivel);
        const existente = await tx.partidaCofre.findUnique({
          where: { usuarioId_chaveIdempotencia: { usuarioId, chaveIdempotencia } },
          include: { rodadaJogo: true },
        });
        if (existente) {
          if (paraCentavos(existente.valorApostado) !== aposta) {
            throw new ErroAplicacao('Esta chave já foi usada em uma aposta de outro valor.', 409, 'CONFLITO_IDEMPOTENCIA');
          }
          return {
            partida: mapearPartida(existente),
            rodada: existente.rodadaJogo ? mapearRodada(existente.rodadaJogo) : null,
            saldo: montarSaldo(saldoAnterior, usuario.saldoBloqueado),
            idempotente: true,
          };
        }

        if (!usuario.ativo) throw new ErroAplicacao('Usuário inativo.', 403, 'USUARIO_INATIVO');
        if (aposta < paraCentavos(regras.limitesAposta.minima) || aposta > paraCentavos(regras.limitesAposta.maxima)) {
          throw new ErroAplicacao('O valor da aposta está fora dos limites do Cofre.', 400, 'APOSTA_FORA_DO_LIMITE');
        }
        if (await tx.partidaCofre.findFirst({ where: { usuarioId, rodadaJogoId: null }, select: { id: true } })) {
          throw new ErroAplicacao('Conclua a partida do Cofre em andamento.', 409, 'PARTIDA_EM_ANDAMENTO');
        }
        if (saldoAnterior < aposta) {
          throw new ErroAplicacao('Saldo disponível insuficiente.', 422, 'SALDO_INSUFICIENTE');
        }

        const saldoPosterior = saldoAnterior - aposta;
        const partida = await tx.partidaCofre.create({
          data: {
            usuarioId,
            configuracaoMatematicaId: configuracaoId,
            chaveIdempotencia,
            valorApostado: formatarDecimalBrl(aposta),
            simbolosIniciais: POSICOES_COFRE.map(sortearSimboloCofre),
            rtpTeoricoPercentual: regras.rtpTeoricoPercentual,
            multiplicadores: regras.multiplicadores,
          },
        });
        await tx.usuario.update({
          where: { id: usuarioId },
          data: { saldoDisponivel: formatarDecimalBrl(saldoPosterior) },
        });
        await tx.lancamentoLedger.create({
          data: {
            usuarioId, tipo: 'APOSTA_DEBITADA', referenciaId: partida.id,
            chaveIdempotencia: `cofre:aposta:${partida.id}`,
            valor: formatarDecimalBrl(-aposta),
            saldoAnterior: formatarDecimalBrl(saldoAnterior),
            saldoPosterior: formatarDecimalBrl(saldoPosterior),
            descricao: 'Débito de aposta no Cofre do Mico',
            metadados: { tipoJogo: TIPO_JOGO, partidaId: partida.id },
          },
        });
        return {
          partida: mapearPartida(partida),
          rodada: null,
          saldo: montarSaldo(saldoPosterior, usuario.saldoBloqueado),
          idempotente: false,
        };
      });
    },

    async concluir(usuarioId: string, partidaId: string, guardar: readonly boolean[]) {
      return prisma.$transaction(async (tx) => {
        const usuario = await bloquearUsuario(tx, usuarioId);
        const partida = await tx.partidaCofre.findFirst({
          where: { id: partidaId, usuarioId },
          include: { rodadaJogo: true },
        });
        if (!partida) throw new ErroAplicacao('Partida não encontrada.', 404, 'PARTIDA_NAO_ENCONTRADA');
        const saldoAnterior = paraCentavos(usuario.saldoDisponivel);
        if (partida.rodadaJogo) {
          return { rodada: mapearRodada(partida.rodadaJogo), saldo: montarSaldo(saldoAnterior, usuario.saldoBloqueado) };
        }

        const inicial = mapearPartida(partida);
        const simbolos = inicial.simbolos.map((simbolo, indice) =>
          guardar[indice] ? simbolo : sortearSimboloCofre(),
        );
        const combinacao = avaliarCofre(simbolos);
        const multiplicador = combinacao ? inicial.multiplicadores[combinacao] : 0;
        const aposta = paraCentavos(partida.valorApostado);
        const premio = Number((BigInt(aposta) * BigInt(Math.round(multiplicador * 10_000))) / 10_000n);
        const saldoPosterior = saldoAnterior + premio;
        const rodada = await tx.rodadaJogo.create({
          data: {
            id: partida.id, usuarioId, tipoJogo: TIPO_JOGO,
            configuracaoMatematicaId: partida.configuracaoMatematicaId,
            chaveIdempotencia: `cofre:rodada:${partida.id}`,
            valorApostado: partida.valorApostado,
            multiplicadorAplicado: multiplicador,
            valorPremio: formatarDecimalBrl(premio),
            lucroLiquido: formatarDecimalBrl(premio - aposta),
            rtpTeoricoPercentual: partida.rtpTeoricoPercentual,
            margemCasaPercentual: new Prisma.Decimal(100).minus(partida.rtpTeoricoPercentual),
            entradaApostaJson: { simbolosIniciais: inicial.simbolos, guardados: [...guardar] },
            resultadoSorteioJson: { simbolos, combinacao, ganhou: premio > 0 },
          },
        });
        await tx.partidaCofre.update({ where: { id: partida.id }, data: { rodadaJogoId: rodada.id } });
        if (premio > 0) {
          await tx.usuario.update({
            where: { id: usuarioId },
            data: { saldoDisponivel: formatarDecimalBrl(saldoPosterior) },
          });
          await tx.lancamentoLedger.create({
            data: {
              usuarioId, tipo: 'PREMIO_CREDITADO', referenciaId: rodada.id,
              chaveIdempotencia: `cofre:premio:${rodada.id}`,
              valor: formatarDecimalBrl(premio),
              saldoAnterior: formatarDecimalBrl(saldoAnterior),
              saldoPosterior: formatarDecimalBrl(saldoPosterior),
              descricao: 'Prêmio do Cofre do Mico',
              metadados: { tipoJogo: TIPO_JOGO, rodadaId: rodada.id, multiplicadorAplicado: multiplicador },
            },
          });
        }
        return { rodada: mapearRodada(rodada), saldo: montarSaldo(saldoPosterior, usuario.saldoBloqueado) };
      });
    },

    async listarHistorico(usuarioId: string, { pagina, limite }: PaginacaoEntrada) {
      const where = { usuarioId, tipoJogo: TIPO_JOGO };
      const [rodadas, total] = await Promise.all([
        prisma.rodadaJogo.findMany({ where, orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }], skip: (pagina - 1) * limite, take: limite }),
        prisma.rodadaJogo.count({ where }),
      ]);
      return { itens: rodadas.map(mapearRodada), total, pagina, limite };
    },
  };
}

export type RepositorioCofre = ReturnType<typeof criarRepositorioCofrePrisma>;
