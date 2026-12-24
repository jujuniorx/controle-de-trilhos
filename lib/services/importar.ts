import ExcelJS from 'exceljs';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { chaveItem, itemDe, type ItemImportado } from '@/lib/domain/importar/tipos';
import type { AbaLida } from '@/lib/domain/importar/planilha';
import { descargasDoDia, localDoTrilheiro } from '@/lib/domain/cicloTrilheiro';
import { lerMotivo } from '@/lib/domain/lerMotivo';
import { fraseDoRelatorio, type SetorObs } from '@/lib/domain/aprendizado';
import { chaveObservacao } from '@/lib/domain/fraseGerencial';
import { frasesAprendidas } from '@/lib/services/aprendizado';
import { salvarObservacaoSetor } from '@/lib/services/observacaoSetor';
import { salvarCaminhao, salvarComposicao, salvarEstaleiroDia, salvarGeracaoDia, salvarTrilheiroDoDia } from '@/lib/services/usina';

const dataBanco = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Valor de uma célula do Excel: fórmula vale o resultado, texto formatado vira texto. */
function valor(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date || typeof v !== 'object') return v;
  if ('result' in v) return valor(v.result as ExcelJS.CellValue);
  if ('richText' in v) return v.richText.map((t) => t.text).join('');
  if ('text' in v) return v.text;
  return null;
}

export async function abasDaPlanilha(arquivo: ArrayBuffer): Promise<AbaLida[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(arquivo);
  return wb.worksheets
    .filter((ws) => /^(al[eé]cio|jean|bruno|reginaldo|w6[12]|e4[026])$/i.test(ws.name.trim()))
    .map((ws) => {
      const linhas: unknown[][] = [];
      ws.eachRow({ includeEmpty: false }, (row, n) => {
        if (n > 1500) return;
        linhas.push(Array.from({ length: Math.min(ws.columnCount, 20) }, (_, i) => valor(row.getCell(i + 1).value)));
      });
      return { nome: ws.name.trim(), linhas };
    });
}

export interface CampoComparado {
  campo: string;
  novo: string;
  atual: string | null;
}
export interface LinhaConferencia {
  chave: string;
  item: ItemImportado;
  situacao: 'novo' | 'diferente' | 'igual';
  campos: CampoComparado[];
  /** Como a observação sai no relatório. */
  frase: string | null;
}

type Valores = Record<string, unknown>;
const SETOR_OBS: Record<ItemImportado['tipo'], SetorObs> = { estaleiro: 'estaleiro', caminhao: 'caminhao', serra: 'serra', geracao: 'geracao', trilheiro: 'trilheiros' };
const ROTULOS: Record<string, string> = { soldas: 'Soldas', cortes: 'Cortes', reprovadas: 'Reprovadas', barras: 'Barras', jacares: 'Jacarés', local: 'Local', corteM: 'Corte (m)', carregamentoM: 'Carregado (m)', deixadaViaM: 'Na via (m)', quantidade: 'Barras', observacao: 'Observação' };

const vazio = (v: unknown) => v === null || v === undefined || v === '';
const mostrar = (v: unknown) => (typeof v === 'number' ? v.toLocaleString('pt-BR') : String(v));
const igual = (a: unknown, b: unknown) => (typeof a === 'number' ? Number(b) === a && !vazio(b) : chaveObservacao(String(a)) === chaveObservacao(String(b ?? '')));

/** Só os campos que a mensagem ou a planilha informou (o que veio vazio nunca apaga o que já existe). */
function informados(i: ItemImportado): Valores {
  const soma = (k: 'quantidade' | 'carregamentoM' | 'deixadaViaM') => {
    if (i.tipo !== 'geracao') return null;
    const v = i.carretas.map((c) => c[k]).filter((x): x is number => x !== null);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100 : null;
  };
  const bruto: Valores =
    i.tipo === 'estaleiro' ? { soldas: i.soldas, cortes: i.cortes }
    : i.tipo === 'caminhao' ? { soldas: i.soldas, reprovadas: i.reprovadas }
    : i.tipo === 'serra' ? { barras: i.barras, jacares: i.jacares }
    : i.tipo === 'geracao' ? { local: i.local, corteM: i.corteM, quantidade: soma('quantidade'), carregamentoM: soma('carregamentoM'), deixadaViaM: soma('deixadaViaM') }
    : { barras: i.barras, local: localDoTrilheiro(i.local) };
  return Object.fromEntries(Object.entries({ ...bruto, observacao: i.observacao }).filter(([, v]) => !vazio(v)));
}

