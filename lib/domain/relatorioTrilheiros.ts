/**
 * Relatório dos trilheiros (visual próprio, 14/12/2026): linha do tempo dos giros pelo dia do B.O., o que foi
 * levado por perfil, curva do ano e resumo por trilheiro. Aqui só as contas; o desenho fica em
 * components/relatorios/RelatorioTrilheiros.tsx.
 */

export interface CargaGiro {
  perfil: string;
  reemprego: boolean;
  quantidade: number;
}

export interface GiroRelatorio {
  trilheiro: string;
  /** Dia do B.O., AAAA-MM-DD. */
  boEm: string;
  carregados: number;
  descarregados: number;
  /** Barras por perfil. Vazio quando o giro não tem a carga detalhada. */
  cargas: CargaGiro[];
  /** Dia em que o trilheiro saiu da usina depois do B.O., AAAA-MM-DD (quando lançado). */
  partidaEm?: string | null;
  /** Dia em que o trilheiro encostou na usina antes do B.O., AAAA-MM-DD (quando lançado). */
  chegadaEm?: string | null;
}

export interface PeriodoTrilheiros {
  ano: number;
  mes: number | null;
  inicio: string;
  fim: string;
}

export const TRILHEIROS_RELATORIO = ['E40', 'E42', 'E46'] as const;
/** Cada TLS tem 312 m. */
export const METROS_TLS = 312;
/** kg por metro de cada perfil (o peso do quadro: 68 → 21,216 t por TLS; 60 → 18,72 t). */
const KG_POR_METRO: Record<string, number> = { TR68: 68, TR60: 60, UIC60: 60, GB60: 60, TR57: 57, TR50: 50, TR45: 45 };

const CORES: Record<string, string> = {
  'TR68 novo': '#2d74c7',
  'TR60 novo': '#1fa38a',
  'TR60 reemprego': '#e0a526',
  'TR68 reemprego': '#8e6bd6',
  'Sem perfil': '#9aa6b4',
};
const CORES_EXTRA = ['#d9644a', '#5aa9e6', '#7a8b2c', '#c2559a'];
const ORDEM = ['TR68 novo', 'TR60 novo', 'TR60 reemprego', 'TR68 reemprego'];

const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export interface ParteCarga { rotulo: string; cor: string; fracao: number }
export interface ItemLinha { posicao: number; barras: number; data: string; partes: ParteCarga[]; partida: string | null; espera: number | null }
export interface LinhaTrilheiro { trilheiro: string; barras: number; itens: ItemLinha[] }
export interface Composicao { rotulo: string; cor: string; barras: number; toneladas: number | null; fracao: number }
export interface PontoCurva { posicao: number; acumulado: number }
export interface ResumoTrilheiro { trilheiro: string; giros: number; barras: number; toneladas: number | null; intervalo: number | null }
export interface Marca { posicao: number; rotulo: string; meio: number }

export interface RelatorioTrilheiros {
  titulo: string;
  destaqueTitulo: string;
  subtitulo: string;
  barras: number;
  descarregadas: number;
  toneladas: number | null;
  km: number;
  giros: number;
  girosPorTrilheiro: string;
  intervaloMedio: number | null;
  /** Dias entre o B.O. e a partida: média dos giros com partida lançada. */
  esperaMedia: number | null;
  /** Dias entre a chegada na usina e o B.O. (carregamento): média dos giros com chegada lançada. */
  carregamentoMedio: number | null;
  girosComChegada: number;
  girosComPartida: number;
  maiorEspera: { trilheiro: string; dias: number; bo: string } | null;
  linhas: LinhaTrilheiro[];
  composicao: Composicao[];
  curva: PontoCurva[];
  /** Posição do último B.O. (fim da curva). */
  fimCurva: number;
  porTrilheiro: ResumoTrilheiro[];
  /** Linhas de divisão (início de cada mês, ou dias no relatório de um mês) com o rótulo no meio. */
  marcas: Marca[];
}

const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const DIA_MS = 86_400_000;
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function rotuloCarga(c: CargaGiro): string {
  return `${c.perfil} ${c.reemprego ? 'reemprego' : 'novo'}`;
}

