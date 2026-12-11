import { Prisma, type PrismaClient, type RodadaJogo } from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  calcularPremioCorrida,
  obterRegrasCorrida,
  sortearOrdemCorrida,
  type CompetidorCorrida,
} from '../utilitarios/corridaMico';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import type { PaginacaoEntrada } from './carteiraModelo';
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

const TIPO_JOGO = 'CORRIDA_MICO' as const;

interface EntradaCorrida {
  competidor: CompetidorCorrida;
  valorApostado: number;
  chaveIdempotencia: string;
}

interface ResultadoCorrida {
  competidor: CompetidorCorrida;
  ordemChegada: CompetidorCorrida[];
  ganhou: boolean;
}

function mapearRodada(registro: RodadaJogo) {
  const resultado = registro.resultadoSorteioJson as unknown as ResultadoCorrida;
  return {
    id: registro.id,
    ...resultado,
    tipoJogo: TIPO_JOGO,
    valorApostado: registro.valorApostado.toNumber(),
    valorPremio: registro.valorPremio.toNumber(),
    lucroLiquido: registro.lucroLiquido.toNumber(),
    multiplicadorAplicado: registro.multiplicadorAplicado.toNumber(),
    criadoEm: registro.criadoEm.toISOString(),
  };
}

export function criarRepositorioCorridaPrisma(prisma: PrismaClient) {
  async function obterRegras() {
    const config = await prisma.configuracaoMatematicaJogo.findFirst({
      where: { tipoJogo: TIPO_JOGO, ativa: true },
      orderBy: { versao: 'desc' },
    });
    const padrao = obterRegrasCorrida(config?.rtpTeoricoPercentual.toNumber());
    return config ? {
      ...padrao,
      nomeExibicao: config.nomeExibicao,
      descricaoRegras: config.descricaoRegras,
      limitesAposta: { minima: config.apostaMinima.toNumber(), maxima: config.apostaMaxima.toNumber() },
    } : padrao;
  }

  async function obterRodadaRepetida(usuarioId: string, chave: string, entrada: EntradaCorrida) {
    const existente = await prisma.rodadaJogo.findUnique({ where: { chaveIdempotencia: chave } });
    if (!existente) return null;
    if (existente.usuarioId !== usuarioId || existente.tipoJogo !== TIPO_JOGO) {
      throw new ErroAplicacao('Chave de aposta já utilizada.', 409, 'CONFLITO_IDEMPOTENCIA');
    }
    const rodada = mapearRodada(existente);
    if (rodada.valorApostado !== entrada.valorApostado || rodada.competidor !== entrada.competidor) {
      throw new ErroAplicacao('Chave vinculada a uma aposta diferente.', 409, 'CONFLITO_IDEMPOTENCIA');
    }
    const usuario = await prisma.usuario.findUniqueOrThrow({
      where: { id: usuarioId },
      select: { saldoDisponivel: true, saldoBloqueado: true },
    });
    return {
      rodada,
      saldo: {
        saldoDisponivel: usuario.saldoDisponivel.toNumber(),
        saldoBloqueado: usuario.saldoBloqueado.toNumber(),
        moeda: 'BRL' as const,
      },
      idempotente: true,
    };
  }

  return {
    obterRegras,

    async apostar(usuarioId: string, entrada: EntradaCorrida) {
      const { competidor, valorApostado } = entrada;
      const apostaCentavos = paraCentavos(valorApostado);
      const chave = `corrida:${usuarioId}:${entrada.chaveIdempotencia}`;
      const regras = await obterRegras();
      if (apostaCentavos < paraCentavos(regras.limitesAposta.minima) || apostaCentavos > paraCentavos(regras.limitesAposta.maxima)) {
        const repetida = await obterRodadaRepetida(usuarioId, chave, entrada);
        if (repetida) return repetida;
        throw new ErroAplicacao('O valor da aposta está fora dos limites da corrida.', 400, 'APOSTA_FORA_DO_LIMITE');
      }

      const ordemChegada = sortearOrdemCorrida();
      const ganhou = ordemChegada[0] === competidor;
      const multiplicadorAplicado = ganhou ? regras.multiplicadorVitoria : 0;
      const premioCentavos = calcularPremioCorrida(apostaCentavos, multiplicadorAplicado);
      const resultado = { competidor, ordemChegada, ganhou };

      try {
        const resposta = await executarRodadaInstantaneaAtomicaPrisma(prisma, {
          usuarioId,
          tipoJogo: TIPO_JOGO,
          chaveIdempotencia: chave,
          valorApostadoCentavos: apostaCentavos,
          verificarTipoJogoNaIdempotencia: true,
          mensagemSaldoInsuficiente: 'Saldo disponível insuficiente para largar.',
          avaliar: () => ({
            valorApostadoCentavos: apostaCentavos,
            multiplicadorAplicado,
            valorPremioCentavos: premioCentavos,
            lucroLiquidoCentavos: premioCentavos - apostaCentavos,
            rtpTeoricoPercentual: regras.rtpTeoricoPercentual,
            margemCasaPercentual: regras.margemCasaPercentual,
            entradaApostaJson: { competidor, valorApostado },
            resultadoSorteioJson: resultado,
            descricaoAposta: 'Débito de aposta na Corrida do Mico',
            descricaoPremio: 'Prêmio da Corrida do Mico',
            metadadosPremioExtras: { tipoJogo: TIPO_JOGO, competidor, multiplicadorAplicado },
          }),
          mapearExistente: mapearRodada,
          construirNova: ({ id, criadoEmIso }) => ({
            id,
            ...resultado,
            tipoJogo: TIPO_JOGO,
            valorApostado,
            valorPremio: deCentavos(premioCentavos),
            lucroLiquido: deCentavos(premioCentavos - apostaCentavos),
            multiplicadorAplicado,
            criadoEm: criadoEmIso,
          }),
        });
        if (resposta.rodada.valorApostado !== valorApostado || resposta.rodada.competidor !== competidor) {
          throw new ErroAplicacao('Chave vinculada a uma aposta diferente.', 409, 'CONFLITO_IDEMPOTENCIA');
        }
        return resposta;
      } catch (erro) {
        // Duas requisições podem observar a mesma chave vazia antes da primeira gravação.
        const conflitoUnico = erro instanceof Prisma.PrismaClientKnownRequestError
          && erro.code === 'P2010' && erro.meta?.code === '23505';
        const saldoInsuficiente = erro instanceof ErroAplicacao && erro.codigoInterno === 'SALDO_INSUFICIENTE';
        if (conflitoUnico || saldoInsuficiente) {
          const repetida = await obterRodadaRepetida(usuarioId, chave, entrada);
          if (repetida) return repetida;
        }
        throw erro;
      }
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

export type RepositorioCorrida = ReturnType<typeof criarRepositorioCorridaPrisma>;
