-- Trilho da serra pedido pela infra (fica na via; conta na meta).
CREATE TABLE "TrilhoInfra" (
    "id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "ativo" "ComposicaoAtiva" NOT NULL,
    "trecho" TEXT,
    "barras" INTEGER NOT NULL,
    "observacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrilhoInfra_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TrilhoInfra_data_idx" ON "TrilhoInfra"("data");
