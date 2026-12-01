import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { criarAplicativo } from '../src/aplicativo';
import { ConfiguracaoJogoRegistro } from '../src/modelos/auditoriaModelo';
import { ClienteAsaas } from '../src/servicos/asaasCliente';
import { obterRegrasCacaNiquel } from '../src/utilitarios/cacaNiquel';
import { obterRegrasCampoMinado } from '../src/utilitarios/campoMinado';
import { obterRegrasCrashFoguete } from '../src/utilitarios/crashFoguete';
import { obterRegrasDadoJusto } from '../src/utilitarios/dadoJusto';
import { paraCentavos } from '../src/utilitarios/moeda';
import { obterRegrasPlinko } from '../src/utilitarios/plinko';
import { obterRegrasPenalti } from '../src/utilitarios/penaltiMico';
import { obterRegrasHiLo } from '../src/utilitarios/hiloMico';
import { obterRegrasMicoOlimpo } from '../src/utilitarios/micoOlimpo';
import { obterRegrasKeno } from '../src/utilitarios/kenoMico';
import { obterRegrasRaspadinha } from '../src/utilitarios/raspadinhaMico';
import { obterRegrasRoda } from '../src/utilitarios/rodaMico';
import { obterRegrasRoletaEuropeia } from '../src/utilitarios/roletaEuropeia';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { obterRegrasTigreDaSorte } from '../src/utilitarios/tigreDaSorte';
import { obterRegrasTorre } from '../src/utilitarios/torreMico';
import { criarBancoMemoriaTeste } from '../testes/suporte/repositorioMemoria';

const PORTA = Number(process.env.PORT ?? 3333);
const JWT_SEGREDO_LOCAL =
  process.env.JWT_SECRET?.trim() ||
  'segredo_local_desenvolvimento_mico_mania_32_caracteres';
const ARQUIVO_CONFIGS_LOCAIS = resolve(
  process.cwd(),
  '.configuracoes-locais.json',
);

async function salvarConfigsLocais(itens: ConfiguracaoJogoRegistro[]): Promise<void> {
  try {
    writeFileSync(ARQUIVO_CONFIGS_LOCAIS, JSON.stringify(itens, null, 2), 'utf8');
  } catch (erro) {
    console.warn('[Mico Mania Backend - Memória] Falha ao salvar configurações locais:', erro);
  }
}

