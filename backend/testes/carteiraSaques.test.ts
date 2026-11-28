import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_carteira_minimo_32_caracteres_12';

describe('Carteira BRL, Ledger Imutável e Fluxo de Saques Manuais via Pix', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let tokenAdmin = '';
  let jogadorId = '';

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Carlos Jogador',
      email: 'carlos@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
    });
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Ana Administradora',
      email: 'admin@exemplo.com',
      cpf: '12345678909',
      senhaHash,
      papel: 'ADMINISTRADOR',
    });

    jogadorId = jogador.id;
    tokenJogador = assinarTokenAcesso(
      { sub: jogador.id, email: jogador.email, papel: 'JOGADOR' },
      JWT_SEGREDO_TESTE,
      '1h',
    );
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
    });

    servidor = await new Promise<Server>((resolver) => {
      const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    urlBase = `http://127.0.0.1:${enderecoPorta(servidor)}`;
  });

  after(async () => {
    await new Promise<void>((resolver, rejeitar) => {
      servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
    });
  });

  function enderecoPorta(s: Server): number {
    return (s.address() as AddressInfo).port;
  }

  it('deve realizar crédito manual idempotente pelo admin e atualizar saldo do jogador', async () => {
    const payload = {
      usuarioId: jogadorId,
      valor: 200,
      tipo: 'AJUSTE_ADMINISTRATIVO',
      descricao: 'Crédito inicial operacional',
      chaveIdempotencia: 'credito-inicial-001',
    };

    const resp1 = await fetch(`${urlBase}/api/administracao/creditos-manuais`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify(payload),
    });
    const corpo1 = (await resp1.json()) as {
      saldo: { saldoDisponivel: number; saldoBloqueado: number };
      idempotente: boolean;
    };
    assert.equal(resp1.status, 201);
    assert.equal(corpo1.saldo.saldoDisponivel, 200);
    assert.equal(corpo1.idempotente, false);

    // Repetição com mesma chave de idempotência não deve duplicar saldo
    const resp2 = await fetch(`${urlBase}/api/administracao/creditos-manuais`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify(payload),
    });
    const corpo2 = (await resp2.json()) as {
      saldo: { saldoDisponivel: number };
      idempotente: boolean;
    };
    assert.equal(resp2.status, 200);
    assert.equal(corpo2.saldo.saldoDisponivel, 200);
    assert.equal(corpo2.idempotente, true);
  });

  it('deve permitir solicitar saque bloqueando saldo, cancelar quando PENDENTE e rejeitar saque acima do saldo ou abaixo do mínimo', async () => {
    const respAbaixoMinimo = await fetch(`${urlBase}/api/carteira/saques`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 25,
        tipoChavePix: 'CPF',
        chavePix: '529.982.247-25',
        nomeTitular: 'Carlos Jogador',
      }),
    });
    assert.equal(respAbaixoMinimo.status, 400);

    const respExcedente = await fetch(`${urlBase}/api/carteira/saques`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 500,
        tipoChavePix: 'CPF',
        chavePix: '529.982.247-25',
        nomeTitular: 'Carlos Jogador',
      }),
    });
    assert.equal(respExcedente.status, 422);

    const respSaque = await fetch(`${urlBase}/api/carteira/saques`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 50,
        tipoChavePix: 'CPF',
        chavePix: '529.982.247-25',
        nomeTitular: 'Carlos Jogador',
      }),
    });
    const corpoSaque = (await respSaque.json()) as {
      solicitacao: { id: string; status: string };
      saldo: { saldoDisponivel: number; saldoBloqueado: number };
    };
    assert.equal(respSaque.status, 201);
    assert.equal(corpoSaque.solicitacao.status, 'PENDENTE');
    assert.equal(corpoSaque.saldo.saldoDisponivel, 150);
    assert.equal(corpoSaque.saldo.saldoBloqueado, 50);

    const respCancelamento = await fetch(
      `${urlBase}/api/carteira/saques/${corpoSaque.solicitacao.id}/cancelar`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenJogador}` },
      },
    );
    const corpoCanc = (await respCancelamento.json()) as {
      solicitacao: { status: string };
      saldo: { saldoDisponivel: number; saldoBloqueado: number };
    };
    assert.equal(respCancelamento.status, 200);
    assert.equal(corpoCanc.solicitacao.status, 'CANCELADO');
    assert.equal(corpoCanc.saldo.saldoDisponivel, 200);
    assert.equal(corpoCanc.saldo.saldoBloqueado, 0);
  });

  it('deve concluir fluxo completo admin: EM_ANALISE (bloqueia cancelamento) -> PAGO e também fluxo REJEITADO com estorno', async () => {
    // 1) Solicita R$ 80 e aprova manualmente após análise
    const reqSaque1 = await fetch(`${urlBase}/api/carteira/saques`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 80,
        tipoChavePix: 'EMAIL',
        chavePix: 'carlos@exemplo.com',
        nomeTitular: 'Carlos Jogador',
      }),
    });
    const saque1 = ((await reqSaque1.json()) as { solicitacao: { id: string } }).solicitacao;

    const reqAnalise = await fetch(
      `${urlBase}/api/administracao/saques/${saque1.id}/em-analise`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      },
    );
    assert.equal(reqAnalise.status, 200);

    // Jogador não pode cancelar depois que entrou EM_ANALISE
    const reqCancNegado = await fetch(
      `${urlBase}/api/carteira/saques/${saque1.id}/cancelar`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenJogador}` },
      },
    );
    assert.equal(reqCancNegado.status, 409);

    const reqAprovar = await fetch(
      `${urlBase}/api/administracao/saques/${saque1.id}/aprovar`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          identificadorPix: 'E12345678202611251635ABCD',
          observacaoAdmin: 'Pix enviado manualmente pela tesouraria',
        }),
      },
    );
    const corpoAprovado = (await reqAprovar.json()) as {
      solicitacao: { status: string; identificadorPix: string };
      saldo: { saldoDisponivel: number; saldoBloqueado: number };
    };
    assert.equal(reqAprovar.status, 200);
    assert.equal(corpoAprovado.solicitacao.status, 'PAGO');
    assert.equal(corpoAprovado.solicitacao.identificadorPix, 'E12345678202611251635ABCD');
    assert.equal(corpoAprovado.saldo.saldoDisponivel, 120);
    assert.equal(corpoAprovado.saldo.saldoBloqueado, 0);

    // 2) Solicita R$ 40 e rejeita manualmente -> estorna para saldoDisponivel
    const reqSaque2 = await fetch(`${urlBase}/api/carteira/saques`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 40,
        tipoChavePix: 'TELEFONE',
        chavePix: '+5511999998888',
        nomeTitular: 'Carlos Jogador',
      }),
    });
    const saque2 = ((await reqSaque2.json()) as { solicitacao: { id: string } }).solicitacao;

    const reqRejeitar = await fetch(
      `${urlBase}/api/administracao/saques/${saque2.id}/rejeitar`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          motivoRejeicao: 'Chave Pix divergente da titularidade',
        }),
      },
    );
    const corpoRejeitado = (await reqRejeitar.json()) as {
      solicitacao: { status: string; motivoRejeicao: string };
      saldo: { saldoDisponivel: number; saldoBloqueado: number };
    };
    assert.equal(reqRejeitar.status, 200);
    assert.equal(corpoRejeitado.solicitacao.status, 'REJEITADO');
    assert.equal(corpoRejeitado.saldo.saldoDisponivel, 120);
    assert.equal(corpoRejeitado.saldo.saldoBloqueado, 0);

    const reqExtrato = await fetch(`${urlBase}/api/carteira/extrato`, {
      headers: { Authorization: `Bearer ${tokenJogador}` },
    });
    const extrato = (await reqExtrato.json()) as { total: number };
    assert.equal(reqExtrato.status, 200);
    assert.equal(extrato.total >= 6, true);
  });
});
