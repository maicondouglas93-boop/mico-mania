import {
  ConfiguracaoMatematicaJogo as ConfiguracaoPrisma,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { deCentavos, formatarDecimalBrl, paraCentavos } from '../utilitarios/moeda';
import {
  LancamentoLedgerRegistro,
  mapearLancamentoLedger,
  PaginacaoEntrada,
  ResultadoPaginado,
  TipoLancamentoSistema,
} from './carteiraModelo';
import { StatusSaqueSistema, TipoChavePixSistema } from './saqueModelo';
import {
  ProvedorDepositoSistema,
  StatusDepositoSistema,
} from './depositoModelo';
import {
  normalizarPreferenciasAudio,
  PapelUsuarioSistema,
  paraUsuarioPublico,
  UsuarioPublico,
} from './usuarioModelo';

export type TipoJogoSistema =
  | 'ROLETA_EUROPEIA'
  | 'DADO_JUSTO'
  | 'CACA_NIQUEL'
  | 'TIGRE_DA_SORTE'
  | 'CAMPO_MINADO'
  | 'CRASH_FOGUETE'
  | 'PLINKO'
  | 'TORRE_MICO'
  | 'RODA_MICO'
  | 'PENALTI_MICO'
  | 'KENO_MICO'
  | 'RASPADINHA_MICO'
  | 'HILO_MICO'
  | 'MICO_OLIMPO'
  | 'COFRE_MICO'
  | 'CORRIDA_MICO'
  | 'CODIGO_MICO';

export interface ConfiguracaoJogoRegistro {
  id: string;
  tipoJogo: TipoJogoSistema;
  versao: number;
  nomeExibicao: string;
  descricaoRegras: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  apostaMinima: number;
  apostaMaxima: number;
  parametros: unknown;
  ativa: boolean;
  criadoPorId: string | null;
  criadoEm: string;
}

export interface ComandoCriarConfiguracaoJogo {
  tipoJogo: TipoJogoSistema;
  nomeExibicao: string;
  descricaoRegras: string;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  apostaMinimaCentavos: number;
  apostaMaximaCentavos: number;
  parametros: Record<string, unknown>;
  ativa: boolean;
  criadoPorId: string;
}

export interface FiltroConfiguracoesJogo {
  tipoJogo?: TipoJogoSistema;
  apenasAtivas?: boolean;
}

export interface FiltroLedgerAdmin extends PaginacaoEntrada {
  usuarioId?: string;
  tipo?: TipoLancamentoSistema;
}

export interface FiltroUsuariosAdmin extends PaginacaoEntrada {
  papel?: PapelUsuarioSistema;
  ativo?: boolean;
  busca?: string;
}

export interface FiltroRodadasAdmin extends PaginacaoEntrada {
  tipoJogo?: TipoJogoSistema;
  usuarioId?: string;
  apenasPremiadas?: boolean;
}

export interface RodadaJogoAdminRegistro {
  id: string;
  usuarioId: string;
  nomeUsuario: string;
  emailUsuario: string;
  tipoJogo: TipoJogoSistema;
  valorApostado: number;
  multiplicadorAplicado: number;
  valorPremio: number;
  lucroLiquido: number;
  rtpTeoricoPercentual: number;
  margemCasaPercentual: number;
  criadoEm: string;
}

export interface DetalhesUsuarioAdmin {
  usuario: UsuarioPublico;
  metricas: {
    totalDepositado: number;
    totalSacado: number;
    totalApostado: number;
    totalPremios: number;
    resultadoLiquidoCasa: number;
    totalRodadas: number;
  };
  ultimosSaques: {
    id: string;
    valor: number;
    status: StatusSaqueSistema;
    chavePix: string;
    tipoChavePix: TipoChavePixSistema;
    criadoEm: string;
  }[];
  ultimosDepositos: {
    id: string;
    valor: number;
    status: string;
    criadoEm: string;
  }[];
  ultimasRodadas: RodadaJogoAdminRegistro[];
  ultimosLancamentos: LancamentoLedgerRegistro[];
}

export interface ResumoSaquesPorStatus {
  status: StatusSaqueSistema;
  quantidade: number;
  valorTotal: number;
}

export interface EstatisticasJogoAuditoria {
  tipoJogo: TipoJogoSistema;
  totalRodadas: number;
  totalApostado: number;
  totalPremios: number;
  resultadoLiquidoCasa: number;
  rtpObservadoPercentual: number;
  rtpTeoricoMedioPercentual: number;
}

export interface ResumoAuditoriaPlataforma {
  totalUsuarios: number;
  usuariosAtivos: number;
  usuariosBloqueados: number;
  saldoTotalDisponivel: number;
  saldoTotalBloqueado: number;
  totalDepositadoConfirmado: number;
  quantidadeDepositosConfirmados: number;
  totalSacadoPago: number;
  quantidadeSaquesPendentes: number;
  valorSaquesPendentes: number;
  totalApostadoGlobal: number;
  totalPremiosGlobal: number;
  ggrTotal: number;
  fluxoCaixaLiquido: number;
  moeda: 'BRL';
  saquesPorStatus: ResumoSaquesPorStatus[];
  estatisticasJogos: EstatisticasJogoAuditoria[];
}

export interface DetalhesRodadaAdmin {
  rodada: RodadaJogoAdminRegistro & {
    entradaAposta: unknown;
    resultadoSorteio: unknown;
    chaveIdempotencia: string;
  };
  lancamentosRelacionados: LancamentoLedgerRegistro[];
}

export interface DetalhesLancamentoAdmin {
  lancamento: LancamentoLedgerRegistro;
  usuario: {
    id: string;
    nomeCompleto: string;
    email: string;
  };
  relacionados: LancamentoLedgerRegistro[];
}

export interface DetalhesSaqueAdmin {
  saque: {
    id: string;
    usuarioId: string;
    valor: number;
    tipoChavePix: TipoChavePixSistema;
    chavePix: string;
    nomeTitular: string;
    cpfTitular: string | null;
    status: StatusSaqueSistema;
    avaliadoPorId: string | null;
    avaliadoEm: string | null;
    pagoEm: string | null;
    identificadorPix: string | null;
    comprovanteUrl: string | null;
    observacaoAdmin: string | null;
    motivoRejeicao: string | null;
    criadoEm: string;
    atualizadoEm: string;
  };
  usuario: {
    id: string;
    nomeCompleto: string;
    email: string;
    cpf: string | null;
  };
  avaliadoPor: {
    id: string;
    nomeCompleto: string;
    email: string;
  } | null;
  lancamentosRelacionados: LancamentoLedgerRegistro[];
}

export interface DetalhesDepositoAdmin {
  deposito: {
    id: string;
    usuarioId: string;
    provedor: ProvedorDepositoSistema;
    provedorPagamentoId: string;
    asaasCobrancaId: string;
    asaasClienteId: string;
    valor: number;
    status: StatusDepositoSistema;
    ticketUrl: string | null;
    expiraEm: string | null;
    confirmadoEm: string | null;
    chaveIdempotencia: string;
    metadadosWebhook: unknown;
    criadoEm: string;
    atualizadoEm: string;
  };
  usuario: {
    id: string;
    nomeCompleto: string;
    email: string;
    cpf: string | null;
  };
  lancamentosRelacionados: LancamentoLedgerRegistro[];
}

export interface RepositorioAuditoria {
  obterResumoPlataforma(): Promise<ResumoAuditoriaPlataforma>;
  listarLedgerGlobal(
    filtro: FiltroLedgerAdmin,
  ): Promise<ResultadoPaginado<LancamentoLedgerRegistro>>;
  listarUsuarios(
    filtro: FiltroUsuariosAdmin,
  ): Promise<ResultadoPaginado<UsuarioPublico>>;
  obterDetalhesUsuario(usuarioId: string): Promise<DetalhesUsuarioAdmin | null>;
  obterDetalhesRodada?(rodadaId: string): Promise<DetalhesRodadaAdmin | null>;
  obterDetalhesLancamento?(
    lancamentoId: string,
  ): Promise<DetalhesLancamentoAdmin | null>;
  obterDetalhesSaque?(saqueId: string): Promise<DetalhesSaqueAdmin | null>;
  obterDetalhesDeposito?(
    depositoId: string,
  ): Promise<DetalhesDepositoAdmin | null>;
  atualizarStatusUsuario(
    usuarioId: string,
    ativo: boolean,
  ): Promise<UsuarioPublico | null>;
  listarRodadasGlobal(
    filtro: FiltroRodadasAdmin,
  ): Promise<ResultadoPaginado<RodadaJogoAdminRegistro>>;
  listarConfiguracoesJogos(
    filtro: FiltroConfiguracoesJogo,
  ): Promise<ConfiguracaoJogoRegistro[]>;
  criarNovaVersaoConfiguracao(
    comando: ComandoCriarConfiguracaoJogo,
  ): Promise<ConfiguracaoJogoRegistro>;
  ativarVersaoConfiguracao(
    configuracaoId: string,
  ): Promise<ConfiguracaoJogoRegistro | null>;
}

function mapearConfiguracaoPrisma(
  registro: ConfiguracaoPrisma,
): ConfiguracaoJogoRegistro {
  return {
    id: registro.id,
    tipoJogo: registro.tipoJogo,
    versao: registro.versao,
    nomeExibicao: registro.nomeExibicao,
    descricaoRegras: registro.descricaoRegras,
    rtpTeoricoPercentual: Number(registro.rtpTeoricoPercentual.toString()),
    margemCasaPercentual: Number(registro.margemCasaPercentual.toString()),
    apostaMinima: deCentavos(paraCentavos(registro.apostaMinima)),
    apostaMaxima: deCentavos(paraCentavos(registro.apostaMaxima)),
    parametros: registro.parametrosJson,
    ativa: registro.ativa,
    criadoPorId: registro.criadoPorId,
    criadoEm: registro.criadoEm.toISOString(),
  };
}

/**
 * Implementação do repositório administrativo de auditoria, estatísticas e versionamento matemático.
 */
export function criarRepositorioAuditoriaPrisma(
  prisma: PrismaClient,
): RepositorioAuditoria {
  return {
    async obterResumoPlataforma() {
      const [
        agregadoUsuarios,
        usuariosAtivos,
        gruposSaques,
        gruposJogos,
        depositosConfirmados,
      ] = await Promise.all([
        prisma.usuario.aggregate({
          _count: { _all: true },
          _sum: { saldoDisponivel: true, saldoBloqueado: true },
        }),
        prisma.usuario.count({ where: { ativo: true } }),
        prisma.solicitacaoSaque.groupBy({
          by: ['status'],
          _count: { _all: true },
          _sum: { valor: true },
        }),
        prisma.rodadaJogo.groupBy({
          by: ['tipoJogo'],
          _count: { _all: true },
          _sum: { valorApostado: true, valorPremio: true },
          _avg: { rtpTeoricoPercentual: true },
        }),
        prisma.depositoPix.aggregate({
          where: { status: 'CONFIRMADO' },
          _count: { _all: true },
          _sum: { valor: true },
        }),
      ]);

      const saquesPorStatus: ResumoSaquesPorStatus[] = gruposSaques.map((grupo) => ({
        status: grupo.status,
        quantidade: grupo._count._all,
        valorTotal: deCentavos(paraCentavos(grupo._sum.valor ?? 0)),
      }));

      let totalSacadoPagoCentavos = 0;
      let quantidadeSaquesPendentes = 0;
      let valorSaquesPendentesCentavos = 0;

      for (const grupo of gruposSaques) {
        const valorCentavos = paraCentavos(grupo._sum.valor ?? 0);
        if (grupo.status === 'PAGO') {
          totalSacadoPagoCentavos += valorCentavos;
        }
        if (grupo.status === 'PENDENTE' || grupo.status === 'EM_ANALISE') {
          quantidadeSaquesPendentes += grupo._count._all;
          valorSaquesPendentesCentavos += valorCentavos;
        }
      }

      let totalApostadoGlobalCentavos = 0;
      let totalPremiosGlobalCentavos = 0;

      const estatisticasJogos: EstatisticasJogoAuditoria[] = gruposJogos.map((grupo) => {
        const totalApostadoCentavos = paraCentavos(grupo._sum.valorApostado ?? 0);
        const totalPremiosCentavos = paraCentavos(grupo._sum.valorPremio ?? 0);
        totalApostadoGlobalCentavos += totalApostadoCentavos;
        totalPremiosGlobalCentavos += totalPremiosCentavos;

        const resultadoLiquidoCasaCentavos =
          totalApostadoCentavos - totalPremiosCentavos;
        const rtpObservadoPercentual =
          totalApostadoCentavos > 0
            ? Number(((totalPremiosCentavos / totalApostadoCentavos) * 100).toFixed(4))
            : 0;

        return {
          tipoJogo: grupo.tipoJogo,
          totalRodadas: grupo._count._all,
          totalApostado: deCentavos(totalApostadoCentavos),
          totalPremios: deCentavos(totalPremiosCentavos),
          resultadoLiquidoCasa: deCentavos(resultadoLiquidoCasaCentavos),
          rtpObservadoPercentual,
          rtpTeoricoMedioPercentual: Number(
            Number(grupo._avg.rtpTeoricoPercentual?.toString() ?? '0').toFixed(4),
          ),
        };
      });

      const totalDepositadoCentavos = paraCentavos(
        depositosConfirmados._sum.valor ?? 0,
      );

      return {
        totalUsuarios: agregadoUsuarios._count._all,
        usuariosAtivos,
        usuariosBloqueados: agregadoUsuarios._count._all - usuariosAtivos,
        saldoTotalDisponivel: deCentavos(
          paraCentavos(agregadoUsuarios._sum.saldoDisponivel ?? 0),
        ),
        saldoTotalBloqueado: deCentavos(
          paraCentavos(agregadoUsuarios._sum.saldoBloqueado ?? 0),
        ),
        totalDepositadoConfirmado: deCentavos(totalDepositadoCentavos),
        quantidadeDepositosConfirmados: depositosConfirmados._count._all,
        totalSacadoPago: deCentavos(totalSacadoPagoCentavos),
        quantidadeSaquesPendentes,
        valorSaquesPendentes: deCentavos(valorSaquesPendentesCentavos),
        totalApostadoGlobal: deCentavos(totalApostadoGlobalCentavos),
        totalPremiosGlobal: deCentavos(totalPremiosGlobalCentavos),
        ggrTotal: deCentavos(
          totalApostadoGlobalCentavos - totalPremiosGlobalCentavos,
        ),
        fluxoCaixaLiquido: deCentavos(
          totalDepositadoCentavos - totalSacadoPagoCentavos,
        ),
        moeda: 'BRL',
        saquesPorStatus,
        estatisticasJogos,
      };
    },

    async listarLedgerGlobal(filtro) {
      const pular = (filtro.pagina - 1) * filtro.limite;
      const onde = {
        ...(filtro.usuarioId ? { usuarioId: filtro.usuarioId } : {}),
        ...(filtro.tipo ? { tipo: filtro.tipo } : {}),
      };

      const [registros, total] = await Promise.all([
        prisma.lancamentoLedger.findMany({
          where: onde,
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: filtro.limite,
        }),
        prisma.lancamentoLedger.count({ where: onde }),
      ]);

      return {
        itens: registros.map(mapearLancamentoLedger),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total,
      };
    },

    async listarUsuarios(filtro) {
      const pular = (filtro.pagina - 1) * filtro.limite;
      const termo = filtro.busca?.trim();
      const onde: Prisma.UsuarioWhereInput = {
        ...(filtro.papel ? { papel: filtro.papel } : {}),
        ...(filtro.ativo !== undefined ? { ativo: filtro.ativo } : {}),
        ...(termo
          ? {
              OR: [
                { nomeCompleto: { contains: termo, mode: 'insensitive' } },
                { email: { contains: termo, mode: 'insensitive' } },
                { cpf: { contains: termo } },
              ],
            }
          : {}),
      };

      const [registros, total] = await Promise.all([
        prisma.usuario.findMany({
          where: onde,
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: filtro.limite,
        }),
        prisma.usuario.count({ where: onde }),
      ]);

      return {
        itens: registros.map((u) =>
          paraUsuarioPublico({
            id: u.id,
            nomeCompleto: u.nomeCompleto,
            email: u.email,
            cpf: u.cpf,
            dataNascimento: u.dataNascimento,
            senhaHash: u.senhaHash,
            papel: u.papel,
            ativo: u.ativo,
            asaasClienteId: u.asaasClienteId,
            codigoIndicacao: u.codigoIndicacao,
            indicadoPorId: u.indicadoPorId,
            saldoDisponivelCentavos: paraCentavos(u.saldoDisponivel),
            saldoBloqueadoCentavos: paraCentavos(u.saldoBloqueado),
            preferenciasAudio: normalizarPreferenciasAudio(u.preferenciasAudioJson),
            chaveRecuperacaoHash: u.chaveRecuperacaoHash,
            chaveRecuperacaoGeradaEm: u.chaveRecuperacaoGeradaEm,
            criadoEm: u.criadoEm,
            atualizadoEm: u.atualizadoEm,
          }),
        ),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total,
      };
    },

    async obterDetalhesUsuario(usuarioId) {
      const u = await prisma.usuario.findUnique({ where: { id: usuarioId } });
      if (!u) return null;

      const [
        agregadoDepositos,
        agregadoSaques,
        agregadoRodadas,
        ultimosSaques,
        ultimosDepositos,
        ultimasRodadas,
        ultimosLancamentos,
      ] = await Promise.all([
        prisma.depositoPix.aggregate({
          where: { usuarioId, status: 'CONFIRMADO' },
          _sum: { valor: true },
        }),
        prisma.solicitacaoSaque.aggregate({
          where: { usuarioId, status: 'PAGO' },
          _sum: { valor: true },
        }),
        prisma.rodadaJogo.aggregate({
          where: { usuarioId },
          _count: { _all: true },
          _sum: { valorApostado: true, valorPremio: true },
        }),
        prisma.solicitacaoSaque.findMany({
          where: { usuarioId },
          orderBy: { criadoEm: 'desc' },
          take: 10,
        }),
        prisma.depositoPix.findMany({
          where: { usuarioId },
          orderBy: { criadoEm: 'desc' },
          take: 10,
        }),
        prisma.rodadaJogo.findMany({
          where: { usuarioId },
          orderBy: { criadoEm: 'desc' },
          take: 10,
        }),
        prisma.lancamentoLedger.findMany({
          where: { usuarioId },
          orderBy: { criadoEm: 'desc' },
          take: 15,
        }),
      ]);

      const totalApostadoCent = paraCentavos(
        agregadoRodadas._sum.valorApostado ?? 0,
      );
      const totalPremiosCent = paraCentavos(agregadoRodadas._sum.valorPremio ?? 0);

      return {
        usuario: paraUsuarioPublico({
          id: u.id,
          nomeCompleto: u.nomeCompleto,
          email: u.email,
          cpf: u.cpf,
          dataNascimento: u.dataNascimento,
          senhaHash: u.senhaHash,
          papel: u.papel,
          ativo: u.ativo,
          asaasClienteId: u.asaasClienteId,
          codigoIndicacao: u.codigoIndicacao,
          indicadoPorId: u.indicadoPorId,
          saldoDisponivelCentavos: paraCentavos(u.saldoDisponivel),
          saldoBloqueadoCentavos: paraCentavos(u.saldoBloqueado),
          preferenciasAudio: normalizarPreferenciasAudio(u.preferenciasAudioJson),
          chaveRecuperacaoHash: u.chaveRecuperacaoHash,
          chaveRecuperacaoGeradaEm: u.chaveRecuperacaoGeradaEm,
          criadoEm: u.criadoEm,
          atualizadoEm: u.atualizadoEm,
        }),
        metricas: {
          totalDepositado: deCentavos(paraCentavos(agregadoDepositos._sum.valor ?? 0)),
          totalSacado: deCentavos(paraCentavos(agregadoSaques._sum.valor ?? 0)),
          totalApostado: deCentavos(totalApostadoCent),
          totalPremios: deCentavos(totalPremiosCent),
          resultadoLiquidoCasa: deCentavos(totalApostadoCent - totalPremiosCent),
          totalRodadas: agregadoRodadas._count._all,
        },
        ultimosSaques: ultimosSaques.map((s) => ({
          id: s.id,
          valor: deCentavos(paraCentavos(s.valor)),
          status: s.status,
          chavePix: s.chavePix,
          tipoChavePix: s.tipoChavePix,
          criadoEm: s.criadoEm.toISOString(),
        })),
        ultimosDepositos: ultimosDepositos.map((d) => ({
          id: d.id,
          valor: deCentavos(paraCentavos(d.valor)),
          status: d.status,
          criadoEm: d.criadoEm.toISOString(),
        })),
        ultimasRodadas: ultimasRodadas.map((r) => ({
          id: r.id,
          usuarioId: r.usuarioId,
          nomeUsuario: u.nomeCompleto,
          emailUsuario: u.email,
          tipoJogo: r.tipoJogo,
          valorApostado: deCentavos(paraCentavos(r.valorApostado)),
          multiplicadorAplicado: Number(r.multiplicadorAplicado.toString()),
          valorPremio: deCentavos(paraCentavos(r.valorPremio)),
          lucroLiquido: deCentavos(paraCentavos(r.lucroLiquido)),
          rtpTeoricoPercentual: Number(r.rtpTeoricoPercentual.toString()),
          margemCasaPercentual: Number(r.margemCasaPercentual.toString()),
          criadoEm: r.criadoEm.toISOString(),
        })),
        ultimosLancamentos: ultimosLancamentos.map(mapearLancamentoLedger),
      };
    },

    async atualizarStatusUsuario(usuarioId, ativo) {
      const existente = await prisma.usuario.findUnique({ where: { id: usuarioId } });
      if (!existente) return null;

      const u = await prisma.usuario.update({
        where: { id: usuarioId },
        data: { ativo },
      });

      return paraUsuarioPublico({
        id: u.id,
        nomeCompleto: u.nomeCompleto,
        email: u.email,
        cpf: u.cpf,
        dataNascimento: u.dataNascimento,
        senhaHash: u.senhaHash,
        papel: u.papel,
        ativo: u.ativo,
        asaasClienteId: u.asaasClienteId,
        codigoIndicacao: u.codigoIndicacao,
        indicadoPorId: u.indicadoPorId,
        saldoDisponivelCentavos: paraCentavos(u.saldoDisponivel),
        saldoBloqueadoCentavos: paraCentavos(u.saldoBloqueado),
        preferenciasAudio: normalizarPreferenciasAudio(u.preferenciasAudioJson),
        chaveRecuperacaoHash: u.chaveRecuperacaoHash,
        chaveRecuperacaoGeradaEm: u.chaveRecuperacaoGeradaEm,
        criadoEm: u.criadoEm,
        atualizadoEm: u.atualizadoEm,
      });
    },

    async listarRodadasGlobal(filtro) {
      const pular = (filtro.pagina - 1) * filtro.limite;
      const onde: Prisma.RodadaJogoWhereInput = {
        ...(filtro.tipoJogo ? { tipoJogo: filtro.tipoJogo } : {}),
        ...(filtro.usuarioId ? { usuarioId: filtro.usuarioId } : {}),
        ...(filtro.apenasPremiadas ? { valorPremio: { gt: '0' } } : {}),
      };

      const [registros, total] = await Promise.all([
        prisma.rodadaJogo.findMany({
          where: onde,
          include: {
            usuario: { select: { nomeCompleto: true, email: true } },
          },
          orderBy: { criadoEm: 'desc' },
          skip: pular,
          take: filtro.limite,
        }),
        prisma.rodadaJogo.count({ where: onde }),
      ]);

      return {
        itens: registros.map((r) => ({
          id: r.id,
          usuarioId: r.usuarioId,
          nomeUsuario: r.usuario.nomeCompleto,
          emailUsuario: r.usuario.email,
          tipoJogo: r.tipoJogo,
          valorApostado: deCentavos(paraCentavos(r.valorApostado)),
          multiplicadorAplicado: Number(r.multiplicadorAplicado.toString()),
          valorPremio: deCentavos(paraCentavos(r.valorPremio)),
          lucroLiquido: deCentavos(paraCentavos(r.lucroLiquido)),
          rtpTeoricoPercentual: Number(r.rtpTeoricoPercentual.toString()),
          margemCasaPercentual: Number(r.margemCasaPercentual.toString()),
          criadoEm: r.criadoEm.toISOString(),
        })),
        pagina: filtro.pagina,
        limite: filtro.limite,
        total,
      };
    },

    async listarConfiguracoesJogos(filtro) {
      const onde = {
        ...(filtro.tipoJogo ? { tipoJogo: filtro.tipoJogo } : {}),
        ...(filtro.apenasAtivas ? { ativa: true } : {}),
      };

      const registros = await prisma.configuracaoMatematicaJogo.findMany({
        where: onde,
        orderBy: [{ tipoJogo: 'asc' }, { versao: 'desc' }],
      });

      return registros.map(mapearConfiguracaoPrisma);
    },

    async criarNovaVersaoConfiguracao(comando) {
      return prisma.$transaction(async (tx) => {
        const ultima = await tx.configuracaoMatematicaJogo.findFirst({
          where: { tipoJogo: comando.tipoJogo },
          orderBy: { versao: 'desc' },
          select: { versao: true },
        });

        const novaVersao = (ultima?.versao ?? 0) + 1;

        if (comando.ativa) {
          await tx.configuracaoMatematicaJogo.updateMany({
            where: { tipoJogo: comando.tipoJogo, ativa: true },
            data: { ativa: false },
          });
        }

        const criada = await tx.configuracaoMatematicaJogo.create({
          data: {
            tipoJogo: comando.tipoJogo,
            versao: novaVersao,
            nomeExibicao: comando.nomeExibicao,
            descricaoRegras: comando.descricaoRegras,
            rtpTeoricoPercentual: comando.rtpTeoricoPercentual.toFixed(4),
            margemCasaPercentual: comando.margemCasaPercentual.toFixed(4),
            apostaMinima: formatarDecimalBrl(comando.apostaMinimaCentavos),
            apostaMaxima: formatarDecimalBrl(comando.apostaMaximaCentavos),
            parametrosJson: comando.parametros as Prisma.InputJsonValue,
            ativa: comando.ativa,
            criadoPorId: comando.criadoPorId,
          },
        });

        return mapearConfiguracaoPrisma(criada);
      });
    },

    async ativarVersaoConfiguracao(configuracaoId) {
      return prisma.$transaction(async (tx) => {
        const alvo = await tx.configuracaoMatematicaJogo.findUnique({
          where: { id: configuracaoId },
        });
        if (!alvo) return null;

        await tx.configuracaoMatematicaJogo.updateMany({
          where: { tipoJogo: alvo.tipoJogo, ativa: true },
          data: { ativa: false },
        });

        const atualizada = await tx.configuracaoMatematicaJogo.update({
          where: { id: configuracaoId },
          data: { ativa: true },
        });

        return mapearConfiguracaoPrisma(atualizada);
      });
    },

    async obterDetalhesRodada(rodadaId) {
      const registro = await prisma.rodadaJogo.findUnique({
        where: { id: rodadaId },
        include: {
          usuario: { select: { nomeCompleto: true, email: true } },
        },
      });
      if (!registro) return null;

      const lancamentos = await prisma.lancamentoLedger.findMany({
        where: {
          usuarioId: registro.usuarioId,
          OR: [
            { referenciaId: registro.id },
            { referenciaId: registro.chaveIdempotencia },
          ],
        },
        orderBy: { criadoEm: 'asc' },
      });

      return {
        rodada: {
          id: registro.id,
          usuarioId: registro.usuarioId,
          nomeUsuario: registro.usuario.nomeCompleto,
          emailUsuario: registro.usuario.email,
          tipoJogo: registro.tipoJogo,
          valorApostado: deCentavos(paraCentavos(registro.valorApostado)),
          multiplicadorAplicado: Number(
            registro.multiplicadorAplicado.toString(),
          ),
          valorPremio: deCentavos(paraCentavos(registro.valorPremio)),
          lucroLiquido: deCentavos(paraCentavos(registro.lucroLiquido)),
          rtpTeoricoPercentual: Number(
            registro.rtpTeoricoPercentual.toString(),
          ),
          margemCasaPercentual: Number(
            registro.margemCasaPercentual.toString(),
          ),
          entradaAposta: registro.entradaApostaJson,
          resultadoSorteio: registro.resultadoSorteioJson,
          chaveIdempotencia: registro.chaveIdempotencia,
          criadoEm: registro.criadoEm.toISOString(),
        },
        lancamentosRelacionados: lancamentos.map(mapearLancamentoLedger),
      };
    },

    async obterDetalhesLancamento(lancamentoId) {
      const registro = await prisma.lancamentoLedger.findUnique({
        where: { id: lancamentoId },
        include: {
          usuario: { select: { id: true, nomeCompleto: true, email: true } },
        },
      });
      if (!registro) return null;

      const relacionados = registro.referenciaId
        ? await prisma.lancamentoLedger.findMany({
            where: {
              referenciaId: registro.referenciaId,
              id: { not: registro.id },
            },
            orderBy: { criadoEm: 'asc' },
          })
        : [];

      return {
        lancamento: mapearLancamentoLedger(registro),
        usuario: registro.usuario,
        relacionados: relacionados.map(mapearLancamentoLedger),
      };
    },

    async obterDetalhesSaque(saqueId) {
      const registro = await prisma.solicitacaoSaque.findUnique({
        where: { id: saqueId },
        include: {
          usuario: {
            select: { id: true, nomeCompleto: true, email: true, cpf: true },
          },
          avaliadoPor: {
            select: { id: true, nomeCompleto: true, email: true },
          },
        },
      });
      if (!registro) return null;

      const lancamentos = await prisma.lancamentoLedger.findMany({
        where: { referenciaId: registro.id },
        orderBy: { criadoEm: 'asc' },
      });

      return {
        saque: {
          id: registro.id,
          usuarioId: registro.usuarioId,
          valor: deCentavos(paraCentavos(registro.valor)),
          tipoChavePix: registro.tipoChavePix,
          chavePix: registro.chavePix,
          nomeTitular: registro.nomeTitular,
          cpfTitular: registro.cpfTitular,
          status: registro.status,
          avaliadoPorId: registro.avaliadoPorId,
          avaliadoEm: registro.avaliadoEm
            ? registro.avaliadoEm.toISOString()
            : null,
          pagoEm: registro.pagoEm ? registro.pagoEm.toISOString() : null,
          identificadorPix: registro.identificadorPix,
          comprovanteUrl: registro.comprovanteUrl,
          observacaoAdmin: registro.observacaoAdmin,
          motivoRejeicao: registro.motivoRejeicao,
          criadoEm: registro.criadoEm.toISOString(),
          atualizadoEm: registro.atualizadoEm.toISOString(),
        },
        usuario: registro.usuario,
        avaliadoPor: registro.avaliadoPor,
        lancamentosRelacionados: lancamentos.map(mapearLancamentoLedger),
      };
    },

    async obterDetalhesDeposito(depositoId) {
      const registro = await prisma.depositoPix.findUnique({
        where: { id: depositoId },
        include: {
          usuario: {
            select: { id: true, nomeCompleto: true, email: true, cpf: true },
          },
        },
      });
      if (!registro) return null;

      const lancamentos = await prisma.lancamentoLedger.findMany({
        where: { referenciaId: registro.id },
        orderBy: { criadoEm: 'asc' },
      });

      const provedor: ProvedorDepositoSistema =
        registro.provedor === 'MERCADOPAGO'
          ? 'MERCADOPAGO'
          : registro.provedor === 'INFINITEPAY'
            ? 'INFINITEPAY'
            : 'ASAAS';

      return {
        deposito: {
          id: registro.id,
          usuarioId: registro.usuarioId,
          provedor,
          provedorPagamentoId: registro.asaasCobrancaId,
          asaasCobrancaId: registro.asaasCobrancaId,
          asaasClienteId: registro.asaasClienteId,
          valor: deCentavos(paraCentavos(registro.valor)),
          status: registro.status,
          ticketUrl: registro.ticketUrl,
          expiraEm: registro.expiraEm ? registro.expiraEm.toISOString() : null,
          confirmadoEm: registro.confirmadoEm
            ? registro.confirmadoEm.toISOString()
            : null,
          chaveIdempotencia: registro.chaveIdempotencia,
          metadadosWebhook: registro.metadadosWebhook,
          criadoEm: registro.criadoEm.toISOString(),
          atualizadoEm: registro.atualizadoEm.toISOString(),
        },
        usuario: registro.usuario,
        lancamentosRelacionados: lancamentos.map(mapearLancamentoLedger),
      };
    },
  };
}
