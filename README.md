# Mico Mania — Plataforma de Cassino Online (`cassino-platform`)

> **Diretrizes Arquiteturais e Conformidade:**  
> Plataforma estruturada para operação real em moeda **BRL** (com suporte a ambiente `sandbox` e `producao`), **depósitos Pix via Asaas** e **saques manuais via Pix** (solicitados pelo jogador e avaliados/pagos manualmente pela equipe administrativa).  
> Toda validação de apostas, controle de saldo/ledger imutável, webhooks de pagamento e sorteios criptográficos (`node:crypto`) permanece **exclusivamente no servidor**, com regras matemáticas transparentes e auditáveis (RTP teórico e margem da casa), **sem qualquer manipulação oculta por jogador**.

## Visão Geral do Monorepo

```text
cassino-platform/
├── backend/                   # API REST em Node.js + Express + TypeScript (arquitetura MVC)
├── frontend-jogador/          # Aplicação web do jogador (planejada em Next.js + TypeScript)
├── frontend-administrador/    # Painel administrativo/auditoria (planejado em Next.js + TypeScript)
└── docs/                      # Documentação técnica, financeira e arquitetural
    └── arquitetura.md
```

## Stack Tecnológica e Infraestrutura Planejada

| Camada | Tecnologia | Hospedagem / Serviço Planejado |
| --- | --- | --- |
| **Backend (API, Ledger & Jogos)** | Node.js, Express, TypeScript (MVC), Prisma v6, Zod, JWT, Helmet, CORS | Render |
| **Banco de Dados** | PostgreSQL com suporte a pooler e conexão direta | NeonDB (`DATABASE_URL` e `DIRECT_URL`) |
| **Depósitos (Pix)** | API Asaas + Webhooks autenticados e idempotentes (planejado) | Asaas (`sandbox` / `production`) |
| **Saques (Pix Manual)** | Solicitação do cliente + avaliação/pagamento manual pelo painel admin | Operação interna / Ledger imutável |
| **Frontend do Jogador** | Next.js + TypeScript (planejado) | Vercel |
| **Frontend do Administrador** | Next.js + TypeScript (planejado) | Vercel |
| **Mídia e Imagens** | CDN e otimização de ativos visuais (planejado) | ImageKit.io |
| **Testes do Backend** | Runner nativo `node:test` + `node:assert/strict` via `tsx` | Execução local / CI |

Consulte os detalhes arquiteturais e requisitos regulatórios/financeiros em [`docs/arquitetura.md`](./docs/arquitetura.md).

## Etapa 1 (Fundação Concluída)

Nesta primeira etapa foram estruturados:
- O monorepo e a documentação inicial (`README.md` e `docs/arquitetura.md`).
- A base MVC do `backend/` inteiramente em português (`configuracoes/`, `modelos/`, `controladores/`, `servicos/`, `rotas/`, `intermediarios/`, `utilitarios/`, `aplicativo.ts`, `servidor.ts`).
- O schema inicial do Prisma v6 preparado para NeonDB com `Usuario` (`usuarios`, com saldo disponível/bloqueado e base para KYC/Asaas), ledger contábil imutável (`lancamentos_ledger`), solicitações de saque manual via Pix (`solicitacoes_saque`) e configurações matemáticas versionadas (`configuracoes_matematicas_jogos`).
- Validação de variáveis de ambiente com Zod, middlewares de segurança (`helmet`, `cors`, `express.json`), rota `GET /api/saude` e utilitários auditáveis de cálculo de RTP e margem teórica da casa.
- Suíte inicial de testes nativos em `backend/testes/`.

## Como Executar o Backend Localmente

1. Acesse a pasta do backend e instale as dependências:
   ```bash
   cd backend
   npm install
   ```
2. Copie o arquivo de exemplo de variáveis de ambiente e configure seus valores locais (ou de um banco NeonDB):
   ```bash
   cp .env.example .env
   ```
   *(No Windows PowerShell: `Copy-Item .env.example .env`)*
3. Gere o cliente do Prisma:
   ```bash
   npm run prisma:gerar
   ```
4. *(Opcional com banco configurado)* Execute as migrations iniciais:
   ```bash
   npm run prisma:migrar
   ```
5. Inicie o servidor em modo de desenvolvimento:
   ```bash
   npm run dev
   ```
6. Verifique o endpoint de saúde:
   - `GET http://localhost:3333/api/saude`
   - `GET http://localhost:3333/api/saude?verificarBanco=true` (testa conectividade real com o PostgreSQL)

## Scripts Disponíveis (`backend/`)

- `npm run dev` — inicia o servidor com recarregamento automático via `tsx watch`
- `npm run build` — compila o código TypeScript para `backend/dist`
- `npm start` — inicia a versão compilada (`node dist/servidor.js`)
- `npm run prisma:gerar` — gera o Prisma Client a partir de `prisma/schema.prisma`
- `npm run prisma:migrar` — executa `prisma migrate dev`
- `npm run prisma:semear` — cria o administrador inicial e as configurações matemáticas v1 (`prisma/semente.ts`)
- `npm run verificar-tipos` — valida a tipagem estrita TypeScript (`tsc --noEmit`)
- `npm test` — executa os testes automatizados com `node --import tsx --test`

