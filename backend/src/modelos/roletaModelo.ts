import { PrismaClient, RodadaJogo as RodadaPrisma } from '@prisma/client';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import type { ResultadoAvaliacaoRoleta } from '../utilitarios/roletaEuropeia';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

export type TipoApostaRoleta =
  | 'PLENO'
  | 'VERMELHO'
  | 'PRETO'
  | 'PAR'
  | 'IMPAR'
  | 'BAIXO'
  | 'ALTO'
  | 'DUZIA'
  | 'COLUNA';

export type CorRoleta = 'VERDE' | 'VERMELHO' | 'PRETO';

export interface EntradaApostaRoleta {
  tipoAposta: TipoApostaRoleta;
  valorApostado: number;
  numero?: number;
  duzia?: 1 | 2 | 3;
  coluna?: 1 | 2 | 3;
  chaveIdempotencia?: string;
}

export interface RodadaRoletaRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'ROLETA_EUROPEIA';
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

export interface ComandoExecutarRodadaRoleta {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: Record<string, unknown>;
  chaveIdempotencia: string;
  avaliarRodada: () => ResultadoAvaliacaoRoleta;
}

export interface ResultadoRodadaRoleta {
  rodada: RodadaRoletaRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface RepositorioRoleta {
  executarRodada(
    comando: ComandoExecutarRodadaRoleta,
  ): Promise<ResultadoRodadaRoleta>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaRoletaRegistro>>;
}

function mapearRodadaPrisma(registro: RodadaPrisma): RodadaRoletaRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'ROLETA_EUROPEIA',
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

/**
 * Implementação transacional do repositório de rodadas da Roleta Europeia em Prisma v6.
 */
export function criarRepositorioRoletaPrisma(
  prisma: PrismaClient,
): RepositorioRoleta {
  return {
    executarRodada(comando) {
      return executarRodadaInstantaneaAtomicaPrisma<RodadaRoletaRegistro>(
        prisma,
        {
          usuarioId: comando.usuarioId,
          tipoJogo: 'ROLETA_EUROPEIA',
          valorApostadoCentavos: comando.valorApostadoCentavos,
          chaveIdempotencia: comando.chaveIdempotencia,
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
              entradaApostaJson: comando.entradaAposta,
              resultadoSorteioJson: {
                ganhou: avaliacao.ganhou,
                numeroSorteado: avaliacao.numeroSorteado,
                corSorteada: avaliacao.corSorteada,
              },
              descricaoAposta: 'Débito de aposta na Roleta Europeia',
              metadadosApostaExtras: { tipoJogo: 'ROLETA_EUROPEIA' },
              descricaoPremio: `Prêmio da Roleta Europeia (número ${avaliacao.numeroSorteado} - ${avaliacao.corSorteada})`,
              metadadosPremioExtras: {
                numeroSorteado: avaliacao.numeroSorteado,
                corSorteada: avaliacao.corSorteada,
                multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              },
            };
          },
          mapearExistente: mapearRodadaPrisma,
          construirNova({ id, criadoEmIso, avaliacao }) {
            return {
              id,
              usuarioId: comando.usuarioId,
              tipoJogo: 'ROLETA_EUROPEIA',
              valorApostado: deCentavos(avaliacao.valorApostadoCentavos),
              multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              valorPremio: deCentavos(avaliacao.valorPremioCentavos),
              lucroLiquido: deCentavos(avaliacao.lucroLiquidoCentavos),
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
              margemCasaPercentual: avaliacao.margemCasaPercentual,
              entradaAposta: avaliacao.entradaApostaJson,
              resultadoSorteio: avaliacao.resultadoSorteioJson,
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
        tipoJogo: 'ROLETA_EUROPEIA' as const,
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
        itens: registros.map(mapearRodadaPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
