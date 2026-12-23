import type { ItemImportado } from './tipos';

/** Lê as planilhas "Dashboard Geração" e "Dashboard Trilheiros" (uma aba por equipe, composição ou trilheiro). */

export interface AbaLida {
  nome: string;
  linhas: unknown[][];
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const LIDER_DA_ABA: Record<string, 'ALECIO' | 'BRUNO' | 'REGINALDO'> = { alecio: 'ALECIO', jean: 'BRUNO', bruno: 'BRUNO', reginaldo: 'REGINALDO' };

const texto = (v: unknown) => {
  const s = typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim() : '';
  return s && s !== '-' ? s.slice(0, 500) : null;
};
const numero = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.trim().replace(',', '.')) : NaN;
  return Number.isFinite(n) && n >= 0 && n < 1_000_000 ? Math.round(n * 100) / 100 : null;
};
const inteiro = (v: unknown) => {
  const n = numero(v);
  return n === null ? null : Math.round(n);
};
const dataDe = (v: unknown) => (v instanceof Date && !Number.isNaN(v.getTime()) ? v.toISOString().slice(0, 10) : null);
/** Sábado e domingo escritos sozinhos só marcam o calendário: não são lançamento. */
const soCalendario = (obs: string | null) => !obs || /^(sabado|domingo)$/.test(semAcento(obs));
const perfil = (v: unknown) => texto(v)?.toUpperCase().replace(/\s+/g, '') ?? null;

/** Colunas pelo nome do cabeçalho, para a planilha poder mudar de ordem. */
function colunas(linhas: unknown[][]) {
  const i = linhas.findIndex((l) => l.some((c) => typeof c === 'string' && semAcento(c) === 'data'));
  if (i < 0) return null;
  const nomes = linhas[i].map((c) => (typeof c === 'string' ? semAcento(c) : ''));
  const achar = (re: RegExp) => nomes.findIndex((n) => re.test(n));
  return { inicio: i + 1, data: achar(/^data$/), achar };
}

export function lerPlanilha(abas: AbaLida[], ate: string): { itens: ItemImportado[]; avisos: string[] } {
  const itens: ItemImportado[] = [];
  const avisos: string[] = [];
  let reconhecidas = 0;
  for (const aba of abas) {
    const nome = semAcento(aba.nome);
    const col = colunas(aba.linhas);
    const lider = LIDER_DA_ABA[nome];
    const serra = /^w6[12]$/.test(nome) ? (nome.toUpperCase() as 'W61' | 'W62') : null;
    const tril = /^e4[026]$/.test(nome) ? (nome.toUpperCase() as 'E40' | 'E42' | 'E46') : null;
    if (!col || !(lider || serra || tril)) continue;
    reconhecidas += 1;
    const dias = new Map<string, unknown[][]>();
    for (const linha of aba.linhas.slice(col.inicio)) {
      const d = dataDe(linha[col.data]);
      if (d && d <= ate) dias.set(d, [...(dias.get(d) ?? []), linha]);
    }
    for (const [data, linhas] of dias) {
      const um = (i: number) => linhas.map((l) => (i < 0 ? null : texto(l[i]))).find(Boolean) ?? null;
      const juntar = (i: number) => [...new Set(linhas.map((l) => (i < 0 ? null : texto(l[i]))).filter(Boolean))].join('. ') || null;
      const soma = (i: number) => {
        const v = linhas.map((l) => (i < 0 ? null : numero(l[i]))).filter((x): x is number => x !== null);
        return v.length ? Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100 : null;
      };
      if (tril) {
        const obs = juntar(col.achar(/^status/));
        const barras = soma(col.achar(/descarregadas/));
        const local = um(col.achar(/^local/));
        if (!barras && !local && soCalendario(obs)) continue;
        itens.push({ tipo: 'trilheiro', data, trilheiro: tril, barras: barras === null ? null : Math.round(barras), local, observacao: obs });
      } else if (serra) {
        const obs = juntar(col.achar(/^observ|^obs/));
        const barras = inteiro(soma(col.achar(/^barras/)));
        const jacares = inteiro(soma(col.achar(/^jacar/)));
        if (!barras && !jacares && soCalendario(obs)) continue;
        itens.push({ tipo: 'serra', data, ativo: serra, barras, jacares, observacao: obs });
      } else {
        const iCar = col.achar(/^carregamento/);
        const iPer = col.achar(/^perfil/);
        const iQtd = col.achar(/^quantidade/);
        const iVia = col.achar(/deixada/);
        const carretas = linhas.flatMap((l) => {
          const c = { perfis: [] as string[], quantidade: iQtd < 0 ? null : inteiro(l[iQtd]), carregamentoM: iCar < 0 ? null : numero(l[iCar]), deixadaViaM: iVia < 0 ? null : numero(l[iVia]) };
          const p = iPer < 0 ? null : perfil(l[iPer]);
          if (p) c.perfis = [p];
          return c.quantidade || c.carregamentoM || c.deixadaViaM ? [c] : [];
        });
        const obs = juntar(col.achar(/^obs/));
        const local = um(col.achar(/^local/));
        const corteM = soma(col.achar(/^corte/));
        if (!carretas.length && !corteM && !local && soCalendario(obs)) continue;
        itens.push({ tipo: 'geracao', data, lider: lider!, local, corteM, observacao: obs, carretas });
      }
    }
  }
  if (!reconhecidas) avisos.push('Não reconheci nenhuma aba. Use a planilha de Geração ou a de Trilheiros.');
  return { itens, avisos };
}
