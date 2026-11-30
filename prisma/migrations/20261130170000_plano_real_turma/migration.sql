-- Plano e real de trilho por turma e dia (planilha "Acompanhamento - RDG", aba 2026), ate 30/11/2026.
CREATE TYPE "TurmaGeracao" AS ENUM ('ALECIO', 'DONIZETE', 'BRUNO', 'JEAN', 'REGINALDO');

CREATE TABLE "PlanoRealTurma" (
    "id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "turma" "TurmaGeracao" NOT NULL,
    "plano" DECIMAL(12,2) NOT NULL,
    "realUsina" DECIMAL(12,2) NOT NULL,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanoRealTurma_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlanoRealTurma_data_turma_key" ON "PlanoRealTurma"("data", "turma");
CREATE INDEX "PlanoRealTurma_data_idx" ON "PlanoRealTurma"("data");