async function iniciarServidorMemoria(): Promise<void> {
  const banco = criarBancoMemoriaTeste();

  const [hashAdmin, hashJogador] = await Promise.all([
    gerarHashSenha('Admin@123456'),
    gerarHashSenha('Jogador@123'),
  ]);

  const admin = banco.inserirUsuario({
    nomeCompleto: 'Administrador Mico Mania',
    email: 'admin@micomania.local',
    cpf: '52998224725',
    senhaHash: hashAdmin,
    papel: 'ADMINISTRADOR',
  });

  const jogador = banco.inserirUsuario({
    nomeCompleto: 'Jogador Teste Mico Mania',
    email: 'jogador@micomania.local',
    cpf: '12345678909',
    senhaHash: hashJogador,
    papel: 'JOGADOR',
  });

  await banco.repositorios.carteira.creditarManualmente({
    usuarioId: jogador.id,
    valorCentavos: 50_000, // R$ 500,00
    tipo: 'AJUSTE_ADMINISTRATIVO',
    descricao: 'Crédito inicial de boas-vindas',
    chaveIdempotencia: 'seed-memoria-jogador-inicial',
    metadados: { origem: 'servidorMemoria' },
  });

  // Restaura versões salvas localmente (se existirem)
  if (existsSync(ARQUIVO_CONFIGS_LOCAIS)) {
    try {
      const bruto = readFileSync(ARQUIVO_CONFIGS_LOCAIS, 'utf8');
      const salvas = JSON.parse(bruto) as ConfiguracaoJogoRegistro[];
      if (Array.isArray(salvas)) {
        const ordenadas = [...salvas].sort(
          (a, b) => a.tipoJogo.localeCompare(b.tipoJogo) || a.versao - b.versao,
        );
        for (const item of ordenadas) {
          await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
            tipoJogo: item.tipoJogo,
            nomeExibicao: item.nomeExibicao,
            descricaoRegras: item.descricaoRegras,
            rtpTeoricoPercentual: item.rtpTeoricoPercentual,
            margemCasaPercentual: item.margemCasaPercentual,
            apostaMinimaCentavos: paraCentavos(item.apostaMinima),
            apostaMaximaCentavos: paraCentavos(item.apostaMaxima),
            parametros:
              typeof item.parametros === 'object' && item.parametros !== null
                ? (item.parametros as Record<string, unknown>)
                : {},
            ativa: item.ativa,
            criadoPorId: item.criadoPorId ?? admin.id,
          });
        }
      }
    } catch (erro) {
      console.warn('[Mico Mania Backend - Memória] Falha ao ler configurações locais:', erro);
    }
  }

  const existentes = await banco.repositorios.auditoria.listarConfiguracoesJogos({});
  const tiposPresentes = new Set(existentes.map((c) => c.tipoJogo));

  if (!tiposPresentes.has('ROLETA_EUROPEIA')) {
    const regrasRoleta = obterRegrasRoletaEuropeia();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'ROLETA_EUROPEIA',
      nomeExibicao: regrasRoleta.nomeExibicao,
      descricaoRegras:
        'Roleta Europeia de 37 casas (0 a 36) com sorteio criptográfico auditado.',
      rtpTeoricoPercentual: regrasRoleta.rtpTeoricoPercentual,
      margemCasaPercentual: regrasRoleta.margemCasaPercentual,
      apostaMinimaCentavos: Math.round(regrasRoleta.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasRoleta.limitesAposta.maxima * 100),
      parametros: regrasRoleta,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('DADO_JUSTO')) {
    const regrasDado = obterRegrasDadoJusto();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'DADO_JUSTO',
      nomeExibicao: regrasDado.nomeExibicao,
      descricaoRegras:
        'Dado Justo de 0.00 a 99.99 com alvo 2..98 e sorteio criptográfico auditado.',
      rtpTeoricoPercentual: regrasDado.rtpTeoricoAlvoPercentual,
      margemCasaPercentual: regrasDado.margemCasaAlvoPercentual,
      apostaMinimaCentavos: Math.round(regrasDado.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasDado.limitesAposta.maxima * 100),
      parametros: regrasDado,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('CACA_NIQUEL')) {
    const regrasSlot = obterRegrasCacaNiquel();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'CACA_NIQUEL',
      nomeExibicao: regrasSlot.nomeExibicao,
      descricaoRegras:
        'Caça-Níquel 3 rolos (8.000 combinações) com jackpot 500x.',
      rtpTeoricoPercentual: regrasSlot.rtpTeoricoPercentual,
      margemCasaPercentual: regrasSlot.margemCasaPercentual,
      apostaMinimaCentavos: Math.round(regrasSlot.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasSlot.limitesAposta.maxima * 100),
      parametros: regrasSlot,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('TIGRE_DA_SORTE')) {
    const regrasTigre = obterRegrasTigreDaSorte();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'TIGRE_DA_SORTE',
      nomeExibicao: regrasTigre.nomeExibicao,
      descricaoRegras:
        'Grade 3x3 com 5 linhas de pagamento, WILD coringa e Bônus Tela Cheia 10x.',
      rtpTeoricoPercentual: regrasTigre.rtpTeoricoPercentual,
      margemCasaPercentual: regrasTigre.margemCasaPercentual,
      apostaMinimaCentavos: Math.round(regrasTigre.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasTigre.limitesAposta.maxima * 100),
      parametros: regrasTigre,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('CAMPO_MINADO')) {
    const regrasCampoMinado = obterRegrasCampoMinado();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'CAMPO_MINADO',
      nomeExibicao: regrasCampoMinado.nomeExibicao,
      descricaoRegras: regrasCampoMinado.descricaoRegras,
      rtpTeoricoPercentual: regrasCampoMinado.rtpTeoricoPercentual,
      margemCasaPercentual: regrasCampoMinado.margemCasaPercentual,
      apostaMinimaCentavos: Math.round(regrasCampoMinado.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasCampoMinado.limitesAposta.maxima * 100),
      parametros: regrasCampoMinado as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('CRASH_FOGUETE')) {
    const regrasCrash = obterRegrasCrashFoguete();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'CRASH_FOGUETE',
      nomeExibicao: regrasCrash.nomeExibicao,
      descricaoRegras: regrasCrash.descricaoRegras,
      rtpTeoricoPercentual: regrasCrash.rtpTeoricoPercentual,
      margemCasaPercentual: regrasCrash.margemCasaPercentual,
      apostaMinimaCentavos: Math.round(regrasCrash.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasCrash.limitesAposta.maxima * 100),
      parametros: regrasCrash as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('PLINKO')) {
    const regrasPlinko = obterRegrasPlinko();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'PLINKO',
      nomeExibicao: regrasPlinko.nomeExibicao,
      descricaoRegras: regrasPlinko.descricaoRegras,
      rtpTeoricoPercentual: regrasPlinko.rtpTeoricoAlvoPercentual,
      margemCasaPercentual: regrasPlinko.margemCasaAlvoPercentual,
      apostaMinimaCentavos: Math.round(regrasPlinko.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasPlinko.limitesAposta.maxima * 100),
      parametros: regrasPlinko as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('TORRE_MICO')) {
    const regrasTorre = obterRegrasTorre();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'TORRE_MICO',
      nomeExibicao: regrasTorre.nomeExibicao,
      descricaoRegras: regrasTorre.descricaoRegras,
      rtpTeoricoPercentual: regrasTorre.rtpTeoricoPercentual,
      margemCasaPercentual: regrasTorre.margemCasaPercentual,
      apostaMinimaCentavos: Math.round(regrasTorre.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasTorre.limitesAposta.maxima * 100),
      parametros: regrasTorre as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('RODA_MICO')) {
    const regrasRoda = obterRegrasRoda();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'RODA_MICO',
      nomeExibicao: regrasRoda.nomeExibicao,
      descricaoRegras: regrasRoda.descricaoRegras,
      rtpTeoricoPercentual: regrasRoda.rtpTeoricoAlvoPercentual,
      margemCasaPercentual: regrasRoda.margemCasaAlvoPercentual,
      apostaMinimaCentavos: Math.round(regrasRoda.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasRoda.limitesAposta.maxima * 100),
      parametros: regrasRoda as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('PENALTI_MICO')) {
    const regrasPenalti = obterRegrasPenalti();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'PENALTI_MICO',
      nomeExibicao: regrasPenalti.nomeExibicao,
      descricaoRegras: regrasPenalti.descricaoRegras,
      rtpTeoricoPercentual: regrasPenalti.rtpTeoricoPercentual,
      margemCasaPercentual: regrasPenalti.margemCasaPercentual,
      apostaMinimaCentavos: Math.round(regrasPenalti.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasPenalti.limitesAposta.maxima * 100),
      parametros: regrasPenalti as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('KENO_MICO')) {
    const regrasKeno = obterRegrasKeno();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'KENO_MICO',
      nomeExibicao: regrasKeno.nomeExibicao,
      descricaoRegras: regrasKeno.descricaoRegras,
      rtpTeoricoPercentual: regrasKeno.rtpTeoricoAlvoPercentual,
      margemCasaPercentual: regrasKeno.margemCasaAlvoPercentual,
      apostaMinimaCentavos: Math.round(regrasKeno.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasKeno.limitesAposta.maxima * 100),
      parametros: regrasKeno as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('RASPADINHA_MICO')) {
    const regrasRaspadinha = obterRegrasRaspadinha();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'RASPADINHA_MICO',
      nomeExibicao: regrasRaspadinha.nomeExibicao,
      descricaoRegras: regrasRaspadinha.descricaoRegras,
      rtpTeoricoPercentual: regrasRaspadinha.rtpTeoricoAlvoPercentual,
      margemCasaPercentual: regrasRaspadinha.margemCasaAlvoPercentual,
      apostaMinimaCentavos: Math.round(
        regrasRaspadinha.limitesAposta.minima * 100,
      ),
      apostaMaximaCentavos: Math.round(
        regrasRaspadinha.limitesAposta.maxima * 100,
      ),
      parametros: regrasRaspadinha as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('HILO_MICO')) {
    const regrasHiLo = obterRegrasHiLo();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'HILO_MICO',
      nomeExibicao: regrasHiLo.nomeExibicao,
      descricaoRegras: regrasHiLo.descricaoRegras,
      rtpTeoricoPercentual: regrasHiLo.rtpTeoricoPercentual,
      margemCasaPercentual: regrasHiLo.margemCasaPercentual,
      apostaMinimaCentavos: Math.round(regrasHiLo.limitesAposta.minima * 100),
      apostaMaximaCentavos: Math.round(regrasHiLo.limitesAposta.maxima * 100),
      parametros: regrasHiLo as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  if (!tiposPresentes.has('MICO_OLIMPO')) {
    const regrasOlimpo = obterRegrasMicoOlimpo();
    await banco.repositorios.auditoria.criarNovaVersaoConfiguracao({
      tipoJogo: 'MICO_OLIMPO',
      nomeExibicao: regrasOlimpo.nomeExibicao,
      descricaoRegras: regrasOlimpo.descricaoRegras,
      rtpTeoricoPercentual: regrasOlimpo.rtpTeoricoPercentual,
      margemCasaPercentual: regrasOlimpo.margemCasaPercentual,
      apostaMinimaCentavos: Math.round(
        regrasOlimpo.limitesAposta.minima * 100,
      ),
      apostaMaximaCentavos: Math.round(
        regrasOlimpo.limitesAposta.maxima * 100,
      ),
      parametros: regrasOlimpo as unknown as Record<string, unknown>,
      ativa: true,
      criadoPorId: admin.id,
    });
  }

  // Persiste automaticamente cada nova configuração ou rollback salvo via painel administrativo
  const criarOriginal = banco.repositorios.auditoria.criarNovaVersaoConfiguracao;
  banco.repositorios.auditoria.criarNovaVersaoConfiguracao = async (comando) => {
    const criada = await criarOriginal(comando);
    const todas = await banco.repositorios.auditoria.listarConfiguracoesJogos({});
    await salvarConfigsLocais(todas);
    return criada;
  };

  const ativarOriginal = banco.repositorios.auditoria.ativarVersaoConfiguracao;
  banco.repositorios.auditoria.ativarVersaoConfiguracao = async (configuracaoId) => {
    const ativada = await ativarOriginal(configuracaoId);
    if (ativada) {
      const todas = await banco.repositorios.auditoria.listarConfiguracoesJogos({});
      await salvarConfigsLocais(todas);
    }
    return ativada;
  };

  const todasIniciais = await banco.repositorios.auditoria.listarConfiguracoesJogos({});
  await salvarConfigsLocais(todasIniciais);

  const clienteAsaasLocal: ClienteAsaas = {
    async garantirCliente(dados) {
      return dados.asaasClienteIdAtual || `cus_local_${dados.cpf}`;
    },
    async criarCobrancaPix(dados) {
      const id = `pay_local_${randomUUID().slice(0, 8)}`;
      return {
        asaasCobrancaId: id,
        pixCopiaECola: `00020126580014br.gov.bcb.pix0136${id}520400005303986540${dados.valor.toFixed(2)}5802BR`,
        qrCodeBase64:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        expiraEm: new Date(Date.now() + 3600_000).toISOString(),
      };
    },
    async consultarStatusCobranca() {
      return { status: 'RECEIVED', valor: 0 };
    },
  };

  const aplicativo = criarAplicativo({
    origensCors: ['http://localhost:3000', 'http://localhost:3001'],
    ambienteExecucao: 'development',
    modoOperacao: 'sandbox',
    verificarBancoDados: async () => true,
    jwtSecret: JWT_SEGREDO_LOCAL,
    jwtExpiracao: '15m',
    repositorios: banco.repositorios,
    clienteAsaas: clienteAsaasLocal,
    asaasWebhookToken: 'webhook_local_mico_mania',
  });

  aplicativo.listen(PORTA, () => {
    console.info(
      `[Mico Mania Backend - Memória] Ativo em http://localhost:${PORTA}`,
    );
    console.info(
      '[Contas Teste] Jogador: jogador@micomania.local / Jogador@123 (R$ 500,00)',
    );
    console.info(
      '[Contas Teste] Admin:   admin@micomania.local / Admin@123456',
    );
  });
}

iniciarServidorMemoria().catch((erro) => {
  console.error('[Mico Mania Backend - Memória] Erro fatal:', erro);
  process.exit(1);
});
