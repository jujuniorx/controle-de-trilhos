CREATE TABLE "ItemDescartado" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "rotulo" TEXT NOT NULL,
    "passos" JSONB NOT NULL,
    "excluidoPorNome" TEXT NOT NULL,
    "excluidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "restauradoEm" TIMESTAMP(3),

    CONSTRAINT "ItemDescartado_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ItemDescartado_restauradoEm_excluidoEm_idx" ON "ItemDescartado"("restauradoEm", "excluidoEm");
