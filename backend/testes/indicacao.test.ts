import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { ClienteAsaas } from '../src/servicos/asaasCliente';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_indicacao_minimo_32_caracteres';
const WEBHOOK_TOKEN_TESTE = 'webhook_indicacao_teste_123';

function gerarCpfValido(base9: string): string {
  const digitos = base9.split('').map(Number);
  const calc = (arr: number[], fatorInicial: number) => {
    const soma = arr.reduce((acc, d, idx) => acc + d * (fatorInicial - idx), 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = calc(digitos, 10);
  const d2 = calc([...digitos, d1], 11);
  return `${base9}${d1}${d2}`;
}

describe('Bônus por Indicação: Configuração Admin, Gatilho Depósito/Cadastro e Auditoria', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenAdmin = '';
  let tokenIndicador = '';
  let codigoIndicador = '';
  let statusGatewaySimulado: 'RECEIVED' | 'PENDING' = 'RECEIVED';
  let valorGatewaySimulado = 25;

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');

    const admin = banco.inserirUsuario({
      nomeCompleto: 'Admin Indicações',
      email: 'admin.ind@exemplo.com',
      cpf: gerarCpfValido('529982247'),
      senhaHash,
      papel: 'ADMINISTRADOR',
    });

    const indicador = banco.inserirUsuario({
      nomeCompleto: 'Carlos Indicador',
      email: 'carlos.indicador@exemplo.com',
      cpf: gerarCpfValido('123456789'),
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 0,
    });
    codigoIndicador = indicador.codigoIndicacao;

    tokenAdmin = assinarTokenAcesso(
      { sub: admin.id, email: admin.email, papel: 'ADMINISTRADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );
    tokenIndicador = assinarTokenAcesso(
      { sub: indicador.id, email: indicador.email, papel: 'JOGADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );

    let seqCobranca = 1;
    const clienteAsaasMock: ClienteAsaas = {
      async garantirCliente(dados) {
        return dados.asaasClienteIdAtual || `cus_ind_${dados.cpf}`;
      },
      async criarCobrancaPix(dados) {
        const id = `pay_ind_${seqCobranca++}`;
        return {
          asaasCobrancaId: id,
          pixCopiaECola: `pix_${id}_${dados.valor}`,
          qrCodeBase64: 'base64_qr',
          expiraEm: new Date(Date.now() + 3600_000).toISOString(),
        };
      },
      async consultarStatusCobranca() {
        return { status: statusGatewaySimulado, valor: valorGatewaySimulado };
      },
    };

    const app = criarAplicativo({
      ambienteExecucao: 'test',
      jwtSecret: JWT_SEGREDO_TESTE,
      jwtExpiracao: '1h',
      repositorios: banco.repositorios,
      clienteAsaas: clienteAsaasMock,
      asaasWebhookToken: WEBHOOK_TOKEN_TESTE,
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

  it('deve exigir papel admin para alterar configuração e rejeitar valores inválidos', async () => {
    const respPublica = await fetch(`${urlBase}/api/indicacoes/configuracao`);
    assert.equal(respPublica.status, 200);
    const bodyPublico = (await respPublica.json()) as {
      configuracao: { valorBonusIndicador: number; depositoMinimo: number; gatilho: string; ativa: boolean };
    };
    assert.equal(bodyPublico.configuracao.ativa, true);
    assert.equal(bodyPublico.configuracao.valorBonusIndicador, 10);
    assert.equal(bodyPublico.configuracao.depositoMinimo, 20);
    assert.equal(bodyPublico.configuracao.gatilho, 'PRIMEIRO_DEPOSITO');

    const respProibido = await fetch(
      `${urlBase}/api/administracao/indicacoes/configuracao`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenIndicador}`,
        },
        body: JSON.stringify({
          ativa: true,
          valorBonusIndicador: 25,
          valorBonusIndicado: 5,
          depositoMinimo: 30,
          gatilho: 'PRIMEIRO_DEPOSITO',
        }),
      },
    );
    assert.equal(respProibido.status, 403);

    const respInvalida = await fetch(
      `${urlBase}/api/administracao/indicacoes/configuracao`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          ativa: true,
          valorBonusIndicador: 0,
          valorBonusIndicado: 0,
          depositoMinimo: 20,
          gatilho: 'PRIMEIRO_DEPOSITO',
        }),
      },
    );
    assert.equal(respInvalida.status, 400);

    const respOk = await fetch(
      `${urlBase}/api/administracao/indicacoes/configuracao`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          ativa: true,
          valorBonusIndicador: 25,
          valorBonusIndicado: 5,
          depositoMinimo: 30,
          gatilho: 'PRIMEIRO_DEPOSITO',
        }),
      },
    );
    assert.equal(respOk.status, 200);
  });

  it('deve rejeitar cadastro com código de indicação inexistente', async () => {
    const resp = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'Amigo Inválido',
        email: 'invalido.ind@exemplo.com',
        cpf: gerarCpfValido('246813579'),
        dataNascimento: '1995-03-15',
        senha: 'SenhaForte123',
        codigoIndicacao: 'NAOEXIST',
      }),
    });
    assert.equal(resp.status, 400);
    const body = (await resp.json()) as { codigo: string };
    assert.equal(body.codigo, 'CODIGO_INDICACAO_INVALIDO');
  });

  it('deve liberar bônus após 1º depósito >= mínimo (sem duplicar no 2º depósito)', async () => {
    // 1. Cadastra indicado usando código do indicador
    const respCadastro = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'Maria Indicada',
        email: 'maria.indicada@exemplo.com',
        cpf: gerarCpfValido('987654321'),
        dataNascimento: '1994-07-20',
        senha: 'SenhaForte123',
        codigoIndicacao: codigoIndicador.toLowerCase(),
      }),
    });
    assert.equal(respCadastro.status, 201);
    const bodyCad = (await respCadastro.json()) as {
      token: string;
      usuario: { id: string; saldoDisponivel: number };
    };
    const tokenIndicado = bodyCad.token;
    assert.equal(bodyCad.usuario.saldoDisponivel, 0);

    // 2. Depósito abaixo do mínimo (R$ 20,00 < R$ 30,00) NÃO libera o bônus
    valorGatewaySimulado = 20;
    const depMenor = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenIndicado}`,
      },
      body: JSON.stringify({ valor: 20, chaveIdempotencia: 'dep-ind-20' }),
    });
    assert.equal(depMenor.status, 201);
    const cobrancaMenor = (await depMenor.json()) as {
      deposito: { asaasCobrancaId: string };
    };

    await fetch(`${urlBase}/api/webhooks/asaas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'asaas-access-token': WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        event: 'PAYMENT_RECEIVED',
        payment: { id: cobrancaMenor.deposito.asaasCobrancaId },
      }),
    });

    const resumoPendente = await fetch(`${urlBase}/api/indicacoes/meu-resumo`, {
      headers: { Authorization: `Bearer ${tokenIndicador}` },
    });
    const bodyResumoPend = (await resumoPendente.json()) as {
      indicadosPendentes: number;
      indicadosCreditados: number;
      totalBonusRecebido: number;
    };
    assert.equal(bodyResumoPend.indicadosPendentes, 1);
    assert.equal(bodyResumoPend.indicadosCreditados, 0);
    assert.equal(bodyResumoPend.totalBonusRecebido, 0);

    // 3. Depósito qualificador >= R$ 30,00 (R$ 35,00) libera R$ 25 indicador + R$ 5 indicado
    valorGatewaySimulado = 35;
    const depQual = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenIndicado}`,
      },
      body: JSON.stringify({ valor: 35, chaveIdempotencia: 'dep-ind-35' }),
    });
    assert.equal(depQual.status, 201);
    const cobrancaQual = (await depQual.json()) as {
      deposito: { asaasCobrancaId: string };
    };

    const wh1 = await fetch(`${urlBase}/api/webhooks/asaas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'asaas-access-token': WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        event: 'PAYMENT_RECEIVED',
        payment: { id: cobrancaQual.deposito.asaasCobrancaId },
      }),
    });
    assert.equal(wh1.status, 200);

    // 4. Novo depósito NÃO credita novamente
    const depExtra = await fetch(`${urlBase}/api/carteira/depositos/pix`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenIndicado}`,
      },
      body: JSON.stringify({ valor: 35, chaveIdempotencia: 'dep-ind-extra' }),
    });
    const cobrancaExtra = (await depExtra.json()) as {
      deposito: { asaasCobrancaId: string };
    };
    await fetch(`${urlBase}/api/webhooks/asaas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'asaas-access-token': WEBHOOK_TOKEN_TESTE,
      },
      body: JSON.stringify({
        event: 'PAYMENT_RECEIVED',
        payment: { id: cobrancaExtra.deposito.asaasCobrancaId },
      }),
    });

    const resumoCred = await fetch(`${urlBase}/api/indicacoes/meu-resumo`, {
      headers: { Authorization: `Bearer ${tokenIndicador}` },
    });
    const bodyCred = (await resumoCred.json()) as {
      indicadosCreditados: number;
      indicadosPendentes: number;
      totalBonusRecebido: number;
    };
    assert.equal(bodyCred.indicadosCreditados, 1);
    assert.equal(bodyCred.indicadosPendentes, 0);
    assert.equal(bodyCred.totalBonusRecebido, 25);

    const saldoIndicador = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenIndicador}` },
    });
    const bodySaldoInd = (await saldoIndicador.json()) as {
      saldoDisponivel: number;
    };
    assert.equal(bodySaldoInd.saldoDisponivel, 25);

    const saldoIndicado = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenIndicado}` },
    });
    const bodySaldoAmigo = (await saldoIndicado.json()) as {
      saldoDisponivel: number;
    };
    // 20 + 35 + 35 (depósitos) + 5 (bônus indicado) = 95
    assert.equal(bodySaldoAmigo.saldoDisponivel, 95);
  });

  it('deve liberar bônus imediatamente no cadastro quando gatilho=CADASTRO e ignorar quando ativa=false', async () => {
    const respCfg = await fetch(
      `${urlBase}/api/administracao/indicacoes/configuracao`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          ativa: true,
          valorBonusIndicador: 15,
          valorBonusIndicado: 7.5,
          depositoMinimo: 0,
          gatilho: 'CADASTRO',
        }),
      },
    );
    assert.equal(respCfg.status, 200);

    const respCad = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'João Cadastro Direto',
        email: 'joao.direto@exemplo.com',
        cpf: gerarCpfValido('456789123'),
        dataNascimento: '1992-08-12',
        senha: 'SenhaForte123',
        codigoIndicacao: codigoIndicador,
      }),
    });
    assert.equal(respCad.status, 201);
    const bodyCad = (await respCad.json()) as {
      usuario: { saldoDisponivel: number };
    };
    assert.equal(bodyCad.usuario.saldoDisponivel, 7.5);

    const saldoIndicador = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenIndicador}` },
    });
    const bodySaldo = (await saldoIndicador.json()) as { saldoDisponivel: number };
    assert.equal(bodySaldo.saldoDisponivel, 40); // 25 + 15

    // Desativa programa e cadastra novo usuário: fica PENDENTE e não credita
    await fetch(`${urlBase}/api/administracao/indicacoes/configuracao`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({
        ativa: false,
        valorBonusIndicador: 15,
        valorBonusIndicado: 7.5,
        depositoMinimo: 0,
        gatilho: 'CADASTRO',
      }),
    });

    const respPausado = await fetch(`${urlBase}/api/autenticacao/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nomeCompleto: 'Pedro Pausado',
        email: 'pedro.pausado@exemplo.com',
        cpf: gerarCpfValido('321654987'),
        dataNascimento: '1991-01-19',
        senha: 'SenhaForte123',
        codigoIndicacao: codigoIndicador,
      }),
    });
    assert.equal(respPausado.status, 201);
    const bodyPausado = (await respPausado.json()) as {
      usuario: { saldoDisponivel: number };
    };
    assert.equal(bodyPausado.usuario.saldoDisponivel, 0);

    const respAdminLista = await fetch(
      `${urlBase}/api/administracao/indicacoes`,
      {
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      },
    );
    assert.equal(respAdminLista.status, 200);
    const bodyAdmin = (await respAdminLista.json()) as {
      resumo: {
        totalIndicacoes: number;
        totalCreditadas: number;
        totalPendentes: number;
        totalPagoIndicadores: number;
        totalPagoIndicados: number;
        totalPagoGeral: number;
      };
      indicacoes: { total: number };
    };
    assert.equal(bodyAdmin.resumo.totalIndicacoes, 3);
    assert.equal(bodyAdmin.resumo.totalCreditadas, 2);
    assert.equal(bodyAdmin.resumo.totalPendentes, 1);
    assert.equal(bodyAdmin.resumo.totalPagoIndicadores, 40);
    assert.equal(bodyAdmin.resumo.totalPagoIndicados, 12.5);
    assert.equal(bodyAdmin.resumo.totalPagoGeral, 52.5);
    assert.equal(bodyAdmin.indicacoes.total, 3);
  });
});