function toneladasDe(c: CargaGiro): number | null {
  const kg = KG_POR_METRO[c.perfil];
  return kg ? (c.quantidade * kg * METROS_TLS) / 1000 : null;
}

/** Cargas do giro; sem detalhe, todas as barras viram "Sem perfil". */
function cargasDo(g: GiroRelatorio): { rotulo: string; quantidade: number; toneladas: number | null }[] {
  const cs = g.cargas.filter((c) => c.quantidade > 0);
  if (cs.length === 0) return g.carregados > 0 ? [{ rotulo: 'Sem perfil', quantidade: g.carregados, toneladas: null }] : [];
  return cs.map((c) => ({ rotulo: rotuloCarga(c), quantidade: c.quantidade, toneladas: toneladasDe(c) }));
}

/** Dias entre um B.O. e o seguinte do mesmo trilheiro. */
function intervalos(datas: string[]): number[] {
  const ord = [...datas].sort();
  return ord.slice(1).map((d, i) => Math.round((dia(d) - dia(ord[i])) / DIA_MS));
}

/** Dias entre o B.O. e a partida; null sem partida ou com partida antes do B.O. (lançamento errado). */
function esperaDo(g: GiroRelatorio): number | null {
  if (!g.partidaEm) return null;
  const d = Math.round((dia(g.partidaEm) - dia(g.boEm)) / DIA_MS);
  return d >= 0 ? d : null;
}

function media(ns: number[]): number | null {
  return ns.length ? Math.round(ns.reduce((a, b) => a + b, 0) / ns.length) : null;
}

