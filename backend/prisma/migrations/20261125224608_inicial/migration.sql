-- CreateEnum
CREATE TYPE "papeis_usuario" AS ENUM ('JOGADOR', 'ADMINISTRADOR');

-- CreateEnum
CREATE TYPE "tipos_lancamento_ledger" AS ENUM ('DEPOSITO_PIX', 'SAQUE_BLOQUEIO', 'SAQUE_CONCLUIDO', 'SAQUE_ESTORNADO', 'APOSTA_DEBITADA', 'PREMIO_CREDITADO', 'ESTORNO_RODADA', 'BONUS_CREDITO', 'AJUSTE_ADMINISTRATIVO');

-- CreateEnum
CREATE TYPE "tipos_jogo" AS ENUM ('ROLETA_EUROPEIA', 'DADO_JUSTO', 'CACA_NIQUEL', 'TIGRE_DA_SORTE');

-- CreateEnum
CREATE TYPE "tipos_chave_pix" AS ENUM ('CPF', 'CNPJ', 'EMAIL', 'TELEFONE', 'ALEATORIA');

-- CreateEnum
CREATE TYPE "status_solicitacao_saque" AS ENUM ('PENDENTE', 'EM_ANALISE', 'PAGO', 'REJEITADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "status_deposito_pix" AS ENUM ('PENDENTE', 'CONFIRMADO', 'VENCIDO', 'CANCELADO', 'ESTORNADO');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "nome_completo" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "cpf" TEXT,
    "data_nascimento" TIMESTAMP(3),
    "senha_hash" TEXT NOT NULL,
    "papel" "papeis_usuario" NOT NULL DEFAULT 'JOGADOR',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "asaas_cliente_id" TEXT,
    "saldo_disponivel" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "saldo_bloqueado" DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lancamentos_ledger" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "tipo" "tipos_lancamento_ledger" NOT NULL,
    "valor" DECIMAL(18,2) NOT NULL,
    "saldo_anterior" DECIMAL(18,2) NOT NULL,
    "saldo_posterior" DECIMAL(18,2) NOT NULL,
    "referencia_id" TEXT,
    "chave_idempotencia" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "metadados" JSONB,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lancamentos_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracoes_matematicas_jogos" (
    "id" TEXT NOT NULL,
    "tipo_jogo" "tipos_jogo" NOT NULL,
    "versao" INTEGER NOT NULL,
    "nome_exibicao" TEXT NOT NULL,
    "descricao_regras" TEXT NOT NULL,
    "rtp_teorico_percentual" DECIMAL(7,4) NOT NULL,
    "margem_casa_percentual" DECIMAL(7,4) NOT NULL,
    "aposta_minima" DECIMAL(18,2) NOT NULL,
    "aposta_maxima" DECIMAL(18,2) NOT NULL,
    "parametros_json" JSONB NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criado_por_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "configuracoes_matematicas_jogos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "solicitacoes_saque" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "valor" DECIMAL(18,2) NOT NULL,
    "tipo_chave_pix" "tipos_chave_pix" NOT NULL,
    "chave_pix" TEXT NOT NULL,
    "nome_titular" TEXT NOT NULL,
    "cpf_titular" TEXT,
    "status" "status_solicitacao_saque" NOT NULL DEFAULT 'PENDENTE',
    "avaliado_por_id" TEXT,
    "avaliado_em" TIMESTAMP(3),
    "pago_em" TIMESTAMP(3),
    "identificador_pix" TEXT,
    "comprovante_url" TEXT,
    "observacao_admin" TEXT,
    "motivo_rejeicao" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "solicitacoes_saque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rodadas_jogos" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "tipo_jogo" "tipos_jogo" NOT NULL,
    "configuracao_matematica_id" TEXT,
    "valor_apostado" DECIMAL(18,2) NOT NULL,
    "multiplicador_aplicado" DECIMAL(10,4) NOT NULL,
    "valor_premio" DECIMAL(18,2) NOT NULL,
    "lucro_liquido" DECIMAL(18,2) NOT NULL,
    "rtp_teorico_percentual" DECIMAL(7,4) NOT NULL,
    "margem_casa_percentual" DECIMAL(7,4) NOT NULL,
    "entrada_aposta_json" JSONB NOT NULL,
    "resultado_sorteio_json" JSONB NOT NULL,
    "chave_idempotencia" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rodadas_jogos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "depositos_pix" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "asaas_cobranca_id" TEXT NOT NULL,
    "asaas_cliente_id" TEXT NOT NULL,
    "valor" DECIMAL(18,2) NOT NULL,
    "status" "status_deposito_pix" NOT NULL DEFAULT 'PENDENTE',
    "pix_copia_e_cola" TEXT,
    "qr_code_base64" TEXT,
    "expira_em" TIMESTAMP(3),
    "confirmado_em" TIMESTAMP(3),
    "chave_idempotencia" TEXT NOT NULL,
    "metadados_webhook" JSONB,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "depositos_pix_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_cpf_key" ON "usuarios"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_asaas_cliente_id_key" ON "usuarios"("asaas_cliente_id");

-- CreateIndex
CREATE UNIQUE INDEX "lancamentos_ledger_chave_idempotencia_key" ON "lancamentos_ledger"("chave_idempotencia");

-- CreateIndex
CREATE INDEX "lancamentos_ledger_usuario_id_criado_em_idx" ON "lancamentos_ledger"("usuario_id", "criado_em");

-- CreateIndex
CREATE INDEX "lancamentos_ledger_referencia_id_idx" ON "lancamentos_ledger"("referencia_id");

-- CreateIndex
CREATE INDEX "configuracoes_matematicas_jogos_tipo_jogo_ativa_idx" ON "configuracoes_matematicas_jogos"("tipo_jogo", "ativa");

-- CreateIndex
CREATE UNIQUE INDEX "configuracoes_matematicas_jogos_tipo_jogo_versao_key" ON "configuracoes_matematicas_jogos"("tipo_jogo", "versao");

-- CreateIndex
CREATE INDEX "solicitacoes_saque_usuario_id_criado_em_idx" ON "solicitacoes_saque"("usuario_id", "criado_em");

-- CreateIndex
CREATE INDEX "solicitacoes_saque_status_criado_em_idx" ON "solicitacoes_saque"("status", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "rodadas_jogos_chave_idempotencia_key" ON "rodadas_jogos"("chave_idempotencia");

-- CreateIndex
CREATE INDEX "rodadas_jogos_usuario_id_criado_em_idx" ON "rodadas_jogos"("usuario_id", "criado_em");

-- CreateIndex
CREATE INDEX "rodadas_jogos_tipo_jogo_criado_em_idx" ON "rodadas_jogos"("tipo_jogo", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "depositos_pix_asaas_cobranca_id_key" ON "depositos_pix"("asaas_cobranca_id");

-- CreateIndex
CREATE UNIQUE INDEX "depositos_pix_chave_idempotencia_key" ON "depositos_pix"("chave_idempotencia");

-- CreateIndex
CREATE INDEX "depositos_pix_usuario_id_criado_em_idx" ON "depositos_pix"("usuario_id", "criado_em");

-- CreateIndex
CREATE INDEX "depositos_pix_status_criado_em_idx" ON "depositos_pix"("status", "criado_em");

-- AddForeignKey
ALTER TABLE "lancamentos_ledger" ADD CONSTRAINT "lancamentos_ledger_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "configuracoes_matematicas_jogos" ADD CONSTRAINT "configuracoes_matematicas_jogos_criado_por_id_fkey" FOREIGN KEY ("criado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacoes_saque" ADD CONSTRAINT "solicitacoes_saque_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacoes_saque" ADD CONSTRAINT "solicitacoes_saque_avaliado_por_id_fkey" FOREIGN KEY ("avaliado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rodadas_jogos" ADD CONSTRAINT "rodadas_jogos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rodadas_jogos" ADD CONSTRAINT "rodadas_jogos_configuracao_matematica_id_fkey" FOREIGN KEY ("configuracao_matematica_id") REFERENCES "configuracoes_matematicas_jogos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "depositos_pix" ADD CONSTRAINT "depositos_pix_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
