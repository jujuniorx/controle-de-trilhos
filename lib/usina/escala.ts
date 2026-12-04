// Escala da usina: para cada caminhão, trilheiro e equipe da geração, a situação de cada dia
// (operação, folga, deslocamento, manutenção ou confraternização) e o responsável de cada fim de semana.
// Fica guardada por semana (segunda a domingo) como JSON em EscalaSemana.conteudo; a tela mostra o mês.

export const SITUACOES = [
  { codigo: 'O', rotulo: 'Operação', letra: '', fundo: '#1f9d55', texto: '#ffffff' },
  { codigo: 'F', rotulo: 'Folga', letra: 'F', fundo: '#ffffff', texto: '#374151' },
  { codigo: 'D', rotulo: 'Deslocamento', letra: 'D', fundo: '#2563c9', texto: '#ffffff' },
  { codigo: 'M', rotulo: 'Manutenção', letra: 'M', fundo: '#f59e0b', texto: '#1a1a1a' },
  { codigo: 'C', rotulo: 'Confraternização', letra: 'C', fundo: '#dc2626', texto: '#ffffff' },
] as const;

export type Codigo = (typeof SITUACOES)[number]['codigo'] | '';
const CODIGOS = new Set<string>(SITUACOES.map((s) => s.codigo));
export const codigoValido = (v: unknown): v is Codigo => v === '' || (typeof v === 'string' && CODIGOS.has(v));
export const situacao = (c: Codigo) => SITUACOES.find((s) => s.codigo === c) ?? null;

/** Fundo, cor e letra de uma célula. Folga é branca com contorno; vazio é tracejado. */
export function estiloCelula(c: Codigo): { style: { background: string; color: string; border: string }; letra: string } {
  const s = situacao(c);
  if (!s) return { style: { background: 'transparent', color: 'var(--t3)', border: '1px dashed var(--ln2)' }, letra: '' };
  return { style: { background: s.fundo, color: s.texto, border: c === 'F' ? '1px solid #cbd5e1' : `1px solid ${s.fundo}` }, letra: s.letra };
}

export const GRUPOS_ESCALA = ['Caminhões de solda', 'Trilheiros', 'Geração de trilho'] as const;

export const ITENS_ESCALA = [
  { id: 'CW01', rotulo: 'CW01', detalhe: 'E17', grupo: 'Caminhões de solda' },
  { id: 'CW02', rotulo: 'CW02', detalhe: 'E18', grupo: 'Caminhões de solda' },
  { id: 'CW03', rotulo: 'CW03', detalhe: '', grupo: 'Caminhões de solda' },
  { id: 'E40', rotulo: 'E40', detalhe: '', grupo: 'Trilheiros' },
  { id: 'E42', rotulo: 'E42', detalhe: '', grupo: 'Trilheiros' },
  { id: 'E46', rotulo: 'E46', detalhe: '', grupo: 'Trilheiros' },
  { id: 'ALECIO', rotulo: 'Alécio', detalhe: '', grupo: 'Geração de trilho' },
  { id: 'REGINALDO', rotulo: 'Reginaldo', detalhe: '', grupo: 'Geração de trilho' },
  { id: 'JEAN', rotulo: 'Jean', detalhe: '', grupo: 'Geração de trilho' },
] as const;
export type ItemId = (typeof ITENS_ESCALA)[number]['id'];
const IDS = new Set<string>(ITENS_ESCALA.map((i) => i.id));

/** Situação de cada item em cada dia (yyyy-mm-dd). Dia sem situação fica fora do mapa ou com ''. */
export type Celulas = Record<string, Record<string, Codigo>>;

export interface EscalaSemanaDados {
  /** Segunda-feira da semana (yyyy-mm-dd). */
  segunda: string;
  dias: string[];
  celulas: Celulas;
  /** Responsável do fim de semana (sábado e domingo desta semana). */
  responsavel: string;
}

export interface EscalaMes {
  /** yyyy-mm */
  mes: string;
  dias: string[];
  celulas: Celulas;
  /** Responsável de cada fim de semana, pela data do sábado. */
  responsaveis: Record<string, string>;
}

