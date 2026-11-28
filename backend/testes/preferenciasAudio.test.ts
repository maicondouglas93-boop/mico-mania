import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_audio_preferencias_min_32_char';

describe('Preferências de Áudio do Usuário: Persistência e Validação', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';

  before(async () => {
    const app = criarAplicativo({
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

  it('deve rejeitar requisição sem token com 401', async () => {
    const resp = await fetch(`${urlBase}/api/autenticacao/preferencias-audio`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ativo: false }),
    });
    assert.equal(resp.status, 401);
  });

  it('deve retornar padrões no cadastro, persistir atualizações e recuperar após re-login', async () => {
    const respCad = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'Ana Áudio',
        email: 'ana.audio@exemplo.com',
        cpf: '52998224725',
        dataNascimento: '1994-03-20',
        senha: 'SenhaForte123',
      }),
    });
    assert.equal(respCad.status, 201);
    const dadosCad = (await respCad.json()) as {
      token: string;
      usuario: {
        preferenciasAudio: {
          ativo: boolean;
          musicaAtiva: boolean;
          efeitosAtivos: boolean;
          volumeMusica: number;
          volumeEfeitos: number;
        };
      };
    };

    assert.deepEqual(dadosCad.usuario.preferenciasAudio, {
      ativo: true,
      musicaAtiva: true,
      efeitosAtivos: true,
      volumeMusica: 0.45,
      volumeEfeitos: 0.85,
    });

    // Atualização parcial
    const respParcial = await fetch(
      `${urlBase}/api/autenticacao/preferencias-audio`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${dadosCad.token}`,
        },
        body: JSON.stringify({
          musicaAtiva: false,
          volumeMusica: 0.25,
        }),
      },
    );
    assert.equal(respParcial.status, 200);
    const dadosParcial = (await respParcial.json()) as {
      preferenciasAudio: {
        ativo: boolean;
        musicaAtiva: boolean;
        efeitosAtivos: boolean;
        volumeMusica: number;
        volumeEfeitos: number;
      };
    };
    assert.deepEqual(dadosParcial.preferenciasAudio, {
      ativo: true,
      musicaAtiva: false,
      efeitosAtivos: true,
      volumeMusica: 0.25,
      volumeEfeitos: 0.85,
    });

    // Atualização completa
    const respCompleta = await fetch(
      `${urlBase}/api/autenticacao/preferencias-audio`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${dadosCad.token}`,
        },
        body: JSON.stringify({
          ativo: false,
          musicaAtiva: true,
          efeitosAtivos: false,
          volumeMusica: 0.6,
          volumeEfeitos: 0.3,
        }),
      },
    );
    assert.equal(respCompleta.status, 200);

    // Re-login e perfil devem refletir exatamente os valores persistidos
    const respLogin = await fetch(`${urlBase}/api/autenticacao/entrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'ana.audio@exemplo.com',
        senha: 'SenhaForte123',
      }),
    });
    assert.equal(respLogin.status, 200);
    const dadosLogin = (await respLogin.json()) as {
      token: string;
      usuario: { preferenciasAudio: unknown };
    };
    assert.deepEqual(dadosLogin.usuario.preferenciasAudio, {
      ativo: false,
      musicaAtiva: true,
      efeitosAtivos: false,
      volumeMusica: 0.6,
      volumeEfeitos: 0.3,
    });

    const respPerfil = await fetch(`${urlBase}/api/autenticacao/perfil`, {
      headers: { Authorization: `Bearer ${dadosLogin.token}` },
    });
    assert.equal(respPerfil.status, 200);
    const dadosPerfil = (await respPerfil.json()) as {
      usuario: { preferenciasAudio: unknown };
    };
    assert.deepEqual(dadosPerfil.usuario.preferenciasAudio, {
      ativo: false,
      musicaAtiva: true,
      efeitosAtivos: false,
      volumeMusica: 0.6,
      volumeEfeitos: 0.3,
    });

    // Validações 400: payload vazio e volume fora de [0, 1]
    const respVazio = await fetch(
      `${urlBase}/api/autenticacao/preferencias-audio`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${dadosLogin.token}`,
        },
        body: JSON.stringify({}),
      },
    );
    assert.equal(respVazio.status, 400);

    const respVolumeInvalido = await fetch(
      `${urlBase}/api/autenticacao/preferencias-audio`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${dadosLogin.token}`,
        },
        body: JSON.stringify({ volumeMusica: 1.5 }),
      },
    );
    assert.equal(respVolumeInvalido.status, 400);
  });
});
