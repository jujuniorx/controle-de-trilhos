import { prisma } from '@/lib/db';
import { estacaoPorSigla, siglasDoTexto } from '@/lib/domain/estacoes';

export type TipoEquipe = 'geracao' | 'caminhao' | 'trilheiro';
export type EquipeNoMapa = { nome: string; tipo: TipoEquipe; sigla: string | null; local: string; data: string };
export type UsoDaSigla = { data: string; quem: string };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const hoje = () => new Date(`${new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })}T00:00:00Z`);
/** Primeira sigla conhecida do local ("ZEV, ZEM" dá ZEV); local sem sigla do mapa fica sem ponto. */
const siglaDoLocal = (local: string | null) => siglasDoTexto(local).find((s) => estacaoPorSigla(s)) ?? null;

/** Onde está cada um: o último local lançado (até hoje) de cada equipe da geração, caminhão de solda e trilheiro. */
export async function equipesNoMapa(): Promise<EquipeNoMapa[]> {
  const ate = hoje();
  // Só quem lançou local nos últimos 45 dias (uma equipe parada há meses não está mais lá).
  const comLocal = { local: { not: null }, NOT: { local: { in: ['', '-'] } }, data: { lte: ate, gte: new Date(ate.getTime() - 45 * 86_400_000) } };
  const [geracao, caminhoes, trilheiros, nomes] = await Promise.all([
    prisma.geracaoDia.findMany({ where: comLocal, orderBy: { data: 'desc' }, distinct: ['lider'], select: { lider: true, local: true, data: true } }),
    prisma.caminhaoSoldaDia.findMany({ where: comLocal, orderBy: { data: 'desc' }, distinct: ['caminhao'], select: { caminhao: true, local: true, data: true } }),
    prisma.trilheiroDia.findMany({ where: comLocal, orderBy: { data: 'desc' }, distinct: ['trilheiro'], select: { trilheiro: true, local: true, data: true } }),
    prisma.equipeGeracao.findMany({ select: { codigo: true, nome: true } }),
  ]);
  const nome = new Map(nomes.map((n) => [String(n.codigo), n.nome]));
  return [
    ...geracao.map((g) => ({ nome: nome.get(String(g.lider)) ?? String(g.lider), tipo: 'geracao' as const, local: g.local!, data: iso(g.data) })),
    ...caminhoes.map((c) => ({ nome: String(c.caminhao), tipo: 'caminhao' as const, local: c.local!, data: iso(c.data) })),
    ...trilheiros.map((t) => ({ nome: String(t.trilheiro), tipo: 'trilheiro' as const, local: t.local!, data: iso(t.data) })),
  ].map((e) => ({ ...e, sigla: siglaDoLocal(e.local) }));
}

/** As últimas vezes (até 4) que cada sigla apareceu nos lançamentos dos últimos 120 dias. */
export async function usoDasSiglas(): Promise<Record<string, UsoDaSigla[]>> {
  const ate = hoje();
  const desde = new Date(ate.getTime() - 120 * 86_400_000);
  const janela = { data: { gte: desde, lte: ate }, local: { not: null } };
  const [geracao, caminhoes, trilheiros, recebimentos, nomes] = await Promise.all([
    prisma.geracaoDia.findMany({ where: janela, select: { lider: true, local: true, data: true } }),
    prisma.caminhaoSoldaDia.findMany({ where: janela, select: { caminhao: true, local: true, data: true } }),
    prisma.trilheiroDia.findMany({ where: janela, select: { trilheiro: true, local: true, data: true } }),
    prisma.movimentacao.findMany({
      where: { estacao: { not: null }, dataMovimentacao: { gte: desde } },
      select: { estacao: true, dataMovimentacao: true, subTrecho: true, origem: true },
    }),
    prisma.equipeGeracao.findMany({ select: { codigo: true, nome: true } }),
  ]);
  const nome = new Map(nomes.map((n) => [String(n.codigo), n.nome]));
  const linhas: { local: string | null; data: Date | null; quem: string }[] = [
    ...geracao.map((g) => ({ local: g.local, data: g.data, quem: `Geração · ${nome.get(String(g.lider)) ?? g.lider}` })),
    ...caminhoes.map((c) => ({ local: c.local, data: c.data, quem: `Caminhão de solda ${c.caminhao}` })),
    ...trilheiros.map((t) => ({ local: t.local, data: t.data, quem: `Trilheiro ${t.trilheiro}` })),
    ...recebimentos.map((r) => ({ local: r.estacao, data: r.dataMovimentacao, quem: `Recebimento no Pátio${r.subTrecho ? ` · Sub ${r.subTrecho}` : ''}` })),
  ];
  const uso: Record<string, (UsoDaSigla & { t: number })[]> = {};
  for (const l of linhas) {
    if (!l.data) continue;
    for (const s of siglasDoTexto(l.local)) {
      if (!estacaoPorSigla(s)) continue;
      (uso[s] ??= []).push({ data: iso(l.data), quem: l.quem, t: l.data.getTime() });
    }
  }
  return Object.fromEntries(Object.entries(uso).map(([s, v]) => [s, v.sort((a, b) => b.t - a.t).slice(0, 4).map(({ data, quem }) => ({ data, quem }))]));
}
