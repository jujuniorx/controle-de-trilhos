import { prisma } from '@/lib/db';
import { ehMotivoTrilheiro, montarJustificativas, type DiaMotivo, type Justificativas, type MotivoTrilheiro } from '@/lib/domain/motivosTrilheiro';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00.000Z`);
const TRILHEIROS = ['E40', 'E42', 'E46'] as const;

/** Motivos dos dias do período, prontos para a seção de indisponibilidade (null se nenhum dia tem motivo). */
export async function justificativasDoPeriodo(inicio: string, fim: string): Promise<Justificativas | null> {
  const linhas = await prisma.trilheiroMotivoDia.findMany({
    where: { data: { gte: dataBanco(inicio), lte: dataBanco(fim) } },
    select: { data: true, trilheiro: true, motivo: true, fatores: true },
  });
  const dias: DiaMotivo[] = linhas
    .filter((l) => ehMotivoTrilheiro(l.motivo))
    .map((l) => ({
      data: iso(l.data),
      trilheiro: l.trilheiro,
      motivo: l.motivo as MotivoTrilheiro,
      fatores: l.fatores.filter(ehMotivoTrilheiro),
    }));
  if (!dias.length) return null;
  return montarJustificativas(dias, TRILHEIROS, inicio, fim);
}

/** Motivo gravado de cada trilheiro no dia (para o cartão). */
export async function motivosDoDia(data: string): Promise<Map<string, { motivo: string; fatores: string[]; auto: boolean }>> {
  const linhas = await prisma.trilheiroMotivoDia.findMany({ where: { data: dataBanco(data) }, select: { trilheiro: true, motivo: true, fatores: true, auto: true } });
  return new Map(linhas.map((l) => [l.trilheiro, { motivo: l.motivo, fatores: l.fatores, auto: l.auto }]));
}