/** O que já está no sistema para cada item importado. null = nada lançado. */
async function atuais(itens: ItemImportado[]): Promise<Map<string, Valores>> {
  const saida = new Map<string, Valores>();
  if (!itens.length) return saida;
  const datas = [...new Set(itens.map((i) => i.data))].map(dataBanco);
  const onde = { data: { in: datas } };
  const [est, obsEst, cam, comp, ger, tril] = await Promise.all([
    prisma.estaleiroDia.findMany({ where: onde }),
    prisma.observacaoSetorDia.findMany({ where: { ...onde, setor: 'estaleiro' } }),
    prisma.caminhaoSoldaDia.findMany({ where: onde }),
    prisma.composicaoDia.findMany({ where: onde }),
    prisma.geracaoDia.findMany({ where: onde, include: { carretas: true } }),
    prisma.trilheiroDia.findMany({ where: onde }),
  ]);
  const por = (chave: string, v: Valores) => saida.set(chave, { ...saida.get(chave), ...v });
  for (const e of est) por(`estaleiro|${iso(e.data)}|estaleiro`, { soldas: e.soldas, cortes: e.cortes });
  for (const o of obsEst) por(`estaleiro|${iso(o.data)}|estaleiro`, { observacao: o.texto });
  for (const c of cam) por(`caminhao|${iso(c.data)}|${c.caminhao}`, { soldas: c.producaoDiaria, reprovadas: c.perdaDiaria, observacao: c.observacao });
  for (const c of comp) por(`serra|${iso(c.data)}|${c.ativo}`, { barras: c.barras, jacares: c.jacares, observacao: c.observacao });
  for (const g of ger) {
    const soma = (f: (c: (typeof g.carretas)[number]) => unknown) => Math.round(g.carretas.reduce((a, c) => a + Number(f(c) ?? 0), 0) * 100) / 100;
    por(`geracao|${iso(g.data)}|${g.lider}`, { local: g.local, corteM: g.corteM === null ? null : Number(g.corteM), quantidade: soma((c) => c.quantidade), carregamentoM: soma((c) => c.carregamentoM), deixadaViaM: soma((c) => c.deixadaViaM), observacao: g.observacao });
  }
  // Trilheiro: as barras gravadas são o acumulado do giro; aqui interessa o que foi descarregado no dia.
  for (const t of tril) {
    let barras: number | null = null;
    if (t.descarregadas !== null) {
      const anterior = t.boEm
        ? await prisma.trilheiroDia.findFirst({ where: { trilheiro: t.trilheiro, boEm: t.boEm, data: { lt: t.data }, descarregadas: { not: null } }, orderBy: { data: 'desc' }, select: { descarregadas: true } })
        : null;
      barras = descargasDoDia(anterior?.descarregadas ?? 0, [t.descarregadas])[0];
    }
    por(`trilheiro|${iso(t.data)}|${t.trilheiro}`, { barras, local: t.local, observacao: t.observacao });
  }
  return saida;
}

