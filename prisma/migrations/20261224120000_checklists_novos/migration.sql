CREATE TABLE "Checklist" (
  "id" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "ativo" BOOLEAN NOT NULL DEFAULT true,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Checklist_pkey" PRIMARY KEY ("id")
);
INSERT INTO "Checklist" ("id","nome") VALUES ('descarga','Checklist de descarga');
ALTER TABLE "ChecklistPergunta" ADD COLUMN "checklistId" TEXT NOT NULL DEFAULT 'descarga';
ALTER TABLE "ChecklistEnvio" ADD COLUMN "checklistId" TEXT NOT NULL DEFAULT 'descarga';
ALTER TABLE "ChecklistEnvio" ADD COLUMN "checklistNome" TEXT NOT NULL DEFAULT 'Checklist de descarga';
CREATE INDEX "ChecklistEnvio_checklistId_enviadoEm_idx" ON "ChecklistEnvio"("checklistId", "enviadoEm");
