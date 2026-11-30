-- Remove o CPF do motorista do sistema. A busca passa a ser pelo telefone (que já existe em todos os registros com CPF).
ALTER TABLE "Movimentacao" DROP COLUMN IF EXISTS "motoristaCpf";
ALTER TABLE "ChegadaCaminhao" DROP COLUMN IF EXISTS "motoristaCpf";
