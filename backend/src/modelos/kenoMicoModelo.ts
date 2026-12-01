import {
  PrismaClient,
  RodadaJogo as RodadaJogoPrisma,
} from '@prisma/client';
import { ResultadoAvaliacaoKeno, RiscoKeno } from '../utilitarios/kenoMico';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import {
  PaginacaoEntrada,
  ResultadoPaginado,
  ResumoSaldo,
} from './carteiraModelo';
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

export interface EntradaApostaKeno {
  numerosEscolhidos: number[];
  risco: RiscoKeno;
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface RodadaKenoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'KENO_MICO';
  risco: RiscoKeno;
  numerosEscolhidos: number[];
  numerosSorteados: number[];
  numerosAcertados: number[];
  quantidadeAcertos: number;
  multiplicadorAplicado: number;
  valorApostado: number;
  valorPremio: number;
  lucroLiquido: number;
  ganhou: boolean;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  chaveIdempotencia: string;
  criadoEm: string;
}

export interface ResultadoRodadaKeno {
  rodada: RodadaKenoRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface ComandoExecutarRodadaKeno {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: {
    numerosEscolhidos: number[];
    risco: RiscoKeno;
    valorApostado: number;
  };
  chaveIdempotencia: string;
  avaliarRodada: () => ResultadoAvaliacaoKeno;
}

export interface RepositorioKeno {
  executarRodada(
    comando: ComandoExecutarRodadaKeno,
  ): Promise<ResultadoRodadaKeno>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaKenoRegistro>>;
}

interface EntradaJsonKeno {
  numerosEscolhidos: number[];
  risco: RiscoKeno;
}

interface ResultadoJsonKeno {
  ganhou: boolean;
  risco: RiscoKeno;
  numerosEscolhidos: number[];
  numerosSorteados: number[];
  numerosAcertados: number[];
  quantidadeAcertos: number;
}

export function mapearRodadaKenoPrisma(
  registro: RodadaJogoPrisma,
): RodadaKenoRegistro {
  const entrada = registro.entradaApostaJson as unknown as EntradaJsonKeno;
  const resultado =
    registro.resultadoSorteioJson as unknown as ResultadoJsonKeno;

  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'KENO_MICO',
    risco: resultado.risco ?? entrada.risco,
    numerosEscolhidos: resultado.numerosEscolhidos ?? entrada.numerosEscolhidos ?? [],
    numerosSorteados: resultado.numerosSorteados ?? [],
    numerosAcertados: resultado.numerosAcertados ?? [],
    quantidadeAcertos: resultado.quantidadeAcertos ?? 0,
    multiplicadorAplicado: Number(registro.multiplicadorAplicado.toString()),
    valorApostado: deCentavos(paraCentavos(registro.valorApostado)),
    valorPremio: deCentavos(paraCentavos(registro.valorPremio)),
    lucroLiquido: deCentavos(paraCentavos(registro.lucroLiquido)),
    ganhou: Boolean(resultado.ganhou),
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    chaveIdempotencia: registro.chaveIdempotencia,
    criadoEm: registro.criadoEm.toISOString(),
  };
}

/**
 * Cria o repositório Prisma do Keno do Mico com execução atômica em 1 RTT e ledger imutável.
 */
export function criarRepositorioKenoPrisma(
  prisma: PrismaClient,
): RepositorioKeno {
  return {
    executarRodada(comando) {
      return executarRodadaInstantaneaAtomicaPrisma<RodadaKenoRegistro>(
        prisma,
        {
          usuarioId: comando.usuarioId,
          tipoJogo: 'KENO_MICO',
          valorApostadoCentavos: comando.valorApostadoCentavos,
          chaveIdempotencia: comando.chaveIdempotencia,
          codigoConflitoIdempotencia: 'CONFLITO_IDEMPOTENCIA',
          mensagemConflitoIdempotencia:
            'Chave de idempotência já utilizada por outra operação.',
          verificarTipoJogoNaIdempotencia: true,
          mensagemSaldoInsuficiente:
            'Saldo disponível insuficiente para realizar esta aposta.',
          avaliar() {
            const avaliacao = comando.avaliarRodada();
            return {
              valorApostadoCentavos: avaliacao.valorApostadoCentavos,
              multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              valorPremioCentavos: avaliacao.valorPremioCentavos,
              lucroLiquidoCentavos: avaliacao.lucroLiquidoCentavos,
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
              margemCasaPercentual: avaliacao.margemCasaPercentual,
              entradaApostaJson: {
                numerosEscolhidos: avaliacao.numerosEscolhidos,
                risco: avaliacao.risco,
                valorApostado: comando.entradaAposta.valorApostado,
              },
              resultadoSorteioJson: {
                ganhou: avaliacao.ganhou,
                risco: avaliacao.risco,
                numerosEscolhidos: avaliacao.numerosEscolhidos,
                numerosSorteados: avaliacao.numerosSorteados,
                numerosAcertados: avaliacao.numerosAcertados,
                quantidadeAcertos: avaliacao.quantidadeAcertos,
              },
              descricaoAposta: `Débito de aposta no Keno do Mico (${avaliacao.numerosEscolhidos.length} números, risco ${avaliacao.risco})`,
              metadadosApostaExtras: { tipoJogo: 'KENO_MICO' },
              descricaoPremio: `Prêmio do Keno do Mico (${avaliacao.quantidadeAcertos}/${avaliacao.numerosEscolhidos.length} acertos, ${avaliacao.multiplicadorAplicado.toFixed(2)}x)`,
              metadadosPremioExtras: {
                quantidadeAcertos: avaliacao.quantidadeAcertos,
                multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              },
            };
          },
          mapearExistente: mapearRodadaKenoPrisma,
          construirNova({ id, criadoEmIso, avaliacao }) {
            const resultado =
              avaliacao.resultadoSorteioJson as unknown as ResultadoJsonKeno;
            return {
              id,
              usuarioId: comando.usuarioId,
              tipoJogo: 'KENO_MICO',
              risco: resultado.risco,
              numerosEscolhidos: resultado.numerosEscolhidos,
              numerosSorteados: resultado.numerosSorteados,
              numerosAcertados: resultado.numerosAcertados,
              quantidadeAcertos: resultado.quantidadeAcertos,
              multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
              valorPremio: deCentavos(avaliacao.valorPremioCentavos),
              lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
              ganhou: resultado.ganhou,
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
              margemCasaPercentual: avaliacao.margemCasaPercentual,
              chaveIdempotencia: comando.chaveIdempotencia,
              criadoEm: criadoEmIso,
            };
          },
        },
      );
    },

    async listarHistoricoUsuario(usuarioId, paginacao) {
      const pular = (paginacao.pagina - 1) * paginacao.limite;
      const onde = {
        usuarioId,
        tipoJogo: 'KENO_MICO' as const,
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
        itens: registros.map(mapearRodadaKenoPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
