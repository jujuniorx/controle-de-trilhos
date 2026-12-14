import { prisma } from '@/lib/db';
import type { GiroRelatorio, PeriodoTrilheiros } from '@/lib/domain/relatorioTrilheiros';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00.000Z`);

/** Giros do período (pelo dia do B.O.) com as barras por perfil de cada um (TrilheiroCarga). */
export async function girosDoRelatorio(p: PeriodoTrilheiros): Promise<GiroRelatorio[]> {
  const faixa = { gte: dataBanco(p.inicio), lte: dataBanco(p.fim) };
  const [giros, cargas] = await Promise.all([
    prisma.trilheiroGiro.findMany({ where: { boEm: faixa }, orderBy: { boEm: 'asc' } }),
    prisma.trilheiroCarga.findMany({ where: { boEm: faixa } }),
  ]);
  return giros
    .filter((g) => g.boEm)
    .map((g) => {
      const bo = iso(g.boEm as Date);
      return {
        trilheiro: g.trilheiro,
        boEm: bo,
        carregados: g.carregados,
        descarregados: g.descarregados,
        cargas: cargas
          .filter((c) => c.trilheiro === g.trilheiro && iso(c.boEm) === bo)
          .map((c) => ({ perfil: c.perfil, reemprego: c.reemprego, quantidade: c.quantidade })),
      };
    });
}
