-- Registro de serviço completo: peças em lista, resultado, causa, pessoas, tempo e foto do depois.
ALTER TYPE "StatusDefeito" ADD VALUE 'AGUARDANDO_PECA';
ALTER TABLE "ManutDefeito" ADD COLUMN "causa" TEXT;

CREATE TABLE "ManutServico" (
  "id" TEXT NOT NULL,
  "defeitoId" TEXT NOT NULL,
  "resultado" TEXT NOT NULL,
  "servico" TEXT NOT NULL,
  "causa" TEXT,
  "minutos" INTEGER,
  "inicio" TEXT,
  "fim" TEXT,
  "pessoas" TEXT[],
  "lancadoPorId" TEXT,
  "lancadoPorNome" TEXT NOT NULL,
  "feitoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManutServico_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ManutServico_defeitoId_idx" ON "ManutServico"("defeitoId");
ALTER TABLE "ManutServico" ADD CONSTRAINT "ManutServico_defeitoId_fkey" FOREIGN KEY ("defeitoId") REFERENCES "ManutDefeito"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ManutPeca" (
  "id" TEXT NOT NULL,
  "servicoId" TEXT NOT NULL,
  "defeitoId" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "quantidade" DOUBLE PRECISION NOT NULL,
  "unidade" TEXT NOT NULL,
  "origem" TEXT NOT NULL,
  CONSTRAINT "ManutPeca_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ManutPeca_defeitoId_idx" ON "ManutPeca"("defeitoId");
CREATE INDEX "ManutPeca_nome_idx" ON "ManutPeca"("nome");
ALTER TABLE "ManutPeca" ADD CONSTRAINT "ManutPeca_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "ManutServico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ManutFoto" ADD COLUMN "servicoId" TEXT;
ALTER TABLE "ManutFoto" ADD CONSTRAINT "ManutFoto_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "ManutServico"("id") ON DELETE CASCADE ON UPDATE CASCADE;
