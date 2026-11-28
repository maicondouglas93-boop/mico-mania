-- Chave pessoal de recuperação (armazenada apenas como hash scrypt) no usuário
ALTER TABLE "usuarios"
ADD COLUMN "chave_recuperacao_hash" TEXT,
ADD COLUMN "chave_recuperacao_gerada_em" TIMESTAMP(3);

-- Códigos temporários de contingência gerados pela administração (uso único + expiração)
CREATE TABLE "codigos_recuperacao_senha" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "gerado_por_admin_id" TEXT,
    "codigo_hash" TEXT NOT NULL,
    "tentativas_falhas" INTEGER NOT NULL DEFAULT 0,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "usado_em" TIMESTAMP(3),
    "revogado_em" TIMESTAMP(3),
    "ip_uso" VARCHAR(64),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "codigos_recuperacao_senha_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "codigos_recuperacao_senha_usuario_id_usado_em_revogado_em_idx"
ON "codigos_recuperacao_senha"("usuario_id", "usado_em", "revogado_em");

ALTER TABLE "codigos_recuperacao_senha"
ADD CONSTRAINT "codigos_recuperacao_senha_usuario_id_fkey"
FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "codigos_recuperacao_senha"
ADD CONSTRAINT "codigos_recuperacao_senha_gerado_por_admin_id_fkey"
FOREIGN KEY ("gerado_por_admin_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
