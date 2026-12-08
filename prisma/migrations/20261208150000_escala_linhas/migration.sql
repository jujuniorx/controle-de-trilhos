-- CreateTable
CREATE TABLE "EscalaGrupo" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EscalaGrupo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EscalaItem" (
    "id" TEXT NOT NULL,
    "rotulo" TEXT NOT NULL,
    "detalhe" TEXT NOT NULL DEFAULT '',
    "grupoId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EscalaItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EscalaItem_grupoId_idx" ON "EscalaItem"("grupoId");

-- AddForeignKey
ALTER TABLE "EscalaItem" ADD CONSTRAINT "EscalaItem_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "EscalaGrupo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Grupos e linhas que a escala já usava (mesmos ids das semanas salvas)
INSERT INTO "EscalaGrupo" ("id", "nome", "ordem") VALUES
    ('CAMINHOES', 'Caminhões de solda', 1),
    ('TRILHEIROS', 'Trilheiros', 2),
    ('GERACAO', 'Geração de trilho', 3);

INSERT INTO "EscalaItem" ("id", "rotulo", "detalhe", "grupoId", "ordem") VALUES
    ('CW01', 'CW01', 'E17', 'CAMINHOES', 1),
    ('CW02', 'CW02', 'E18', 'CAMINHOES', 2),
    ('CW03', 'CW03', '', 'CAMINHOES', 3),
    ('E40', 'E40', '', 'TRILHEIROS', 1),
    ('E42', 'E42', '', 'TRILHEIROS', 2),
    ('E46', 'E46', '', 'TRILHEIROS', 3),
    ('ALECIO', 'Alécio', '', 'GERACAO', 1),
    ('REGINALDO', 'Reginaldo', '', 'GERACAO', 2),
    ('JEAN', 'Jean', '', 'GERACAO', 3);