// ── Datas ───────────────────────────────────────────────────────────────────

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
export const mesValido = (v: unknown): v is string => typeof v === 'string' && MES.test(v);

export function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = domingo ... 6 = sábado */
export const diaDaSemana = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

export function segundaDe(iso: string): string {
  const dow = diaDaSemana(iso);
  return somarDias(iso, dow === 0 ? -6 : 1 - dow);
}

export function diasDoMes(mes: string): string[] {
  const [a, m] = mes.split('-').map(Number);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return Array.from({ length: total }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`);
}

/** Segundas-feiras das semanas que têm algum dia no mês. */
export function semanasDoMes(mes: string): string[] {
  const dias = diasDoMes(mes);
  const semanas: string[] = [];
  for (let s = segundaDe(dias[0]); s <= dias[dias.length - 1]; s = somarDias(s, 7)) semanas.push(s);
  return semanas;
}

export function outroMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const nomeDoMes = (mes: string) => NOMES_MES[Number(mes.slice(5, 7)) - 1];
export const rotuloMes = (mes: string) => `${nomeDoMes(mes)} de ${mes.slice(0, 4)}`;
export const SIGLA_DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const ehFimDeSemana = (iso: string) => diaDaSemana(iso) === 0 || diaDaSemana(iso) === 6;
/** Sábado do fim de semana a que o dia pertence (só para sábado e domingo). */
export const sabadoDe = (iso: string) => (diaDaSemana(iso) === 0 ? somarDias(iso, -1) : iso);

// ── Leitura e gravação de uma semana ────────────────────────────────────────

// Formato antigo (v1): status OK/FOLGA/DESL./MAN./TITAN/PRUMO/EXTRA, linhas E17, E18, ALECIO, ...
const STATUS_ANTIGO: Record<string, Codigo> = { OK: 'O', EXTRA: 'O', TITAN: 'O', PRUMO: 'O', FOLGA: 'F', 'DESL.': 'D', 'MAN.': 'M' };
const ITEM_ANTIGO: Record<string, string> = { E17: 'CW01', E18: 'CW02', ALECIO: 'ALECIO', REGINALDO: 'REGINALDO', E40: 'E40', E42: 'E42', E46: 'E46' };

export function lerSemana(texto: string | null | undefined, segunda: string): EscalaSemanaDados {
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
  const vazia: EscalaSemanaDados = { segunda, dias, celulas: {}, responsavel: '' };
  if (!texto) return vazia;
  let dados: Record<string, unknown>;
  try {
    dados = JSON.parse(texto);
  } catch {
    return vazia;
  }
  if (!dados || typeof dados !== 'object') return vazia;
  const celulas: Celulas = {};

  if (dados.v === 2) {
    const brutas = (dados.dias ?? {}) as Record<string, unknown>;
    for (const [id, lista] of Object.entries(brutas)) {
      if (!IDS.has(id) || !Array.isArray(lista)) continue;
      celulas[id] = {};
      dias.forEach((iso, i) => {
        const c = lista[i];
        if (codigoValido(c) && c !== '') celulas[id][iso] = c;
      });
    }
    return { segunda, dias, celulas, responsavel: String(dados.responsavel ?? '').slice(0, 40) };
  }

  if (dados.v === 1 && typeof dados.linhas === 'object' && dados.linhas) {
    const linhas = dados.linhas as Record<string, unknown>;
    for (const [antigo, novo] of Object.entries(ITEM_ANTIGO)) {
      const lista = linhas[antigo];
      if (!Array.isArray(lista)) continue;
      celulas[novo] = {};
      dias.forEach((iso, i) => {
        const c = STATUS_ANTIGO[String((lista[i] as { status?: unknown } | undefined)?.status ?? '')];
        if (c) celulas[novo][iso] = c;
      });
    }
    const plantao = Array.isArray(dados.plantao) ? dados.plantao : [];
    const responsavel = String(plantao[5] || plantao[6] || '').trim();
    return { segunda, dias, celulas, responsavel: responsavel.slice(0, 40) };
  }

  return vazia;
}

export function gravarSemana(s: EscalaSemanaDados): string {
  const dias: Record<string, Codigo[]> = {};
  for (const item of ITENS_ESCALA) {
    const linha = s.dias.map((iso) => s.celulas[item.id]?.[iso] ?? '');
    if (linha.some((c) => c !== '')) dias[item.id] = linha;
  }
  return JSON.stringify({ v: 2, dias, responsavel: s.responsavel.trim().slice(0, 40) });
}

// ── Mês ─────────────────────────────────────────────────────────────────────

/** Junta as semanas salvas (texto por segunda-feira) na escala do mês. */
export function montarMes(mes: string, textos: Record<string, string | null | undefined>): EscalaMes {
  const dias = diasDoMes(mes);
  const noMes = new Set(dias);
  const celulas: Celulas = {};
  const responsaveis: Record<string, string> = {};
  for (const item of ITENS_ESCALA) celulas[item.id] = {};
  for (const segunda of semanasDoMes(mes)) {
    const s = lerSemana(textos[segunda], segunda);
    for (const [id, porDia] of Object.entries(s.celulas)) {
      for (const [iso, c] of Object.entries(porDia)) if (noMes.has(iso)) celulas[id][iso] = c;
    }
    if (s.responsavel) responsaveis[somarDias(segunda, 5)] = s.responsavel;
  }
  return { mes, dias, celulas, responsaveis };
}

export interface MudancaMes {
  celulas: Celulas;
  responsaveis: Record<string, string>;
}

/** Lê e limpa o que a tela enviou: só itens conhecidos, só dias do mês, só códigos válidos. */
export function lerMudanca(mes: string, bruto: unknown): MudancaMes {
  const noMes = new Set(diasDoMes(mes));
  const x = (bruto ?? {}) as { celulas?: Record<string, Record<string, unknown>>; responsaveis?: Record<string, unknown> };
  const celulas: Celulas = {};
  for (const item of ITENS_ESCALA) {
    celulas[item.id] = {};
    const porDia = x.celulas?.[item.id] ?? {};
    for (const [iso, c] of Object.entries(porDia)) {
      if (noMes.has(iso) && codigoValido(c)) celulas[item.id][iso] = c;
    }
  }
  const responsaveis: Record<string, string> = {};
  for (const [sab, nome] of Object.entries(x.responsaveis ?? {})) {
    if (!ISO.test(sab) || diaDaSemana(sab) !== 6) continue;
    if (!noMes.has(sab) && !noMes.has(somarDias(sab, 1))) continue;
    responsaveis[sab] = String(nome ?? '').trim().slice(0, 40);
  }
  return { celulas, responsaveis };
}

/**
 * Aplica a mudança do mês numa semana salva: troca só os dias do mês e o responsável
 * do fim de semana quando ele cai no mês. Dias de outro mês na mesma semana ficam como estavam.
 */
export function aplicarNaSemana(mes: string, segunda: string, textoAtual: string | null | undefined, m: MudancaMes): string {
  const s = lerSemana(textoAtual, segunda);
  const noMes = new Set(diasDoMes(mes));
  for (const item of ITENS_ESCALA) {
    const linha = { ...(s.celulas[item.id] ?? {}) };
    for (const iso of s.dias) {
      if (!noMes.has(iso)) continue;
      const c = m.celulas[item.id]?.[iso] ?? '';
      if (c) linha[iso] = c;
      else delete linha[iso];
    }
    s.celulas[item.id] = linha;
  }
  const sab = somarDias(segunda, 5);
  if (sab in m.responsaveis) s.responsavel = m.responsaveis[sab];
  return gravarSemana(s);
}

/** Quantos itens estão em cada situação num dia. */
export function contarDia(celulas: Celulas, iso: string): Record<string, number> {
  const r: Record<string, number> = {};
  for (const item of ITENS_ESCALA) {
    const c = celulas[item.id]?.[iso] ?? '';
    r[c] = (r[c] ?? 0) + 1;
  }
  return r;
}