export async function conferir(itens: ItemImportado[]): Promise<LinhaConferencia[]> {
  const setores: SetorObs[] = ['estaleiro', 'caminhao', 'serra', 'geracao', 'trilheiros'];
  const [antes, ...frases] = await Promise.all([atuais(itens), ...setores.map((s) => frasesAprendidas(s))]);
  const doSetor = Object.fromEntries(setores.map((s, k) => [s, frases[k]]));
  return itens
    .map((item) => {
      const chave = chaveItem(item);
      const atual = antes.get(chave);
      const novos = informados(item);
      // Observação já escrita no sistema não é trocada pela da mensagem.
      if (atual && !vazio(atual.observacao)) delete novos.observacao;
      const campos = Object.entries(novos)
        .filter(([k, v]) => !atual || !igual(v, atual[k]))
        // Zero onde não havia nada não muda o número do dia.
        .filter(([k, v]) => !(v === 0 && atual && vazio(atual[k])))
        .map(([k, v]) => ({ campo: ROTULOS[k] ?? k, novo: mostrar(v), atual: atual && !vazio(atual[k]) ? mostrar(atual[k]) : null }));
      const temAlgo = !!atual && Object.values(atual).some((v) => !vazio(v));
      const situacao = !campos.length ? ('igual' as const) : temAlgo ? ('diferente' as const) : ('novo' as const);
      return { chave, item, situacao, campos, frase: novos.observacao ? fraseDoRelatorio(String(novos.observacao), doSetor[SETOR_OBS[item.tipo]]).frase : null };
    })
    .sort((a, b) => b.item.data.localeCompare(a.item.data) || itemDe(a.item).localeCompare(itemDe(b.item)));
}

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(dataBanco(s).getTime()) && iso(dataBanco(s)) === s);
const n = z.number().min(0).max(999_999).nullable();
const int = z.number().int().min(0).max(999_999).nullable();
const t = z.string().max(500).nullable();
export const itemSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('estaleiro'), data, soldas: int, cortes: int, observacao: t }),
  z.object({ tipo: z.literal('caminhao'), data, caminhao: z.enum(['CW01', 'CW02', 'CW03']), soldas: int, reprovadas: int, observacao: t }),
  z.object({ tipo: z.literal('serra'), data, ativo: z.enum(['W61', 'W62']), barras: int, jacares: int, observacao: t }),
  z.object({
    tipo: z.literal('geracao'), data, lider: z.enum(['ALECIO', 'BRUNO', 'REGINALDO']), local: z.string().max(60).nullable(), corteM: n, observacao: t,
    carretas: z.array(z.object({ perfis: z.array(z.string().max(10)).max(8), quantidade: int, carregamentoM: n, deixadaViaM: n })).max(30),
  }),
  z.object({ tipo: z.literal('trilheiro'), data, trilheiro: z.enum(['E40', 'E42', 'E46']), barras: z.number().int().min(0).max(100).nullable(), local: z.string().max(60).nullable(), observacao: t }),
]);

/** Salvo, mas sem as barras: o trilheiro ainda não tem B.O. lançado no giro. */
const SEM_BO = 'sem-bo';

