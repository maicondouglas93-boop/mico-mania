-- CreateEnum
CREATE TYPE "tipos_lancamento_caixa_empresa" AS ENUM ('ENTRADA', 'SAIDA', 'RETIRADA_LUCRO');

-- CreateEnum
CREATE TYPE "categorias_lancamento_caixa_empresa" AS ENUM ('APORTE_CAIXA', 'RECEITA_EXTRA', 'MARKETING', 'INFRAESTRUTURA', 'TAXAS_GATEWAY', 'EQUIPE', 'IMPOSTOS', 'RETIRADA_SOCIO', 'OUTROS');

-- CreateTable
CREATE TABLE "lancamentos_caixa_empresa" (
    "id" TEXT NOT NULL,
    "tipo" "tipos_lancamento_caixa_empresa" NOT NULL,
    "categoria" "categorias_lancamento_caixa_empresa" NOT NULL,
    "valor" DECIMAL(18,2) NOT NULL,
    "descricao" TEXT NOT NULL,
    "data_referencia" TIMESTAMP(3) NOT NULL,
    "observacao" TEXT,
    "criado_por_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lancamentos_caixa_empresa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lancamentos_caixa_empresa_data_referencia_idx" ON "lancamentos_caixa_empresa"("data_referencia");

-- CreateIndex
CREATE INDEX "lancamentos_caixa_empresa_tipo_data_referencia_idx" ON "lancamentos_caixa_empresa"("tipo", "data_referencia");

-- AddForeignKey
ALTER TABLE "lancamentos_caixa_empresa" ADD CONSTRAINT "lancamentos_caixa_empresa_criado_por_id_fkey" FOREIGN KEY ("criado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
