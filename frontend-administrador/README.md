# Frontend do Administrador — Mico Mania Admin (`frontend-administrador`)

Painel administrativo e de auditoria da plataforma **Mico Mania** (`cassino-platform`), construído em **Next.js 16 + React 19 + TypeScript + Tailwind CSS v4**.

## Rotas Implementadas
- `/entrar` — Autenticação restrita a usuários com papel `ADMINISTRADOR`
- `/` — Visão geral financeira, saques por status e comparativo RTP observado vs. teórico
- `/saques` — Fila de saques manuais via Pix (`PENDENTE`, `EM_ANALISE`, aprovação manual com ID/comprovante e rejeição com estorno automático)
- `/usuarios` — Consulta de contas e crédito manual auditado no ledger
- `/ledger` — Auditoria global do ledger contábil imutável com filtros
- `/configuracoes` — Versionamento matemático transparente dos jogos

## Como Executar Localmente
```bash
cp .env.example .env.local
npm install
npm run dev
```
Acesse `http://localhost:3001` (com o `backend/` ativo na porta `3333`).
