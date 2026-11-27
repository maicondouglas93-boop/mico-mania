# Arquitetura do Sistema — `cassino-platform`

## 1. Propósito e Regras Inegociáveis

O `cassino-platform` é uma plataforma de jogos online estruturada para operação real em moeda **BRL** (com suporte explícito a modo `sandbox` durante desenvolvimento/homologação e modo `producao`), priorizando integridade financeira, rastreabilidade contábil e transparência matemática.

Regras obrigatórias de arquitetura:
1. **Servidor autoritativo:** toda validação de aposta, movimentação financeira, processamento de webhooks de pagamento, cálculo de prêmios e geração de sorteios ocorre exclusivamente no backend.
2. **RNG criptográfico e imparcialidade:** todos os sorteios utilizam `node:crypto` (`randomInt` / bytes criptográficos), com distribuição uniforme e regras matemáticas explícitas.
3. **Zero manipulação por jogador:** não existem ajustes ocultos ou dinâmicos por usuário, histórico ou saldo. Todos os jogadores compartilham as mesmas configurações matemáticas versionadas e auditáveis.
4. **Integridade financeira e idempotência:** nenhum depósito, saque ou aposta altera saldo sem registro correspondente no ledger imutável dentro da mesma transação ACID.

---

## 2. Estrutura do Monorepo

```text
cassino-platform/
├── README.md
├── .gitignore
├── docs/
│   └── arquitetura.md
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── configuracoes/        # Ambiente (Zod) e conexão Prisma/NeonDB
│   │   ├── modelos/              # Contratos de tipos e modelos de domínio
│   │   ├── controladores/        # Camada Controller (entrada/saída HTTP)
│   │   ├── servicos/             # Camada Service (regras de negócio)
│   │   ├── rotas/                # Definição e agrupamento de rotas Express
│   │   ├── intermediarios/       # Middlewares (tratamento de erros, CORS, validação)
│   │   ├── utilitarios/          # Funções matemáticas puras (RTP, margem, retornos)
│   │   ├── aplicativo.ts         # Montagem do app Express
│   │   └── servidor.ts           # Ponto de entrada e ciclo de vida do processo
│   ├── testes/                   # Testes nativos com node:test e node:assert/strict
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend-jogador/             # Front-end do jogador (Next.js + TypeScript)
└── frontend-administrador/       # Painel administrativo (Next.js + TypeScript)
```

---

## 3. Arquitetura do Backend (MVC em Português)

O backend segue o padrão **MVC adaptado para APIs REST em TypeScript**:

- **`rotas/`**: mapeia caminhos HTTP e métodos para os controladores correspondentes, aplicando intermediários específicos por rota.
- **`intermediarios/`**: centraliza interceptação transversal de requisições e respostas (tratamento global de erros, rotas não encontradas, validação com Zod e futuramente autenticação JWT/autorização por papel).
- **`controladores/`**: extrai e valida parâmetros da requisição HTTP, aciona os serviços e formata a resposta HTTP com o código de status adequado.
- **`servicos/`**: concentra a lógica de negócio da aplicação, transações atômicas de banco de dados, integração com gateway e coordenação dos utilitários matemáticos.
- **`modelos/`**: define tipos e interfaces TypeScript alinhados às entidades do domínio e contratos de resposta.
- **`utilitarios/`**: contém funções puras, determinísticas e testáveis (como cálculo de RTP teórico e margem da casa em `calculos.ts`).
- **`configuracoes/`**: valida variáveis de ambiente na inicialização (`ambiente.ts`) e gerencia o ciclo de vida do cliente Prisma (`bancoDados.ts`).

### Segurança de Base (Etapa 1)
- **Helmet**: aplica cabeçalhos HTTP de proteção (`X-Content-Type-Options`, `X-Frame-Options`, etc.).
- **CORS restritivo**: aceita somente origens listadas em `CORS_ORIGINS`.
- **Limite de payload**: `express.json({ limit: '100kb' })` e tratamento explícito de JSON malformado.
- **Validação estrita de ambiente**: inicialização falha rapidamente caso variáveis críticas (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, etc.) estejam ausentes ou inválidas.

