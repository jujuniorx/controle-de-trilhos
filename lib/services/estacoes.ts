import { prisma } from '@/lib/db';
import { estacaoPorSigla, siglasDoTexto } from '@/lib/domain/estacoes';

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
