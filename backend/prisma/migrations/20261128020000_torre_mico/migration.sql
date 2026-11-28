-- CreateEnum
CREATE TYPE "status_partida_torre" AS ENUM ('EM_ANDAMENTO', 'CASHOUT', 'VITORIA_COMPLETA', 'DERROTA_ARMADILHA');

-- CreateEnum
CREATE TYPE "dificuldade_torre" AS ENUM ('FACIL', 'MEDIO', 'DIFICIL', 'EXTREMO');

-- AlterEnum
ALTER TYPE "tipos_jogo" ADD VALUE IF NOT EXISTS 'TORRE_MICO';

-- CreateTable
CREATE TABLE "partidas_torre" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "status" "status_partida_torre" NOT NULL DEFAULT 'EM_ANDAMENTO',
    "dificuldade" "dificuldade_torre" NOT NULL,
    "valor_apostado" DECIMAL(18,2) NOT NULL,
    "armadilhas_json" JSONB NOT NULL,
    "escolhas_json" JSONB NOT NULL,
    "porta_armadilha_atingida" INTEGER,
    "semente_verificacao" TEXT NOT NULL,
    "hash_torre" TEXT NOT NULL,
    "rtp_teorico_percentual" DECIMAL(7,4) NOT NULL,
    "margem_casa_percentual" DECIMAL(7,4) NOT NULL,
    "multiplicador_atual" DECIMAL(10,4) NOT NULL DEFAULT 1.0000,
    "valor_premio" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "chave_idempotencia" TEXT NOT NULL,
    "rodada_jogo_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerrada_em" TIMESTAMP(3),

    CONSTRAINT "partidas_torre_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partidas_torre_chave_idempotencia_key" ON "partidas_torre"("chave_idempotencia");

-- CreateIndex
CREATE UNIQUE INDEX "partidas_torre_rodada_jogo_id_key" ON "partidas_torre"("rodada_jogo_id");

-- CreateIndex
CREATE INDEX "partidas_torre_usuario_id_status_idx" ON "partidas_torre"("usuario_id", "status");

-- CreateIndex
CREATE INDEX "partidas_torre_usuario_id_criado_em_idx" ON "partidas_torre"("usuario_id", "criado_em");

-- AddForeignKey
ALTER TABLE "partidas_torre" ADD CONSTRAINT "partidas_torre_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

