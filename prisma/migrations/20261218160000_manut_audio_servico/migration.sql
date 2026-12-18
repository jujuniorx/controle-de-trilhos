-- Áudio de quem arrumou o defeito, ligado ao registro de serviço.
ALTER TABLE "ManutAudio" ADD COLUMN "servicoId" TEXT;
CREATE INDEX "ManutAudio_servicoId_idx" ON "ManutAudio"("servicoId");
ALTER TABLE "ManutAudio" ADD CONSTRAINT "ManutAudio_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "ManutServico"("id") ON DELETE CASCADE ON UPDATE CASCADE;
