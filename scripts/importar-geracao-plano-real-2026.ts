/**
 * Importa o plano e o real de trilho por turma e dia (aba 2026 da planilha "Acompanhamento - RDG",
 * até 30/11/2026) a partir de scripts/dados/geracao-plano-real-2026.json.
 *
 * Idempotente: upsert por data + turma, pode rodar de novo sem duplicar.
 * Uso: DATABASE_URL=... DIRECT_DATABASE_URL=... npx tsx scripts/importar-geracao-plano-real-2026.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient, TurmaGeracao } from '@prisma/client';

const prisma = new PrismaClient();

type Linha = { data: string; turma: TurmaGeracao; plano: number; real: number };

const linhas = JSON.parse(
  readFileSync(join(process.cwd(), 'scripts', 'dados', 'geracao-plano-real-2026.json'), 'utf8'),
) as Linha[];

async function main() {
  for (const l of linhas) {
    const data = new Date(`${l.data}T00:00:00Z`);
    await prisma.planoRealTurma.upsert({
      where: { data_turma: { data, turma: l.turma } },
      update: { plano: l.plano, realUsina: l.real },
      create: { data, turma: l.turma, plano: l.plano, realUsina: l.real },
    });
  }
  console.log(`Importado: ${linhas.length} lançamentos de plano e real por turma.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
