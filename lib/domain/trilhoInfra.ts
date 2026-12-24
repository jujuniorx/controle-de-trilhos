/**
 * Trilho infra: trilho da serra que a via pediu para deixar no trecho. Conta na meta de recolhimento, mas não conta
 * na geração. Pode vir de duas formas: a linha da geração marcada como infra (deixado na via) ou o lançamento avulso.
 * Puro, sem banco.
 */
const num = (v: unknown) => Number(v ?? 0);
const r2 = (v: number) => Math.round(v * 100) / 100;

export interface LancamentoInfra {
  data: string; // AAAA-MM-DD
  barras: number;
  metros: number;
  sub: string | null;
  km: string | null;
  ativo: string | null;
  equipe: string | null;
  observacao: string | null;
}

/** Quanto a linha soma na geração: a marcada como infra não soma nada. */
export function contaNaGeracao(c: { quantidade?: unknown; carregamentoM?: unknown; deixadaViaM?: unknown; infra?: boolean | null }) {
  if (c.infra) return { carregamentoM: 0, deixadaViaM: 0, quantidade: 0 };
  return { carregamentoM: num(c.carregamentoM), deixadaViaM: num(c.deixadaViaM), quantidade: num(c.quantidade) };
}

/** Metros da geração (carregado + deixado na via, sem o trilho infra). */
export function metrosGeracao(carretas: Parameters<typeof contaNaGeracao>[0][]): number {
  return r2(carretas.reduce((t, c) => { const v = contaNaGeracao(c); return t + v.carregamentoM + v.deixadaViaM; }, 0));
}

/** Motivo para não gravar uma linha marcada como infra; null = pode gravar. */
export function erroInfra(c: { infra: boolean; quantidade: number | null; carregamentoM: number | null; deixadaViaM: number | null }): string | null {
  if (!c.infra) return null;
  if (c.carregamentoM != null) return 'Lance o trilho infra numa linha separada do carregamento.';
  if (!c.deixadaViaM) return 'No trilho infra, informe os metros em "Deixado na via".';
  if (!c.quantidade) return 'No trilho infra, informe a quantidade de barras.';
  return null;
}

export function lancamentosDaGeracao(
  dias: { data: string; lider: string; observacao?: string | null; carretas: { quantidade?: unknown; deixadaViaM?: unknown; infra?: boolean | null; sub?: string | null; km?: string | null }[] }[],
): LancamentoInfra[] {
  return dias.flatMap((d) =>
    d.carretas
      .filter((c) => c.infra)
      .map((c) => ({ data: d.data, barras: num(c.quantidade), metros: num(c.deixadaViaM), sub: c.sub ?? null, km: c.km ?? null, ativo: null, equipe: d.lider, observacao: null })),
  );
}

export function metrosManual(barras: number, metros: unknown, metrosPorBarra: number): number {
  return metros == null ? r2(barras * metrosPorBarra) : Number(metros);
}

export interface FolhaInfra {
  dias: { data: string; barras: number; metros: number; linhas: LancamentoInfra[] }[];
  total: { barras: number; metros: number };
}

const soma = (l: LancamentoInfra[]) => ({ barras: l.reduce((t, x) => t + x.barras, 0), metros: r2(l.reduce((t, x) => t + x.metros, 0)) });
/** Ordena pelo primeiro km do texto ("97+500" vem antes de "102+450"). */
const posicao = (km: string | null) => { const m = /(\d+)\s*\+\s*(\d+)/.exec(km ?? ''); return m ? Number(m[1]) * 1000 + Number(m[2]) : Number.MAX_SAFE_INTEGER; };

export function montarFolhaInfra(lancamentos: LancamentoInfra[]): FolhaInfra {
  const datas = [...new Set(lancamentos.map((l) => l.data))].sort();
  const dias = datas.map((data) => {
    const linhas = lancamentos.filter((l) => l.data === data).sort((a, b) => posicao(a.km) - posicao(b.km) || (a.km ?? '').localeCompare(b.km ?? ''));
    return { data, ...soma(linhas), linhas };
  });
  return { dias, total: soma(lancamentos) };
}
