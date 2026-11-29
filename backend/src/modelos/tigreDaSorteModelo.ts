import { PrismaClient, RodadaJogo as RodadaPrisma } from '@prisma/client';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import type { ResultadoAvaliacaoTigre } from '../utilitarios/tigreDaSorte';
import { PaginacaoEntrada, ResultadoPaginado, ResumoSaldo } from './carteiraModelo';
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

export interface RodadaTigreRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'TIGRE_DA_SORTE';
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

export interface ComandoExecutarGiroTigre {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: Record<string, unknown>;
  chaveIdempotencia: string;
  avaliarGiro: () => ResultadoAvaliacaoTigre;
}

export interface ResultadoGiroTigre {
  rodada: RodadaTigreRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface RepositorioTigreDaSorte {
  executarGiro(comando: ComandoExecutarGiroTigre): Promise<ResultadoGiroTigre>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaTigreRegistro>>;
}

function mapearRodadaTigrePrisma(registro: RodadaPrisma): RodadaTigreRegistro {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'TIGRE_DA_SORTE',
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
 * Implementação transacional do repositório do Tigre da Sorte 3x3 em Prisma v6.
 */
export function criarRepositorioTigreDaSortePrisma(
  prisma: PrismaClient,
): RepositorioTigreDaSorte {
  return {
    executarGiro(comando) {
      return executarRodadaInstantaneaAtomicaPrisma<RodadaTigreRegistro>(
        prisma,
        {
          usuarioId: comando.usuarioId,
          tipoJogo: 'TIGRE_DA_SORTE',
          valorApostadoCentavos: comando.valorApostadoCentavos,
          chaveIdempotencia: comando.chaveIdempotencia,
          mensagemSaldoInsuficiente:
            'Saldo disponível insuficiente para girar.',
          avaliar() {
            const avaliacao = comando.avaliarGiro();
            return {
              valorApostadoCentavos: avaliacao.valorApostadoCentavos,
              multiplicadorAplicado: avaliacao.multiplicadorTotal,
              valorPremioCentavos: avaliacao.valorPremioCentavos,
              lucroLiquidoCentavos: avaliacao.lucroLiquidoCentavos,
              rtpTeoricoPercentual: avaliacao.rtpTeoricoPercentual,
              margemCasaPercentual: avaliacao.margemCasaPercentual,
              entradaApostaJson: comando.entradaAposta,
              resultadoSorteioJson: {
                ganhou: avaliacao.ganhou,
                grade: avaliacao.grade,
                linhasVencedoras: avaliacao.linhasVencedoras,
                bonusTelaCheia10x: avaliacao.bonusTelaCheia10x,
                multiplicadorBaseLinhas: avaliacao.multiplicadorBaseLinhas,
              },
              descricaoAposta: 'Débito de giro no Tigre da Sorte 3x3',
              metadadosApostaExtras: { tipoJogo: 'TIGRE_DA_SORTE' },
              descricaoPremio: avaliacao.bonusTelaCheia10x
                ? `Prêmio Tigre da Sorte 3x3 (BÔNUS TELA CHEIA 10x — ${avaliacao.multiplicadorTotal}x)`
                : `Prêmio Tigre da Sorte 3x3 (${avaliacao.linhasVencedoras.length} linha(s) — ${avaliacao.multiplicadorTotal}x)`,
              metadadosPremioExtras: {
                bonusTelaCheia10x: avaliacao.bonusTelaCheia10x,
                multiplicadorTotal: avaliacao.multiplicadorTotal,
              },
            };
          },
          mapearExistente: mapearRodadaTigrePrisma,
          construirNova({ id, criadoEmIso, avaliacao }) {
            return {
              id,
              usuarioId: comando.usuarioId,
              tipoJogo: 'TIGRE_DA_SORTE',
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
        tipoJogo: 'TIGRE_DA_SORTE' as const,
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
        itens: registros.map(mapearRodadaTigrePrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
