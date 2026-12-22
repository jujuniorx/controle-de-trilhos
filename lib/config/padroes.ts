/**
 * Configurações editáveis pelo escritório (tela Configurações): metas por ano, cadastros e fatores.
 * Aqui ficam só os tipos, os valores padrão (os que estavam no código) e a leitura segura do que
 * vem do banco: qualquer campo faltando ou inválido volta para o padrão, então uma configuração
 * mal salva nunca derruba um relatório. Sem Prisma: dá para usar no cliente e nos testes.
 */

export const NOMES_MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

/** Trecho em que um caminhão não conta para a meta (ex.: CW02 em FMT). Datas AAAA-MM-DD. */
export interface PeriodoFora {
  caminhao: string;
  inicio: string;
  fim: string;
  rotulo: string;
}

export interface MetasAno {
  ano: number;
  caminhao: {
    /** Meta de soldas de cada mês (jan a dez). A meta do ano é a soma. */
    meses: number[];
    /** Caminhões que somam na meta e nos destaques do relatório. */
    contam: string[];
    foraDaMeta: PeriodoFora[];
  };
  geracao: { /** Metros por mês (jan a dez). */ meses: number[] };
  serra: { /** Meta de recolhimento do ano, em metros. */ metaAnoM: number };
  estaleiro: {
    /** 0 = sem meta. */
    soldasDia: number;
    desafioDia: number;
    /** Meta e desafio de soldas de cada mês (jan a dez); 0 = sem meta. O relatório reparte pelos dias de escala. */
    meses: number[];
    desafioMeses: number[];
  };
}

export interface Parametros {
  metrosPorBarra: number;
  metrosPorUnidade: number;
  barrasPorTrilheiro: number;
  farolCiclo: number;
  farolAmarelo: number;
  farolVermelho: number;
  /** Dias que o trilheiro pode ficar na usina (a manutenção vê a contagem). */
  prazoUsinaTrilheiro: number;
}

export interface CaminhaoCadastro {
  codigo: string;
  apelido: string;
  cor: string;
  /** Desligado: some do lançamento do dia; os relatórios antigos continuam com o nome. */
  ativo: boolean;
}

export interface Cadastros {
  caminhoes: CaminhaoCadastro[];
  fabricantes: string[];
}

/** Códigos que existem no banco (não dá para criar outro pela tela). */
export const CODIGOS_CAMINHAO = ['CW01', 'CW02', 'CW03'];

export const PARAMETROS_PADRAO: Parametros = {
  metrosPorBarra: 10.5,
  metrosPorUnidade: 10,
  barrasPorTrilheiro: 40,
  farolCiclo: 1000,
  farolAmarelo: 200,
  farolVermelho: 50,
  prazoUsinaTrilheiro: 6,
};

export const CADASTROS_PADRAO: Cadastros = {
  caminhoes: [
    { codigo: 'CW01', apelido: 'E17 / CW01', cor: '#ea580c', ativo: true },
    { codigo: 'CW02', apelido: 'E18 / CW02', cor: '#84cc16', ativo: true },
    { codigo: 'CW03', apelido: 'CW03', cor: '#0891b2', ativo: true },
  ],
  fabricantes: ['Nippon', 'Evraz', 'Pangang 4', 'Pangang 5', 'Arcelormittal', 'UHCX', 'Reemprego'],
};

/** Peso de cada mês na meta dos caminhões (coluna Meta das planilhas); só define o formato da curva. */
const PESOS_CAMINHAO = [48, 40, 42, 44, 44, 40, 44, 42, 42, 47, 42, 45];

/**
 * Reparte um total pelos pesos, em números inteiros, sem perder nem sobrar nada
 * (o resto do arredondamento vai para os meses com a maior parte quebrada).
 */
export function distribuir(total: number, pesos: number[]): number[] {
  const alvo = Math.max(0, Math.round(total));
  const soma = pesos.reduce((t, p) => t + Math.max(0, p), 0);
  if (!soma) {
    const base = Math.floor(alvo / pesos.length);
    return pesos.map((_, i) => base + (i < alvo - base * pesos.length ? 1 : 0));
  }
  const exatos = pesos.map((p) => (alvo * Math.max(0, p)) / soma);
  const inteiros = exatos.map(Math.floor);
  let falta = alvo - inteiros.reduce((t, v) => t + v, 0);
  const ordem = exatos.map((v, i) => ({ i, resto: v - Math.floor(v) })).sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const { i } of ordem) {
    if (falta <= 0) break;
    inteiros[i] += 1;
    falta -= 1;
  }
  return inteiros;
}

export function metasPadrao(ano: number): MetasAno {
  return {
    ano,
    caminhao: {
      meses: distribuir(ano === 2026 ? 542 : 518, PESOS_CAMINHAO),
      contam: ['CW01', 'CW02'],
      foraDaMeta: ano === 2026 ? [{ caminhao: 'CW02', inicio: '2026-03-26', fim: '2026-08-17', rotulo: 'FMT' }] : [],
    },
    geracao: { meses: Array(12).fill(3500) },
    serra: { metaAnoM: 47625 },
    estaleiro: {
      soldasDia: 0,
      desafioDia: 0,
      meses: ano === 2026 ? [500, 400, 600, 600, 600, 512, 500, 500, 500, 500, 500, 500] : Array(12).fill(0),
      desafioMeses: ano === 2026 ? [600, 500, 710, 700, 700, 617, 610, 605, 605, 605, 595, 610] : Array(12).fill(0),
    },
  };
}

// ---------- leitura segura ----------

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function numero(v: unknown, padrao: number, min = 0, max = 1e9): number {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : padrao;
}

