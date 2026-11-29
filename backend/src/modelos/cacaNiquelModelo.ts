import { PrismaClient, RodadaJogo as RodadaPrisma } from '@prisma/client';
import type { ResultadoAvaliacaoCacaNiquel } from '../utilitarios/cacaNiquel';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

export interface RodadaCacaNiquelRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'CACA_NIQUEL';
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

export interface ComandoExecutarGiroCacaNiquel {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: Record<string, unknown>;
  chaveIdempotencia: string;
  avaliarGiro: () => ResultadoAvaliacaoCacaNiquel;
}

export interface ResultadoGiroCacaNiquel {
  rodada: RodadaCacaNiquelRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface RepositorioCacaNiquel {
  executarGiro(
    comando: ComandoExecutarGiroCacaNiquel,
  ): Promise<ResultadoGiroCacaNiquel>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaCacaNiquelRegistro>>;
}

function mapearRodadaCacaNiquelPrisma(
  registro: RodadaPrisma,
): RodadaCacaNiquelRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'CACA_NIQUEL',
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
 * Implementação transacional do repositório do Caça-Níquel em Prisma v6.
 */
export function criarRepositorioCacaNiquelPrisma(
  prisma: PrismaClient,
): RepositorioCacaNiquel {
  return {
    executarGiro(comando) {
      return executarRodadaInstantaneaAtomicaPrisma<RodadaCacaNiquelRegistro>(
        prisma,
        {
          usuarioId: comando.usuarioId,
          tipoJogo: 'CACA_NIQUEL',
          valorApostadoCentavos: comando.valorApostadoCentavos,
          chaveIdempotencia: comando.chaveIdempotencia,
          mensagemSaldoInsuficiente:
            'Saldo disponível insuficiente para girar.',
          avaliar() {
            const avaliacao = comando.avaliarGiro();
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
                rolos: avaliacao.rolos,
                combinacao: avaliacao.combinacao,
                descricaoCombinacao: avaliacao.descricaoCombinacao,
              },
              descricaoAposta: 'Débito de giro no Caça-Níquel Mico Mania 777',
              metadadosApostaExtras: { tipoJogo: 'CACA_NIQUEL' },
              descricaoPremio: `Prêmio Caça-Níquel (${avaliacao.descricaoCombinacao})`,
              metadadosPremioExtras: {
                rolos: avaliacao.rolos,
                combinacao: avaliacao.combinacao,
                multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              },
            };
          },
          mapearExistente: mapearRodadaCacaNiquelPrisma,
          construirNova({ id, criadoEmIso, avaliacao }) {
            return {
              id,
              usuarioId: comando.usuarioId,
              tipoJogo: 'CACA_NIQUEL',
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
        tipoJogo: 'CACA_NIQUEL' as const,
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
        itens: registros.map(mapearRodadaCacaNiquelPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
