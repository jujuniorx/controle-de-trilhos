import { prisma } from '@/lib/db';
import type { DiaSoldas } from '@/lib/domain/soldasPorHora';
import { HORAS_HISTORICO, PRODUCAO_HORA_2026 } from '@/lib/domain/producaoHora2026';

/** Os dias do ano até ontem (hoje ainda está em andamento), com o hora a hora quando existe. */
export async function diasDeSoldaDoAno(ano: number, hoje: string): Promise<DiaSoldas[]> {
  const data = { gte: new Date(`${ano}-01-01T00:00:00Z`), lte: new Date(`${ano}-12-31T00:00:00Z`), lt: new Date(`${hoje}T00:00:00Z`) };
  const [estaleiro, producao] = await Promise.all([
    prisma.estaleiroDia.findMany({ where: { data }, select: { data: true, soldas: true } }),
    prisma.producaoDia.findMany({ where: { data }, select: { data: true, linhas: { select: { hora: true, soldas: true } } } }),
  ]);
  const lancadas = new Map(
    producao
      .filter((d) => d.linhas.some((l) => l.soldas > 0))
      .map((d) => [d.data.toISOString().slice(0, 10), Object.fromEntries(d.linhas.map((l) => [Number(l.hora.slice(0, 2)), l.soldas]))]),
  );
  return estaleiro.map((d) => {
    const iso = d.data.toISOString().slice(0, 10);
    const antiga = PRODUCAO_HORA_2026[iso];
    const horas = lancadas.get(iso) ?? (antiga ? Object.fromEntries(HORAS_HISTORICO.map((h, i) => [h, antiga[i] ?? 0])) : null);
    return { data: iso, soldas: d.soldas ?? 0, horas };
  });
}
