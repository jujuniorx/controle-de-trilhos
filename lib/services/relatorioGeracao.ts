import { aprendidoDoSetor, ensinar } from '@/lib/services/aprendizado';
import { chaveObservacao } from '@/lib/domain/fraseGerencial';
import { prisma } from '@/lib/db';
import { EQUIPES_GERACAO, ehMotivoGeracao, equipeDoLider, identificarEquipes, lerMotivoGeracao, type CargaLancada } from '@/lib/domain/geracaoMotivos';
import { mesesDasCargas, montarPerdasGeracao, montarRelatorioGeracao, type CargaGeracao, type MotivoGeracao, type PerdasGeracao, type RelatorioGeracao } from '@/lib/domain/relatorioGeracao';
import { dataQueVale, filtroDataQueVale } from '@/lib/domain/dataQueVale';
import { metasDoAno } from '@/lib/services/configuracao';
import { DATA_CORTE_REAL_SISTEMA } from '@/lib/services/relatorioSetor';
import { somarDias } from '@/lib/usina/diasUteis';

/** Até este dia os motivos foram conferidos (planilhas e grupo das equipes) e vêm gravados; depois são lidos do lançamento. */
export const MOTIVOS_CONFERIDOS_ATE = '2026-12-16';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00.000Z`);
const LIDERES = EQUIPES_GERACAO.flatMap((e) => (e.lider ? [{ lider: e.lider, equipe: e.codigo as string }] : []));

export interface DiaMotivoGeracao {
  data: string;
  equipe: string;
  motivo: MotivoGeracao | null;
  origem: 'conferido' | 'lancamento' | null;
  observacao: string | null;
  corteM: number;
  carregadoM: number;
  viaM: number;
}
export interface RecebimentoSemEquipe {
  id: string;
  data: string;
  origem: string | null;
  metros: number;
  /** Equipe identificada pela carreta lançada; null = não deu para saber. */
  sugerida: string | null;
}

/** Dias das equipes que estão em atividade, com o motivo gravado ou lido do lançamento. */
async function motivosDosDias(inicio: string, fim: string): Promise<DiaMotivoGeracao[]> {
  if (fim < inicio) return [];
  const faixa = { gte: dataBanco(inicio), lte: dataBanco(fim) };
  const [lancados, gravados, aprendido] = await Promise.all([
    prisma.geracaoDia.findMany({ where: { data: faixa }, select: { data: true, lider: true, corteM: true, observacao: true, carretas: { select: { carregamentoM: true, deixadaViaM: true } } } }),
    prisma.geracaoMotivoDia.findMany({ where: { data: faixa }, select: { data: true, equipe: true, motivo: true } }),
    aprendidoDoSetor('geracao'),
  ]);
  const doDia = new Map(lancados.map((l) => [`${iso(l.data)}|${equipeDoLider(l.lider)}`, l]));
  const escolha = new Map(gravados.map((g) => [`${iso(g.data)}|${g.equipe}`, g.motivo]));
  const saida: DiaMotivoGeracao[] = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) {
    for (const { equipe } of LIDERES) {
      const l = doDia.get(`${d}|${equipe}`);
      const g = escolha.get(`${d}|${equipe}`);
      const soma = (k: 'carregamentoM' | 'deixadaViaM') => (l?.carretas ?? []).reduce((a, c) => a + Number(c[k] ?? 0), 0);
      const base = { data: d, equipe, observacao: l?.observacao ?? null, corteM: Number(l?.corteM ?? 0), carregadoM: soma('carregamentoM'), viaM: soma('deixadaViaM') };
      const gravado = ehMotivoGeracao(g) ? g : null;
      // Ordem: escolha do dia, o que foi ensinado para essa observação, leitura pelas palavras.
      const ensinado = aprendido.get(chaveObservacao(base.observacao ?? ''))?.motivo;
      const motivo = gravado ?? (ehMotivoGeracao(ensinado) && base.carregadoM === 0 ? ensinado : lerMotivoGeracao(base));
      saida.push({ ...base, motivo, origem: gravado ? 'conferido' : motivo ? 'lancamento' : null });
    }
  }
  return saida;
}

/** Recebimentos da geração (tudo que não é trilho novo) a partir do corte do sistema, com a equipe informada ou identificada. */
async function recebidos(inicio: string, fim: string) {
  const de = inicio > DATA_CORTE_REAL_SISTEMA ? inicio : DATA_CORTE_REAL_SISTEMA;
  if (fim < de) return [];
  const [movs, dias] = await Promise.all([
    prisma.movimentacao.findMany({
      where: { tipo: 'RECEBIMENTO', grupos: { some: { tipoMaterial: { not: 'NOVO' } } }, ...filtroDataQueVale({ gte: dataBanco(de), lte: new Date(`${fim}T23:59:59Z`) }) },
      select: { id: true, tipo: true, origem: true, dataMovimentacao: true, dataCarregamento: true, equipeGeracao: true, grupos: { select: { tipoMaterial: true, metrosTotal: true, medicoes: { select: { quantidade: true } } } } },
    }),
    prisma.geracaoDia.findMany({ where: { data: { gte: dataBanco(somarDias(de, -1)), lte: dataBanco(somarDias(fim, 1)) } }, select: { data: true, lider: true, carretas: { select: { carregamentoM: true } } } }),
  ]);
  const lista = movs.map((m) => {
    const grupos = m.grupos.filter((g) => g.tipoMaterial !== 'NOVO');
    return {
      id: m.id,
      data: iso(dataQueVale(m)!),
      origem: m.origem,
      metros: grupos.reduce((a, g) => a + Number(g.metrosTotal), 0),
      barras: grupos.reduce((a, g) => a + g.medicoes.reduce((b, x) => b + x.quantidade, 0), 0),
      equipe: m.equipeGeracao === 'BRUNO' ? 'JEAN' : (m.equipeGeracao as string | null),
    };
  });
  const lancadas: CargaLancada[] = dias.flatMap((d) => d.carretas.filter((c) => Number(c.carregamentoM ?? 0) > 0).map((c) => ({ equipe: equipeDoLider(d.lider), data: iso(d.data), metros: Number(c.carregamentoM) })));
  const achadas = identificarEquipes(lista, lancadas);
  return lista.map((r) => ({ ...r, sugerida: r.equipe ? null : (achadas.get(r.id) ?? null) }));
}

export interface GeracaoDoPeriodo {
  relatorio: RelatorioGeracao;
  perdas: PerdasGeracao | null;
  /** Dias lidos do lançamento (depois do histórico conferido), do mais novo para o mais antigo. */
  dias: DiaMotivoGeracao[];
  semEquipe: RecebimentoSemEquipe[];
}

/** Relatório da geração do ano ou de um mês, até o último dia fechado. null = ano sem nada para mostrar. */
export async function geracaoDoPeriodo(p: { ano: number; mes: number | null; inicio: string; fim: string }, hoje: string): Promise<GeracaoDoPeriodo | null> {
  const fim = p.fim >= hoje ? somarDias(hoje, -1) : p.fim;
  if (fim < p.inicio) return null;
  const faixa = { gte: dataBanco(p.inicio), lte: dataBanco(fim) };
  const inicioLido = p.inicio > MOTIVOS_CONFERIDOS_ATE ? p.inicio : somarDias(MOTIVOS_CONFERIDOS_ATE, 1);
  const [historico, recs, vendas, metas, conferidos, lidos] = await Promise.all([
    prisma.geracaoCargaHistorico.findMany({ where: { data: faixa } }),
    recebidos(p.inicio, fim),
    prisma.vendaDiretaGeracao.findMany({ where: { data: faixa }, select: { data: true, turma: true, metros: true } }),
    metasDoAno(p.ano),
    p.inicio <= MOTIVOS_CONFERIDOS_ATE ? prisma.geracaoMotivoDia.findMany({ where: { data: { gte: dataBanco(p.inicio), lte: dataBanco(fim < MOTIVOS_CONFERIDOS_ATE ? fim : MOTIVOS_CONFERIDOS_ATE) } }, select: { data: true, equipe: true, motivo: true } }) : [],
    motivosDosDias(inicioLido, fim),
  ]);
  if (!historico.length && !recs.length && !vendas.length) return null;

  const cargas: CargaGeracao[] = [
    ...historico.map((c) => ({ equipe: c.equipe, local: c.local, data: iso(c.data), campo: Number(c.campoM), usina: Number(c.usinaM), barras: c.barras })),
    ...recs.flatMap((r) => (r.equipe || r.sugerida ? [{ equipe: (r.equipe ?? r.sugerida)!, local: r.origem ?? '', data: r.data, campo: r.metros, usina: r.metros, barras: r.barras }] : [])),
  ];
  // Meta de cada equipe no mês; o mês em andamento entra proporcional aos dias.
  const mesFim = Number(fim.slice(5, 7));
  const diasMesFim = new Date(Date.UTC(p.ano, mesFim, 0)).getUTCDate();
  const planos = Array.from({ length: mesFim }, (_, i) => i + 1).flatMap((mes) =>
    EQUIPES_GERACAO.filter((e) => !('metaAte' in e) || `${p.ano}-${String(mes).padStart(2, '0')}` <= e.metaAte).map((e) => ({ mes, equipe: e.codigo as string, plano: (metas.geracao.meses[mes - 1] ?? 0) * (mes === mesFim ? Number(fim.slice(8)) / diasMesFim : 1) })),
  );
  // Num mês só, as colunas são semanas: dias 1 a 7, 8 a 14, 15 a 21, 22 a 28 e o resto.
  const semanaDe = (data: string) => Math.min(5, Math.ceil(Number(data.slice(8)) / 7));
  const semanas = p.mes ? Array.from({ length: semanaDe(fim) }, (_, i) => (i === 4 && diasMesFim === 29 ? '29' : `${i * 7 + 1} a ${Math.min(i === 4 ? diasMesFim : (i + 1) * 7, diasMesFim)}`)) : null;
  const coluna = (data: string) => (semanas ? semanaDe(data) : Number(data.slice(5, 7)));
  const dados = semanas ? cargas.map((c) => ({ mes: coluna(c.data), equipe: c.equipe, plano: 0, real: c.usina })) : mesesDasCargas(cargas, planos);
  if (semanas) {
    for (const pl of planos.filter((x) => x.mes === mesFim)) {
      for (let d = 1; d <= Number(fim.slice(8)); d++) dados.push({ mes: Math.min(5, Math.ceil(d / 7)), equipe: pl.equipe, plano: pl.plano / Number(fim.slice(8)), real: 0 });
    }
  }
  // Trilho que ficou no trecho (venda direta) conta no volume da equipe, mas não é carga recebida.
  for (const v of vendas) dados.push({ mes: coluna(iso(v.data)), equipe: v.turma === 'BRUNO' ? 'JEAN' : v.turma, plano: 0, real: Number(v.metros) });

  const semEquipe = recs.filter((r) => !r.equipe).map(({ id, data, origem, metros, sugerida }) => ({ id, data, origem, metros, sugerida }));
  const fora = semEquipe.filter((r) => !r.sugerida);
  const nota = `Volumes medidos na usina, por carga, pela data de carregamento.${fora.length ? ` ${fora.length === 1 ? 'Uma carga sem equipe informada ficou' : `${fora.length} cargas sem equipe informada ficaram`} fora da conta.` : ''}`;
  const relatorio = montarRelatorioGeracao(dados, [], EQUIPES_GERACAO, { ...p, fim }, null, nota, cargas, 10, semanas);
  const diasMotivo = [...conferidos.map((c) => ({ data: iso(c.data), equipe: c.equipe, motivo: c.motivo })), ...lidos.map((d) => ({ data: d.data, equipe: d.equipe, motivo: d.motivo ?? 'SEM_REGISTRO' }))];
  return { relatorio, perdas: montarPerdasGeracao(diasMotivo, relatorio.equipes.map((e) => e.codigo), p.inicio, fim), dias: lidos.reverse(), semEquipe };
}

/** Metros gerados e meta de cada dia do ano (curva do RDE), com a mesma conta do relatório da geração. */
export async function geracaoPorDia(ano: number, fim: string): Promise<{ data: string; real: number; meta: number }[]> {
  const inicio = `${ano}-01-01`;
  const faixa = { gte: dataBanco(inicio), lte: dataBanco(fim) };
  const [historico, recs, vendas, metas] = await Promise.all([
    prisma.geracaoCargaHistorico.findMany({ where: { data: faixa }, select: { data: true, usinaM: true } }),
    recebidos(inicio, fim),
    prisma.vendaDiretaGeracao.findMany({ where: { data: faixa }, select: { data: true, metros: true } }),
    metasDoAno(ano),
  ]);
  const real = new Map<string, number>();
  const somar = (data: string, m: number) => real.set(data, (real.get(data) ?? 0) + m);
  for (const h of historico) somar(iso(h.data), Number(h.usinaM));
  for (const r of recs) if (r.equipe || r.sugerida) somar(r.data, r.metros);
  for (const v of vendas) somar(iso(v.data), Number(v.metros));
  const saida: { data: string; real: number; meta: number }[] = [];
  for (let d = inicio; d <= `${ano}-12-31`; d = somarDias(d, 1)) {
    const mes = Number(d.slice(5, 7));
    const equipes = EQUIPES_GERACAO.filter((e) => !('metaAte' in e) || d.slice(0, 7) <= e.metaAte).length;
    saida.push({ data: d, real: real.get(d) ?? 0, meta: ((metas.geracao.meses[mes - 1] ?? 0) * equipes) / new Date(Date.UTC(ano, mes, 0)).getUTCDate() });
  }
  return saida;
}

/** Dias fechados dos últimos 45 sem motivo na geração (aviso da tela inicial). */
export async function diasGeracaoSemMotivo(hoje: string): Promise<{ quantos: number; ano: string }> {
  const inicio = [somarDias(hoje, -45), somarDias(MOTIVOS_CONFERIDOS_ATE, 1)].sort().at(-1)!;
  const faltam = (await motivosDosDias(inicio, somarDias(hoje, -1))).filter((d) => !d.motivo);
  return { quantos: faltam.length, ano: (faltam[0]?.data ?? hoje).slice(0, 4) };
}

/** Grava o motivo escolhido. null volta para a leitura do lançamento. */
export async function salvarMotivoGeracao(data: string, equipe: string, motivo: MotivoGeracao | null, autor: string): Promise<void> {
  const chave = { data_equipe: { data: dataBanco(data), equipe } };
  if (!motivo) {
    const antes = await prisma.geracaoDia.findMany({ where: { data: dataBanco(data) }, select: { lider: true, observacao: true } });
    await ensinar('geracao', antes.find((l) => equipeDoLider(l.lider) === equipe)?.observacao, { motivo: null }, autor);
    await prisma.geracaoMotivoDia.deleteMany({ where: { data: dataBanco(data), equipe } });
    return;
  }
  const lancados = await prisma.geracaoDia.findMany({ where: { data: dataBanco(data) }, select: { lider: true, observacao: true } });
  await ensinar('geracao', lancados.find((l) => equipeDoLider(l.lider) === equipe)?.observacao, { motivo }, autor);
  await prisma.geracaoMotivoDia.upsert({ where: chave, update: { motivo, fonte: 'ESCOLHA', atualizadoPor: autor }, create: { data: dataBanco(data), equipe, motivo, fonte: 'ESCOLHA', atualizadoPor: autor } });
}
