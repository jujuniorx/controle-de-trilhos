-- CreateTable
CREATE TABLE "AmostraSolda" (
    "id" TEXT NOT NULL,
    "serie" TEXT NOT NULL,
    "alvo" INTEGER NOT NULL,
    "retiradaEm" DATE,
    "soldaRetirada" INTEGER,
    "perfil" TEXT,
    "baixoRelevo" TEXT,
    "soldaDoDia" INTEGER,
    "laboratorio" TEXT,
    "enviadaEm" DATE,
    "laudoEm" DATE,
    "numeroLaudo" TEXT,
    "validadaEm" DATE,
    "armazenadaEm" DATE,
    "naoRetirada" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AmostraSolda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FarolConfig" (
    "id" TEXT NOT NULL DEFAULT 'farol',
    "contadorInicial" INTEGER NOT NULL,
    "dataReferencia" DATE NOT NULL,

    CONSTRAINT "FarolConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AmostraSolda_serie_alvo_key" ON "AmostraSolda"("serie", "alvo");