async function gravarItem(i: ItemImportado): Promise<string | null> {
  const dia = dataBanco(i.data);
  if (i.tipo === 'estaleiro') {
    const a = await prisma.estaleiroDia.findUnique({ where: { data: dia } });
    if (i.soldas !== null || i.cortes !== null) await salvarEstaleiroDia(i.data, i.soldas ?? a?.soldas ?? null, i.cortes ?? a?.cortes ?? null);
    const jaEscrita = await prisma.observacaoSetorDia.findFirst({ where: { data: dia, setor: 'estaleiro' } });
    if (i.observacao && !jaEscrita?.texto) await salvarObservacaoSetor(i.data, 'estaleiro', i.observacao);
  } else if (i.tipo === 'caminhao') {
    const a = await prisma.caminhaoSoldaDia.findUnique({ where: { data_caminhao: { data: dia, caminhao: i.caminhao } } });
    await salvarCaminhao(i.data, i.caminhao, {
      local: a?.local ?? null,
      sub: a?.sub ?? null,
      inicioMacro1: a?.inicioMacro1 ?? null,
      terminoMacro9: a?.terminoMacro9 ?? null,
      producaoDiaria: i.soldas ?? a?.producaoDiaria ?? null,
      perdaDiaria: i.reprovadas ?? a?.perdaDiaria ?? null,
      observacao: a?.observacao ?? i.observacao,
    });
  } else if (i.tipo === 'serra') {
    const a = await prisma.composicaoDia.findUnique({ where: { data_ativo: { data: dia, ativo: i.ativo } } });
    await salvarComposicao(i.data, i.ativo, i.barras ?? a?.barras ?? null, i.jacares ?? a?.jacares ?? null, a?.observacao ?? i.observacao);
  } else if (i.tipo === 'geracao') {
    const a = await prisma.geracaoDia.findUnique({ where: { data_lider: { data: dia, lider: i.lider } }, include: { carretas: { orderBy: { ordem: 'asc' } } } });
    const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
    // Carretas da planilha substituem as do dia; sub e km digitados à mão continuam, na mesma ordem.
    const carretas = i.carretas.length
      ? i.carretas.map((c, k) => {
          // A marca de trilho infra (com sub e km) acompanha a linha de mesma metragem deixada na via.
          const infra = c.carregamentoM === null ? a?.carretas.find((x) => x.infra && num(x.deixadaViaM) === c.deixadaViaM) : undefined;
          return infra ? { ...c, infra: true, sub: infra.sub, km: infra.km } : { ...c, sub: a?.carretas[k]?.sub ?? null, km: a?.carretas[k]?.km ?? null };
        })
      : (a?.carretas ?? []).map((c) => ({ perfis: c.perfis, quantidade: c.quantidade, carregamentoM: num(c.carregamentoM), deixadaViaM: num(c.deixadaViaM), sub: c.sub, km: c.km, infra: c.infra }));
    await salvarGeracaoDia(i.data, i.lider, { local: i.local ?? a?.local ?? null, corteM: i.corteM ?? num(a?.corteM), sub: a?.sub ?? null, km: a?.km ?? null, observacao: a?.observacao ?? i.observacao, carretas });
  } else {
    // O ciclo (chegada, B.O., partida, carregado) continua o do lançamento mais recente até o dia.
    const ciclo = await prisma.trilheiroDia.findFirst({ where: { trilheiro: i.trilheiro, data: { lte: dia } }, orderBy: { data: 'desc' } });
    const doDia = ciclo && iso(ciclo.data) === i.data ? ciclo : null;
    const bo = ciclo?.boEm ? iso(ciclo.boEm) : null;
    const partida = ciclo?.partidaEm ? iso(ciclo.partidaEm) : null;
    const local = localDoTrilheiro(i.local) ?? doDia?.local ?? null;
    const observacao = doDia?.observacao ?? i.observacao;
    const barras = bo ? i.barras : null;
    const motivoDia = await prisma.trilheiroMotivoDia.findUnique({ where: { data_trilheiro: { data: dia, trilheiro: i.trilheiro } } });
    const lido = observacao ? lerMotivo(observacao, { data: i.data, barrasDoDia: barras, local, liberado: !!bo && !partida }) : null;
    const r = await salvarTrilheiroDoDia(i.trilheiro, i.data, {
      chegada: ciclo?.chegadaUsinaEm ? iso(ciclo.chegadaUsinaEm) : null,
      bo,
      partida,
      local,
      carregado: ciclo?.total ?? null,
      observacao,
      descargas: barras === null ? {} : { [i.data]: barras },
      // Motivo escolhido à mão fica como está.
      motivo: motivoDia?.auto === false || !lido?.motivo ? undefined : { motivo: lido.motivo, fatores: lido.fatores.filter((f) => f !== lido.motivo), auto: true },
    });
    if (!r.ok) return r.erro;
    if (i.barras !== null && !bo) return SEM_BO;
  }
  return null;
}

/** Grava os itens marcados, do dia mais antigo para o mais novo (o acumulado dos trilheiros depende da ordem). */
export async function gravarImportacao(itens: ItemImportado[]): Promise<{ salvos: number; erros: string[] }> {
  const erros: string[] = [];
  let salvos = 0;
  const semBo = new Map<string, number>();
  for (const i of [...itens].sort((a, b) => a.data.localeCompare(b.data))) {
    const quando = i.data.split('-').reverse().join('/');
    try {
      const erro = await gravarItem(i);
      if (erro === SEM_BO) semBo.set(itemDe(i), (semBo.get(itemDe(i)) ?? 0) + 1);
      else if (erro) erros.push(`${quando}: ${erro}`);
      if (!erro || erro === SEM_BO) salvos += 1;
    } catch (e) {
      console.error('Importação falhou:', i.tipo, i.data, e);
      erros.push(`${quando} ${itemDe(i)}: não foi salvo.`);
    }
  }
  for (const [nome, dias] of semBo) erros.push(`${nome}: ${dias === 1 ? '1 dia salvo' : `${dias} dias salvos`} sem as barras, porque o B.O. não está lançado. Lance o B.O. e importe a planilha de novo.`);
  return { salvos, erros };
}
