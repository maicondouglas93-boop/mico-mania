# Frontend do Jogador — Mico Mania (`frontend-jogador`)

Aplicação web voltada ao jogador da plataforma **Mico Mania** (`cassino-platform`), construída em **Next.js 16 + React 19 + TypeScript + Tailwind CSS v4**.

## Rotas Implementadas
- `/` — Lobby principal com mascote Mico Mania e cards de jogos com RTP transparente
- `/entrar` — Autenticação JWT
- `/cadastro` — Cadastro com validação de CPF e maioridade (+18)
- `/carteira` — Saldo disponível/bloqueado em BRL, depósito via Pix (Asaas), solicitação/cancelamento de saques manuais via Pix e extrato do ledger imutável
- `/jogos/tigre-da-sorte` — Tigre da Sorte 3×3 (5 linhas, coringa WILD, Bônus Tela Cheia 10× até 2.500× e RTP 96,8609%)
- `/jogos/caca-niquel` — Caça-Níquel Mico Mania 777 (3 rolos, jackpot 500x e RTP exato de 97,05%)
- `/jogos/roleta` — Roleta Europeia (9 modalidades de aposta e tabela matemática)
- `/jogos/dado-justo` — Dado Justo (0.00 a 99.99, alvo e multiplicador dinâmicos)

## Como Executar Localmente
```bash
cp .env.example .env.local
npm install
npm run dev
```
Acesse `http://localhost:3000` (com o `backend/` ativo na porta `3333`).
