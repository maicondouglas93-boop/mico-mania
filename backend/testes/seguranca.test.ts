import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_seguranca_minimo_32_caracteres';

describe('Práticas de Cibersegurança e Ausência de Exposição Interna', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenAdmin = '';
  let saqueIdPendente = '';

  before(async () => {
    const senhaHash = await gerarHashSenha('AdminSeguranca123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Jogador Segurança',
      email: 'jogador.seguranca@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
    });
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Admin Segurança',
      email: 'admin.seguranca@exemplo.com',
      cpf: '12345678909',
      senhaHash,
      papel: 'ADMINISTRADOR',
    });

    await banco.repositorios.carteira.creditarManualmente({
      usuarioId: jogador.id,
      valorCentavos: 20_000,
      tipo: 'AJUSTE_ADMINISTRATIVO',
      descricao: 'Saldo para teste de segurança',
      chaveIdempotencia: 'seguranca-credito-inicial',
    });

    const saque = await banco.repositorios.saque.solicitarSaque({
      usuarioId: jogador.id,
      valorCentavos: 5_000,
      tipoChavePix: 'CPF',
      chavePix: '52998224725',
      nomeTitular: 'Jogador Segurança',
      cpfTitular: '52998224725',
      chaveIdempotencia: 'seguranca-saque-inicial',
    });
    saqueIdPendente = saque.solicitacao.id;

    tokenAdmin = assinarTokenAcesso(
      { sub: admin.id, email: admin.email, papel: 'ADMINISTRADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );

    const app = criarAplicativo({
      origensCors: ['http://localhost:3000'],
      ambienteExecucao: 'test',
      jwtSecret: JWT_SEGREDO_TESTE,
      jwtExpiracao: '1h',
      repositorios: banco.repositorios,
    });

    servidor = await new Promise<Server>((resolver) => {
      const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    const endereco = servidor.address() as AddressInfo;
    urlBase = `http://127.0.0.1:${endereco.port}`;
  });

  after(async () => {
    await new Promise<void>((resolver, rejeitar) => {
      servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
    });
  });

  it('deve aplicar cabeçalhos HTTP defensivos em todas as respostas da API', async () => {
    const resposta = await fetch(`${urlBase}/api/saude`);
    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get('x-powered-by'), null);
    assert.equal(resposta.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(resposta.headers.get('x-frame-options'), 'DENY');
    assert.equal(resposta.headers.get('referrer-policy'), 'no-referrer');
    assert.ok(resposta.headers.get('cache-control')?.includes('no-store'));
    assert.ok(resposta.headers.get('permissions-policy')?.includes('camera=()'));
    assert.ok(
      resposta.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"),
    );
  });

  it('não deve expor stack interno (node:crypto, randomInt, Prisma, PostgreSQL) nos endpoints públicos de regras', async () => {
    const rotas = [
      '/api/jogos/roleta-europeia/regras',
      '/api/jogos/dado-justo/regras',
      '/api/jogos/caca-niquel/regras',
      '/api/jogos/tigre-da-sorte/regras',
    ];

    for (const rota of rotas) {
      const resp = await fetch(`${urlBase}${rota}`);
      assert.equal(resp.status, 200);
      const texto = await resp.text();
      assert.equal(/node:crypto|randomInt|Prisma|PostgreSQL|Asaas/i.test(texto), false);
    }
  });

  it('não deve refletir caminho em 404 nem origem bloqueada em erro CORS', async () => {
    const resp404 = await fetch(`${urlBase}/api/rota-secreta-teste`);
    const corpo404 = (await resp404.json()) as Record<string, unknown>;
    assert.equal(resp404.status, 404);
    assert.equal(corpo404.caminho, undefined);

    const origemMaligna = 'https://evil-attacker.example';
    const respCors = await fetch(`${urlBase}/api/saude`, {
      headers: { Origin: origemMaligna },
    });
    const corpoCors = (await respCors.json()) as { erro: string; codigo: string };
    assert.equal(respCors.status, 403);
    assert.equal(corpoCors.codigo, 'CORS_NAO_AUTORIZADO');
    assert.equal(corpoCors.erro.includes(origemMaligna), false);
  });

  it('deve aplicar rate limit (HTTP 429 + Retry-After) após exceder tentativas de autenticação', async () => {
    const appLimitado = criarAplicativo({
      origensCors: ['http://localhost:3000'],
      ambienteExecucao: 'test',
      jwtSecret: JWT_SEGREDO_TESTE,
      jwtExpiracao: '1h',
      repositorios: banco.repositorios,
      limitesRequisicoes: {
        autenticacaoPor15Min: 3,
        globalPorMinuto: 100,
      },
    });

    const servidorLimitado = await new Promise<Server>((resolver) => {
      const instancia = appLimitado.listen(0, '127.0.0.1', () =>
        resolver(instancia),
      );
    });
    const urlLimitado = `http://127.0.0.1:${(servidorLimitado.address() as AddressInfo).port}`;

    try {
      for (let i = 0; i < 3; i += 1) {
        const resp = await fetch(`${urlLimitado}/api/autenticacao/entrar`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'naoexiste@exemplo.com',
            senha: 'SenhaInvalida123',
          }),
        });
        assert.equal(resp.status, 401);
      }

      const respBloqueada = await fetch(`${urlLimitado}/api/autenticacao/entrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'naoexiste@exemplo.com',
          senha: 'SenhaInvalida123',
        }),
      });
      const corpoBloqueado = (await respBloqueada.json()) as { codigo: string };
      assert.equal(respBloqueada.status, 429);
      assert.equal(corpoBloqueado.codigo, 'LIMITE_REQUISICOES_EXCEDIDO');
      assert.ok(Number(respBloqueada.headers.get('retry-after')) >= 1);
    } finally {
      await new Promise<void>((resolver, rejeitar) => {
        servidorLimitado.close((erro) => (erro ? rejeitar(erro) : resolver()));
      });
    }
  });

  it('deve exigir letras e números na senha do cadastro e bloquear URL não HTTPS no comprovante de saque', async () => {
    const respApenasLetras = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'Teste Senha Fraca',
        email: 'fraca1@exemplo.com',
        cpf: '52998224725',
        dataNascimento: '1995-05-10',
        senha: 'apenasletras',
      }),
    });
    assert.equal(respApenasLetras.status, 400);

    const respApenasNumeros = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'Teste Senha Fraca',
        email: 'fraca2@exemplo.com',
        cpf: '52998224725',
        dataNascimento: '1995-05-10',
        senha: '12345678',
      }),
    });
    assert.equal(respApenasNumeros.status, 400);

    for (const urlMaliciosa of [
      'javascript:alert(1)',
      'http://comprovante-inseguro.example/recibo.pdf',
    ]) {
      const respSaque = await fetch(
        `${urlBase}/api/administracao/saques/${saqueIdPendente}/aprovar`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenAdmin}`,
          },
          body: JSON.stringify({
            identificadorPix: 'E2E123456789',
            comprovanteUrl: urlMaliciosa,
          }),
        },
      );
      assert.equal(respSaque.status, 400);
    }
  });
});
