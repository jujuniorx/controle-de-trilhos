-- Recebimento da geração: sub, km dos trilhos carregados e estação da Rumo.
ALTER TABLE "Movimentacao" ADD COLUMN "subTrecho" TEXT;
ALTER TABLE "Movimentacao" ADD COLUMN "kmInicial" TEXT;
ALTER TABLE "Movimentacao" ADD COLUMN "kmFinal" TEXT;
ALTER TABLE "Movimentacao" ADD COLUMN "estacao" TEXT;
