import dotenv from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
import { obterRegrasCacaNiquel } from '../src/utilitarios/cacaNiquel';
import { obterRegrasCampoMinado } from '../src/utilitarios/campoMinado';
import { obterRegrasCrashFoguete } from '../src/utilitarios/crashFoguete';
import { obterRegrasDadoJusto } from '../src/utilitarios/dadoJusto';
import { obterRegrasPlinko } from '../src/utilitarios/plinko';
import { obterRegrasPenalti } from '../src/utilitarios/penaltiMico';
import { obterRegrasHiLo } from '../src/utilitarios/hiloMico';
import { obterRegrasCofre } from '../src/utilitarios/cofreMico';
import { obterRegrasCorrida } from '../src/utilitarios/corridaMico';
import { obterRegrasCodigo } from '../src/utilitarios/codigoMico';
import { obterRegrasMicoOlimpo } from '../src/utilitarios/micoOlimpo';
import { obterRegrasKeno } from '../src/utilitarios/kenoMico';
import { obterRegrasRaspadinha } from '../src/utilitarios/raspadinhaMico';
import { obterRegrasRoda } from '../src/utilitarios/rodaMico';
import { obterRegrasRoletaEuropeia } from '../src/utilitarios/roletaEuropeia';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { obterRegrasTigreDaSorte } from '../src/utilitarios/tigreDaSorte';
import { obterRegrasTorre } from '../src/utilitarios/torreMico';
import { gerarCodigoIndicacao } from '../src/utilitarios/indicacao';
import { normalizarCpf, validarCpf } from '../src/utilitarios/validacoesBrasil';

dotenv.config({ quiet: true });

