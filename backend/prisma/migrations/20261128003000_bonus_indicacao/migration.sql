-- CreateEnum
CREATE TYPE "gatilhos_bonus_indicacao" AS ENUM ('PRIMEIRO_DEPOSITO', 'CADASTRO');

-- CreateEnum
CREATE TYPE "status_indicacao" AS ENUM ('PENDENTE', 'CREDITADO', 'CANCELADO');

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN "codigo_indicacao" TEXT;
ALTER TABLE "usuarios" ADD COLUMN "indicado_por_id" TEXT;

-- Backfill código único determinístico para usuários já existentes
UPDATE "usuarios"
SET "codigo_indicacao" = UPPER(SUBSTR(MD5("id"::text), 1, 8))
WHERE "codigo_indicacao" IS NULL;

ALTER TABLE "usuarios" ALTER COLUMN "codigo_indicacao" SET NOT NULL;

-- CreateTable
CREATE TABLE "configuracoes_indicacao" (
    "id" TEXT NOT NULL DEFAULT 'padrao',
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "valor_bonus_indicador" DECIMAL(18,2) NOT NULL DEFAULT 10.00,
    "valor_bonus_indicado" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "deposito_minimo" DECIMAL(18,2) NOT NULL DEFAULT 20.00,
    "gatilho" "gatilhos_bonus_indicacao" NOT NULL DEFAULT 'PRIMEIRO_DEPOSITO',
    "atualizado_por_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracoes_indicacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "indicacoes" (
    "id" TEXT NOT NULL,
    "indicador_id" TEXT NOT NULL,
    "indicado_id" TEXT NOT NULL,
    "codigo_utilizado" TEXT NOT NULL,
    "status" "status_indicacao" NOT NULL DEFAULT 'PENDENTE',
    "gatilho_aplicado" "gatilhos_bonus_indicacao",
    "valor_bonus_indicador" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "valor_bonus_indicado" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "deposito_qualificador_id" TEXT,
    "creditado_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "indicacoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_codigo_indicacao_key" ON "usuarios"("codigo_indicacao");

-- CreateIndex
CREATE INDEX "usuarios_indicado_por_id_idx" ON "usuarios"("indicado_por_id");

-- CreateIndex
CREATE UNIQUE INDEX "indicacoes_indicado_id_key" ON "indicacoes"("indicado_id");

-- CreateIndex
CREATE INDEX "indicacoes_indicador_id_criado_em_idx" ON "indicacoes"("indicador_id", "criado_em");

-- CreateIndex
CREATE INDEX "indicacoes_status_criado_em_idx" ON "indicacoes"("status", "criado_em");

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_indicado_por_id_fkey" FOREIGN KEY ("indicado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "configuracoes_indicacao" ADD CONSTRAINT "configuracoes_indicacao_atualizado_por_id_fkey" FOREIGN KEY ("atualizado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "indicacoes" ADD CONSTRAINT "indicacoes_indicador_id_fkey" FOREIGN KEY ("indicador_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "indicacoes" ADD CONSTRAINT "indicacoes_indicado_id_fkey" FOREIGN KEY ("indicado_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed configuração padrão do bônus por indicação
INSERT INTO "configuracoes_indicacao" (
    "id",
    "ativa",
    "valor_bonus_indicador",
    "valor_bonus_indicado",
    "deposito_minimo",
    "gatilho",
    "criado_em",
    "atualizado_em"
) VALUES (
    'padrao',
    true,
    10.00,
    0.00,
    20.00,
    'PRIMEIRO_DEPOSITO',
    NOW(),
    NOW()
) ON CONFLICT ("id") DO NOTHING;
