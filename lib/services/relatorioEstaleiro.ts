import { aprendidoDoSetor, ensinar } from '@/lib/services/aprendizado';
import { chaveObservacao } from '@/lib/domain/fraseGerencial';
import { prisma } from '@/lib/db';
import { ehCausaEstaleiro, type CausaEstaleiro, type Manutencao, type Parada } from '@/lib/domain/estaleiroCausas';
import { ehFeriadoNacional } from '@/lib/domain/lerMotivo';
import { abaixoDaMeta, apurarDias, montarRelatorioEstaleiro, type DiaApurado, type DiaLancado, type RelatorioEstaleiro } from '@/lib/domain/relatorioEstaleiro';
import { metasDoAno } from '@/lib/services/configuracao';
import { conjuntoFeriados, ehDiaUtil, somarDias } from '@/lib/usina/diasUteis';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00.000Z`);

/** Paradas guardadas como texto JSON em cada hora da Produção. Linha estragada não derruba o relatório. */
function lerParadas(json: string): Parada[] {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.map((p) => ({ minutos: Number(p?.minutos) || 0, descricao: typeof p?.descricao === 'string' ? p.descricao : null })) : [];
  } catch {
    return [];
  }
}

async function lancamentos(inicio: string, fim: string): Promise<DiaLancado[]> {
  const faixa = { gte: dataBanco(inicio), lte: dataBanco(fim) };
  const [estaleiro, observacoes, producao, gravados, aprendido] = await Promise.all([
    prisma.estaleiroDia.findMany({ where: { data: faixa }, select: { data: true, soldas: true, cortes: true } }),
    prisma.observacaoSetorDia.findMany({ where: { data: faixa, setor: 'estaleiro' }, select: { data: true, texto: true } }),
    prisma.producaoDia.findMany({ where: { data: faixa }, select: { data: true, linhas: { select: { paradas: true } } } }),
    prisma.estaleiroMotivoDia.findMany({ where: { data: faixa }, select: { data: true, motivo: true, manutencao: true } }),
    aprendidoDoSetor('estaleiro'),
  ]);
  const mapa = new Map<string, DiaLancado>();
  const pegar = (d: Date) => {
    const data = iso(d);
    const atual = mapa.get(data) ?? { data, soldas: null, cortes: null, observacao: null, paradas: [], gravado: null };
    mapa.set(data, atual);
    return atual;
  };
  for (const e of estaleiro) Object.assign(pegar(e.data), { soldas: e.soldas, cortes: e.cortes });
  for (const o of observacoes) pegar(o.data).observacao = o.texto;
  for (const p of producao) pegar(p.data).paradas = p.linhas.flatMap((l) => lerParadas(l.paradas));
  for (const g of gravados) {
    pegar(g.data).gravado = {
      motivo: ehCausaEstaleiro(g.motivo) ? g.motivo : null,
      manutencao: g.manutencao === 'PROGRAMADA' || g.manutencao === 'CORRETIVA' ? (g.manutencao as Manutencao) : null,
    };
  }
  // Sem escolha no dia, vale o que foi ensinado para a mesma observação.
  for (const dia of mapa.values()) {
    const a = aprendido.get(chaveObservacao(dia.observacao ?? ''));
    if (!a || dia.gravado?.motivo || !ehCausaEstaleiro(a.motivo)) continue;
    dia.gravado = { motivo: a.motivo, manutencao: dia.gravado?.manutencao ?? null };
  }
  return [...mapa.values()];
}

export async function apurar(ano: number, inicio: string, fim: string): Promise<DiaApurado[]> {
  const [lancados, metas] = await Promise.all([lancamentos(inicio, fim), metasDoAno(ano)]);
  const feriados = conjuntoFeriados();
  return apurarDias(ano, lancados, { meses: metas.estaleiro.meses, desafio: metas.estaleiro.desafioMeses }, (d) => ehDiaUtil(d, feriados) && !ehFeriadoNacional(d));
}

/** Soldas e meta de cada dia do ano (curva do RDE). A meta cai só nos dias de escala, como no relatório do estaleiro. */
export async function estaleiroPorDia(ano: number): Promise<{ data: string; real: number; meta: number }[]> {
  return (await apurar(ano, `${ano}-01-01`, `${ano}-12-31`)).map((d) => ({ data: d.data, real: d.soldas, meta: d.meta }));
}

export interface EstaleiroDoPeriodo {
  relatorio: RelatorioEstaleiro;
  /** Dias de escala abaixo da meta, do mais novo para o mais antigo, para conferir a causa. */
  causas: DiaApurado[];
}

/**
 * Relatório do estaleiro do ano (ou de um mês). O dia de hoje só entra depois de fechado, senão a produção
 * ainda em andamento apareceria como perda. Sem meta cadastrada no ano, devolve null (vale o relatório simples).
 */
export async function estaleiroDoPeriodo(p: { ano: number; mes: number | null; inicio: string; fim: string }, hoje: string): Promise<EstaleiroDoPeriodo | null> {
  const fim = p.fim >= hoje ? somarDias(hoje, -1) : p.fim;
  if (fim < p.inicio) return null;
  const dias = await apurar(p.ano, `${p.ano}-01-01`, `${p.ano}-12-31`);
  if (!dias.some((d) => d.meta > 0) || !dias.some((d) => d.lancado && d.data <= fim && d.data >= p.inicio)) return null;
  return {
    relatorio: montarRelatorioEstaleiro(dias, { ...p, fim }),
    causas: dias.filter((d) => d.data >= p.inicio && d.data <= fim && abaixoDaMeta(d)).reverse(),
  };
}

/** Quantos dias já fechados dos últimos 45 estão sem causa (aviso da tela inicial). */
export async function diasSemCausa(hoje: string): Promise<{ quantos: number; mes: string | null }> {
  const fim = somarDias(hoje, -1);
  const inicio = somarDias(hoje, -45);
  const anos = [...new Set([Number(inicio.slice(0, 4)), Number(fim.slice(0, 4))])];
  const dias = (await Promise.all(anos.map((a) => apurar(a, inicio, fim)))).flat();
  const faltam = dias.filter((d) => d.data >= inicio && d.data <= fim && abaixoDaMeta(d) && !d.motivo);
  return { quantos: faltam.length, mes: faltam[0]?.data ?? null };
}

/** O que o cartão do dia precisa: meta do dia, causa gravada e paradas da Produção. */
export async function causaDoDia(data: string) {
  const inicio = `${data.slice(0, 8)}01`;
  const fim = `${data.slice(0, 8)}31`;
  const ultimo = iso(new Date(Date.UTC(Number(data.slice(0, 4)), Number(data.slice(5, 7)), 0)));
  const ano = Number(data.slice(0, 4));
  const [lancados, dias] = await Promise.all([lancamentos(data, data), apurar(ano, inicio, fim < ultimo ? fim : ultimo)]);
  return { meta: dias.find((d) => d.data === data)?.meta ?? 0, gravado: lancados[0]?.gravado?.motivo ?? null, paradas: lancados[0]?.paradas ?? [] };
}

/** Grava a causa escolhida. `null` volta para a leitura automática. */
export async function salvarCausaEstaleiro(data: string, motivo: CausaEstaleiro | null, autor: string): Promise<void> {
  const d = dataBanco(data);
  const obs = await prisma.observacaoSetorDia.findMany({ where: { data: d, setor: 'estaleiro' }, select: { texto: true } });
  await ensinar('estaleiro', obs[0]?.texto, { motivo }, autor);
  await prisma.estaleiroMotivoDia.upsert({
    where: { data: d },
    update: { motivo, fonte: 'ESCOLHA', atualizadoPor: autor },
    create: { data: d, motivo, fonte: 'ESCOLHA', atualizadoPor: autor },
  });
}
