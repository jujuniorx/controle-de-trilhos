-- Checklist da descarga, peças reserva, áudio no relato e relato enviado depois de ficar sem sinal.
ALTER TABLE "ManutDefeito" ADD COLUMN "clienteId" TEXT;
CREATE UNIQUE INDEX "ManutDefeito_clienteId_key" ON "ManutDefeito"("clienteId");

CREATE TABLE "ManutAudio" (
  "id" TEXT NOT NULL,
  "defeitoId" TEXT NOT NULL,
  "mime" TEXT NOT NULL,
  "dados" TEXT NOT NULL,
  "segundos" INTEGER NOT NULL,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManutAudio_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ManutAudio_defeitoId_idx" ON "ManutAudio"("defeitoId");
ALTER TABLE "ManutAudio" ADD CONSTRAINT "ManutAudio_defeitoId_fkey" FOREIGN KEY ("defeitoId") REFERENCES "ManutDefeito"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ManutReserva" (
  "id" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "unidade" TEXT NOT NULL,
  "minimo" DOUBLE PRECISION NOT NULL,
  "saldo" DOUBLE PRECISION NOT NULL,
  "ativo" BOOLEAN NOT NULL DEFAULT true,
  "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "atualizadoPorNome" TEXT,
  CONSTRAINT "ManutReserva_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ManutReserva_ativo_idx" ON "ManutReserva"("ativo");

CREATE TABLE "ManutReservaMov" (
  "id" TEXT NOT NULL,
  "reservaId" TEXT NOT NULL,
  "delta" DOUBLE PRECISION NOT NULL,
  "motivo" TEXT NOT NULL,
  "defeitoId" TEXT,
  "porNome" TEXT NOT NULL,
  "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManutReservaMov_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ManutReservaMov_reservaId_em_idx" ON "ManutReservaMov"("reservaId", "em");
ALTER TABLE "ManutReservaMov" ADD CONSTRAINT "ManutReservaMov_reservaId_fkey" FOREIGN KEY ("reservaId") REFERENCES "ManutReserva"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ChecklistPergunta" (
  "id" TEXT NOT NULL,
  "ordem" INTEGER NOT NULL,
  "texto" TEXT NOT NULL,
  "grupo" TEXT NOT NULL,
  "tipo" TEXT NOT NULL,
  "dica" TEXT,
  "avisaManutencao" BOOLEAN NOT NULL DEFAULT true,
  "parte" TEXT,
  "item" TEXT,
  "obrigatoria" BOOLEAN NOT NULL DEFAULT true,
  "ativa" BOOLEAN NOT NULL DEFAULT true,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChecklistPergunta_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ChecklistPergunta_ativa_ordem_idx" ON "ChecklistPergunta"("ativa", "ordem");

CREATE TABLE "ChecklistEnvio" (
  "id" TEXT NOT NULL,
  "trilheiro" "TrilheiroCod" NOT NULL,
  "camada" TEXT,
  "operadorLobster" TEXT,
  "operadorRumo" TEXT,
  "observacoes" TEXT,
  "respostas" JSONB NOT NULL,
  "problemas" INTEGER NOT NULL,
  "enviadoPorId" TEXT,
  "enviadoPorNome" TEXT NOT NULL,
  "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "clienteId" TEXT,
  CONSTRAINT "ChecklistEnvio_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ChecklistEnvio_clienteId_key" ON "ChecklistEnvio"("clienteId");
CREATE INDEX "ChecklistEnvio_trilheiro_enviadoEm_idx" ON "ChecklistEnvio"("trilheiro", "enviadoEm");
CREATE INDEX "ChecklistEnvio_enviadoEm_idx" ON "ChecklistEnvio"("enviadoEm");

-- Perguntas iniciais: as do e-mail do checklist (o Administrativo pode editar depois).
INSERT INTO "ChecklistPergunta" ("id","ordem","texto","grupo","tipo","dica","avisaManutencao","parte","item") VALUES
 ('ckp_comportas',1,'Comportas','TRILHEIRO','OK_PROBLEMA','Qual comporta? Diga o número.',true,'VAGOES',NULL),
 ('ckp_roletes',2,'Roletes','TRILHEIRO','OK_PROBLEMA','Qual rolete e o que tem?',true,'VAGOES',NULL),
 ('ckp_caixas',3,'Caixas para guardar materiais nas duas pontas','TRILHEIRO','OK_PROBLEMA','O que falta?',false,'OUTRO',NULL),
 ('ckp_cadeados',4,'Cadeados e trancas em todas as caixas (e nas de ferramentas)','TRILHEIRO','OK_PROBLEMA','Qual caixa?',false,'OUTRO',NULL),
 ('ckp_gerador',5,'Gerador e hidráulica funcionando','TRILHEIRO','OK_PROBLEMA','O que não está funcionando?',true,'GERADOR',NULL),
 ('ckp_vaz_lobster',6,'Vazamento de óleo hidráulico na Lobster','LOBSTER','OK_PROBLEMA','Onde vaza?',true,'LOBSTER','HIDRAULICA'),
 ('ckp_vaz_gerador',7,'Vazamento no gerador ou na unidade hidráulica','TRILHEIRO','OK_PROBLEMA','Onde vaza?',true,'HIDRAULICA',NULL),
 ('ckp_avarias_lobster',8,'Avarias na Lobster (vidros, engates, mangueiras)','LOBSTER','OK_PROBLEMA','O que avariou?',true,'LOBSTER','OUTRO'),
 ('ckp_ferramentas',9,'Ferramentas manuais','TRILHEIRO','OK_PROBLEMA','Qual ferramenta?',false,'OUTRO',NULL);
