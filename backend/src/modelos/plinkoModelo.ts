import {
  PrismaClient,
  RodadaJogo as RodadaJogoPrisma,
} from '@prisma/client';
import {
  LinhasPlinko,
  PassoPlinko,
  ResultadoAvaliacaoPlinko,
  RiscoPlinko,
} from '../utilitarios/plinko';
import { deCentavos, paraCentavos } from '../utilitarios/moeda';
import {
  PaginacaoEntrada,
  ResultadoPaginado,
  ResumoSaldo,
} from './carteiraModelo';
import { executarRodadaInstantaneaAtomicaPrisma } from './rodadaAtomicaPrisma';

export interface EntradaApostaPlinko {
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
  valorApostado: number;
  chaveIdempotencia?: string;
}

export interface RodadaPlinkoRegistro {
  id: string;
  usuarioId: string;
  tipoJogo: 'PLINKO';
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
  caminho: PassoPlinko[];
  indiceSlot: number;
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

export interface ResultadoRodadaPlinko {
  rodada: RodadaPlinkoRegistro;
  saldo: ResumoSaldo;
  idempotente: boolean;
}

export interface ComandoExecutarRodadaPlinko {
  usuarioId: string;
  valorApostadoCentavos: number;
  entradaAposta: {
    linhas: LinhasPlinko;
    risco: RiscoPlinko;
    valorApostado: number;
  };
  chaveIdempotencia: string;
  avaliarRodada: () => ResultadoAvaliacaoPlinko;
}

export interface RepositorioPlinko {
  executarRodada(
    comando: ComandoExecutarRodadaPlinko,
  ): Promise<ResultadoRodadaPlinko>;
  listarHistoricoUsuario(
    usuarioId: string,
    paginacao: PaginacaoEntrada,
  ): Promise<ResultadoPaginado<RodadaPlinkoRegistro>>;
}

interface EntradaJsonPlinko {
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
}

interface ResultadoJsonPlinko {
  ganhou: boolean;
  linhas: LinhasPlinko;
  risco: RiscoPlinko;
  caminho: PassoPlinko[];
  indiceSlot: number;
}

export function mapearRodadaPlinkoPrisma(
  registro: RodadaJogoPrisma,
): RodadaPlinkoRegistro {
  const entrada = registro.entradaApostaJson as unknown as EntradaJsonPlinko;
  const resultado =
    registro.resultadoSorteioJson as unknown as ResultadoJsonPlinko;

  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipoJogo: 'PLINKO',
    linhas: resultado.linhas ?? entrada.linhas,
    risco: resultado.risco ?? entrada.risco,
    caminho: resultado.caminho ?? [],
    indiceSlot: resultado.indiceSlot,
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
 * Cria o repositório Prisma do Plinko Mico com execução atômica de saldo e ledger.
 */
export function criarRepositorioPlinkoPrisma(
  prisma: PrismaClient,
): RepositorioPlinko {
  return {
    executarRodada(comando) {
      return executarRodadaInstantaneaAtomicaPrisma<RodadaPlinkoRegistro>(
        prisma,
        {
          usuarioId: comando.usuarioId,
          tipoJogo: 'PLINKO',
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
              entradaApostaJson: comando.entradaAposta,
              resultadoSorteioJson: {
                ganhou: avaliacao.ganhou,
                linhas: avaliacao.linhas,
                risco: avaliacao.risco,
                caminho: avaliacao.caminho,
                indiceSlot: avaliacao.indiceSlot,
              },
              descricaoAposta: `Débito de aposta no Plinko Mico (${avaliacao.linhas} linhas, ${avaliacao.risco})`,
              metadadosApostaExtras: { tipoJogo: 'PLINKO' },
              descricaoPremio: `Prêmio do Plinko Mico (${avaliacao.multiplicadorAplicado.toFixed(2)}x no slot ${avaliacao.indiceSlot + 1})`,
              metadadosPremioExtras: {
                indiceSlot: avaliacao.indiceSlot,
                multiplicadorAplicado: avaliacao.multiplicadorAplicado,
              },
            };
          },
          mapearExistente: mapearRodadaPlinkoPrisma,
          construirNova({ id, criadoEmIso, avaliacao }) {
            const resultado = avaliacao.resultadoSorteioJson as {
              ganhou: boolean;
              linhas: LinhasPlinko;
              risco: RiscoPlinko;
              caminho: PassoPlinko[];
              indiceSlot: number;
            };
            return {
              id,
              usuarioId: comando.usuarioId,
              tipoJogo: 'PLINKO',
              linhas: resultado.linhas,
              risco: resultado.risco,
              caminho: resultado.caminho,
              indiceSlot: resultado.indiceSlot,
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
        tipoJogo: 'PLINKO' as const,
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
        itens: registros.map(mapearRodadaPlinkoPrisma),
        pagina: paginacao.pagina,
        limite: paginacao.limite,
        total,
      };
    },
  };
}
