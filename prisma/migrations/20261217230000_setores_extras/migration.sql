-- Acessos além do tipo da conta (o dono libera em Usuários).
ALTER TABLE "User" ADD COLUMN "setoresExtras" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