---

## 4. Arquitetura de Dados (Prisma v6 + NeonDB PostgreSQL)

O banco PostgreSQL no **NeonDB** utiliza duas URLs configuradas no Prisma v6:
- **`DATABASE_URL`**: string com *connection pooling* (PgBouncer do NeonDB), ideal para o servidor Express em produção no Render.
- **`DIRECT_URL`**: conexão direta sem pooler, necessária para comandos `prisma migrate` e introspecção de schema.

### Entidades Base (Etapa 1)

1. **`usuarios` (`Usuario`)**
   - Armazena conta, credenciais (`senha_hash`), papel (`JOGADOR` / `ADMINISTRADOR`), dados cadastrais para KYC (`cpf`, `data_nascimento`) e identificador no gateway (`asaas_cliente_id`).
   - Separa o saldo financeiro em **`saldo_disponivel`** e **`saldo_bloqueado`** (`Decimal(18, 2)` em BRL), garantindo que valores reservados para saques pendentes não possam ser apostados ou sacados duas vezes.

2. **`lancamentos_ledger` (`LancamentoLedger`)**
   - Registro contábil **imutável** (*append-only*): lançamentos nunca são editados ou excluídos (`onDelete: Restrict`).
   - Cada movimentação registra `tipo` (depósito Pix, bloqueio/conclusão/estorno de saque, aposta debitada, prêmio creditado, estorno de rodada, bônus ou ajuste administrativo), `valor`, `saldo_anterior`, `saldo_posterior`, `referencia_id` e `chave_idempotencia` única.

3. **`configuracoes_matematicas_jogos` (`ConfiguracaoMatematicaJogo`)**
   - Armazena regras matemáticas **versionadas** por tipo de jogo (`tipo_jogo`, `versao` únicos).
   - Registra explicitamente `rtp_teorico_percentual`, `margem_casa_percentual`, limites de aposta em BRL (`aposta_minima`, `aposta_maxima`) e `parametros_json`.
   - Em vez de sobrescrever parâmetros históricos, novas calibrações criam uma nova versão, preservando a auditabilidade de todas as rodadas anteriores.

4. **`solicitacoes_saque` (`SolicitacaoSaque`)**
   - Controla o ciclo completo de **saques manuais via Pix** (`PENDENTE` → `EM_ANALISE` → `PAGO` / `REJEITADO` / `CANCELADO`).
   - Registra `valor`, `tipo_chave_pix`, `chave_pix`, `nome_titular`, `cpf_titular`, o administrador responsável (`avaliado_por_id`), datas de avaliação/pagamento (`avaliado_em`, `pago_em`), `identificador_pix`, `comprovante_url`, `observacao_admin` e `motivo_rejeicao`.

---

## 5. Requisitos Financeiros, Fluxo Asaas e Saques Manuais

O modelo financeiro separa **entrada automatizada (depósitos Pix via Asaas)** e **saída com revisão humana (saques manuais via Pix)**:

1. **Depósitos Pix (Asaas):**
   - Cobranças Pix geradas e confirmadas via **Asaas** com webhooks autenticados pelo cabeçalho `ASAAS_WEBHOOK_TOKEN`.
   - Todo webhook deve validar unicidade por `chave_idempotencia` e confirmar o status da cobrança na API do Asaas antes de creditar `saldo_disponivel` no ledger imutável.
