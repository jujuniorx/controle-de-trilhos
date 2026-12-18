-- Lobster: o que deu nela; e defeitos vindos do histórico dos grupos de WhatsApp.
ALTER TABLE "ManutDefeito" ADD COLUMN "item" TEXT;
ALTER TABLE "ManutDefeito" ADD COLUMN "historico" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "ManutDefeito_historico_idx" ON "ManutDefeito"("historico");
