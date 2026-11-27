import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_sessoes_minimo_32_caracteres_ok';

function extrairCookie(resposta: Response, nome: string): string | undefined {
  const cabecalhos = resposta.headers.getSetCookie();
  for (const linha of cabecalhos) {
    const [par] = linha.split(';');
    const [chave, valor] = (par ?? '').split('=');
    if (chave?.trim() === nome) return valor;
  }
  return undefined;
}

describe('Sessões persistentes: refresh token rotativo, logout real e revogação', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenAdmin = '';

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    banco.inserirUsuario({
      nomeCompleto: 'Carla Sessao',
      email: 'carla@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
    });
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Admin Sessao',
      email: 'admin.sessao@exemplo.com',
      cpf: '12345678909',
      senhaHash,
      papel: 'ADMINISTRADOR',
    });
    tokenAdmin = assinarTokenAcesso(
      { sub: admin.id, email: admin.email, papel: 'ADMINISTRADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );

    const app = criarAplicativo({
      ambienteExecucao: 'test',
      jwtSecret: JWT_SEGREDO_TESTE,
      jwtExpiracao: '15m',
      repositorios: banco.repositorios,
      limitesRequisicoes: { desabilitar: true },
    });
    servidor = await new Promise<Server>((resolver) => {
      const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    urlBase = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  });

  after(() => {
    servidor.close();
  });

  async function entrar(): Promise<{ token: string; cookie: string; usuarioId: string }> {
    const resp = await fetch(`${urlBase}/api/autenticacao/entrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Contexto-App': 'jogador' },
      body: JSON.stringify({ email: 'carla@exemplo.com', senha: 'SenhaTeste123' }),
    });
    assert.equal(resp.status, 200);
    const corpo = (await resp.json()) as { token: string; usuario: { id: string } };
    const cookie = extrairCookie(resp, 'mm_sessao_jogador');
    assert.ok(cookie, 'cookie de sessão ausente');
    return { token: corpo.token, cookie, usuarioId: corpo.usuario.id };
  }

  function renovar(cookie: string | undefined, contexto: string | null = 'jogador') {
    const headers: Record<string, string> = {};
    if (contexto) headers['X-Contexto-App'] = contexto;
    if (cookie) headers.Cookie = `mm_sessao_jogador=${cookie}`;
    return fetch(`${urlBase}/api/autenticacao/renovar`, { method: 'POST', headers });
  }

  it('login define cookie HttpOnly/SameSite=Strict e não expõe o refresh token no JSON', async () => {
    const resp = await fetch(`${urlBase}/api/autenticacao/entrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'carla@exemplo.com', senha: 'SenhaTeste123' }),
    });
    const corpo = (await resp.json()) as Record<string, unknown>;
    const linha = resp.headers.getSetCookie().find((l) => l.startsWith('mm_sessao_jogador='));
    assert.ok(linha);
    assert.match(linha, /HttpOnly/i);
    assert.match(linha, /SameSite=Strict/i);
    assert.match(linha, /Path=\/api\/autenticacao/i);
    assert.deepEqual(Object.keys(corpo).sort(), ['token', 'usuario']);
  });

  it('renova a sessão com rotação e rejeita requisição sem cabeçalho de contexto (CSRF)', async () => {
    const { cookie } = await entrar();

    const semContexto = await renovar(cookie, null);
    assert.equal(semContexto.status, 400);

    const resp = await renovar(cookie);
    assert.equal(resp.status, 200);
    const corpo = (await resp.json()) as { token: string };
    const novoCookie = extrairCookie(resp, 'mm_sessao_jogador');
    assert.ok(corpo.token);
    assert.ok(novoCookie && novoCookie !== cookie);

    const perfil = await fetch(`${urlBase}/api/autenticacao/perfil`, {
      headers: { Authorization: `Bearer ${corpo.token}` },
    });
    assert.equal(perfil.status, 200);

    // Reuso imediato do token antigo é tratado como corrida entre abas (409)
    const reuso = await renovar(cookie);
    assert.equal(reuso.status, 409);
  });

  it('sem cookie retorna 401 SESSAO_AUSENTE', async () => {
    const resp = await renovar(undefined);
    const corpo = (await resp.json()) as { codigo: string };
    assert.equal(resp.status, 401);
    assert.equal(corpo.codigo, 'SESSAO_AUSENTE');
  });

  it('logout revoga a sessão: refresh e access token deixam de valer na hora', async () => {
    const { token, cookie } = await entrar();

    const sair = await fetch(`${urlBase}/api/autenticacao/sair`, {
      method: 'POST',
      headers: { 'X-Contexto-App': 'jogador', Cookie: `mm_sessao_jogador=${cookie}` },
    });
    assert.equal(sair.status, 204);

    const perfil = await fetch(`${urlBase}/api/autenticacao/perfil`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const corpoPerfil = (await perfil.json()) as { codigo: string };
    assert.equal(perfil.status, 401);
    assert.equal(corpoPerfil.codigo, 'SESSAO_ENCERRADA');

    const resp = await renovar(cookie);
    assert.equal(resp.status, 401);
  });

  it('admin consulta e encerra todas as sessões de um usuário', async () => {
    const primeira = await entrar();
    await entrar();

    const respContagem = await fetch(
      `${urlBase}/api/administracao/usuarios/${primeira.usuarioId}/sessoes`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    const contagem = (await respContagem.json()) as { sessoesAtivas: number };
    assert.equal(respContagem.status, 200);
    assert.ok(contagem.sessoesAtivas >= 2);

    const respEncerrar = await fetch(
      `${urlBase}/api/administracao/usuarios/${primeira.usuarioId}/sessoes/encerrar`,
      { method: 'POST', headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    const encerrar = (await respEncerrar.json()) as { sessoesEncerradas: number };
    assert.equal(respEncerrar.status, 200);
    assert.ok(encerrar.sessoesEncerradas >= 2);

    const perfil = await fetch(`${urlBase}/api/autenticacao/perfil`, {
      headers: { Authorization: `Bearer ${primeira.token}` },
    });
    assert.equal(perfil.status, 401);
    assert.equal((await renovar(primeira.cookie)).status, 401);
  });

  it('bloquear o usuário encerra as sessões e impede renovação', async () => {
    const { cookie, usuarioId } = await entrar();

    const bloqueio = await fetch(`${urlBase}/api/administracao/usuarios/${usuarioId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenAdmin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ativo: false }),
    });
    assert.equal(bloqueio.status, 200);

    const resp = await renovar(cookie);
    assert.ok(resp.status === 401 || resp.status === 403);

    await fetch(`${urlBase}/api/administracao/usuarios/${usuarioId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenAdmin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ativo: true }),
    });
  });
});