function meses(v: unknown, padrao: number[]): number[] {
  return Array.isArray(v) && v.length === 12 ? v.map((x, i) => numero(x, padrao[i])) : padrao;
}

const ehData = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function lerMetas(ano: number, bruto: unknown): MetasAno {
  const p = metasPadrao(ano);
  const b = obj(bruto);
  const cw = obj(b.caminhao);
  const contam = Array.isArray(cw.contam) ? cw.contam.filter((c): c is string => CODIGOS_CAMINHAO.includes(String(c))) : p.caminhao.contam;
  const fora = Array.isArray(cw.foraDaMeta)
    ? cw.foraDaMeta
        .map(obj)
        .filter((f) => CODIGOS_CAMINHAO.includes(String(f.caminhao)) && ehData(f.inicio) && ehData(f.fim) && String(f.inicio) <= String(f.fim))
        .map((f) => ({ caminhao: String(f.caminhao), inicio: String(f.inicio), fim: String(f.fim), rotulo: String(f.rotulo ?? '').trim().slice(0, 40) || 'Fora da meta' }))
    : p.caminhao.foraDaMeta;
  const est = obj(b.estaleiro);
  return {
    ano,
    caminhao: { meses: meses(cw.meses, p.caminhao.meses), contam, foraDaMeta: fora },
    geracao: { meses: meses(obj(b.geracao).meses, p.geracao.meses) },
    serra: { metaAnoM: numero(obj(b.serra).metaAnoM, p.serra.metaAnoM) },
    estaleiro: {
      soldasDia: numero(est.soldasDia, 0),
      desafioDia: numero(est.desafioDia, 0),
      meses: meses(est.meses, p.estaleiro.meses),
      desafioMeses: meses(est.desafioMeses, p.estaleiro.desafioMeses),
    },
  };
}

/** Limites de cada fator: fora deles o valor é recusado (e na leitura volta o padrão). */
export const LIMITES_PARAMETRO: Record<keyof Parametros, [number, number]> = {
  metrosPorBarra: [0.1, 100],
  metrosPorUnidade: [0.1, 100],
  barrasPorTrilheiro: [1, 200],
  farolCiclo: [10, 100000],
  farolAmarelo: [1, 100000],
  farolVermelho: [1, 100000],
  prazoUsinaTrilheiro: [1, 60],
};

export function lerParametros(bruto: unknown): Parametros {
  const b = obj(bruto);
  const saida = { ...PARAMETROS_PADRAO };
  for (const k of Object.keys(PARAMETROS_PADRAO) as (keyof Parametros)[]) {
    const [min, max] = LIMITES_PARAMETRO[k];
    saida[k] = numero(b[k], PARAMETROS_PADRAO[k], min, max);
  }
  // O vermelho é mais perto que o amarelo, e os dois cabem no ciclo.
  if (saida.farolAmarelo >= saida.farolCiclo) saida.farolAmarelo = Math.min(PARAMETROS_PADRAO.farolAmarelo, saida.farolCiclo - 1);
  if (saida.farolVermelho >= saida.farolAmarelo) saida.farolVermelho = Math.max(1, Math.floor(saida.farolAmarelo / 4));
  return saida;
}

const ehCor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

export function lerCadastros(bruto: unknown): Cadastros {
  const b = obj(bruto);
  const cws = Array.isArray(b.caminhoes) ? b.caminhoes.map(obj) : [];
  const caminhoes = CADASTROS_PADRAO.caminhoes.map((p) => {
    const s = cws.find((c) => c.codigo === p.codigo) ?? {};
    const apelido = typeof s.apelido === 'string' && s.apelido.trim() ? s.apelido.trim().slice(0, 40) : p.apelido;
    return { codigo: p.codigo, apelido, cor: ehCor(s.cor) ? s.cor.toLowerCase() : p.cor, ativo: typeof s.ativo === 'boolean' ? s.ativo : p.ativo };
  });
  const fabs = Array.isArray(b.fabricantes) ? limparLista(b.fabricantes) : [];
  // Reemprego tem regra própria na produção (TLS fechado pelo soldador): nunca sai da lista.
  const fabricantes = fabs.length ? (fabs.includes('Reemprego') ? fabs : [...fabs, 'Reemprego']) : CADASTROS_PADRAO.fabricantes;
  return { caminhoes, fabricantes };
}

/** Lista de nomes sem vazios nem repetidos (ignora maiúsculas). */
export function limparLista(itens: unknown[]): string[] {
  const vistos = new Set<string>();
  const saida: string[] = [];
  for (const i of itens) {
    const nome = String(i ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!nome || vistos.has(nome.toLowerCase())) continue;
    vistos.add(nome.toLowerCase());
    saida.push(nome);
  }
  return saida;
}

// ---------- contas usadas pelos relatórios ----------

export const metaDoAno = (m: MetasAno): number => m.caminhao.meses.reduce((t, v) => t + v, 0);

/** Meta acumulada dos caminhões até um dia do ano (o mês corrente entra proporcional aos dias). */
export function metaCaminhaoAte(m: MetasAno, mes: number, dia: number): number {
  const antes = m.caminhao.meses.slice(0, mes - 1).reduce((t, v) => t + v, 0);
  const diasMes = new Date(Date.UTC(m.ano, mes, 0)).getUTCDate();
  return antes + (m.caminhao.meses[mes - 1] ?? 0) * Math.min(1, dia / diasMes);
}

/** Copia as metas de um ano para outro: os períodos fora da meta são datados, então não vão junto. */
export function copiarMetas(de: MetasAno, ano: number): MetasAno {
  return { ...structuredClone(de), ano, caminhao: { ...structuredClone(de.caminhao), foraDaMeta: [] } };
}
