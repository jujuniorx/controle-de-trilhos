-- CreateTable
CREATE TABLE "ObservacaoAprendida" (
    "setor" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "frase" TEXT,
    "motivo" TEXT,
    "manutencao" TEXT,
    "atualizadoPor" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ObservacaoAprendida_pkey" PRIMARY KEY ("setor","chave")
);