async function executarSemente(): Promise<void> {
  const prisma = new PrismaClient();

  try {
    const emailAdmin = (
      process.env.ADMIN_INICIAL_EMAIL ?? 'admin@cassino-platform.local'
    )
      .trim()
      .toLowerCase();
    const senhaAdmin = process.env.ADMIN_INICIAL_SENHA ?? 'Admin@123456';
    const nomeAdmin = (
      process.env.ADMIN_INICIAL_NOME ?? 'Administrador Inicial'
    ).trim();
    const cpfAdmin = normalizarCpf(
      process.env.ADMIN_INICIAL_CPF ?? '52998224725',
    );

    if (!validarCpf(cpfAdmin)) {
      throw new Error('ADMIN_INICIAL_CPF inválido para execução do seed.');
    }

    if (senhaAdmin.length < 8) {
      throw new Error(
        'ADMIN_INICIAL_SENHA deve conter no mínimo 8 caracteres.',
      );
    }

    let administrador = await prisma.usuario.findUnique({
      where: { email: emailAdmin },
    });

    if (!administrador) {
      const senhaHash = await gerarHashSenha(senhaAdmin);
      administrador = await prisma.usuario.create({
        data: {
          nomeCompleto: nomeAdmin,
          email: emailAdmin,
          cpf: cpfAdmin,
          dataNascimento: new Date('1990-01-01T00:00:00.000Z'),
          senhaHash,
          papel: 'ADMINISTRADOR',
          ativo: true,
          codigoIndicacao: gerarCodigoIndicacao(),
          saldoDisponivel: '0.00',
          saldoBloqueado: '0.00',
        },
      });
      console.info(`[seed] Administrador criado: ${administrador.email}`);
    } else {
      console.info(`[seed] Administrador já existente: ${administrador.email}`);
    }

    const regrasRoleta = obterRegrasRoletaEuropeia();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'ROLETA_EUROPEIA',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'ROLETA_EUROPEIA',
        versao: 1,
        nomeExibicao: regrasRoleta.nomeExibicao,
        descricaoRegras:
          'Roleta Europeia de 37 casas (0 a 36) com sorteio criptográfico auditado.',
        rtpTeoricoPercentual: regrasRoleta.rtpTeoricoPercentual.toFixed(4),
        margemCasaPercentual: regrasRoleta.margemCasaPercentual.toFixed(4),
        apostaMinima: regrasRoleta.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasRoleta.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasRoleta as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasDado = obterRegrasDadoJusto();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'DADO_JUSTO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'DADO_JUSTO',
        versao: 1,
        nomeExibicao: regrasDado.nomeExibicao,
        descricaoRegras:
          'Dado Justo de 0.00 a 99.99 com escolha de alvo inteiro (2 a 98) e direção ABAIXO/ACIMA.',
        rtpTeoricoPercentual: regrasDado.rtpTeoricoAlvoPercentual.toFixed(4),
        margemCasaPercentual: regrasDado.margemCasaAlvoPercentual.toFixed(4),
        apostaMinima: regrasDado.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasDado.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasDado as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasCacaNiquel = obterRegrasCacaNiquel();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'CACA_NIQUEL',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'CACA_NIQUEL',
        versao: 1,
        nomeExibicao: regrasCacaNiquel.nomeExibicao,
        descricaoRegras:
          'Caça-Níquel 3 rolos de 20 posições (8.000 combinações) com tabela fechada e RTP exato de 97,05%.',
        rtpTeoricoPercentual: regrasCacaNiquel.rtpTeoricoPercentual.toFixed(4),
        margemCasaPercentual: regrasCacaNiquel.margemCasaPercentual.toFixed(4),
        apostaMinima: regrasCacaNiquel.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasCacaNiquel.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasCacaNiquel as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasTigre = obterRegrasTigreDaSorte();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'TIGRE_DA_SORTE',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'TIGRE_DA_SORTE',
        versao: 1,
        nomeExibicao: regrasTigre.nomeExibicao,
        descricaoRegras:
          'Grade 3x3 com 5 linhas de pagamento, símbolo WILD coringa e Bônus Tela Cheia 10x.',
        rtpTeoricoPercentual: regrasTigre.rtpTeoricoPercentual.toFixed(4),
        margemCasaPercentual: regrasTigre.margemCasaPercentual.toFixed(4),
        apostaMinima: regrasTigre.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasTigre.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasTigre as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasCampoMinado = obterRegrasCampoMinado();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'CAMPO_MINADO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'CAMPO_MINADO',
        versao: 1,
        nomeExibicao: regrasCampoMinado.nomeExibicao,
        descricaoRegras: regrasCampoMinado.descricaoRegras,
        rtpTeoricoPercentual: regrasCampoMinado.rtpTeoricoPercentual.toFixed(4),
        margemCasaPercentual: regrasCampoMinado.margemCasaPercentual.toFixed(4),
        apostaMinima: regrasCampoMinado.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasCampoMinado.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasCampoMinado as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasCrash = obterRegrasCrashFoguete();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'CRASH_FOGUETE',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'CRASH_FOGUETE',
        versao: 1,
        nomeExibicao: regrasCrash.nomeExibicao,
        descricaoRegras: regrasCrash.descricaoRegras,
        rtpTeoricoPercentual: regrasCrash.rtpTeoricoPercentual.toFixed(4),
        margemCasaPercentual: regrasCrash.margemCasaPercentual.toFixed(4),
        apostaMinima: regrasCrash.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasCrash.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasCrash as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasPlinko = obterRegrasPlinko();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'PLINKO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'PLINKO',
        versao: 1,
        nomeExibicao: regrasPlinko.nomeExibicao,
        descricaoRegras: regrasPlinko.descricaoRegras,
        rtpTeoricoPercentual: regrasPlinko.rtpTeoricoAlvoPercentual.toFixed(4),
        margemCasaPercentual: regrasPlinko.margemCasaAlvoPercentual.toFixed(4),
        apostaMinima: regrasPlinko.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasPlinko.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasPlinko as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasTorre = obterRegrasTorre();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'TORRE_MICO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'TORRE_MICO',
        versao: 1,
        nomeExibicao: regrasTorre.nomeExibicao,
        descricaoRegras: regrasTorre.descricaoRegras,
        rtpTeoricoPercentual: regrasTorre.rtpTeoricoPercentual.toFixed(4),
        margemCasaPercentual: regrasTorre.margemCasaPercentual.toFixed(4),
        apostaMinima: regrasTorre.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasTorre.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasTorre as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasRoda = obterRegrasRoda();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'RODA_MICO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'RODA_MICO',
        versao: 1,
        nomeExibicao: regrasRoda.nomeExibicao,
        descricaoRegras: regrasRoda.descricaoRegras,
        rtpTeoricoPercentual: regrasRoda.rtpTeoricoAlvoPercentual.toFixed(4),
        margemCasaPercentual: regrasRoda.margemCasaAlvoPercentual.toFixed(4),
        apostaMinima: regrasRoda.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasRoda.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasRoda as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasPenalti = obterRegrasPenalti();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'PENALTI_MICO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'PENALTI_MICO',
        versao: 1,
        nomeExibicao: regrasPenalti.nomeExibicao,
        descricaoRegras: regrasPenalti.descricaoRegras,
        rtpTeoricoPercentual: regrasPenalti.rtpTeoricoPercentual.toFixed(4),
        margemCasaPercentual: regrasPenalti.margemCasaPercentual.toFixed(4),
        apostaMinima: regrasPenalti.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasPenalti.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasPenalti as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasKeno = obterRegrasKeno();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'KENO_MICO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'KENO_MICO',
        versao: 1,
        nomeExibicao: regrasKeno.nomeExibicao,
        descricaoRegras: regrasKeno.descricaoRegras,
        rtpTeoricoPercentual: regrasKeno.rtpTeoricoAlvoPercentual.toFixed(4),
        margemCasaPercentual: regrasKeno.margemCasaAlvoPercentual.toFixed(4),
        apostaMinima: regrasKeno.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasKeno.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasKeno as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasRaspadinha = obterRegrasRaspadinha();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'RASPADINHA_MICO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'RASPADINHA_MICO',
        versao: 1,
        nomeExibicao: regrasRaspadinha.nomeExibicao,
        descricaoRegras: regrasRaspadinha.descricaoRegras,
        rtpTeoricoPercentual:
          regrasRaspadinha.rtpTeoricoAlvoPercentual.toFixed(4),
        margemCasaPercentual:
          regrasRaspadinha.margemCasaAlvoPercentual.toFixed(4),
        apostaMinima: regrasRaspadinha.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasRaspadinha.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasRaspadinha as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasHiLo = obterRegrasHiLo();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'HILO_MICO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'HILO_MICO',
        versao: 1,
        nomeExibicao: regrasHiLo.nomeExibicao,
        descricaoRegras: regrasHiLo.descricaoRegras,
        rtpTeoricoPercentual: regrasHiLo.rtpTeoricoPercentual.toFixed(4),
        margemCasaPercentual: regrasHiLo.margemCasaPercentual.toFixed(4),
        apostaMinima: regrasHiLo.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasHiLo.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasHiLo as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasMicoOlimpo = obterRegrasMicoOlimpo();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: {
        tipoJogo_versao: {
          tipoJogo: 'MICO_OLIMPO',
          versao: 1,
        },
      },
      update: {},
      create: {
        tipoJogo: 'MICO_OLIMPO',
        versao: 1,
        nomeExibicao: regrasMicoOlimpo.nomeExibicao,
        descricaoRegras: regrasMicoOlimpo.descricaoRegras,
        rtpTeoricoPercentual:
          regrasMicoOlimpo.rtpTeoricoPercentual.toFixed(4),
        margemCasaPercentual:
          regrasMicoOlimpo.margemCasaPercentual.toFixed(4),
        apostaMinima: regrasMicoOlimpo.limitesAposta.minima.toFixed(2),
        apostaMaxima: regrasMicoOlimpo.limitesAposta.maxima.toFixed(2),
        parametrosJson: regrasMicoOlimpo as unknown as Prisma.InputJsonValue,
        ativa: true,
        criadoPorId: administrador.id,
      },
    });

    const regrasCofre = obterRegrasCofre();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: { tipoJogo_versao: { tipoJogo: 'COFRE_MICO', versao: 1 } },
      update: {},
      create: {
        tipoJogo: 'COFRE_MICO',
        versao: 1,
        nomeExibicao: regrasCofre.nomeExibicao,
        descricaoRegras: regrasCofre.descricaoRegras,
        rtpTeoricoPercentual: regrasCofre.rtpTeoricoPercentual,
        margemCasaPercentual: regrasCofre.margemCasaPercentual,
        apostaMinima: regrasCofre.limitesAposta.minima,
        apostaMaxima: regrasCofre.limitesAposta.maxima,
        parametrosJson: regrasCofre,
        criadoPorId: administrador.id,
      },
    });

    const regrasCorrida = obterRegrasCorrida();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: { tipoJogo_versao: { tipoJogo: 'CORRIDA_MICO', versao: 1 } },
      update: {},
      create: {
        tipoJogo: 'CORRIDA_MICO',
        versao: 1,
        nomeExibicao: regrasCorrida.nomeExibicao,
        descricaoRegras: regrasCorrida.descricaoRegras,
        rtpTeoricoPercentual: regrasCorrida.rtpTeoricoPercentual,
        margemCasaPercentual: regrasCorrida.margemCasaPercentual,
        apostaMinima: regrasCorrida.limitesAposta.minima,
        apostaMaxima: regrasCorrida.limitesAposta.maxima,
        parametrosJson: regrasCorrida,
        criadoPorId: administrador.id,
      },
    });

    const regrasCodigo = obterRegrasCodigo();
    await prisma.configuracaoMatematicaJogo.upsert({
      where: { tipoJogo_versao: { tipoJogo: 'CODIGO_MICO', versao: 1 } },
      update: {},
      create: {
        tipoJogo: 'CODIGO_MICO',
        versao: 1,
        nomeExibicao: regrasCodigo.nomeExibicao,
        descricaoRegras: regrasCodigo.descricaoRegras,
        rtpTeoricoPercentual: regrasCodigo.rtpTeoricoPercentual,
        margemCasaPercentual: regrasCodigo.margemCasaPercentual,
        apostaMinima: regrasCodigo.limitesAposta.minima,
        apostaMaxima: regrasCodigo.limitesAposta.maxima,
        parametrosJson: regrasCodigo,
        criadoPorId: administrador.id,
      },
    });

    await prisma.configuracaoIndicacao.upsert({
      where: { id: 'padrao' },
      update: {},
      create: {
        id: 'padrao',
        ativa: true,
        valorBonusIndicador: '10.00',
        valorBonusIndicado: '0.00',
        depositoMinimo: '20.00',
        gatilho: 'PRIMEIRO_DEPOSITO',
        atualizadoPorId: administrador.id,
      },
    });

    console.info(
      '[seed] Configurações matemáticas iniciais v1 verificadas (ROLETA_EUROPEIA, DADO_JUSTO, CACA_NIQUEL, TIGRE_DA_SORTE, CAMPO_MINADO, CRASH_FOGUETE, PLINKO, TORRE_MICO, RODA_MICO, PENALTI_MICO, KENO_MICO, RASPADINHA_MICO, HILO_MICO e MICO_OLIMPO).',
    );
  } finally {
    await prisma.$disconnect();
  }
}

executarSemente().catch((erro) => {
  console.error('[seed] Falha ao executar semente do banco:', erro);
  process.exit(1);
});
