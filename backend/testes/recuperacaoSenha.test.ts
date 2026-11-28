import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE =
  'segredo_jwt_teste_recuperacao_senha_minimo_32_caracteres';

function extrairCookieSessao(setCookieHeader: string | null): string {
  assert.ok(setCookieHeader, 'Cabeçalho Set-Cookie ausente');
  const par = setCookieHeader.split(';')[0];
  assert.ok(par);
  return par;
}

describe('Recuperação de Senha sem Serviço Externo (Chave Pessoal + Contingência Admin)', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenAdmin = '';
  let idAdmin = '';

  before(async () => {
    const senhaHashAdmin = await gerarHashSenha('AdminForte123');
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Admin Operacional',
      email: 'admin.rec@exemplo.com',
      cpf: '12345678909',
      senhaHash: senhaHashAdmin,
      papel: 'ADMINISTRADOR',
    });
    idAdmin = admin.id;
    tokenAdmin = assinarTokenAcesso(
      { sub: admin.id, email: admin.email, papel: 'ADMINISTRADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );

    const app = criarAplicativo({
      ambienteExecucao: 'test',
      jwtSecret: JWT_SEGREDO_TESTE,
      jwtExpiracao: '1h',
      repositorios: banco.repositorios,
      limitesRequisicoes: { desabilitar: true },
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

  it('deve emitir Chave de Recuperação no cadastro, permitir redefinir senha com ela, rotacionar a chave e revogar sessões antigas', async () => {
    const respCadastro = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Contexto-App': 'jogador',
      },
      body: JSON.stringify({
        nomeCompleto: 'Carlos Recuperação',
        email: 'carlos.rec@exemplo.com',
        cpf: '529.982.247-25',
        dataNascimento: '1994-08-20',
        senha: 'SenhaInicial123',
      }),
    });

    assert.equal(respCadastro.status, 201);
    const cookieAntigo = extrairCookieSessao(
      respCadastro.headers.get('set-cookie'),
    );
    const dadosCadastro = (await respCadastro.json()) as {
      token: string;
      chaveRecuperacao: string;
      usuario: {
        id: string;
        possuiChaveRecuperacao: boolean;
        chaveRecuperacaoHash?: string;
      };
    };

    assert.match(
      dadosCadastro.chaveRecuperacao,
      /^MICO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/,
    );
    assert.equal(dadosCadastro.usuario.possuiChaveRecuperacao, true);
    assert.equal(dadosCadastro.usuario.chaveRecuperacaoHash, undefined);

    // Aceita chave digitada em minúsculas e sem hífens
    const chaveSemFormatacao = dadosCadastro.chaveRecuperacao
      .toLowerCase()
      .replace(/-/g, ' ');

    const respRecuperar = await fetch(
      `${urlBase}/api/autenticacao/recuperar-senha`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Contexto-App': 'jogador',
        },
        body: JSON.stringify({
          email: 'CARLOS.REC@EXEMPLO.COM',
          cpf: '52998224725',
          codigoRecuperacao: chaveSemFormatacao,
          novaSenha: 'NovaSenhaForte456',
        }),
      },
    );

    assert.equal(respRecuperar.status, 200);
    const dadosRec = (await respRecuperar.json()) as {
      novaChaveRecuperacao: string;
    };
    assert.match(
      dadosRec.novaChaveRecuperacao,
      /^MICO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/,
    );
    assert.notEqual(
      dadosRec.novaChaveRecuperacao,
      dadosCadastro.chaveRecuperacao,
    );

    // Sessão antiga deve ter sido revogada
    const respRenovarAntiga = await fetch(`${urlBase}/api/autenticacao/renovar`, {
      method: 'POST',
      headers: {
        Cookie: cookieAntigo,
        'X-Contexto-App': 'jogador',
      },
    });
    assert.equal(respRenovarAntiga.status, 401);

    // Chave antiga não pode ser reutilizada
    const respReusoChave = await fetch(
      `${urlBase}/api/autenticacao/recuperar-senha`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'carlos.rec@exemplo.com',
          cpf: '529.982.247-25',
          codigoRecuperacao: dadosCadastro.chaveRecuperacao,
          novaSenha: 'OutraSenha789',
        }),
      },
    );
    assert.equal(respReusoChave.status, 401);

    // Login funciona apenas com a nova senha
    const respLoginAntiga = await fetch(`${urlBase}/api/autenticacao/entrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'carlos.rec@exemplo.com',
        senha: 'SenhaInicial123',
      }),
    });
    assert.equal(respLoginAntiga.status, 401);

    const respLoginNova = await fetch(`${urlBase}/api/autenticacao/entrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'carlos.rec@exemplo.com',
        senha: 'NovaSenhaForte456',
      }),
    });
    assert.equal(respLoginNova.status, 200);
  });

  it('deve permitir ao usuário autenticado rotacionar sua Chave de Recuperação e alterar a própria senha exigindo senhaAtual', async () => {
    const respLogin = await fetch(`${urlBase}/api/autenticacao/entrar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Contexto-App': 'jogador',
      },
      body: JSON.stringify({
        email: 'carlos.rec@exemplo.com',
        senha: 'NovaSenhaForte456',
      }),
    });
    assert.equal(respLogin.status, 200);
    const { token } = (await respLogin.json()) as { token: string };

    // Rejeita senhaAtual incorreta ao gerar chave
    const respSenhaErrada = await fetch(
      `${urlBase}/api/autenticacao/chave-recuperacao/gerar`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ senhaAtual: 'SenhaErrada999' }),
      },
    );
    assert.equal(respSenhaErrada.status, 401);

    // Gera nova chave com senhaAtual correta
    const respNovaChave = await fetch(
      `${urlBase}/api/autenticacao/chave-recuperacao/gerar`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ senhaAtual: 'NovaSenhaForte456' }),
      },
    );
    assert.equal(respNovaChave.status, 200);
    const { chaveRecuperacao } = (await respNovaChave.json()) as {
      chaveRecuperacao: string;
    };
    assert.match(chaveRecuperacao, /^MICO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    // Altera senha autenticado
    const respAlterar = await fetch(
      `${urlBase}/api/autenticacao/alterar-senha`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Contexto-App': 'jogador',
        },
        body: JSON.stringify({
          senhaAtual: 'NovaSenhaForte456',
          novaSenha: 'SenhaRotacionada789',
        }),
      },
    );
    assert.equal(respAlterar.status, 200);
    const dadosAlterar = (await respAlterar.json()) as { token: string };
    assert.equal(typeof dadosAlterar.token, 'string');
  });

  it('deve permitir contingência via Código Temporário gerado pelo Admin (uso único + limite de tentativas + bloqueio em contas admin)', async () => {
    // Cria conta legada sem chave pessoal configurada
    const senhaLegadaHash = await gerarHashSenha('Legado1234');
    const jogadorLegado = banco.inserirUsuario({
      nomeCompleto: 'Ana Conta Legada',
      email: 'ana.legada@exemplo.com',
      cpf: '11144477735',
      senhaHash: senhaLegadaHash,
      papel: 'JOGADOR',
    });

    // Não permite gerar código temporário para conta ADMINISTRADOR
    const respAlvoAdmin = await fetch(
      `${urlBase}/api/administracao/usuarios/${idAdmin}/codigo-recuperacao`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      },
    );
    assert.equal(respAlvoAdmin.status, 403);

    // Gera primeiro código e invalida por excesso de tentativas erradas (5 falhas)
    const respTemp1 = await fetch(
      `${urlBase}/api/administracao/usuarios/${jogadorLegado.id}/codigo-recuperacao`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      },
    );
    assert.equal(respTemp1.status, 201);
    const { codigoTemporario: codigoQueimado } = (await respTemp1.json()) as {
      codigoTemporario: string;
    };
    assert.match(codigoQueimado, /^TEMP-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    for (let i = 0; i < 5; i += 1) {
      const respTentativa = await fetch(
        `${urlBase}/api/autenticacao/recuperar-senha`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'ana.legada@exemplo.com',
            cpf: '11144477735',
            codigoRecuperacao: 'TEMP-ZZZZ-9999',
            novaSenha: 'SenhaRecuperada123',
          }),
        },
      );
      assert.equal(respTentativa.status, 401);
    }

    // Mesmo informando o código correto após 5 falhas, ele já foi revogado
    const respAposRevogacao = await fetch(
      `${urlBase}/api/autenticacao/recuperar-senha`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'ana.legada@exemplo.com',
          cpf: '11144477735',
          codigoRecuperacao: codigoQueimado,
          novaSenha: 'SenhaRecuperada123',
        }),
      },
    );
    assert.equal(respAposRevogacao.status, 401);

    // Admin gera novo código temporário válido e cliente redefine a senha (uso único)
    const respTemp2 = await fetch(
      `${urlBase}/api/administracao/usuarios/${jogadorLegado.id}/codigo-recuperacao`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      },
    );
    assert.equal(respTemp2.status, 201);
    const { codigoTemporario } = (await respTemp2.json()) as {
      codigoTemporario: string;
    };

    const respSucesso = await fetch(
      `${urlBase}/api/autenticacao/recuperar-senha`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'ana.legada@exemplo.com',
          cpf: '111.444.777-35',
          codigoRecuperacao: codigoTemporario,
          novaSenha: 'SenhaRecuperada123',
        }),
      },
    );
    assert.equal(respSucesso.status, 200);
    const corpoSucesso = (await respSucesso.json()) as {
      novaChaveRecuperacao: string;
    };
    assert.match(
      corpoSucesso.novaChaveRecuperacao,
      /^MICO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/,
    );

    // Reutilizar o mesmo código temporário deve falhar
    const respReusoTemp = await fetch(
      `${urlBase}/api/autenticacao/recuperar-senha`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'ana.legada@exemplo.com',
          cpf: '11144477735',
          codigoRecuperacao: codigoTemporario,
          novaSenha: 'OutraSenha999',
        }),
      },
    );
    assert.equal(respReusoTemp.status, 401);
  });
});
