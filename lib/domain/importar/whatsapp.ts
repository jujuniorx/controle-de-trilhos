import type { ItemImportado } from './tipos';

/** Lê o que as equipes mandam no grupo (estaleiro e caminhões de solda), colado como veio. */

const CABECALHO = /^\[?\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}(?::\d{2})?(?: ?[AP]M)?\]?(?: -)? [^:]{1,40}: ?/i;
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const limpa = (s: string) => s.replace(/[*_~\u200e\u200f]/g, '').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();

function dataDe(linha: string): string | null {
  const m = /^(?:data ?: ?)?(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/i.exec(linha.replace(/^\W+/, ''));
  if (!m) return null;
  const ano = m[3].length === 2 ? `20${m[3]}` : m[3];
  const iso = `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
}

const numero = (s: string | undefined) => (s && /^\d{1,4}$/.test(s) ? Number(s) : null);

/** Observação do caminhão: tira a lista de soldas, o intervalo e a produção, que já viram número. */
function observacaoCaminhao(linhas: string[]): string | null {
  const soltas: string[] = [];
  let naLista = false;
  for (const l of linhas) {
    const k = semAcento(l);
    if (/^soldas ?:/.test(k)) { naLista = true; continue; }
    if (naLista && /^\d{1,2} ?[ªºa.)-]/.test(k)) continue;
    naLista = false;
    if (!k || /^(?:- )?(?:producao|intervalo|local|sub|km)\b ?[:\d]/.test(k)) continue;
    soltas.push(l.replace(/[.;\s]+$/, ''));
  }
  return soltas.join('. ').slice(0, 500) || null;
}

/** A data escrita está longe do dia em que a mensagem foi enviada? (o cabeçalho pode ser dia/mês ou mês/dia) */
function dataSuspeita(cabecalho: string, escrita: string): string | null {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})/.exec(cabecalho);
  if (!m) return null;
  const ano = Number(m[3].length === 2 ? `20${m[3]}` : m[3]);
  const [a, b] = [Number(m[1]), Number(m[2])];
  const envios = [[a, b], [b, a]].filter(([, mes]) => mes <= 12).map(([dia, mes]) => Date.UTC(ano, mes - 1, dia));
  const atraso = envios.map((e) => (e - Date.parse(`${escrita}T00:00:00Z`)) / 86_400_000);
  if (!atraso.length || atraso.some((d) => d >= 0 && d <= 2)) return null;
  let k = 0;
  atraso.forEach((d, i) => { if (Math.abs(d) < Math.abs(atraso[k])) k = i; });
  return new Date(envios[k]).toISOString().slice(0, 10);
}

export function lerWhatsApp(texto: string): { itens: ItemImportado[]; avisos: string[] } {
  const linhas = texto.split(/\r?\n/).map((bruta) => ({ cabecalho: CABECALHO.exec(bruta.replace(/^\u200e/, ''))?.[0] ?? null, crua: bruta.replace(/^\u200e/, '').replace(CABECALHO, '') }));
  let cabecalho = '';
  const itens = new Map<string, ItemImportado>();
  const avisos: string[] = [];
  const antigas: { nome: string; data: string; enviada: string }[] = [];
  let data: string | null = null;
  let bloco: { tipo: 'estaleiro' | 'CW01' | 'CW02' | 'CW03'; data: string | null; linhas: string[]; reprovadas: number; cabecalho: string } | null = null;

  function fechar() {
    if (!bloco) return;
    const b = bloco;
    bloco = null;
    if (!b.data) {
      avisos.push(`${b.tipo === 'estaleiro' ? 'Estaleiro' : b.tipo}: não achei a data antes do bloco.`);
      return;
    }
    const enviada = dataSuspeita(b.cabecalho, b.data);
    if (enviada) antigas.push({ nome: b.tipo === 'estaleiro' ? 'Estaleiro' : b.tipo, data: b.data, enviada });
    if (b.tipo === 'estaleiro') {
      const campo = (nome: RegExp) => b.linhas.map((l) => nome.exec(l)?.[1]).find((v) => v !== undefined);
      const i = b.linhas.findIndex((l) => /^obs\w*\.? ?:/i.test(l));
      const obs = i < 0 ? null : b.linhas.slice(i).join(' ').replace(/^obs\w*\.? ?: ?/i, '').replace(/\s+/g, ' ').trim().slice(0, 500);
      const item: ItemImportado = { tipo: 'estaleiro', data: b.data, soldas: numero(campo(/^quantidade ?: ?(\d+)/i)), cortes: numero(campo(/^cortes? ?: ?(\d+)/i)), observacao: obs || null };
      if (item.soldas !== null || item.cortes !== null || item.observacao) itens.set(`estaleiro|${b.data}`, item);
      return;
    }
    const corpo = b.linhas.join('\n');
    const k = semAcento(corpo);
    // O CW03 manda os dois turnos no mesmo bloco: a produção do dia é a soma, e os cortes entram como reprovadas.
    const turnos = [...k.matchAll(/producao ?: ?(\d+)/g)].map((m) => Number(m[1]));
    const produzidas = turnos.length ? turnos.reduce((a, c) => a + c, 0) : null;
    const cortes = [...k.matchAll(/^- ?(\d{1,2}) cortes?\b/gm)].reduce((a, m) => a + Number(m[1]), 0);
    const parado = /^\s*(?:folga|sem |desloc)/m.test(k);
    const item: ItemImportado = {
      tipo: 'caminhao',
      data: b.data,
      caminhao: b.tipo,
      soldas: produzidas,
      reprovadas: produzidas === null || parado ? null : b.reprovadas + cortes,
      // O relatório de turno do CW03 é técnico e longo: só os números entram.
      observacao: b.tipo === 'CW03' && produzidas !== null ? null : observacaoCaminhao(b.linhas),
    };
    if (item.soldas !== null || item.observacao) itens.set(`${b.tipo}|${b.data}`, item);
  }

  for (const { cabecalho: novo, crua } of linhas) {
    if (novo) { fechar(); cabecalho = novo; }
    const marcada = /❌/.test(crua);
    const l = limpa(crua);
    const d = dataDe(l);
    if (d) {
      // "Data:" dentro do bloco do estaleiro vale para ele e para o que vier depois.
      if (bloco?.tipo !== 'estaleiro') fechar();
      data = d;
      if (bloco) bloco.data = d;
      continue;
    }
    const cw = /^(CW ?0[123])\b/i.exec(l);
    if (cw) {
      fechar();
      bloco = { tipo: cw[1].replace(' ', '').toUpperCase() as 'CW01', data, linhas: [], reprovadas: 0, cabecalho };
      continue;
    }
    if (/^SOLDA ?\(/i.test(l) || /^SOLDA ?- ?Roberval/i.test(l)) {
      fechar();
      bloco = { tipo: 'estaleiro', data, linhas: [], reprovadas: 0, cabecalho };
      continue;
    }
    if (bloco?.tipo === 'estaleiro' && /^[^\w\s]*\s*\*[^*]{3,}\*/u.test(crua.trim()) && !/^\W*(?:data|quantidade|cortes?|obs)/i.test(l)) { fechar(); continue; }
    if (bloco?.tipo === 'estaleiro' && !l && bloco.linhas.some((x) => /^obs/i.test(x))) { fechar(); continue; }
    if (!bloco) continue;
    if (l) bloco.linhas.push(l);
    // Só conta a marca na linha da solda, não no comentário sobre ela.
    if (marcada && /^\d{1,2} ?[ªºa.)-]/i.test(l)) bloco.reprovadas += 1;
  }
  fechar();
  // Um aviso só, mesmo quando a equipe reenvia várias datas de uma vez.
  const br = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
  if (antigas.length === 1) avisos.push(`${antigas[0].nome}: mensagem enviada em ${br(antigas[0].enviada)} está datada ${br(antigas[0].data)}. Confira a data antes de salvar.`);
  else if (antigas.length) {
    const datas = antigas.map((a) => a.data).sort();
    avisos.push(`${antigas.length} registros têm data distante do dia em que a mensagem foi enviada (datas de ${br(datas[0])} a ${br(datas[datas.length - 1])}). Confira antes de salvar.`);
  }
  return { itens: [...itens.values()], avisos: [...new Set(avisos)] };
}
