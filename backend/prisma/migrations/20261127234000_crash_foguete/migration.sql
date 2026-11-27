-- AlterEnum
ALTER TYPE "tipos_jogo" ADD VALUE 'CRASH_FOGUETE';

-- CreateEnum
CREATE TYPE "status_partida_crash" AS ENUM ('EM_VOO', 'CASHOUT', 'CRASH');

-- CreateTable
CREATE TABLE "partidas_crash" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "status" "status_partida_crash" NOT NULL DEFAULT 'EM_VOO',
    "valor_apostado" DECIMAL(18,2) NOT NULL,
    "auto_cashout" DECIMAL(10,4),
    "ponto_crash" DECIMAL(10,4) NOT NULL,
    "multiplicador_saque" DECIMAL(10,4),
    "valor_premio" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "semente_verificacao" TEXT NOT NULL,
    "hash_rodada" TEXT NOT NULL,
    "rtp_teorico_percentual" DECIMAL(7,4) NOT NULL,
    "margem_casa_percentual" DECIMAL(7,4) NOT NULL,
    "chave_idempotencia" TEXT NOT NULL,
    "rodada_jogo_id" TEXT,
    "iniciado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerrada_em" TIMESTAMP(3),

    CONSTRAINT "partidas_crash_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partidas_crash_chave_idempotencia_key" ON "partidas_crash"("chave_idempotencia");

-- CreateIndex
CREATE UNIQUE INDEX "partidas_crash_rodada_jogo_id_key" ON "partidas_crash"("rodada_jogo_id");

-- CreateIndex
CREATE INDEX "partidas_crash_usuario_id_status_idx" ON "partidas_crash"("usuario_id", "status");

-- CreateIndex
CREATE INDEX "partidas_crash_usuario_id_iniciado_em_idx" ON "partidas_crash"("usuario_id", "iniciado_em");

-- AddForeignKey
ALTER TABLE "partidas_crash" ADD CONSTRAINT "partidas_crash_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
