-- Checklist de vagões vira um recebimento só (uma NF, uma conferência): a carga de cada grupo
-- fica no próprio grupo.
ALTER TABLE "Grupo" ADD COLUMN "cargaNumero" INTEGER;
ALTER TABLE "Grupo" ADD COLUMN "cargaVagoes" TEXT;

-- Folhas já lançadas com um recebimento por carga: marca a carga em cada grupo, com os códigos
-- dos vagões no formato AAA-000000-0 (corrige os digitados sem hífen).
UPDATE "Grupo" g
SET "cargaNumero" = m."cargaNumero",
    "cargaVagoes" = regexp_replace(
      regexp_replace(COALESCE(m.origem, ''), '^VAGÃO\s*', ''),
      '([A-Z]{3})-?([0-9]{6})-?([0-9])', '\1-\2-\3', 'g')
FROM "Movimentacao" m
WHERE g."movimentacaoId" = m.id
  AND m."checklistVagaoId" IS NOT NULL
  AND m."cargaNumero" IS NOT NULL;

-- Em cada folha, o recebimento da primeira carga fica com todos os grupos.
CREATE TEMP TABLE _chk_manter ON COMMIT DROP AS
SELECT DISTINCT ON ("checklistVagaoId") "checklistVagaoId", id AS manter
FROM "Movimentacao"
WHERE "checklistVagaoId" IS NOT NULL
ORDER BY "checklistVagaoId", "cargaNumero" NULLS LAST, "createdAt";

UPDATE "Grupo" g
SET "movimentacaoId" = k.manter
FROM "Movimentacao" m
JOIN _chk_manter k ON k."checklistVagaoId" = m."checklistVagaoId"
WHERE g."movimentacaoId" = m.id AND m.id <> k.manter;

-- Os outros recebimentos da folha saem (só tinham o registro de criação no histórico).
DELETE FROM "HistoricoAlteracao" h
USING "Movimentacao" m, _chk_manter k
WHERE h."movimentacaoId" = m.id AND k."checklistVagaoId" = m."checklistVagaoId" AND m.id <> k.manter;

DELETE FROM "Movimentacao" m
USING _chk_manter k
WHERE k."checklistVagaoId" = m."checklistVagaoId" AND m.id <> k.manter;

-- Origem do recebimento da folha: "ZSO · 6 cargas · 12 vagões".
UPDATE "Movimentacao" m
SET origem = c.origem || ' · ' || n.cargas || CASE WHEN n.cargas = 1 THEN ' carga' ELSE ' cargas' END
             || ' · ' || (n.cargas * 2) || ' vagões',
    "cargaNumero" = NULL
FROM "ChecklistVagao" c,
     (SELECT "movimentacaoId", COUNT(DISTINCT "cargaNumero") AS cargas FROM "Grupo" WHERE "cargaNumero" IS NOT NULL GROUP BY "movimentacaoId") n
WHERE m."checklistVagaoId" = c.id AND n."movimentacaoId" = m.id;
