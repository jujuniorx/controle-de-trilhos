-- Observação da imagem do relatório de um setor, editável pelo admin (uma por setor e ano).
CREATE TABLE "ObservacaoRelatorio" (
    "id" TEXT NOT NULL,
    "setor" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "atualizadoPor" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ObservacaoRelatorio_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ObservacaoRelatorio_setor_ano_key" ON "ObservacaoRelatorio"("setor", "ano");

-- O texto que estava fixo no código passa a ser a observação de 2026 dos caminhões de solda.
INSERT INTO "ObservacaoRelatorio" ("id", "setor", "ano", "texto", "atualizadoPor", "atualizadoEm")
VALUES ('obs_caminhoes_2026', 'caminhoes', 2026, 'CW02 sem produção de abril a julho, por estar em FMT (26/03 a 17/08).', NULL, CURRENT_TIMESTAMP)
ON CONFLICT ("setor", "ano") DO NOTHING;
