-- Manutenção dos trilheiros: logins da equipe do trilheiro e da manutenção, defeitos, fotos e preventivas.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'TRILHEIRO';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'MANUTENCAO';

CREATE TYPE "GravidadeDefeito" AS ENUM ('PAROU', 'RESTRICAO', 'AVISO');
CREATE TYPE "StatusDefeito" AS ENUM ('ABERTO', 'ASSUMIDO', 'CONCLUIDO');

CREATE TABLE "ManutDefeito" (
  "id" TEXT NOT NULL,
  "trilheiro" "TrilheiroCod" NOT NULL,
  "parte" TEXT NOT NULL,
  "gravidade" "GravidadeDefeito" NOT NULL,
  "descricao" TEXT NOT NULL,
  "status" "StatusDefeito" NOT NULL DEFAULT 'ABERTO',
  "lancadoPorId" TEXT,
  "lancadoPorNome" TEXT NOT NULL,
  "lancadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "assumidoPorId" TEXT,
  "assumidoPorNome" TEXT,
  "assumidoEm" TIMESTAMP(3),
  "servico" TEXT,
  "pecas" TEXT,
  "minutos" INTEGER,
  "feitoPor" TEXT,
  "concluidoPorId" TEXT,
  "concluidoPorNome" TEXT,
  "concluidoEm" TIMESTAMP(3),
  CONSTRAINT "ManutDefeito_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ManutDefeito_trilheiro_status_idx" ON "ManutDefeito"("trilheiro", "status");
CREATE INDEX "ManutDefeito_lancadoEm_idx" ON "ManutDefeito"("lancadoEm");

CREATE TABLE "ManutFoto" (
  "id" TEXT NOT NULL,
  "defeitoId" TEXT NOT NULL,
  "mime" TEXT NOT NULL,
  "dados" TEXT NOT NULL,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManutFoto_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ManutFoto_defeitoId_idx" ON "ManutFoto"("defeitoId");
ALTER TABLE "ManutFoto" ADD CONSTRAINT "ManutFoto_defeitoId_fkey" FOREIGN KEY ("defeitoId") REFERENCES "ManutDefeito"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ManutPreventivaPlano" (
  "id" TEXT NOT NULL,
  "trilheiro" "TrilheiroCod" NOT NULL,
  "nome" TEXT NOT NULL,
  "intervaloDias" INTEGER,
  "ativo" BOOLEAN NOT NULL DEFAULT true,
  "criadoPorNome" TEXT NOT NULL,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManutPreventivaPlano_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ManutPreventivaPlano_trilheiro_idx" ON "ManutPreventivaPlano"("trilheiro");

CREATE TABLE "ManutPreventivaFeita" (
  "id" TEXT NOT NULL,
  "planoId" TEXT NOT NULL,
  "trilheiro" "TrilheiroCod" NOT NULL,
  "data" DATE NOT NULL,
  "feitoPor" TEXT NOT NULL,
  "minutos" INTEGER,
  "observacao" TEXT,
  "lancadoPorId" TEXT,
  "lancadoPorNome" TEXT NOT NULL,
  "lancadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManutPreventivaFeita_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ManutPreventivaFeita_planoId_data_idx" ON "ManutPreventivaFeita"("planoId", "data");
CREATE INDEX "ManutPreventivaFeita_trilheiro_data_idx" ON "ManutPreventivaFeita"("trilheiro", "data");
ALTER TABLE "ManutPreventivaFeita" ADD CONSTRAINT "ManutPreventivaFeita_planoId_fkey" FOREIGN KEY ("planoId") REFERENCES "ManutPreventivaPlano"("id") ON DELETE CASCADE ON UPDATE CASCADE;
