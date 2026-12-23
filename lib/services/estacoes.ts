import { prisma } from '@/lib/db';
import { estacaoPorSigla, siglasDoTexto } from '@/lib/domain/estacoes';

/** Siglas usadas nos lançamentos dos últimos 120 dias, da mais recente para a mais antiga (topo da lista dos campos de local). */
export async function siglasUsadas(max = 12): Promise<string[]> {
  const data = { gte: new Date(Date.now() - 120 * 86_400_000) };
  const [caminhoes, geracao, vagoes] = await Promise.all([
    prisma.caminhaoSoldaDia.groupBy({ by: ['local'], where: { data, local: { not: null } }, _max: { data: true } }),
    prisma.geracaoDia.groupBy({ by: ['local'], where: { data, local: { not: null } }, _max: { data: true } }),
    prisma.movimentacao.groupBy({ by: ['destino'], where: { tipoTransporte: 'VAGAO', dataMovimentacao: data, destino: { not: null } }, _max: { dataMovimentacao: true } }),
  ]);
  const ultima = new Map<string, number>();
  const somar = (local: string | null, d: Date | null) => {
    for (const s of siglasDoTexto(local)) if (/^[A-Z]{3}$/.test(s)) ultima.set(s, Math.max(ultima.get(s) ?? 0, d?.getTime() ?? 0));
  };
  for (const c of caminhoes) somar(c.local, c._max.data);
  for (const g of geracao) somar(g.local, g._max.data);
  for (const v of vagoes) somar(v.destino, v._max.dataMovimentacao);
  return [...ultima].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max).map(([s]) => s);
}

/**
 * Sub → estações já usadas com ela (mais usadas primeiro), para o Pátio achar a estação pelo km do papel da carga.
 * Vem dos recebimentos em que o Pátio confirmou a estação e dos lançamentos da geração (sub + local do dia).
 */
export async function paresSubEstacao(): Promise<Record<string, string[]>> {
  const [recebimentos, geracao] = await Promise.all([
    prisma.movimentacao.findMany({ where: { subTrecho: { not: null }, estacao: { not: null } }, select: { subTrecho: true, estacao: true } }),
    prisma.geracaoDia.findMany({ where: { sub: { not: null }, local: { not: null } }, select: { sub: true, local: true } }),
  ]);
  const contagem = new Map<string, Map<string, number>>();
  const somar = (sub: string | null, local: string | null, peso: number) => {
    const s = (sub ?? '').trim();
    if (!s) return;
    for (const sigla of siglasDoTexto(local)) {
      if (!estacaoPorSigla(sigla)) continue;
      const m = contagem.get(s) ?? new Map<string, number>();
      m.set(sigla, (m.get(sigla) ?? 0) + peso);
      contagem.set(s, m);
    }
  };
  // O que o Pátio confirmou vale mais que o local lançado na geração.
  for (const r of recebimentos) somar(r.subTrecho, r.estacao, 3);
  for (const g of geracao) somar(g.sub, g.local, 1);
  return Object.fromEntries([...contagem].map(([sub, m]) => [sub, [...m].sort((a, b) => b[1] - a[1]).map(([s]) => s)]));
}