## Etapa 2 (Concluída no `backend/`)

Foram implementados e validados com testes automatizados:
- **Autenticação JWT + KYC base** (`/api/autenticacao`): `POST /cadastro` (validação de CPF e maioridade +18, hash `scrypt`), `POST /entrar` e `GET /perfil`, com controle de acesso por papel (`JOGADOR` / `ADMINISTRADOR`).
- **Carteira BRL, Ledger Imutável e Saques Manuais via Pix** (`/api/carteira` e `/api/administracao`):
  - Jogador: `GET /api/carteira/saldo`, `GET /api/carteira/extrato`, `POST /api/carteira/saques` (bloqueia saldo em `saldo_bloqueado`), `GET /api/carteira/saques`, `POST /api/carteira/saques/:id/cancelar` (estorna se `PENDENTE`).
  - Administrador: `GET /api/administracao/saques`, `PATCH /api/administracao/saques/:id/em-analise`, `POST /api/administracao/saques/:id/aprovar`, `POST /api/administracao/saques/:id/rejeitar` (estorno automático ao saldo disponível) e `POST /api/administracao/creditos-manuais` (idempotente).
- **1º Jogo no Servidor — Roleta Europeia** (`/api/jogos/roleta-europeia`): `GET /regras` (RTP teórico de `97,2973%` e margem de `2,7027%`), `POST /apostar` (RNG `node:crypto.randomInt(0, 37)`, execução transacional idempotente) e `GET /historico`.

## Etapa 3 Pré-Asaas (Concluída no `backend/`)

Foram adicionados e validados com testes automatizados:
- **2º Jogo no Servidor — Dado Justo** (`/api/jogos/dado-justo`): `GET /regras`, `POST /apostar` (sorteio de `0.00` a `99.99` via `node:crypto.randomInt(0, 10000) / 100`, alvo `2..98`, direção `ABAIXO`/`ACIMA`, RTP alvo de `98%` e margem de `2%`) e `GET /historico`.
- **Auditoria Administrativa e Versionamento Matemático** (`/api/administracao`, restrito a `ADMINISTRADOR`):
  - `GET /api/administracao/auditoria/resumo` (totais de usuários/saldos, saques agrupados por status e RTP observado x teórico por jogo).
  - `GET /api/administracao/ledger` e `GET /api/administracao/usuarios`.
  - `GET /api/administracao/configuracoes-jogos` e `POST /api/administracao/configuracoes-jogos` (versionamento incremental validando `RTP + margem = 100%`).
- **Seed inicial**: `npm run prisma:semear` (`backend/prisma/semente.ts`) para criar o primeiro administrador e as versões v1 dos jogos.

## Etapa 4 (Concluída nos Frontends — Identidade **Mico Mania**)

Foram implementadas as duas aplicações Next.js + TypeScript + Tailwind CSS v4 com a identidade visual e o mascote oficial em `public/imagens/mico-mania.jpg`:
- **`frontend-jogador/`** (porta `3000`): Lobby (`/`), Login (`/entrar`), Cadastro +18/CPF (`/cadastro`), Carteira BRL & Pix (`/carteira`), Tigre da Sorte 3×3 (`/jogos/tigre-da-sorte`), Caça-Níquel Mico Mania 777 (`/jogos/caca-niquel`), Roleta Europeia (`/jogos/roleta`) e Dado Justo (`/jogos/dado-justo`).
- **`frontend-administrador/`** (porta `3001`): Login Admin (`/entrar`), Visão Geral & RTP Observado x Teórico (`/`), Fila de Saques Manuais (`/saques`), Usuários & Créditos Manuais (`/usuarios`), Ledger Imutável (`/ledger`) e Versionamento Matemático (`/configuracoes`).

### Como Rodar as 3 Aplicações Localmente
1. **Backend (`backend/`)**: `npm run dev` (porta `3333`)
2. **Frontend Jogador (`frontend-jogador/`)**: copie `.env.example` para `.env.local` e rode `npm run dev` (porta `3000`)
3. **Frontend Administrador (`frontend-administrador/`)**: copie `.env.example` para `.env.local` e rode `npm run dev` (porta `3001`)

## Etapa Final — Integração Asaas (Concluída)

- **Backend (`backend/`)**:
  - Modelo `DepositoPix` (`depositos_pix`) com `asaasCobrancaId`, `pixCopiaECola`, `qrCodeBase64` e `chaveIdempotencia`.
  - `POST /api/carteira/depositos/pix` e `GET /api/carteira/depositos` (geração idempotente de cobrança Pix e QR Code).
  - `POST /api/webhooks/asaas` (autenticação por token `asaas-access-token` com `timingSafeEqual`, confirmação direta do status na API do Asaas e crédito atômico no ledger).
  - `GET /api/administracao/depositos` (monitoramento administrativo de cobranças Pix).
- **Frontends (`Mico Mania`)**: seção **Depositar via Pix (Asaas)** com QR Code e Pix Copia e Cola na carteira do jogador (`frontend-jogador/src/app/carteira/page.tsx`) e tela `/depositos` no painel administrativo (`frontend-administrador/src/app/depositos/page.tsx`).
