import { prisma } from '@/lib/db';
import { mesclarGiros, type GiroRelatorio, type PeriodoTrilheiros } from '@/lib/domain/relatorioTrilheiros';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00.000Z`);

export const TRILHEIROS_GIRO = ['E40', 'E42', 'E46'] as const;
export type TrilheiroGiroCod = (typeof TRILHEIROS_GIRO)[number];

/** As quatro cargas que o escritório lança em cada giro (barras de 312 m). */
export const CARGAS_GIRO = [
  { campo: 'tr68Novo', perfil: 'TR68', reemprego: false, rotulo: 'TR68 novo' },
  { campo: 'tr68Ree', perfil: 'TR68', reemprego: true, rotulo: 'TR68 reemprego' },
  { campo: 'tr60Novo', perfil: 'TR60', reemprego: false, rotulo: 'TR60 novo' },
  { campo: 'tr60Ree', perfil: 'TR60', reemprego: true, rotulo: 'TR60 reemprego' },
] as const;

export type GiroComId = GiroRelatorio & { id: string | null };

/**
 * Giros do período pelo dia do B.O.: os lançados como giro e os do acompanhamento diário da Usina,
 * cada um com as barras por perfil (TrilheiroCarga).
 */
export async function girosDoRelatorio(p: PeriodoTrilheiros): Promise<GiroComId[]> {
  const faixa = { gte: dataBanco(p.inicio), lte: dataBanco(p.fim) };
  const [giros, diarios, cargas] = await Promise.all([
    prisma.trilheiroGiro.findMany({ where: { boEm: faixa } }),
    prisma.trilheiroDia.findMany({ where: { boEm: faixa }, select: { data: true, trilheiro: true, boEm: true, total: true, descarregadas: true, partidaEm: true, chegadaUsinaEm: true } }),
    prisma.trilheiroCarga.findMany({ where: { boEm: faixa } }),
  ]);
  const mesclados = mesclarGiros(
    giros.filter((g) => g.boEm).map((g) => ({ id: g.id, trilheiro: g.trilheiro, boEm: iso(g.boEm as Date), carregados: g.carregados, descarregados: g.descarregados, partidaEm: g.partidaEm ? iso(g.partidaEm) : null, chegadaEm: g.chegadaUsinaEm ? iso(g.chegadaUsinaEm) : null })),
    diarios.filter((d) => d.boEm).map((d) => ({ data: iso(d.data), trilheiro: d.trilheiro, boEm: iso(d.boEm as Date), total: d.total, descarregadas: d.descarregadas, partidaEm: d.partidaEm ? iso(d.partidaEm) : null, chegadaEm: d.chegadaUsinaEm ? iso(d.chegadaUsinaEm) : null })),
  );
  return mesclados.map((g) => ({
    ...g,
    cargas: cargas
      .filter((c) => c.trilheiro === g.trilheiro && iso(c.boEm) === g.boEm)
      .map((c) => ({ perfil: c.perfil, reemprego: c.reemprego, quantidade: c.quantidade })),
  }));
}

/** Grava as barras por perfil de um giro (troca as que já existiam). Quantidade zero não é gravada. */
export async function salvarCargaGiro(trilheiro: TrilheiroGiroCod, boEm: string, quantidades: Record<string, number>) {
  const linhas = CARGAS_GIRO.filter((c) => (quantidades[c.campo] ?? 0) > 0).map((c) => ({
    trilheiro,
    boEm: dataBanco(boEm),
    perfil: c.perfil,
    reemprego: c.reemprego,
    quantidade: quantidades[c.campo],
  }));
  await prisma.$transaction([
    prisma.trilheiroCarga.deleteMany({ where: { trilheiro, boEm: dataBanco(boEm) } }),
    ...(linhas.length ? [prisma.trilheiroCarga.createMany({ data: linhas })] : []),
  ]);
}
