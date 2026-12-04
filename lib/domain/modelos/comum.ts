/**
 * Pedaços que os adaptadores de cada setor repetem: subtítulo com a data do último lançamento,
 * rótulos das linhas (mês ou dia) e a data de geração do rodapé.
 */
import type { RelatorioSetor, LinhaRelatorio } from '@/lib/services/relatorioSetor';
import { COR_BARRA, MESES_LONGOS_CAP } from '@/lib/domain/tokensRelatorio';
import { dataBr, diaDoAno, fimDoMes, formatarBarra, formatarNumero, type Calor, type PontoCurva, type Unidade } from '@/lib/domain/modeloRelatorio';
import { diaDoPontoNoMes, passoRedondo } from '@/lib/domain/curvaAno';

/** Os gráficos são por mês quando o período é o ano inteiro e por dia quando é um mês. */
export const porMesDe = (r: RelatorioSetor) => !r.periodo.mes;

/** Período e, entre parênteses, até a data do último lançamento (ex.: "Ano de 2026 (até 30/11/2026)"). */
export function subtituloDoPeriodo(r: RelatorioSetor): string {
  const base = r.periodo.rotulo.replace(/ \(até .*\)$/, '');
  return r.ultimoLancamento ? `${base} (até ${dataBr(r.ultimoLancamento)})` : base;
}

export const nomeCompletoDaLinha = (l: LinhaRelatorio, porMes: boolean) => (porMes ? MESES_LONGOS_CAP[Number(l.chave) - 1] : l.rotulo);
export const nomeCurtoDaLinha = (l: LinhaRelatorio, porMes: boolean) => (porMes ? l.rotulo.slice(0, 3) : l.chave);

export interface ContextoModelo {
  /** Hoje em São Paulo (AAAA-MM-DD): entra na conta da meta de hoje e na data de geração. */
  hoje: string;
  observacao?: string | null;
}

export const geradoEmDe = (ctx: ContextoModelo) => dataBr(ctx.hoje);

// ─── Peças que os adaptadores montam do mesmo jeito ─────────────────────────────────────────────


type Valor = (i: number) => number;

/** Acumulado até o último dia com dado: no mês do corte vai até o dia do corte; mês futuro não entra. */
export function serieAteOCorte(r: RelatorioSetor, valor: Valor): PontoCurva[] {
  const ano = r.periodo.ano;
  let acum = 0;
  const pontos: PontoCurva[] = [{ dia: 0, valor: 0 }];
  r.linhas.forEach((l, i) => {
    const mes = Number(l.chave);
    const dia = diaDoPontoNoMes(ano, mes, r.periodo.fim);
    if (dia === null) return;
    acum += valor(i);
    pontos.push({ dia: diaDoAno(ano, mes, dia), valor: acum });
  });
  return pontos;
}

/** Acumulado que fecha no último dia de cada mês (plano, enviado, meta). */
export function serieNoFimDoMes(r: RelatorioSetor, valor: Valor): PontoCurva[] {
  const ano = r.periodo.ano;
  let acum = 0;
  return [{ dia: 0, valor: 0 }, ...r.linhas.map((l, i) => {
    acum += valor(i);
    return { dia: fimDoMes(ano, Number(l.chave)), valor: acum };
  })];
}

/** Topo e passo do eixo da curva: cabe o maior valor com folga, com o passo pedido (ou um redondo). */
export function eixoDaCurva(maximo: number, passoPedido?: number): { topo: number; passo: number } {
  const m = Math.max(1, maximo);
  const passo = passoPedido ?? passoRedondo((m * 5) / 6);
  return { topo: Math.ceil((m * 1.06) / passo) * passo, passo };
}

/** Linha (mês ou dia) com o maior valor, ou null se tudo for zero. */
export function melhorDaSerie(r: RelatorioSetor, valor: Valor): { i: number; v: number } | null {
  let melhor: { i: number; v: number } | null = null;
  r.linhas.forEach((_, i) => {
    const v = valor(i);
    if (v > 0 && (!melhor || v > melhor.v)) melhor = { i, v };
  });
  return melhor;
}

/** Nome do período no cartão "Melhor período": mês por extenso, ou o dia/mês (ex.: 12/11). */
export const nomeDoMelhor = (r: RelatorioSetor, i: number | undefined) =>
  i === undefined ? '—' : porMesDe(r) ? MESES_LONGOS_CAP[Number(r.linhas[i].chave) - 1] : r.linhas[i].rotulo;

/** Cartão por unidade com uma barra azul por mês (ou dia) e a escala própria. */
export function unidadeSimples(r: RelatorioSetor, nome: string, resumo: string, valor: Valor): Unidade {
  const porMes = porMesDe(r);
  return {
    nome,
    resumo,
    barras: r.linhas.map((l, i) => ({ rotulo: nomeCompletoDaLinha(l, porMes), curto: nomeCurtoDaLinha(l, porMes), bom: valor(i), ruim: 0 })),
  };
}

export const LEGENDA_SO_AZUL = (rotulo: string) => [{ rotulo, cor: COR_BARRA }];

/** Mapa de calor de volume (azul) a partir de colunas e valores já prontos; "—" onde a unidade não operou. */
export function calorDeVolumeGenerico(titulo: string, colunas: string[], linhas: { nome: string; valores: number[] }[], unidade: string): Calor {
  const maior = Math.max(1, ...linhas.flatMap((l) => l.valores));
  const intens = [0, 0.25, 0.5, 0.75, 1];
  return {
    titulo,
    colunas,
    linhas: linhas.map((l) => ({
      nome: l.nome,
      celulas: l.valores.map((v) => (v <= 0 ? null : { texto: formatarBarra(v, 0), intensidade: v / maior, escuro: v / maior >= 0.6 })),
    })),
    escala: 'volume',
    legenda: { intensidades: intens, rotulos: intens.map((t) => formatarBarra(maior * t, 0)), texto: `quanto mais azul, mais ${unidade}` },
  };
}

/** Mapa de calor de volume de um RelatorioSetor: cada linha é uma unidade. */
export function calorDeVolume(r: RelatorioSetor, titulo: string, linhas: { nome: string; valor: Valor }[], unidade: string): Calor {
  const porMes = porMesDe(r);
  return calorDeVolumeGenerico(
    titulo,
    r.linhas.map((l) => nomeCurtoDaLinha(l, porMes)),
    linhas.map((l) => ({ nome: l.nome, valores: r.linhas.map((_, i) => l.valor(i)) })),
    unidade,
  );
}

export const mediaPorPeriodo = (r: RelatorioSetor) => (total: number) => (r.linhas.length ? total / r.linhas.length : 0);
export const porPeriodo = (r: RelatorioSetor) => (porMesDe(r) ? 'mês' : 'dia');
export { formatarNumero };
