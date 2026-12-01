-- CreateTable
CREATE TABLE "VendaDiretaGeracao" (
    "id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "turma" "TurmaGeracao" NOT NULL,
    "metros" DECIMAL(12,2) NOT NULL,
    "observacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VendaDiretaGeracao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VendaDiretaGeracao_data_idx" ON "VendaDiretaGeracao"("data");

-- CreateIndex
CREATE INDEX "VendaDiretaGeracao_data_turma_idx" ON "VendaDiretaGeracao"("data", "turma");
