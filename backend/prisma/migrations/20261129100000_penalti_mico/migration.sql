-- CreateEnum
CREATE TYPE "status_partida_penalti" AS ENUM ('EM_ANDAMENTO', 'CASHOUT', 'VITORIA_COMPLETA', 'DERROTA_DEFESA');

-- CreateEnum
CREATE TYPE "dificuldade_penalti" AS ENUM ('FACIL', 'MEDIO', 'DIFICIL');

-- AlterEnum
ALTER TYPE "tipos_jogo" ADD VALUE IF NOT EXISTS 'PENALTI_MICO';

-- CreateTable
CREATE TABLE "partidas_penalti" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "status" "status_partida_penalti" NOT NULL DEFAULT 'EM_ANDAMENTO',
    "dificuldade" "dificuldade_penalti" NOT NULL,
    "valor_apostado" DECIMAL(18,2) NOT NULL,
    "defesas_json" JSONB NOT NULL,
    "chutes_json" JSONB NOT NULL,
    "alvo_defendido" INTEGER,
    "semente_verificacao" TEXT NOT NULL,
    "hash_partida" TEXT NOT NULL,
    "rtp_teorico_percentual" DECIMAL(7,4) NOT NULL,
    "margem_casa_percentual" DECIMAL(7,4) NOT NULL,
    "multiplicador_atual" DECIMAL(10,4) NOT NULL DEFAULT 1.0000,
    "valor_premio" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "chave_idempotencia" TEXT NOT NULL,
    "rodada_jogo_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerrada_em" TIMESTAMP(3),

    CONSTRAINT "partidas_penalti_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partidas_penalti_chave_idempotencia_key" ON "partidas_penalti"("chave_idempotencia");

-- CreateIndex
CREATE UNIQUE INDEX "partidas_penalti_rodada_jogo_id_key" ON "partidas_penalti"("rodada_jogo_id");

-- CreateIndex
CREATE INDEX "partidas_penalti_usuario_id_status_idx" ON "partidas_penalti"("usuario_id", "status");

-- CreateIndex
CREATE INDEX "partidas_penalti_usuario_id_criado_em_idx" ON "partidas_penalti"("usuario_id", "criado_em");

-- AddForeignKey
ALTER TABLE "partidas_penalti" ADD CONSTRAINT "partidas_penalti_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
