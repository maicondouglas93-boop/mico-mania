-- CreateEnum
CREATE TYPE "status_partida_hilo" AS ENUM ('EM_ANDAMENTO', 'CASHOUT', 'VITORIA_COMPLETA', 'DERROTA_PALPITE');

-- AlterEnum
ALTER TYPE "tipos_jogo" ADD VALUE IF NOT EXISTS 'HILO_MICO';

-- CreateTable
CREATE TABLE "partidas_hilo" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "status" "status_partida_hilo" NOT NULL DEFAULT 'EM_ANDAMENTO',
    "valor_apostado" DECIMAL(18,2) NOT NULL,
    "cartas_json" JSONB NOT NULL,
    "jogadas_json" JSONB NOT NULL,
    "indice_carta_atual" INTEGER NOT NULL DEFAULT 0,
    "acertos" INTEGER NOT NULL DEFAULT 0,
    "pulos_usados" INTEGER NOT NULL DEFAULT 0,
    "probabilidade_acumulada" DECIMAL(14,10) NOT NULL DEFAULT 1.0000000000,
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

    CONSTRAINT "partidas_hilo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partidas_hilo_chave_idempotencia_key" ON "partidas_hilo"("chave_idempotencia");

-- CreateIndex
CREATE UNIQUE INDEX "partidas_hilo_rodada_jogo_id_key" ON "partidas_hilo"("rodada_jogo_id");

-- CreateIndex
CREATE INDEX "partidas_hilo_usuario_id_status_idx" ON "partidas_hilo"("usuario_id", "status");

-- CreateIndex
CREATE INDEX "partidas_hilo_usuario_id_criado_em_idx" ON "partidas_hilo"("usuario_id", "criado_em");

-- AddForeignKey
ALTER TABLE "partidas_hilo" ADD CONSTRAINT "partidas_hilo_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
