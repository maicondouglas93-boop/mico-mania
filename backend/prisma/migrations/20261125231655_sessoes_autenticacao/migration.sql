-- CreateTable
CREATE TABLE "sessoes_autenticacao" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "revogada_em" TIMESTAMP(3),
    "substituida_por_id" TEXT,
    "ip" VARCHAR(64),
    "agente_usuario" VARCHAR(255),

    CONSTRAINT "sessoes_autenticacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sessoes_autenticacao_token_hash_key" ON "sessoes_autenticacao"("token_hash");

-- CreateIndex
CREATE INDEX "sessoes_autenticacao_usuario_id_revogada_em_idx" ON "sessoes_autenticacao"("usuario_id", "revogada_em");

-- AddForeignKey
ALTER TABLE "sessoes_autenticacao" ADD CONSTRAINT "sessoes_autenticacao_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