export function montarRelatorioTrilheiros(girosEntrada: GiroRelatorio[], p: PeriodoTrilheiros): RelatorioTrilheiros {
  const giros = girosEntrada.filter((g) => g.boEm >= p.inicio && g.boEm <= p.fim).sort((a, b) => a.boEm.localeCompare(b.boEm));
  // Eixo: o ano inteiro (ou o mês inteiro), mesmo que o período ainda esteja em andamento.
  const ini = dia(p.mes ? `${p.ano}-${String(p.mes).padStart(2, '0')}-01` : `${p.ano}-01-01`);
  const fimEixo = p.mes ? Date.UTC(p.ano, p.mes, 1) : Date.UTC(p.ano + 1, 0, 1);
  const pos = (iso: string) => Math.min(1, Math.max(0, (dia(iso) - ini) / (fimEixo - ini)));

  // Cores na ordem fixa; perfis fora da lista ganham as cores extras.
  const rotulos = new Set<string>();
  for (const g of giros) for (const c of cargasDo(g)) rotulos.add(c.rotulo);
  const ordenados = [...rotulos].sort((a, b) => {
    const ia = ORDEM.indexOf(a) === -1 ? (a === 'Sem perfil' ? 99 : 50) : ORDEM.indexOf(a);
    const ib = ORDEM.indexOf(b) === -1 ? (b === 'Sem perfil' ? 99 : 50) : ORDEM.indexOf(b);
    return ia - ib || a.localeCompare(b);
  });
  let extra = 0;
  const cor = new Map(ordenados.map((r) => [r, CORES[r] ?? CORES_EXTRA[extra++ % CORES_EXTRA.length]]));

  const barras = giros.reduce((a, g) => a + g.carregados, 0);
  const descarregadas = giros.reduce((a, g) => a + g.descarregados, 0);

  const composicao: Composicao[] = ordenados.map((r) => {
    const itens = giros.flatMap(cargasDo).filter((c) => c.rotulo === r);
    const n = itens.reduce((a, c) => a + c.quantidade, 0);
    const t = itens.every((c) => c.toneladas !== null) ? itens.reduce((a, c) => a + (c.toneladas ?? 0), 0) : null;
    return { rotulo: r, cor: cor.get(r)!, barras: n, toneladas: t, fracao: barras ? n / barras : 0 };
  });
  const comPeso = composicao.filter((c) => c.toneladas !== null);
  const toneladas = comPeso.length ? comPeso.reduce((a, c) => a + (c.toneladas ?? 0), 0) : null;

  const linhas: LinhaTrilheiro[] = TRILHEIROS_RELATORIO.map((t) => {
    const gs = giros.filter((g) => g.trilheiro === t);
    return {
      trilheiro: t,
      barras: gs.reduce((a, g) => a + g.carregados, 0),
      itens: gs.map((g) => {
        const cs = cargasDo(g);
        const n = cs.reduce((a, c) => a + c.quantidade, 0) || 1;
        const espera = esperaDo(g);
        return {
          posicao: pos(g.boEm),
          barras: g.carregados,
          data: ddmm(g.boEm),
          partes: cs.map((c) => ({ rotulo: c.rotulo, cor: cor.get(c.rotulo)!, fracao: c.quantidade / n })),
          partida: espera === null ? null : ddmm(g.partidaEm as string),
          espera,
        };
      }),
    };
  });

  // Carregamento na usina: da chegada até o B.O. (chegada depois do B.O. é lançamento errado e fica de fora).
  const carregamentos = giros.flatMap((g) => {
    if (!g.chegadaEm) return [];
    const d = Math.round((dia(g.boEm) - dia(g.chegadaEm)) / DIA_MS);
    return d >= 0 ? [d] : [];
  });
  const esperas = giros.flatMap((g) => {
    const d = esperaDo(g);
    return d === null ? [] : [{ trilheiro: g.trilheiro, dias: d, bo: ddmm(g.boEm) }];
  });
  const intervalosTodos: number[] = [];
  const porTrilheiro: ResumoTrilheiro[] = TRILHEIROS_RELATORIO.map((t) => {
    const gs = giros.filter((g) => g.trilheiro === t);
    const ivs = intervalos(gs.map((g) => g.boEm));
    intervalosTodos.push(...ivs);
    const cs = gs.flatMap(cargasDo);
    const ton = cs.length && cs.every((c) => c.toneladas !== null) ? cs.reduce((a, c) => a + (c.toneladas ?? 0), 0) : null;
    return { trilheiro: t, giros: gs.length, barras: gs.reduce((a, g) => a + g.carregados, 0), toneladas: ton, intervalo: media(ivs) };
  });

  let acc = 0;
  const curva: PontoCurva[] = [{ posicao: 0, acumulado: 0 }];
  for (const g of giros) {
    curva.push({ posicao: pos(g.boEm), acumulado: acc });
    acc += g.carregados;
    curva.push({ posicao: pos(g.boEm), acumulado: acc });
  }

  const marcas: Marca[] = [];
  if (p.mes) {
    const dias = new Date(Date.UTC(p.ano, p.mes, 0)).getUTCDate();
    for (let d = 1; d <= dias; d += d === 1 ? 4 : 5) {
      const iso = `${p.ano}-${String(p.mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      marcas.push({ posicao: pos(iso), rotulo: String(d), meio: pos(iso) });
    }
  } else {
    for (let m = 0; m < 12; m++) {
      const a = (Date.UTC(p.ano, m, 1) - ini) / (fimEixo - ini);
      const b = (Date.UTC(p.ano, m + 1, 1) - ini) / (fimEixo - ini);
      marcas.push({ posicao: a, rotulo: MESES_CURTOS[m], meio: (a + b) / 2 });
    }
  }

  const ultimo = giros.at(-1)?.boEm;
  const inicioTxt = br(p.inicio);
  const subtitulo = p.mes
    ? `Período de ${MESES_LONGOS[p.mes - 1]} de ${p.ano} · por data do B.O.`
    : `Período de ${inicioTxt} a ${br(p.fim)} · por data do B.O.`;

  return {
    titulo: 'Trilheiros',
    destaqueTitulo: p.mes ? `${MESES_CURTOS[p.mes - 1]} ${p.ano}` : String(p.ano),
    subtitulo,
    barras,
    descarregadas,
    toneladas,
    km: (barras * METROS_TLS) / 1000,
    giros: giros.length,
    girosPorTrilheiro: porTrilheiro.map((t) => `${t.trilheiro}: ${t.giros}`).join(' · '),
    intervaloMedio: media(intervalosTodos),
    esperaMedia: media(esperas.map((e) => e.dias)),
    carregamentoMedio: media(carregamentos),
    girosComChegada: carregamentos.length,
    girosComPartida: esperas.length,
    maiorEspera: esperas.length ? esperas.reduce((a, b) => (b.dias > a.dias ? b : a)) : null,
    linhas,
    composicao,
    curva,
    fimCurva: ultimo ? pos(ultimo) : 0,
    porTrilheiro,
    marcas,
  };
}

export interface GiroRegistrado { id: string; trilheiro: string; boEm: string; carregados: number; descarregados: number; partidaEm?: string | null; chegadaEm?: string | null }
export interface LancamentoDiario { data?: string; trilheiro: string; boEm: string; total: number | null; descarregadas: number | null; partidaEm?: string | null; chegadaEm?: string | null }
export interface GiroMesclado { id: string | null; trilheiro: string; boEm: string; carregados: number; descarregados: number; partidaEm: string | null; chegadaEm: string | null }

/**
 * Giros do relatório: os lançados como giro (ex.: o quadro de 2026) e os que saem do acompanhamento diário da Usina
 * (um giro por trilheiro e B.O.: total do giro e o maior acumulado de descarregadas). Quando os dois existem para o
 * mesmo trilheiro e B.O., vale o giro lançado.
 */
export function mesclarGiros(registrados: GiroRegistrado[], diarios: LancamentoDiario[]): GiroMesclado[] {
  const chave = (t: string, bo: string) => `${t}|${bo}`;
  const saida = new Map<string, GiroMesclado>();
  const ultimaDescarga = new Map<string, { data: string | null; valor: number }>();
  for (const d of diarios) {
    const k = chave(d.trilheiro, d.boEm);
    const atual = saida.get(k) ?? { id: null, trilheiro: d.trilheiro, boEm: d.boEm, carregados: 0, descarregados: 0, partidaEm: null, chegadaEm: null };
    if (d.chegadaEm && (!atual.chegadaEm || d.chegadaEm > atual.chegadaEm)) atual.chegadaEm = d.chegadaEm;
    atual.carregados = Math.max(atual.carregados, d.total ?? 0);
    // Descarregadas vale o lançamento mais recente (os dias anteriores à descarga repetem o total do giro anterior,
    // então o maior valor do período não serve). Sem a data do lançamento, vale o maior.
    if (d.descarregadas != null) {
      const u = ultimaDescarga.get(k);
      if (!u) ultimaDescarga.set(k, { data: d.data ?? null, valor: d.descarregadas });
      else if (d.data && u.data) { if (d.data >= u.data) ultimaDescarga.set(k, { data: d.data, valor: d.descarregadas }); }
      else ultimaDescarga.set(k, { data: u.data ?? d.data ?? null, valor: Math.max(u.valor, d.descarregadas) });
    }
    atual.descarregados = ultimaDescarga.get(k)?.valor ?? 0;
    // A partida corrigida no acompanhamento vale a mais recente.
    if (d.partidaEm && (!atual.partidaEm || d.partidaEm > atual.partidaEm)) atual.partidaEm = d.partidaEm;
    saida.set(k, atual);
  }
  for (const r of registrados) {
    const k = chave(r.trilheiro, r.boEm);
    // Vale o giro lançado; a partida dele, se tiver, senão a do acompanhamento.
    // As descargas lançadas no dia a dia atualizam o giro: vale o maior entre o giro lançado e o último lançamento do dia a dia.
    const diario = saida.get(k);
    saida.set(k, {
      ...r,
      descarregados: Math.min(r.carregados, Math.max(r.descarregados, diario?.descarregados ?? 0)),
      partidaEm: r.partidaEm ?? diario?.partidaEm ?? null,
      chegadaEm: r.chegadaEm ?? diario?.chegadaEm ?? null,
    });
  }
  return [...saida.values()].sort((a, b) => a.boEm.localeCompare(b.boEm) || a.trilheiro.localeCompare(b.trilheiro));
}
