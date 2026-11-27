-- AlterEnum
ALTER TYPE "tipos_jogo" ADD VALUE 'CAMPO_MINADO';

-- CreateEnum
CREATE TYPE "status_partida_campo_minado" AS ENUM ('EM_ANDAMENTO', 'CASHOUT', 'VITORIA_COMPLETA', 'DERROTA_MINA');

-- CreateTable
CREATE TABLE "partidas_campo_minado" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "status" "status_partida_campo_minado" NOT NULL DEFAULT 'EM_ANDAMENTO',
    "valor_apostado" DECIMAL(18,2) NOT NULL,
    "quantidade_minas" INTEGER NOT NULL,
    "posicoes_minas_json" JSONB NOT NULL,
    "celulas_reveladas_json" JSONB NOT NULL,
    "celula_mina_atingida" INTEGER,
    "semente_verificacao" TEXT NOT NULL,
    "hash_tabuleiro" TEXT NOT NULL,
    "rtp_teorico_percentual" DECIMAL(7,4) NOT NULL,
    "margem_casa_percentual" DECIMAL(7,4) NOT NULL,
    "multiplicador_atual" DECIMAL(10,4) NOT NULL DEFAULT 1.0000,
    "valor_premio" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "chave_idempotencia" TEXT NOT NULL,
    "rodada_jogo_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerrada_em" TIMESTAMP(3),

    CONSTRAINT "partidas_campo_minado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partidas_campo_minado_chave_idempotencia_key" ON "partidas_campo_minado"("chave_idempotencia");

-- CreateIndex
CREATE UNIQUE INDEX "partidas_campo_minado_rodada_jogo_id_key" ON "partidas_campo_minado"("rodada_jogo_id");

-- CreateIndex
CREATE INDEX "partidas_campo_minado_usuario_id_status_idx" ON "partidas_campo_minado"("usuario_id", "status");

-- CreateIndex
CREATE INDEX "partidas_campo_minado_usuario_id_criado_em_idx" ON "partidas_campo_minado"("usuario_id", "criado_em");

-- AddForeignKey
ALTER TABLE "partidas_campo_minado" ADD CONSTRAINT "partidas_campo_minado_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
