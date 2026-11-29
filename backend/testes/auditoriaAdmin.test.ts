import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { criarAplicativo } from '../src/aplicativo';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO_TESTE = 'segredo_jwt_teste_auditoria_minimo_32_caracteres_1';

describe('Auditoria Administrativa, Ledger Global, Usuários e Versionamento Matemático', () => {
  const banco = criarBancoMemoriaTeste();
  let servidor: Server;
  let urlBase = '';
  let tokenJogador = '';
  let tokenAdmin = '';
  let jogadorId = '';

  before(async () => {
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Fernanda Jogadora',
      email: 'fernanda@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
    });
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Roberto Auditor',
      email: 'auditor@exemplo.com',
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
      sortearNumeroRoleta: () => 17, // PRETO
      sortearNumeroDado: () => 10, // < 50
    });

    servidor = await new Promise<Server>((resolver) => {
      const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    const endereco = servidor.address() as AddressInfo;
    urlBase = `http://127.0.0.1:${endereco.port}`;

    // Popula operações reais pela API para validar agregações da auditoria
    await fetch(`${urlBase}/api/administracao/creditos-manuais`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({
        usuarioId: jogadorId,
        valor: 300,
        tipo: 'AJUSTE_ADMINISTRATIVO',
        descricao: 'Saldo inicial de auditoria',
      }),
    });

    // Roleta: aposta R$ 20 em PRETO (ganha R$ 40)
    await fetch(`${urlBase}/api/jogos/roleta-europeia/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ tipoAposta: 'PRETO', valorApostado: 20 }),
    });

    // Dado Justo: aposta R$ 50 ABAIXO de 50 (ganha R$ 98 -> saldo 300 + 20 + 48 = 368)
    await fetch(`${urlBase}/api/jogos/dado-justo/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ direcao: 'ABAIXO', alvo: 50, valorApostado: 50 }),
    });

    // Saque 1 (PENDENTE R$ 40) e Saque 2 (PAGO R$ 60)
    await fetch(`${urlBase}/api/carteira/saques`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 40,
        tipoChavePix: 'CPF',
        chavePix: '52998224725',
        nomeTitular: 'Fernanda Jogadora',
      }),
    });

    const respSaque2 = await fetch(`${urlBase}/api/carteira/saques`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({
        valor: 60,
        tipoChavePix: 'CPF',
        chavePix: '52998224725',
        nomeTitular: 'Fernanda Jogadora',
      }),
    });
    const saque2 = ((await respSaque2.json()) as { solicitacao: { id: string } })
      .solicitacao;

    await fetch(`${urlBase}/api/administracao/saques/${saque2.id}/aprovar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenAdmin}`,
      },
      body: JSON.stringify({ identificadorPix: 'PIX-AUD-001' }),
    });
  });

  after(async () => {
    await new Promise<void>((resolver, rejeitar) => {
      servidor.close((erro) => (erro ? rejeitar(erro) : resolver()));
    });
  });

  it('deve consolidar resumo da plataforma com saldos, saques por status e estatísticas dos jogos', async () => {
    const resp = await fetch(`${urlBase}/api/administracao/auditoria/resumo`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    const resumo = (await resp.json()) as {
      totalUsuarios: number;
      saldoTotalDisponivel: number;
      saldoTotalBloqueado: number;
      saquesPorStatus: { status: string; quantidade: number; valorTotal: number }[];
      estatisticasJogos: {
        tipoJogo: string;
        totalRodadas: number;
        totalApostado: number;
        totalPremios: number;
        rtpObservadoPercentual: number;
      }[];
    };

    assert.equal(resp.status, 200);
    assert.equal(resumo.totalUsuarios, 2);
    assert.equal(resumo.saldoTotalDisponivel, 268); // 368 - 40 - 60
    assert.equal(resumo.saldoTotalBloqueado, 40);

    const pendente = resumo.saquesPorStatus.find((s) => s.status === 'PENDENTE');
    const pago = resumo.saquesPorStatus.find((s) => s.status === 'PAGO');
    assert.equal(pendente?.quantidade, 1);
    assert.equal(pendente?.valorTotal, 40);
    assert.equal(pago?.quantidade, 1);
    assert.equal(pago?.valorTotal, 60);

    const roleta = resumo.estatisticasJogos.find(
      (j) => j.tipoJogo === 'ROLETA_EUROPEIA',
    );
    const dado = resumo.estatisticasJogos.find((j) => j.tipoJogo === 'DADO_JUSTO');
    assert.equal(roleta?.totalApostado, 20);
    assert.equal(roleta?.totalPremios, 40);
    assert.equal(roleta?.rtpObservadoPercentual, 200);
    assert.equal(dado?.totalApostado, 50);
    assert.equal(dado?.totalPremios, 98);
    assert.equal(dado?.rtpObservadoPercentual, 196);
  });

  it('deve listar ledger global filtrado e usuários sem expor senhaHash', async () => {
    const respLedger = await fetch(
      `${urlBase}/api/administracao/ledger?usuarioId=${jogadorId}&tipo=APOSTA_DEBITADA`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    const ledger = (await respLedger.json()) as {
      itens: { tipo: string }[];
      total: number;
    };
    assert.equal(respLedger.status, 200);
    assert.equal(ledger.total, 2);
    assert.equal(ledger.itens[0]?.tipo, 'APOSTA_DEBITADA');

    const respUsuarios = await fetch(
      `${urlBase}/api/administracao/usuarios?papel=JOGADOR`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    const usuarios = (await respUsuarios.json()) as {
      itens: Record<string, unknown>[];
      total: number;
    };
    assert.equal(respUsuarios.status, 200);
    assert.equal(usuarios.total, 1);
    assert.equal(usuarios.itens[0]?.senhaHash, undefined);
  });

  it('deve versionar configurações matemáticas (v1 -> v2 desativando anterior) e validar consistência RTP + margem', async () => {
    // Cria v1 ativa
    const respV1 = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipoJogo: 'DADO_JUSTO',
          nomeExibicao: 'Dado Justo v1',
          descricaoRegras: 'Configuração matemática padrão com RTP de 98%.',
          rtpTeoricoPercentual: 98,
          margemCasaPercentual: 2,
          apostaMinima: 1,
          apostaMaxima: 1000,
          parametros: { alvoMinimo: 2, alvoMaximo: 98 },
          ativa: true,
        }),
      },
    );
    const corpoV1 = (await respV1.json()) as {
      configuracao: { versao: number; ativa: boolean };
    };
    assert.equal(respV1.status, 201);
    assert.equal(corpoV1.configuracao.versao, 1);
    assert.equal(corpoV1.configuracao.ativa, true);

    // Cria v2 ativa -> deve desativar v1
    const respV2 = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipoJogo: 'DADO_JUSTO',
          nomeExibicao: 'Dado Justo v2',
          descricaoRegras: 'Configuração promocional auditada com RTP de 99%.',
          rtpTeoricoPercentual: 99,
          margemCasaPercentual: 1,
          apostaMinima: 2,
          apostaMaxima: 500,
          parametros: { alvoMinimo: 2, alvoMaximo: 98 },
          ativa: true,
        }),
      },
    );
    const corpoV2 = (await respV2.json()) as {
      configuracao: { versao: number; ativa: boolean };
    };
    assert.equal(respV2.status, 201);
    assert.equal(corpoV2.configuracao.versao, 2);

    const respAtivas = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos?tipoJogo=DADO_JUSTO&apenasAtivas=true`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    const corpoAtivas = (await respAtivas.json()) as {
      itens: { versao: number }[];
    };
    assert.equal(respAtivas.status, 200);
    assert.equal(corpoAtivas.itens.length, 1);
    assert.equal(corpoAtivas.itens[0]?.versao, 2);

    // Rejeita RTP + margem !== 100
    const respInconsistente = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipoJogo: 'DADO_JUSTO',
          nomeExibicao: 'Dado Inválido',
          descricaoRegras: 'Tentativa inconsistente de margem e RTP.',
          rtpTeoricoPercentual: 95,
          margemCasaPercentual: 2,
          apostaMinima: 1,
          apostaMaxima: 100,
        }),
      },
    );
    assert.equal(respInconsistente.status, 400);
    assert.equal(
      ((await respInconsistente.json()) as { codigo: string }).codigo,
      'MATEMATICA_INCONSISTENTE',
    );

    // Rejeita JOGADOR tentando acessar auditoria
    const respProibido = await fetch(
      `${urlBase}/api/administracao/auditoria/resumo`,
      { headers: { Authorization: `Bearer ${tokenJogador}` } },
    );
    assert.equal(respProibido.status, 403);
  });

  it('deve aplicar imediatamente o RTP e limites publicados pelo admin nas regras e apostas dos jogos', async () => {
    const respDadoConfig = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipoJogo: 'DADO_JUSTO',
          nomeExibicao: 'Dado Justo 50%',
          descricaoRegras: 'Configuração de teste com RTP de 50% e mínimo de R$ 2.',
          rtpTeoricoPercentual: 50,
          margemCasaPercentual: 50,
          apostaMinima: 2,
          apostaMaxima: 500,
          parametros: {},
          ativa: true,
        }),
      },
    );
    assert.equal(respDadoConfig.status, 201);

    const respRegrasDado = await fetch(`${urlBase}/api/jogos/dado-justo/regras`);
    const regrasDado = (await respRegrasDado.json()) as {
      rtpTeoricoAlvoPercentual: number;
      limitesAposta: { minima: number; maxima: number };
    };
    assert.equal(respRegrasDado.status, 200);
    assert.equal(regrasDado.rtpTeoricoAlvoPercentual, 50);
    assert.equal(regrasDado.limitesAposta.minima, 2);
    assert.equal(regrasDado.limitesAposta.maxima, 500);

    // Aposta abaixo do novo mínimo (R$ 1 < R$ 2) deve ser rejeitada
    const respAbaixoMinimo = await fetch(`${urlBase}/api/jogos/dado-justo/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ direcao: 'ABAIXO', alvo: 50, valorApostado: 1 }),
    });
    assert.equal(respAbaixoMinimo.status, 400);

    // Aposta vencedora com novo RTP (50% com alvo 50 -> multiplicador 1x)
    const respApostaDado = await fetch(`${urlBase}/api/jogos/dado-justo/apostar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenJogador}`,
      },
      body: JSON.stringify({ direcao: 'ABAIXO', alvo: 50, valorApostado: 10 }),
    });
    const corpoApostaDado = (await respApostaDado.json()) as {
      rodada: { multiplicadorAplicado: number; valorPremio: number };
    };
    assert.equal(respApostaDado.status, 201);
    assert.equal(corpoApostaDado.rodada.multiplicadorAplicado, 1);
    assert.equal(corpoApostaDado.rodada.valorPremio, 10);

    // Publica RTP 80% no Tigre da Sorte e confirma recálculo nas regras
    const respTigreConfig = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          tipoJogo: 'TIGRE_DA_SORTE',
          nomeExibicao: 'Tigre da Sorte 80%',
          descricaoRegras: 'Configuração de teste com RTP ajustado para 80%.',
          rtpTeoricoPercentual: 80,
          margemCasaPercentual: 20,
          apostaMinima: 1,
          apostaMaxima: 200,
          parametros: {},
          ativa: true,
        }),
      },
    );
    assert.equal(respTigreConfig.status, 201);

    const respRegrasTigre = await fetch(`${urlBase}/api/jogos/tigre-da-sorte/regras`);
    const regrasTigre = (await respRegrasTigre.json()) as {
      rtpTeoricoPercentual: number;
      limitesAposta: { minima: number; maxima: number };
    };
    assert.equal(respRegrasTigre.status, 200);
    assert.ok(Math.abs(regrasTigre.rtpTeoricoPercentual - 80) < 0.05);
    assert.equal(regrasTigre.limitesAposta.minima, 1);
    assert.equal(regrasTigre.limitesAposta.maxima, 200);
  });

  it('expõe resumo executivo com indicadores operacionais e financeiros', async () => {
    const resp = await fetch(`${urlBase}/api/administracao/auditoria/resumo`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` }
    });
    const corpo = (await resp.json()) as Record<string, number>;
    assert.equal(resp.status, 200);
    for (const campo of [
      'usuariosAtivos',
      'usuariosBloqueados',
      'ggrTotal',
      'totalSacadoPago',
      'quantidadeSaquesPendentes',
      'valorSaquesPendentes',
      'fluxoCaixaLiquido'
    ]) {
      assert.equal(typeof corpo[campo], 'number', `campo ${campo} ausente`);
    }
    assert.ok(corpo.usuariosAtivos >= 2);
  });

  it('lista rodadas globais com filtros e busca usuários por texto', async () => {
    const respRodadas = await fetch(
      `${urlBase}/api/administracao/rodadas?tipoJogo=DADO_JUSTO`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } }
    );
    const rodadas = (await respRodadas.json()) as {
      total: number;
      itens: Array<{ tipoJogo: string }>;
    };
    assert.equal(respRodadas.status, 200);
    assert.ok(rodadas.itens.every((r) => r.tipoJogo === 'DADO_JUSTO'));

    const respRodadasJogador = await fetch(`${urlBase}/api/administracao/rodadas`, {
      headers: { Authorization: `Bearer ${tokenJogador}` }
    });
    assert.equal(respRodadasJogador.status, 403);

    const respBusca = await fetch(`${urlBase}/api/administracao/usuarios?busca=fernanda`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` }
    });
    const busca = (await respBusca.json()) as { total: number; itens: Array<{ id: string }> };
    assert.equal(respBusca.status, 200);
    assert.equal(busca.total, 1);
    assert.equal(busca.itens[0]?.id, jogadorId);
  });

  it('retorna dossiê completo do usuário', async () => {
    const resp = await fetch(`${urlBase}/api/administracao/usuarios/${jogadorId}`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` }
    });
    const corpo = (await resp.json()) as {
      usuario: { id: string };
      ultimasRodadas: unknown[];
      ultimosSaques: unknown[];
      ultimosLancamentos: unknown[];
    };
    assert.equal(resp.status, 200);
    assert.equal(corpo.usuario.id, jogadorId);
    assert.ok(Array.isArray(corpo.ultimasRodadas));
    assert.ok(Array.isArray(corpo.ultimosSaques));
    assert.ok(Array.isArray(corpo.ultimosLancamentos));

    const respInexistente = await fetch(
      `${urlBase}/api/administracao/usuarios/00000000-0000-4000-8000-000000000000`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } }
    );
    assert.equal(respInexistente.status, 404);
  });

  it('bloqueia e reativa jogador revogando acesso imediatamente e impede autobloqueio', async () => {
    const respAdmins = await fetch(
      `${urlBase}/api/administracao/usuarios?papel=ADMINISTRADOR`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } }
    );
    const admins = (await respAdmins.json()) as { itens: Array<{ id: string }> };
    const adminId = admins.itens[0]?.id;
    assert.ok(adminId);

    const respAuto = await fetch(`${urlBase}/api/administracao/usuarios/${adminId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenAdmin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ativo: false })
    });
    const auto = (await respAuto.json()) as { codigo: string };
    assert.equal(respAuto.status, 400);
    assert.equal(auto.codigo, 'AUTO_BLOQUEIO_PROIBIDO');

    const respBloqueio = await fetch(`${urlBase}/api/administracao/usuarios/${jogadorId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenAdmin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ativo: false })
    });
    const bloqueio = (await respBloqueio.json()) as { usuario: { ativo: boolean } };
    assert.equal(respBloqueio.status, 200);
    assert.equal(bloqueio.usuario.ativo, false);

    const respSaldoBloqueado = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenJogador}` }
    });
    const saldoBloqueado = (await respSaldoBloqueado.json()) as { codigo: string };
    assert.equal(respSaldoBloqueado.status, 403);
    assert.equal(saldoBloqueado.codigo, 'USUARIO_INATIVO');

    const respReativa = await fetch(`${urlBase}/api/administracao/usuarios/${jogadorId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenAdmin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ativo: true })
    });
    assert.equal(respReativa.status, 200);

    const respSaldo = await fetch(`${urlBase}/api/carteira/saldo`, {
      headers: { Authorization: `Bearer ${tokenJogador}` }
    });
    assert.equal(respSaldo.status, 200);
  });

  it('reativa versão anterior de configuração (rollback)', async () => {
    const respNovaVersao = await fetch(`${urlBase}/api/administracao/configuracoes-jogos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenAdmin}` },
      body: JSON.stringify({
        tipoJogo: 'TIGRE_DA_SORTE',
        nomeExibicao: 'Tigre da Sorte 90%',
        descricaoRegras: 'Nova versão para validar o rollback.',
        rtpTeoricoPercentual: 90,
        margemCasaPercentual: 10,
        apostaMinima: 1,
        apostaMaxima: 200,
        parametros: {},
        ativa: true,
      }),
    });
    assert.equal(respNovaVersao.status, 201);

    const respLista = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos?tipoJogo=TIGRE_DA_SORTE`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } }
    );
    const lista = (await respLista.json()) as
      | Array<{ id: string; versao: number; ativa: boolean }>
      | { itens: Array<{ id: string; versao: number; ativa: boolean }> };
    assert.equal(respLista.status, 200);
    const itens = Array.isArray(lista) ? lista : lista.itens;
    const inativa = itens.find((c) => !c.ativa);
    assert.ok(inativa, 'esperava ao menos uma versão inativa');

    const respAtivar = await fetch(
      `${urlBase}/api/administracao/configuracoes-jogos/${inativa.id}/ativar`,
      { method: 'POST', headers: { Authorization: `Bearer ${tokenAdmin}` } }
    );
    const ativada = (await respAtivar.json()) as {
      configuracao: { id: string; versao: number; ativa: boolean };
    };
    assert.equal(respAtivar.status, 200);
    assert.equal(ativada.configuracao.id, inativa.id);
    assert.equal(ativada.configuracao.ativa, true);
  });

  it('retorna detalhes individuais de rodada, lancamento, saque e deposito (e 404 para UUID inexistente)', async () => {
    const respRodadas = await fetch(`${urlBase}/api/administracao/rodadas?pagina=1&limite=1`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    const rodadas = (await respRodadas.json()) as { itens: { id: string }[] };
    const rodadaId = rodadas.itens[0]?.id;
    assert.ok(rodadaId, 'esperava ao menos 1 rodada');

    const respDetalheRodada = await fetch(
      `${urlBase}/api/administracao/rodadas/${rodadaId}`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    assert.equal(respDetalheRodada.status, 200);
    const bodyRodada = (await respDetalheRodada.json()) as {
      rodada: { id: string; chaveIdempotencia: string };
      lancamentosRelacionados: unknown[];
    };
    assert.equal(bodyRodada.rodada.id, rodadaId);
    assert.ok(bodyRodada.rodada.chaveIdempotencia);
    assert.ok(Array.isArray(bodyRodada.lancamentosRelacionados));

    const respLedger = await fetch(`${urlBase}/api/administracao/ledger?pagina=1&limite=1`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    const ledger = (await respLedger.json()) as { itens: { id: string }[] };
    const ledgerId = ledger.itens[0]?.id;
    assert.ok(ledgerId, 'esperava ao menos 1 lancamento');

    const respDetalheLedger = await fetch(
      `${urlBase}/api/administracao/ledger/${ledgerId}`,
      { headers: { Authorization: `Bearer ${tokenAdmin}` } },
    );
    assert.equal(respDetalheLedger.status, 200);
    const bodyLedger = (await respDetalheLedger.json()) as {
      lancamento: { id: string };
      usuario: { email: string };
    };
    assert.equal(bodyLedger.lancamento.id, ledgerId);
    assert.ok(bodyLedger.usuario.email);

    const uuidInexistente = '00000000-0000-4000-8000-000000000000';
    const [r404Rodada, r404Ledger, r404Saque, r404Dep] = await Promise.all([
      fetch(`${urlBase}/api/administracao/rodadas/${uuidInexistente}`, {
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      }),
      fetch(`${urlBase}/api/administracao/ledger/${uuidInexistente}`, {
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      }),
      fetch(`${urlBase}/api/administracao/saques/${uuidInexistente}`, {
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      }),
      fetch(`${urlBase}/api/administracao/depositos/${uuidInexistente}`, {
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      }),
    ]);
    assert.equal(r404Rodada.status, 404);
    assert.equal(r404Ledger.status, 404);
    assert.equal(r404Saque.status, 404);
    assert.equal(r404Dep.status, 404);
  });
});
