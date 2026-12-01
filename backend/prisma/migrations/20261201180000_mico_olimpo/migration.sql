-- CreateEnum
CREATE TYPE "status_bonus_mico_olimpo" AS ENUM ('ATIVO', 'CONCLUIDO');

-- AlterEnum
ALTER TYPE "tipos_jogo" ADD VALUE IF NOT EXISTS 'MICO_OLIMPO';

-- CreateTable
CREATE TABLE "sessoes_bonus_mico_olimpo" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "status" "status_bonus_mico_olimpo" NOT NULL DEFAULT 'ATIVO',
    "valor_aposta_base" DECIMAL(18,2) NOT NULL,
    "rodadas_totais" INTEGER NOT NULL,
    "rodadas_restantes" INTEGER NOT NULL,
    "rodadas_executadas" INTEGER NOT NULL DEFAULT 0,
    "multiplicador_acumulado" INTEGER NOT NULL DEFAULT 0,
    "ganho_total_acumulado" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "rtp_teorico_percentual" DECIMAL(7,4) NOT NULL,
    "margem_casa_percentual" DECIMAL(7,4) NOT NULL,
    "rodada_origem_id" TEXT NOT NULL,
    "giros_bonus_json" JSONB NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerrada_em" TIMESTAMP(3),

    CONSTRAINT "sessoes_bonus_mico_olimpo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sessoes_bonus_mico_olimpo_rodada_origem_id_key" ON "sessoes_bonus_mico_olimpo"("rodada_origem_id");

-- CreateIndex
CREATE INDEX "sessoes_bonus_mico_olimpo_usuario_id_status_idx" ON "sessoes_bonus_mico_olimpo"("usuario_id", "status");

-- CreateIndex
CREATE INDEX "sessoes_bonus_mico_olimpo_usuario_id_criado_em_idx" ON "sessoes_bonus_mico_olimpo"("usuario_id", "criado_em");

-- AddForeignKey
ALTER TABLE "sessoes_bonus_mico_olimpo" ADD CONSTRAINT "sessoes_bonus_mico_olimpo_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
