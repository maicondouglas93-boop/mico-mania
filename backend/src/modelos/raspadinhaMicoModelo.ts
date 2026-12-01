import {
  PrismaClient,
  RodadaJogo as RodadaJogoPrisma,
} from '@prisma/client';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import {
  ResultadoAvaliacaoRaspadinha,
  RiscoRaspadinha,
  SimboloRaspadinha,
} from '../utilitarios/raspadinhaMico';
import {
  PaginacaoEntrada,
  ResultadoPaginado,
  ResumoSaldo,
} from './carteiraModelo';
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

export interface EntradaApostaRaspadinha {
  risco: RiscoRaspadinha;
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface RodadaRaspadinhaRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'RASPADINHA_MICO';
  risco: RiscoRaspadinha;
  simboloVencedor: SimboloRaspadinha | null;
  grade: SimboloRaspadinha[];
  posicoesVencedoras: number[];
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

export interface ResultadoRodadaRaspadinha {
  rodada: RodadaRaspadinhaRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface ComandoExecutarRodadaRaspadinha {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: {
    risco: RiscoRaspadinha;
    valorApostado: number;
  };
  chaveIdempotencia: string;
  avaliarRodada: () => ResultadoAvaliacaoRaspadinha;
}

export interface RepositorioRaspadinha {
  executarRodada(
    comando: ComandoExecutarRodadaRaspadinha,
  ): Promise<ResultadoRodadaRaspadinha>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaRaspadinhaRegistro>>;
}

interface EntradaJsonRaspadinha {
  risco: RiscoRaspadinha;
}

interface ResultadoJsonRaspadinha {
  ganhou: boolean;
  risco: RiscoRaspadinha;
  simboloVencedor: SimboloRaspadinha | null;
  grade: SimboloRaspadinha[];
  posicoesVencedoras: number[];
}

export function mapearRodadaRaspadinhaPrisma(
  registro: RodadaJogoPrisma,
): RodadaRaspadinhaRegistro {
  const entrada =
    registro.entradaApostaJson as unknown as EntradaJsonRaspadinha;
  const resultado =
    registro.resultadoSorteioJson as unknown as ResultadoJsonRaspadinha;

  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'RASPADINHA_MICO',
    risco: resultado.risco ?? entrada.risco,
    simboloVencedor: resultado.simboloVencedor ?? null,
    grade: resultado.grade ?? [],
    posicoesVencedoras: resultado.posicoesVencedoras ?? [],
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
 * Cria o repositório Prisma da Raspadinha do Mico com execução atômica em 1 RTT e ledger imutável.
 */
export function criarRepositorioRaspadinhaPrisma(
  prisma: PrismaClient,
): RepositorioRaspadinha {
  return {
    executarRodada(comando) {
      return executarRodadaInstantaneaAtomicaPrisma<RodadaRaspadinhaRegistro>(
        prisma,
        {
          usuarioId: comando.usuarioId,
          tipoJogo: 'RASPADINHA_MICO',
          valorApostadoCentavos: comando.valorApostadoCentavos,
          chaveIdempotencia: comando.chaveIdempotencia,
          codigoConflitoIdempotencia: 'CONFLITO_IDEMPOTENCIA',
          mensagemConflitoIdempotencia:
            'Chave de idempotência já utilizada por outra operação.',
          verificarTipoJogoNaIdempotencia: true,
          mensagemSaldoInsuficiente:
            'Saldo disponível insuficiente para comprar esta cartela.',
          avaliar() {
            const avaliacao = comando.avaliarRodada();
            return {
              valorApostadoCentavos: avaliacao.valorApostadoCentavos,
              multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              valorPremioCentavos: avaliacao.valorPremioCentavos,
              lucroLiquidoCentavos: avaliacao.lucroLiquidoCentavos,
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
              margemCasaPercentual: avaliacao.margemCasaPercentual,
              entradaApostaJson: comando.entradaAposta,
              resultadoSorteioJson: {
                ganhou: avaliacao.ganhou,
                risco: avaliacao.risco,
                simboloVencedor: avaliacao.simboloVencedor,
                grade: avaliacao.grade,
                posicoesVencedoras: avaliacao.posicoesVencedoras,
              },
              descricaoAposta: `Débito de compra da Raspadinha do Mico (cartela ${avaliacao.risco})`,
              metadadosApostaExtras: { tipoJogo: 'RASPADINHA_MICO' },
              descricaoPremio: `Prêmio da Raspadinha do Mico (${avaliacao.simboloVencedor ?? 'SEM_TRINCA'}, ${avaliacao.multiplicadorAplicado.toFixed(2)}x)`,
              metadadosPremioExtras: {
                simboloVencedor: avaliacao.simboloVencedor,
                multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              },
            };
          },
          mapearExistente: mapearRodadaRaspadinhaPrisma,
          construirNova({ id, criadoEmIso, avaliacao }) {
            const resultado =
              avaliacao.resultadoSorteioJson as unknown as ResultadoJsonRaspadinha;
            return {
              id,
              usuarioId: comando.usuarioId,
              tipoJogo: 'RASPADINHA_MICO',
              risco: resultado.risco,
              simboloVencedor: resultado.simboloVencedor,
              grade: resultado.grade,
              posicoesVencedoras: resultado.posicoesVencedoras,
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
        tipoJogo: 'RASPADINHA_MICO' as const,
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
        itens: registros.map(mapearRodadaRaspadinhaPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
