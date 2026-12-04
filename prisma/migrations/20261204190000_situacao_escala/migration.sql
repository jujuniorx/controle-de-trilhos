-- CreateTable
CREATE TABLE "SituacaoEscala" (
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "letra" TEXT NOT NULL,
    "cor" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "fixa" BOOLEAN NOT NULL DEFAULT false,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SituacaoEscala_pkey" PRIMARY KEY ("codigo")
);

-- Situações que a escala já usava
INSERT INTO "SituacaoEscala" ("codigo", "nome", "letra", "cor", "ativa", "fixa", "ordem") VALUES
    ('O', 'Operação', '', 'verde', true, true, 1),
    ('F', 'Folga', 'F', 'branco', true, false, 2),
    ('D', 'Deslocamento', 'D', 'azul', true, false, 3),
    ('M', 'Manutenção', 'M', 'laranja', true, false, 4),
    ('C', 'Confraternização', 'C', 'vermelho', true, false, 5);
