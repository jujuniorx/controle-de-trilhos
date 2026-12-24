-- Trilho infra: metros medidos, composição opcional e marca na linha da geração.
ALTER TABLE "GeracaoCarreta" ADD COLUMN "infra" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TrilhoInfra" ADD COLUMN "metros" DECIMAL(12,2);
ALTER TABLE "TrilhoInfra" ALTER COLUMN "ativo" DROP NOT NULL;
