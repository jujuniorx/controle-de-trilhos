-- Checklist de descarregamento de vagões (Pátio). Só acrescenta: nada existente muda.
CREATE TABLE "ChecklistVagao" (
    "id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "origem" TEXT NOT NULL,
    "responsavelPatio" TEXT NOT NULL,
    "numeroDocumento" TEXT,
    "observacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChecklistVagao_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Movimentacao" ADD COLUMN "checklistVagaoId" TEXT;
ALTER TABLE "Movimentacao" ADD COLUMN "cargaNumero" INTEGER;

CREATE INDEX "Movimentacao_checklistVagaoId_idx" ON "Movimentacao"("checklistVagaoId");

ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_checklistVagaoId_fkey" FOREIGN KEY ("checklistVagaoId") REFERENCES "ChecklistVagao"("id") ON DELETE SET NULL ON UPDATE CASCADE;
