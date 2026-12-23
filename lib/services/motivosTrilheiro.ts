import { prisma } from '@/lib/db';
import { lerMotivo } from '@/lib/domain/lerMotivo';
import { somarDias } from '@/lib/usina/diasUteis';
import { ehMotivoTrilheiro, montarJustificativas, type DiaMotivo, type Justificativas, type MotivoTrilheiro } from '@/lib/domain/motivosTrilheiro';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00.000Z`);
const TRILHEIROS = ['E40', 'E42', 'E46'] as const;

/** Até novembro de 2026 os motivos foram conferidos um a um (grupos e planilhas); depois, o dia sem motivo gravado é lido do lançamento. */
const LIDO_DESDE = '2026-12-01';

/** Dias lançados que não têm motivo gravado, com o que a observação, as barras e o local dizem. */
async function motivosLidos(inicio: string, fim: string): Promise<{ data: string; trilheiro: string; motivo: MotivoTrilheiro | null; fatores: MotivoTrilheiro[] }[]> {
  const de = inicio > LIDO_DESDE ? inicio : LIDO_DESDE;
  if (fim < de) return [];
  const [dias, gravados] = await Promise.all([
    // Desde 60 dias antes, para saber quantas barras são do próprio dia (o banco guarda o acumulado do giro).
    prisma.trilheiroDia.findMany({
      where: { data: { gte: dataBanco(somarDias(de, -60)), lte: dataBanco(fim) } },
      orderBy: { data: 'asc' },
      select: { data: true, trilheiro: true, observacao: true, local: true, boEm: true, partidaEm: true, descarregadas: true },
    }),
    prisma.trilheiroMotivoDia.findMany({ where: { data: { gte: dataBanco(de), lte: dataBanco(fim) } }, select: { data: true, trilheiro: true } }),
  ]);
  const tem = new Set(gravados.map((g) => `${iso(g.data)}|${g.trilheiro}`));
  const acumulado = new Map<string, number>();
  const saida: Awaited<ReturnType<typeof motivosLidos>> = [];
  for (const d of dias) {
    const giro = `${d.trilheiro}|${d.boEm ? iso(d.boEm) : ''}`;
    const doDia = d.descarregadas === null ? null : d.descarregadas - (acumulado.get(giro) ?? 0);
    if (d.descarregadas !== null) acumulado.set(giro, d.descarregadas);
    const data = iso(d.data);
    if (data < de || tem.has(`${data}|${d.trilheiro}`) || (!d.observacao?.trim() && !doDia)) continue;
    const { motivo, fatores } = lerMotivo(d.observacao ?? '', { data, barrasDoDia: doDia, local: d.local, liberado: !!d.boEm && !d.partidaEm });
    saida.push({ data, trilheiro: d.trilheiro, motivo, fatores });
  }
  return saida;
}

/** Dias fechados dos últimos 45 em que a observação não deixou identificar o motivo (aviso da tela inicial). */
export async function diasTrilheiroSemMotivo(hoje: string): Promise<{ quantos: number; data: string | null }> {
  const faltam = (await motivosLidos(somarDias(hoje, -45), somarDias(hoje, -1))).filter((d) => !d.motivo);
  return { quantos: faltam.length, data: faltam.at(-1)?.data ?? null };
}

/** Motivos dos dias do período, prontos para a seção de indisponibilidade (null se nenhum dia tem motivo). */
export async function justificativasDoPeriodo(inicio: string, fim: string): Promise<Justificativas | null> {
  const [linhas, lidos] = await Promise.all([
    prisma.trilheiroMotivoDia.findMany({
      where: { data: { gte: dataBanco(inicio), lte: dataBanco(fim) } },
      select: { data: true, trilheiro: true, motivo: true, fatores: true },
    }),
    motivosLidos(inicio, fim),
  ]);
  const dias: DiaMotivo[] = linhas
    .filter((l) => ehMotivoTrilheiro(l.motivo))
    .map((l) => ({
      data: iso(l.data),
      trilheiro: l.trilheiro,
      motivo: l.motivo as MotivoTrilheiro,
      fatores: l.fatores.filter(ehMotivoTrilheiro),
    }));
  for (const l of lidos) if (l.motivo) dias.push({ ...l, motivo: l.motivo });
  if (!dias.length) return null;
  return montarJustificativas(dias, TRILHEIROS, inicio, fim);
}

/** Motivo gravado de cada trilheiro no dia (para o cartão). */
export async function motivosDoDia(data: string): Promise<Map<string, { motivo: string; fatores: string[]; auto: boolean }>> {
  const linhas = await prisma.trilheiroMotivoDia.findMany({ where: { data: dataBanco(data) }, select: { trilheiro: true, motivo: true, fatores: true, auto: true } });
  return new Map(linhas.map((l) => [l.trilheiro, { motivo: l.motivo, fatores: l.fatores, auto: l.auto }]));
}
