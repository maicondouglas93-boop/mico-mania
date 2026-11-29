import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import { Server } from 'node:http';
import { criarAplicativo } from '../src/aplicativo';
import { validarAmbiente } from '../src/configuracoes/ambiente';

async function iniciarServidorTeste(
  verificarBancoDados: () => Promise<boolean>,
): Promise<{ servidor: Server; urlBase: string }> {
  const aplicativo = criarAplicativo({
    origensCors: ['http://localhost:3000'],
    ambienteExecucao: 'test',
    modoOperacao: 'sandbox',
    verificarBancoDados,
  });

  const servidor = await new Promise<Server>((resolver) => {
    const instancia = aplicativo.listen(0, '127.0.0.1', () => {
      resolver(instancia);
    });
  });

  const endereco = servidor.address() as AddressInfo;
  return {
    servidor,
    urlBase: `http://127.0.0.1:${endereco.port}`,
  };
}

async function encerrarServidorTeste(servidor: Server): Promise<void> {
  await new Promise<void>((resolver, rejeitar) => {
    servidor.close((erro) => {
      if (erro) {
        rejeitar(erro);
        return;
      }
      resolver();
    });
  });
}

describe('Validação de Ambiente com Zod', () => {
  it('deve validar variáveis corretas e aplicar valores padrão esperados', () => {
    const config = validarAmbiente({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/cassino',
      DIRECT_URL: 'postgresql://user:pass@localhost:5432/cassino',
      JWT_SECRET: 'segredo_de_teste_com_mais_de_32_caracteres_1234',
      CORS_ORIGINS: 'http://localhost:3000, https://admin.exemplo.com',
    });

    assert.equal(config.porta, 3333);
    assert.equal(config.nodeEnv, 'development');
    assert.equal(config.modoOperacao, 'sandbox');
    assert.equal(config.asaasAmbiente, 'sandbox');
    assert.deepEqual(config.origensCors, [
      'http://localhost:3000',
      'https://admin.exemplo.com',
    ]);
  });

  it('deve falhar quando DATABASE_URL não for PostgreSQL ou JWT_SECRET for curto', () => {
    assert.throws(
      () =>
        validarAmbiente({
          DATABASE_URL: 'mysql://localhost:3306/db',
          DIRECT_URL: 'postgresql://user:pass@localhost:5432/cassino',
          JWT_SECRET: 'curto',
        }),
      /Falha na validação das variáveis de ambiente/i,
    );
  });
});

describe('Endpoint GET /api/saude e Segurança Base', () => {
  let servidorConectado: Server;
  let urlBaseConectado = '';

  before(async () => {
    const iniciado = await iniciarServidorTeste(async () => true);
    servidorConectado = iniciado.servidor;
    urlBaseConectado = iniciado.urlBase;
  });

  after(async () => {
    await encerrarServidorTeste(servidorConectado);
  });

  it('deve responder 200 em GET /health com { status: "online" }', async () => {
    const resposta = await fetch(`${urlBaseConectado}/health`);
    const corpo = (await resposta.json()) as Record<string, unknown>;

    assert.equal(resposta.status, 200);
    assert.deepEqual(corpo, { status: 'online' });
  });

  it('deve responder 200 em GET /api/saude com payload mínimo e cabeçalhos de segurança', async () => {
    const resposta = await fetch(`${urlBaseConectado}/api/saude`);
    const corpo = (await resposta.json()) as Record<string, unknown>;

    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(resposta.headers.get('x-powered-by'), null);
    assert.equal(corpo.status, 'ok');
    assert.equal(typeof corpo.timestamp, 'string');
    assert.equal(corpo.servico, undefined);
    assert.equal(corpo.modoOperacao, undefined);
    assert.equal(corpo.ambiente, undefined);
    assert.equal(corpo.tempoAtividadeSegundos, undefined);
    assert.equal(corpo.bancoDados, undefined);
  });

  it('deve verificar conectividade com banco quando ?verificarBanco=true e retornar 200 se conectado', async () => {
    const resposta = await fetch(`${urlBaseConectado}/api/saude?verificarBanco=true`);
    const corpo = (await resposta.json()) as Record<string, unknown>;

    assert.equal(resposta.status, 200);
    assert.equal(corpo.status, 'ok');
    assert.equal(corpo.bancoDados, undefined);
  });

  it('deve retornar 503 degradado quando ?verificarBanco=true e banco estiver indisponível', async () => {
    const { servidor, urlBase } = await iniciarServidorTeste(async () => false);

    try {
      const resposta = await fetch(`${urlBase}/api/saude?verificarBanco=true`);
      const corpo = (await resposta.json()) as Record<string, unknown>;

      assert.equal(resposta.status, 503);
      assert.equal(corpo.status, 'degradado');
      assert.equal(corpo.bancoDados, undefined);
    } finally {
      await encerrarServidorTeste(servidor);
    }
  });

  it('deve retornar 400 quando parâmetro verificarBanco for inválido', async () => {
    const resposta = await fetch(`${urlBaseConectado}/api/saude?verificarBanco=talvez`);
    const corpo = (await resposta.json()) as Record<string, unknown>;

    assert.equal(resposta.status, 400);
    assert.equal(corpo.codigo, 'VALIDACAO_INVALIDA');
  });

  it('deve permitir origem configurada no CORS e bloquear origem não autorizada com 403', async () => {
    const respostaPermitida = await fetch(`${urlBaseConectado}/api/saude`, {
      headers: { Origin: 'http://localhost:3000' },
    });
    assert.equal(respostaPermitida.status, 200);
    assert.equal(
      respostaPermitida.headers.get('access-control-allow-origin'),
      'http://localhost:3000',
    );

    const respostaBloqueada = await fetch(`${urlBaseConectado}/api/saude`, {
      headers: { Origin: 'https://origem-nao-autorizada.example' },
    });
    const corpoBloqueado = (await respostaBloqueada.json()) as Record<string, unknown>;

    assert.equal(respostaBloqueada.status, 403);
    assert.equal(corpoBloqueado.codigo, 'CORS_NAO_AUTORIZADO');
  });

  it('deve retornar 404 padronizado em português para rota inexistente', async () => {
    const resposta = await fetch(`${urlBaseConectado}/api/inexistente`);
    const corpo = (await resposta.json()) as Record<string, unknown>;

    assert.equal(resposta.status, 404);
    assert.equal(corpo.codigo, 'ROTA_NAO_ENCONTRADA');
  });
});
