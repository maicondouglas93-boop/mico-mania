import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { AddressInfo } from 'node:net';
import { Server } from 'node:http';
import { criarAutenticacaoObrigatoria } from '../src/intermediarios/autenticacao';
import { tratadorErros } from '../src/intermediarios/tratadorErros';
import { criarRepositorioSessaoMemoria } from '../src/modelos/sessaoModelo';
import { criarRotasApi } from '../src/rotas/indiceRotas';
import {
  criarCacheConfiguracaoJogos,
  criarCacheValidacaoAuth,
} from '../src/utilitarios/cacheRapido';
import { assinarTokenAcesso } from '../src/utilitarios/jwt';
import { gerarHashSenha } from '../src/utilitarios/senha';
import { criarBancoMemoriaTeste } from './suporte/repositorioMemoria';

const JWT_SEGREDO = 'segredo_cache_rapido_testes_automatizados_32_bytes';

describe('Cache rápido de autenticação e configurações matemáticas', () => {
  it('deve reutilizar usuário/sessão em cache dentro do TTL e invalidar ao expirar', async () => {
    const cache = criarCacheValidacaoAuth(40);
    cache.salvarUsuarioAtivo('usr-1', true);
    cache.salvarSessaoValida('ses-1', 'usr-1', Date.now() + 60_000);

    assert.equal(cache.obterUsuarioAtivo('usr-1'), true);
    assert.equal(cache.obterSessaoValida('ses-1')?.usuarioId, 'usr-1');

    // Usuário inativo nunca fica em cache
    cache.salvarUsuarioAtivo('usr-1', false);
    assert.equal(cache.obterUsuarioAtivo('usr-1'), undefined);

    // Após invalidar usuário, sessões vinculadas também somem
    cache.salvarUsuarioAtivo('usr-2', true);
    cache.salvarSessaoValida('ses-2', 'usr-2', Date.now() + 60_000);
    cache.invalidarUsuario('usr-2');
    assert.equal(cache.obterUsuarioAtivo('usr-2'), undefined);
    assert.equal(cache.obterSessaoValida('ses-2'), undefined);

    // Expiração por TTL
    cache.salvarUsuarioAtivo('usr-3', true);
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(cache.obterUsuarioAtivo('usr-3'), undefined);
  });

  it('deve evitar novas consultas ao repositório em requisições consecutivas autenticadas', async () => {
    const banco = criarBancoMemoriaTeste();
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const usuario = banco.inserirUsuario({
      nomeCompleto: 'Jogador Cache',
      email: 'cache.jogador@exemplo.com',
      cpf: '52998224725',
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 100_00,
    });

    const repositorioSessao = criarRepositorioSessaoMemoria();
    const sessao = await repositorioSessao.criar({
      usuarioId: usuario.id,
      tokenHash: 'hash-cache-teste-1',
      expiraEm: new Date(Date.now() + 60_000),
    });

    let leiturasUsuario = 0;
    let leiturasSessao = 0;
    const repoUsuarioSpy = {
      ...banco.repositorios.usuario,
      async buscarPorId(id: string) {
        leiturasUsuario += 1;
        return banco.repositorios.usuario.buscarPorId(id);
      },
    };
    const repoSessaoSpy = {
      ...repositorioSessao,
      async buscarPorId(id: string) {
        leiturasSessao += 1;
        return repositorioSessao.buscarPorId(id);
      },
    };

    const cacheAuth = criarCacheValidacaoAuth(15_000);
    const app = express();
    app.get(
      '/ping',
      criarAutenticacaoObrigatoria(
        JWT_SEGREDO,
        repoUsuarioSpy,
        repoSessaoSpy,
        cacheAuth,
      ),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    app.use(tratadorErros);

    const servidor = await new Promise<Server>((resolver) => {
      const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    const { port } = servidor.address() as AddressInfo;
    const urlBase = `http://127.0.0.1:${port}`;

    try {
      const token = assinarTokenAcesso(
        {
          sub: usuario.id,
          email: usuario.email,
          papel: 'JOGADOR',
          sid: sessao.id,
        },
        JWT_SEGREDO,
        '15m',
      );

      for (let i = 0; i < 4; i += 1) {
        const resp = await fetch(`${urlBase}/ping`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        assert.equal(resp.status, 200);
      }

      assert.equal(leiturasUsuario, 1);
      assert.equal(leiturasSessao, 1);

      // Invalidação imediata ao revogar sessão
      cacheAuth.invalidarSessao(sessao.id);
      await repositorioSessao.revogarSeAtiva(sessao.id);

      const respRevogada = await fetch(`${urlBase}/ping`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(respRevogada.status, 401);
      assert.equal(leiturasSessao, 2);
    } finally {
      await new Promise<void>((resolver) => servidor.close(() => resolver()));
    }
  });

  it('deve invalidar cache de auth ao bloquear usuário pelo admin e invalidar config ao publicar nova versão', async () => {
    const cacheConfig = criarCacheConfiguracaoJogos(30_000);
    cacheConfig.salvar('CRASH_FOGUETE', []);
    assert.deepEqual(cacheConfig.obter('CRASH_FOGUETE'), []);
    cacheConfig.invalidarTudo();
    assert.equal(cacheConfig.obter('CRASH_FOGUETE'), undefined);

    const banco = criarBancoMemoriaTeste();
    const senhaHash = await gerarHashSenha('SenhaTeste123');
    const admin = banco.inserirUsuario({
      nomeCompleto: 'Admin Cache',
      email: 'admin.cache@exemplo.com',
      cpf: '12345678909',
      senhaHash,
      papel: 'ADMINISTRADOR',
    });
    const jogador = banco.inserirUsuario({
      nomeCompleto: 'Jogador Bloqueio Cache',
      email: 'bloqueio.cache@exemplo.com',
      cpf: '98765432100',
      senhaHash,
      papel: 'JOGADOR',
      saldoDisponivelCentavos: 100_00,
    });

    let consultasConfigBanco = 0;
    const repoAuditoriaBase = banco.repositorios.auditoria;
    const reposSpy = {
      ...banco.repositorios,
      auditoria: {
        ...repoAuditoriaBase,
        async listarConfiguracoesJogos(
          filtro: Parameters<typeof repoAuditoriaBase.listarConfiguracoesJogos>[0],
        ) {
          consultasConfigBanco += 1;
          return repoAuditoriaBase.listarConfiguracoesJogos(filtro);
        },
      },
    };

    const app = express();
    app.use(express.json());
    app.use(
      '/api',
      criarRotasApi({
        repositorios: reposSpy,
        jwtSecret: JWT_SEGREDO,
        jwtExpiracao: '15m',
        clienteAsaas: {
          async garantirCliente() {
            return 'cus';
          },
          async criarCobrancaPix() {
            return {
              asaasCobrancaId: 'pay',
              pixCopiaECola: '00',
              qrCodeBase64: '',
              expiraEm: new Date().toISOString(),
            };
          },
          async consultarStatusCobranca() {
            return { asaasCobrancaId: 'pay', status: 'PENDING', valor: 20 };
          },
        },
        asaasWebhookToken: 'tok',
        limitesRequisicoes: { desabilitar: true },
      }),
    );
    app.use(tratadorErros);

    const servidor = await new Promise<Server>((resolver) => {
      const instancia = app.listen(0, '127.0.0.1', () => resolver(instancia));
    });
    const { port } = servidor.address() as AddressInfo;
    const urlBase = `http://127.0.0.1:${port}`;

    try {
      const tokenAdmin = assinarTokenAcesso(
        { sub: admin.id, email: admin.email, papel: 'ADMINISTRADOR' },
        JWT_SEGREDO,
        '15m',
      );
      const tokenJogador = assinarTokenAcesso(
        { sub: jogador.id, email: jogador.email, papel: 'JOGADOR' },
        JWT_SEGREDO,
        '15m',
      );

      // Duas consultas de regras do Crash devem bater no banco apenas 1 vez
      const r1 = await fetch(`${urlBase}/api/jogos/crash/regras`);
      const r2 = await fetch(`${urlBase}/api/jogos/crash/regras`);
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(consultasConfigBanco, 1);

      // Admin cria nova versão matemática -> cache de config é invalidado imediatamente
      const criarConfig = await fetch(
        `${urlBase}/api/administracao/configuracoes-jogos`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenAdmin}`,
          },
          body: JSON.stringify({
            tipoJogo: 'CRASH_FOGUETE',
            nomeExibicao: 'Crash Turbo Cache',
            descricaoRegras: 'Regra de teste de invalidação de cache matemático.',
            rtpTeoricoPercentual: 92,
            margemCasaPercentual: 8,
            apostaMinima: 2,
            apostaMaxima: 500,
            parametros: {},
            ativa: true,
          }),
        },
      );
      assert.equal(criarConfig.status, 201);

      const r3 = await fetch(`${urlBase}/api/jogos/crash/regras`);
      assert.equal(r3.status, 200);
      const bodyR3 = (await r3.json()) as { nomeExibicao: string };
      assert.equal(bodyR3.nomeExibicao, 'Crash Turbo Cache');
      assert.equal(consultasConfigBanco, 2);

      // Aquecer cache de auth do jogador com saldo
      const s1 = await fetch(`${urlBase}/api/carteira/saldo`, {
        headers: { Authorization: `Bearer ${tokenJogador}` },
      });
      assert.equal(s1.status, 200);

      // Admin bloqueia jogador -> bloqueio vale imediatamente na requisição seguinte
      const bloquear = await fetch(
        `${urlBase}/api/administracao/usuarios/${jogador.id}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenAdmin}`,
          },
          body: JSON.stringify({ ativo: false }),
        },
      );
      assert.equal(bloquear.status, 200);

      const s2 = await fetch(`${urlBase}/api/carteira/saldo`, {
        headers: { Authorization: `Bearer ${tokenJogador}` },
      });
      assert.equal(s2.status, 403);
    } finally {
      await new Promise<void>((resolver) => servidor.close(() => resolver()));
    }
  });
});
