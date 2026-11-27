# syntax=docker/dockerfile:1
# Imagem de produção do backend (Express + Prisma) — multi-stage, usuário sem privilégios.

FROM node:22-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false

# ---------- Dependências completas (para compilar) ----------
FROM base AS dependencias
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# ---------- Compilação TypeScript ----------
FROM dependencias AS construcao
COPY tsconfig.json tsconfig.semente.json ./
COPY src ./src
RUN npx prisma generate \
  && npm run build \
  && npx tsc -p tsconfig.semente.json

# ---------- Imagem final enxuta ----------
FROM base AS producao
ENV NODE_ENV=production \
    PORT=3333
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev \
  && npx prisma generate \
  && npm cache clean --force
COPY --from=construcao /app/dist ./dist
COPY --from=construcao /app/dist-semente ./dist-semente
RUN chown -R node:node /app
USER node
EXPOSE 3333

# 1) aplica migrations pendentes  2) semeia admin/configurações (idempotente, opcional)  3) inicia a API
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$EXECUTAR_SEMENTE\" = \"true\" ]; then node dist-semente/prisma/semente.js; fi && exec node dist/servidor.js"]
