import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { validarCpf, ehMaiorDeIdade } from '../src/utilitarios/validacoesBrasil';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_autenticacao_minimo_32_caracteres';

describe('Autenticação JWT, Cadastro (+18/CPF) e Autorização', () => {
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

  it('deve validar CPF e maioridade corretamente nos utilitários', () => {
    assert.equal(validarCpf('529.982.247-25'), true);
    assert.equal(validarCpf('111.111.111-11'), false);
    assert.equal(validarCpf('12345678900'), false);

    assert.equal(
      ehMaiorDeIdade(new Date('2000-01-15T00:00:00Z'), new Date('2026-11-25T00:00:00Z')),
      true,
    );
    assert.equal(
      ehMaiorDeIdade(new Date('2010-01-15T00:00:00Z'), new Date('2026-11-25T00:00:00Z')),
      false,
    );
  });

  it('deve cadastrar jogador maior de idade com CPF válido, autenticar no login e consultar perfil', async () => {
    const respCadastro = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'Maria Silva',
        email: 'Maria@Exemplo.com',
        cpf: '529.982.247-25',
        dataNascimento: '1996-04-12',
        senha: 'SenhaForte123',
      }),
    });
    const corpoCadastro = (await respCadastro.json()) as {
      token: string;
      usuario: Record<string, unknown>;
    };

    assert.equal(respCadastro.status, 201);
    assert.equal(typeof corpoCadastro.token, 'string');
    assert.equal(corpoCadastro.usuario.email, 'maria@exemplo.com');
    assert.equal(corpoCadastro.usuario.cpf, '52998224725');
    assert.equal(corpoCadastro.usuario.papel, 'JOGADOR');
    assert.equal(corpoCadastro.usuario.saldoDisponivel, 0);
    assert.equal(corpoCadastro.usuario.senhaHash, undefined);

    const respPerfil = await fetch(`${urlBase}/api/autenticacao/perfil`, {
      headers: { Authorization: `Bearer ${corpoCadastro.token}` },
    });
    const corpoPerfil = (await respPerfil.json()) as {
      usuario: Record<string, unknown>;
    };
    assert.equal(respPerfil.status, 200);
    assert.equal(corpoPerfil.usuario.email, 'maria@exemplo.com');

    const respLogin = await fetch(`${urlBase}/api/autenticacao/entrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'maria@exemplo.com',
        senha: 'SenhaForte123',
      }),
    });
    assert.equal(respLogin.status, 200);
  });

  it('deve rejeitar cadastro com CPF inválido, menor de idade ou e-mail/CPF duplicados', async () => {
    const respCpfInvalido = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'João Teste',
        email: 'joao@exemplo.com',
        cpf: '12345678900',
        dataNascimento: '1995-01-01',
        senha: 'SenhaForte123',
      }),
    });
    assert.equal(respCpfInvalido.status, 400);
    assert.equal(((await respCpfInvalido.json()) as { codigo: string }).codigo, 'CPF_INVALIDO');

    const respMenor = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'Menor Teste',
        email: 'menor@exemplo.com',
        cpf: '12345678909',
        dataNascimento: '2012-06-10',
        senha: 'SenhaForte123',
      }),
    });
    assert.equal(respMenor.status, 400);
    assert.equal(((await respMenor.json()) as { codigo: string }).codigo, 'MENOR_DE_IDADE');

    const respDuplicado = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'Maria Duplicada',
        email: 'maria@exemplo.com',
        cpf: '12345678909',
        dataNascimento: '1996-04-12',
        senha: 'SenhaForte123',
      }),
    });
    assert.equal(respDuplicado.status, 409);
  });

  it('deve retornar 401 sem token e 403 quando JOGADOR tentar acessar rota administrativa', async () => {
    const respSemToken = await fetch(`${urlBase}/api/autenticacao/perfil`);
    assert.equal(respSemToken.status, 401);

    const respLogin = await fetch(`${urlBase}/api/autenticacao/entrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'maria@exemplo.com',
        senha: 'SenhaForte123',
      }),
    });
    const { token } = (await respLogin.json()) as { token: string };

    const respAdmin = await fetch(`${urlBase}/api/administracao/saques`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const corpoAdmin = (await respAdmin.json()) as { codigo: string };
    assert.equal(respAdmin.status, 403);
    assert.equal(corpoAdmin.codigo, 'ACESSO_NEGADO');
  });
});
