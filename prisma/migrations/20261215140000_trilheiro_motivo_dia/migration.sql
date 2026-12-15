-- Motivo de cada dia do trilheiro (à parte do lançamento do dia).
CREATE TABLE IF NOT EXISTS "TrilheiroMotivoDia" (
    "id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "trilheiro" "TrilheiroCod" NOT NULL,
    "motivo" TEXT NOT NULL,
    "fatores" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "auto" BOOLEAN NOT NULL DEFAULT false,
    "fonte" TEXT NOT NULL DEFAULT 'LANCAMENTO',
    "evidencia" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrilheiroMotivoDia_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "TrilheiroMotivoDia_data_trilheiro_key" ON "TrilheiroMotivoDia"("data", "trilheiro");
CREATE INDEX IF NOT EXISTS "TrilheiroMotivoDia_data_idx" ON "TrilheiroMotivoDia"("data");