2. **Fluxo Transacional de Saque Manual via Pix:**
   - **Solicitação (Cliente):** o jogador informa o valor e a chave Pix (`CPF`, `CNPJ`, `EMAIL`, `TELEFONE` ou `ALEATORIA`). Em transação ACID com trava de linha, o backend move o `valor` de `saldo_disponivel` para `saldo_bloqueado`, grava o lançamento `SAQUE_BLOQUEIO` no `lancamentos_ledger` e cria a `SolicitacaoSaque` com status `PENDENTE`.
   - **Avaliação e Liquidação (Administrador):** a equipe analisa a solicitação (`EM_ANALISE`), realiza a transferência Pix manualmente e registra a liquidação como `PAGO` (baixando `saldo_bloqueado` + lançamento `SAQUE_CONCLUIDO`, podendo anexar `identificador_pix` e `comprovante_url`).
   - **Rejeição ou Cancelamento:** caso o saque seja recusado (`REJEITADO`) ou cancelado (`CANCELADO`), o backend devolve o valor de `saldo_bloqueado` para `saldo_disponivel`, registra `SAQUE_ESTORNADO` no ledger e armazena `motivo_rejeicao`.
3. **Bloqueio de concorrência (*Race Conditions*):** débitos de apostas e reservas/liquidações de saque devem ocorrer em transação PostgreSQL com trava de linha (`SELECT ... FOR UPDATE`) ou atualização condicional atômica verificando saldo suficiente.
4. **Autorização regulatória, KYC e Termos do Asaas:** no Brasil, operações comerciais de apostas/jogos online com dinheiro real são reguladas pela **Lei nº 14.790/2023 (SPA/MF)** e exigem conformidade com KYC/AML (validação de CPF, maioridade +18 e preferência de saque Pix para mesma titularidade). Além disso, o **Asaas** possui restrições contratuais para o segmento de jogos/apostas — é indispensável validar previamente a liberação comercial junto ao gateway antes de ativar `ASAAS_AMBIENTE=production`.

---

## 6. Frontends e Infraestrutura Planejados

### Aplicações Frontend Separadas
- **`frontend-jogador/` (Vercel — Next.js + TypeScript)**:
  - Interface do usuário final: cadastro/login, carteira BRL (depósitos Pix via Asaas, solicitação de saque informando chave Pix, acompanhamento de status e extrato do ledger), painel explicativo de probabilidades/RTP de cada jogo e telas dos jogos.
- **`frontend-administrador/` (Vercel — Next.js + TypeScript)**:
  - Painel de governança e auditoria: fila de avaliação de saques manuais (aprovação com registro de identificador Pix/comprovante ou rejeição com motivo e estorno automático), acompanhamento de depósitos Asaas, visualização e versionamento matemático dos jogos, auditoria do ledger imutável e métricas financeiras/estatísticas.

### Topologia de Produção Planejada

```text
[ Navegador Jogador ] ──▶ [ Vercel: frontend-jogador ] ────┐
                                                           ├──▶ [ Render: backend (Express MVC) ] ──▶ [ NeonDB (PostgreSQL) ]
[ Navegador Admin   ] ──▶ [ Vercel: frontend-administrador ]┘                │
                                                                             ├──▶ [ Asaas API (Depósitos Pix) ]
                                                                             └──▶ [ ImageKit.io (Mídia / CDN) ]
```

---

## 7. Roadmap de Evolução

1. **Etapa 1 (Atual)**: Estrutura do monorepo, documentação, fundação MVC do backend, Prisma v6 + schema base (incluindo `solicitacoes_saque`), validações, segurança inicial, módulo matemático e testes nativos.
2. **Etapa 2**: Autenticação JWT + carteira BRL com ledger imutável e fluxo de saques manuais + 1º jogo (Roleta Europeia com `node:crypto`).
3. **Etapa 3**: Integração Asaas para depósitos Pix e webhooks autenticados + endpoints administrativos completos (fila de saques, auditoria de ledger e KYC).
4. **Etapa 4**: Inicialização e integração de `frontend-jogador/` e `frontend-administrador/` em Next.js + TypeScript com ativos no ImageKit.io.
