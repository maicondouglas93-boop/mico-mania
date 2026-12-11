ALTER TYPE "tipos_jogo" ADD VALUE IF NOT EXISTS 'COFRE_MICO';

CREATE TABLE "partidas_cofre" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "configuracao_matematica_id" TEXT,
    "chave_idempotencia" TEXT NOT NULL,
    "valor_apostado" DECIMAL(18,2) NOT NULL,
    "simbolos_iniciais" TEXT[] NOT NULL,
    "rtp_teorico_percentual" DECIMAL(7,4) NOT NULL,
    "multiplicadores" JSONB NOT NULL,
    "rodada_jogo_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "partidas_cofre_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "partidas_cofre_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "partidas_cofre_configuracao_matematica_id_fkey" FOREIGN KEY ("configuracao_matematica_id") REFERENCES "configuracoes_matematicas_jogos"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "partidas_cofre_rodada_jogo_id_fkey" FOREIGN KEY ("rodada_jogo_id") REFERENCES "rodadas_jogos"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "partidas_cofre_usuario_id_chave_idempotencia_key" ON "partidas_cofre"("usuario_id", "chave_idempotencia");
CREATE UNIQUE INDEX "partidas_cofre_rodada_jogo_id_key" ON "partidas_cofre"("rodada_jogo_id");
CREATE INDEX "partidas_cofre_usuario_id_rodada_jogo_id_idx" ON "partidas_cofre"("usuario_id", "rodada_jogo_id");
CREATE UNIQUE INDEX "partidas_cofre_ativa_por_usuario" ON "partidas_cofre"("usuario_id") WHERE "rodada_jogo_id" IS NULL;
