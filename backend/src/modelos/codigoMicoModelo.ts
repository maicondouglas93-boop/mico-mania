import { Prisma, type PrismaClient, type RodadaJogo } from '@prisma/client';
import { ErroAplicacao } from '../intermediarios/tratadorErros';
import {
  calcularPremioCodigo,
  contarAcertosCodigo,
  obterRegrasCodigo,
  sortearCodigoMico,
  type AcertosCodigo,
  type CombinacaoCodigo,
} from '../utilitarios/codigoMico';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import type { PaginacaoEntrada } from './carteiraModelo';
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

const TIPO_JOGO = 'CODIGO_MICO' as const;

interface EntradaCodigo {
  palpite: CombinacaoCodigo;
  valorApostado: number;
  chaveIdempotencia: string;
}

interface ResultadoCodigo {
  palpite: CombinacaoCodigo;
  codigo: CombinacaoCodigo;
  acertos: AcertosCodigo;
  ganhou: boolean;
}

function mapearRodada(registro: RodadaJogo) {
  const resultado = registro.resultadoSorteioJson as unknown as ResultadoCodigo;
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

export function criarRepositorioCodigoPrisma(prisma: PrismaClient) {
  async function obterRegras() {
    const config = await prisma.configuracaoMatematicaJogo.findFirst({
      where: { tipoJogo: TIPO_JOGO, ativa: true },
      orderBy: { versao: 'desc' },
    });
    const regras = obterRegrasCodigo(config?.rtpTeoricoPercentual.toNumber());
    if (!config) return regras;
    return {
      ...regras,
      nomeExibicao: config.nomeExibicao,
      descricaoRegras: config.descricaoRegras,
      limitesAposta: { minima: config.apostaMinima.toNumber(), maxima: config.apostaMaxima.toNumber() },
    };
  }

  return {
    obterRegras,

    async apostar(usuarioId: string, entrada: EntradaCodigo) {
      const { palpite, valorApostado } = entrada;
      const apostaCentavos = paraCentavos(valorApostado);
      const chave = `codigo:${usuarioId}:${entrada.chaveIdempotencia}`;
      const regras = await obterRegras();

      async function verificarChaveExistente() {
        return prisma.rodadaJogo.count({ where: { chaveIdempotencia: chave, usuarioId, tipoJogo: TIPO_JOGO } });
      }

      const foraDosLimites = apostaCentavos < paraCentavos(regras.limitesAposta.minima)
        || apostaCentavos > paraCentavos(regras.limitesAposta.maxima);
      if (foraDosLimites && !await verificarChaveExistente()) {
        throw new ErroAplicacao('O valor da aposta está fora dos limites do jogo.', 400, 'APOSTA_FORA_DO_LIMITE');
      }

      const codigo = sortearCodigoMico();
      const acertos = contarAcertosCodigo(palpite, codigo);
      const multiplicadorAplicado = regras.multiplicadores[acertos]!;
      const premioCentavos = calcularPremioCodigo(apostaCentavos, multiplicadorAplicado);
      const resultado = { palpite, codigo, acertos, ganhou: premioCentavos > 0 };

      const executar = () => executarRodadaInstantaneaAtomicaPrisma(prisma, {
        usuarioId,
        tipoJogo: TIPO_JOGO,
        chaveIdempotencia: chave,
        valorApostadoCentavos: apostaCentavos,
        verificarTipoJogoNaIdempotencia: true,
        mensagemSaldoInsuficiente: 'Saldo disponível insuficiente para tentar o código.',
        avaliar: () => ({
          valorApostadoCentavos: apostaCentavos,
          multiplicadorAplicado,
          valorPremioCentavos: premioCentavos,
          lucroLiquidoCentavos: premioCentavos - apostaCentavos,
          rtpTeoricoPercentual: regras.rtpTeoricoPercentual,
          margemCasaPercentual: regras.margemCasaPercentual,
          entradaApostaJson: { palpite, valorApostado },
          resultadoSorteioJson: resultado,
          descricaoAposta: 'Débito de aposta no Código do Mico',
          descricaoPremio: 'Retorno do Código do Mico',
          metadadosPremioExtras: { tipoJogo: TIPO_JOGO, acertos, multiplicadorAplicado },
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

      let resposta: Awaited<ReturnType<typeof executar>>;
      try {
        resposta = await executar();
      } catch (erro) {
        // A requisição concorrente pode confirmar a rodada depois da leitura inicial.
        const conflitoUnico = erro instanceof Prisma.PrismaClientKnownRequestError
          && erro.code === 'P2010' && erro.meta?.code === '23505';
        const saldoInsuficiente = erro instanceof ErroAplicacao && erro.codigoInterno === 'SALDO_INSUFICIENTE';
        if ((!conflitoUnico && !saldoInsuficiente) || !await verificarChaveExistente()) throw erro;
        resposta = await executar();
      }

      if (resposta.rodada.valorApostado !== valorApostado
        || resposta.rodada.palpite.some((simbolo, indice) => simbolo !== palpite[indice])) {
        throw new ErroAplicacao('Chave vinculada a uma aposta diferente.', 409, 'CONFLITO_IDEMPOTENCIA');
      }
      return resposta;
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

export type RepositorioCodigo = ReturnType<typeof criarRepositorioCodigoPrisma>;
