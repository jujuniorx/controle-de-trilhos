import { TRACO_RUMO } from '@/components/ui/logoRumo';

/**
 * "Dashboard Usina de Trilhos - Triagem Paulista": a imagem que ia por e-mail todo dia, montada no Excel. O desenho
 * repete o da planilha (posições, cores, títulos e rótulos) para quem recebe não sentir a troca.
 */
export interface DiaDoDashboard { data: string; soldas: number; cortes: number; meta: number; desafio: number; trabalho: boolean }
export interface EntradaDashboard {
  /** Um item por dia do ano. */
  dias: readonly DiaDoDashboard[];
  /** Último dia mostrado. */
  ref: string;
  metaDoMes: readonly number[];
  horas: readonly { hora: string; soldas: number; cortes: number }[];
  /** Cortes do mês, hora a hora, com o motivo escrito. */
  motivos: readonly { texto: string | null; cortes: number }[];
}

export const MOTIVOS_CORTE = ['Multiplos erros', 'Alinhamento', 'Amostra', 'Centelhamento', 'Corrente', 'Defeito na solda', 'Defeito no trilho', 'Falha na máquina', 'Nivelamento', 'Parâmetros', 'Processo incompleto', 'Recalque', 'Recuo TLS', 'Recusa da máquina', 'Teste', 'Trilho errado'] as const;

/** Meta de soldas de cada hora do turno (7h às 16h); o desafio é uma solda a mais. 12h é o almoço. */
const META_HORA: Record<number, number> = { 7: 5, 8: 6, 9: 6, 10: 6, 11: 6, 12: 0, 13: 5, 14: 6, 15: 6, 16: 5 };

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const motivoDeCorte = (texto: string | null | undefined) => MOTIVOS_CORTE.find((m) => simples(m) === simples(texto ?? '')) ?? null;

/** Motivo escrito na frase do dia que fala dos cortes. Se aparecer mais de um, não escolhe. */
export function motivoNaObservacao(texto: string | null | undefined) {
  const frases = simples(texto ?? '').split(/[.;\n]+/).filter((f) => /cort/.test(f)).join(' ');
  const achados = MOTIVOS_CORTE.filter((m) => frases.includes(simples(m)) || (m === 'Multiplos erros' && frases.includes('multiplo erro')));
  return achados.length === 1 ? achados[0] : null;
}

/** Dia civil anterior em Brasília, inclusive fins de semana, feriados e viradas do mês/ano. */
export function diaDeReferencia(agora: Date = new Date()) {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Permite consultar datas antigas, mas nunca a jornada de hoje nem dias futuros. */
export function referenciaDashboard(pedido: string | undefined, maximo: string) {
  if (!pedido || !/^\d{4}-\d{2}-\d{2}$/.test(pedido) || pedido > maximo) return maximo;
  const d = new Date(`${pedido}T12:00:00Z`);
  return Number.isFinite(d.valueOf()) && d.toISOString().slice(0, 10) === pedido ? pedido : maximo;
}

const taxa = (cortes: number, soldas: number) => (soldas > 0 ? cortes / soldas : 0);
const soma = (l: readonly DiaDoDashboard[], k: 'soldas' | 'cortes') => l.reduce((a, d) => a + d[k], 0);

export function montarDashboard(e: EntradaDashboard) {
  const [ano, mes, diaRef] = e.ref.split('-').map(Number);
  const nDias = diaRef;
  const doMes = (m: number) => e.dias.filter((d) => Number(d.data.slice(5, 7)) === m && d.data <= e.ref);
  const atual = e.dias.filter((d) => d.data.startsWith(e.ref.slice(0, 7)) && d.data <= e.ref);
  const porDia = new Map(atual.map((d) => [Number(d.data.slice(8)), d]));
  const corridos = Array.from({ length: nDias }, (_, i) => porDia.get(i + 1));
  const ate = corridos.slice(0, diaRef);
  let soldas = 0;
  let cortes = 0;
  const acumulado: number[] = [];
  const acumuladoTaxa: number[] = [];
  for (const d of ate) {
    soldas += d?.soldas ?? 0;
    cortes += d?.cortes ?? 0;
    acumulado.push(soldas);
    acumuladoTaxa.push(taxa(cortes, soldas));
  }
  const meses = Array.from({ length: mes }, (_, i) => doMes(i + 1));
  const lidos = e.motivos.map((m) => ({ nome: motivoDeCorte(m.texto), n: m.cortes }));
  // Excel: L = ocorrências / total de motivos; K = soma acumulada de L; ordenar por ocorrências antes de acumular.
  const contagens = MOTIVOS_CORTE.map((nome) => ({ nome: nome as string, n: lidos.filter((l) => l.nome === nome).reduce((a, l) => a + l.n, 0) }));
  // Empates preservam a ordem original das categorias (inclusive as de valor zero).
  contagens.sort((a, b) => b.n - a.n);
  const totalClassificado = contagens.reduce((a, m) => a + m.n, 0);
  let acumuladoMotivos = 0;
  const itens = contagens.map((m) => {
    acumuladoMotivos += m.n;
    return { ...m, percentualAcumulado: totalClassificado ? acumuladoMotivos / totalClassificado : 0 };
  });
  const horas = new Map(e.horas.map((h) => [Number(h.hora.slice(0, 2)), h]));
  const listaHoras = [...new Set([...Object.keys(META_HORA).map(Number), ...[...horas].filter(([, h]) => h.soldas || h.cortes).map(([h]) => h)])].sort((a, b) => a - b);

  return {
    ref: e.ref,
    nomeMes: MESES[mes - 1],
    ano,
    mes,
    nDias,
    diaria: atual.filter((d) => d.trabalho || d.soldas > 0).map((d) => ({ data: d.data, soldas: d.data <= e.ref ? d.soldas : null, meta: atual.find((x) => x.meta > 0)?.meta ?? 0, desafio: atual.find((x) => x.desafio > 0)?.desafio ?? 0 })),
    mensal: { nomes: MESES.slice(0, mes), real: meses.map((m) => soma(m, 'soldas')), meta: e.metaDoMes.slice(0, mes), metaAtual: e.metaDoMes[mes - 1] ?? 0, acumulado },
    porHora: listaHoras.map((h) => {
      const meta = META_HORA[h] ?? 0;
      return { hora: h, soldas: horas.get(h)?.soldas ?? 0, cortes: horas.get(h)?.cortes ?? 0, meta, desafio: meta ? meta + 1 : 0 };
    }),
    retrabalho: {
      diario: corridos.map((d) => (d && d.data <= e.ref ? taxa(d.cortes, d.soldas) : 0)),
      mensal: meses.map((m) => taxa(soma(m, 'cortes'), soma(m, 'soldas'))),
      acumulado: acumuladoTaxa,
    },
    motivos: {
      itens,
      semMotivo: lidos.filter((l) => !l.nome).reduce((a, l) => a + l.n, 0),
    },
  };
}

export type Dashboard = ReturnType<typeof montarDashboard>;

// ---------- desenho ----------

const AZUL = '#5b9bd5';
const LARANJA = '#ed7d31';
const VERDE = '#548235';
const CINZA = '#a5a5a5';
const VERMELHO = '#ff0000';
const EIXO = '#bfbfbf';
export const LARGURA = 1056;
export const ALTURA = 1023;

const n1 = (v: number) => Math.round(v * 10) / 10;
const br = (v: number, casas: number) => v.toFixed(casas).replace('.', ',');
const pct = (v: number) => `${br(v * 100, 2)}%`;
const dataBr = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function texto(x: number, y: number, t: string | number, o: { tam?: number; cor?: string; meio?: 'middle' | 'end' | 'start'; gira?: boolean; peso?: number } = {}) {
  const { tam = 12, cor = '#404040', meio = 'middle', gira = false, peso } = o;
  return `<text x="${n1(x)}" y="${n1(y)}" font-size="${tam}" fill="${cor}" text-anchor="${meio}"${peso ? ` font-weight="${peso}"` : ''}${gira ? ` transform="rotate(-90 ${n1(x)} ${n1(y)})"` : ''}>${t}</text>`;
}
const barra = (x: number, y: number, w: number, base: number, cor: string) => (base - y > 0.2 ? `<rect x="${n1(x - w / 2)}" y="${n1(y)}" width="${n1(w)}" height="${n1(base - y)}" fill="${cor}"/>` : '');
const linha = (pontos: [number, number][], cor: string, esp = 3) => (pontos.length ? `<polyline points="${pontos.map(([x, y]) => `${n1(x)},${n1(y)}`).join(' ')}" fill="none" stroke="${cor}" stroke-width="${esp}" stroke-linejoin="round" stroke-linecap="round"/>` : '');
const cartao = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#d9d9d9"/>`;

/** Grade horizontal com os números do eixo à esquerda. Devolve também a conversão de valor para altura. */
function grade(x0: number, x1: number, yBase: number, yTopo: number, max: number, passo: number, fmt: (v: number) => string | number) {
  const y = (v: number) => yBase - (v / max) * (yBase - yTopo);
  let s = '';
  for (let v = 0; v <= max + passo / 1000; v += passo) {
    s += `<line x1="${x0}" y1="${n1(y(v))}" x2="${x1}" y2="${n1(y(v))}" stroke="${v === 0 ? EIXO : '#d9d9d9'}"/>` + texto(x0 - 7, y(v) + 4, fmt(v), { meio: 'end' });
  }
  return { s: s + `<line x1="${x0}" y1="${yTopo}" x2="${x0}" y2="${yBase}" stroke="${EIXO}"/>`, y };
}

const teto = (maior: number, minimo: number, passo: number) => Math.max(minimo, Math.ceil(maior / passo) * passo);

/** Legenda em fileira, centrada em `cx`. */
function legenda(cx: number, y: number, itens: { nome: string; cor: string; tipo: 'caixa' | 'linha' }[]) {
  const larg = itens.map((i) => 30 + i.nome.length * 6.4 + 18);
  let x = cx - (larg.reduce((a, b) => a + b, 0) - 18) / 2;
  return itens
    .map((i, k) => {
      const marca = i.tipo === 'caixa' ? `<rect x="${n1(x)}" y="${y - 8}" width="25" height="8" fill="${i.cor}"/>` : `<line x1="${n1(x)}" y1="${y - 4}" x2="${n1(x + 25)}" y2="${y - 4}" stroke="${i.cor}" stroke-width="3"/>`;
      const s = marca + texto(x + 29, y, i.nome, { meio: 'start' });
      x += larg[k];
      return s;
    })
    .join('');
}

function producaoDiaria(d: Dashboard) {
  const maior = Math.max(0, ...d.diaria.map((x) => Math.max(x.soldas ?? 0, x.desafio, x.meta)));
  const g = grade(55, 345, 290, 131, teto(maior, 80, 10), teto(maior, 80, 10) > 120 ? 20 : 10, (v) => v);
  const passo = 290 / Math.max(1, d.diaria.length);
  const x = (i: number) => 55 + passo * (i + 0.5);
  let s = cartao(27, 82, 483, 282) + texto(269, 110, 'Produção diária', { tam: 17, cor: '#000' }) + g.s;
  d.diaria.forEach((p, i) => {
    s += barra(x(i), g.y(p.soldas ?? 0), Math.min(9, passo * 0.65), 290, AZUL) + texto(x(i) + 4, 295, dataBr(p.data), { meio: 'end', gira: true, tam: 11 });
  });
  s += linha(d.diaria.map((p, i) => [x(i), g.y(p.meta)]), LARANJA) + linha(d.diaria.map((p, i) => [x(i), g.y(p.desafio)]), VERDE);
  [['Produção', AZUL], ['Meta Produção', LARANJA], ['Desafio Produção', VERDE]].forEach(([nome, cor], i) => {
    const y = 217 + i * 24;
    s += i === 0 ? `<rect x="374" y="${y - 8}" width="25" height="8" fill="${cor}"/>` : `<line x1="374" y1="${y - 4}" x2="399" y2="${y - 4}" stroke="${cor}" stroke-width="3"/>`;
    s += texto(402, y, nome, { meio: 'start' });
  });
  return s;
}

/** Eixo de categorias: os meses já passados e, depois, os dias do mês atual. */
function eixoMeses(x0: number, x1: number, base: number, nomes: string[], nDias: number) {
  const passo = (x1 - x0) / (nomes.length + nDias);
  const xm = (i: number) => x0 + passo * (i + 0.5);
  const xd = (i: number) => x0 + passo * (nomes.length + i + 0.5);
  let s = '';
  // Com o ano quase todo, sai um mês sim, um não, como no Excel.
  nomes.forEach((n, i) => { if (i % 2 === 0 || nomes.length <= 6) s += texto(xm(i) + 4, base + 8, n, { meio: 'end', gira: true }); });
  for (let i = 1; i < nDias; i += 2) s += texto(xd(i), base + 15, i + 1);
  return { s, xm, xd, passo };
}

function producaoMensal(d: Dashboard) {
  const m = d.mensal;
  const maior = Math.max(0, ...m.real, ...m.meta, ...m.acumulado);
  const g = grade(603, 1018, 266, 130, teto(maior, 1000, 100), 100, (v) => v);
  const e = eixoMeses(603, 1018, 266, m.nomes, d.nDias);
  let s = cartao(558, 81, 482, 283) + texto(796, 109, 'Produção Mensal', { tam: 17, cor: '#595959' }) + g.s + e.s;
  m.real.forEach((v, i) => (s += barra(e.xm(i), g.y(v), 3.5, 266, AZUL)));
  s += linha([...m.meta.map((v, i) => [e.xm(i), g.y(v)] as [number, number]), ...Array.from({ length: d.nDias }, (_, i) => [e.xd(i), g.y(m.metaAtual)] as [number, number])], CINZA);
  s += linha(m.acumulado.map((v, i) => [e.xd(i), g.y(v)]), VERDE);
  return s + legenda(799, 349, [{ nome: 'REAL - MÊS', cor: AZUL, tipo: 'caixa' }, { nome: 'MÊS ATUAL', cor: VERDE, tipo: 'linha' }, { nome: 'META', cor: CINZA, tipo: 'linha' }]);
}

function porHora(d: Dashboard) {
  const maior = Math.max(0, ...d.porHora.map((h) => Math.max(h.soldas, h.desafio)));
  const g = grade(60, 501, 628, 449, teto(maior, 10, 1), 1, (v) => v);
  const passo = 441 / d.porHora.length;
  const x = (i: number) => 60 + passo * (i + 0.5);
  let s = cartao(26, 398, 484, 294) + texto(267, 427, 'Produtividade - D-1 por hora', { tam: 17, cor: '#000' }) + g.s;
  d.porHora.forEach((h, i) => {
    s += barra(x(i), g.y(h.soldas), 17, 628, AZUL) + texto(x(i), 649, h.hora);
    if (h.cortes) s += barra(x(i) + 13, g.y(h.cortes), 8, 628, VERMELHO);
  });
  s += linha(d.porHora.map((h, i) => [x(i), g.y(h.meta)]), VERDE) + linha(d.porHora.map((h, i) => [x(i), g.y(h.desafio)]), LARANJA);
  d.porHora.forEach((h, i) => (s += texto(x(i), h.soldas ? g.y(h.soldas / 2) + 4 : 632, h.soldas, { cor: '#000' })));
  return s + legenda(268, 677, [{ nome: 'Soldas', cor: AZUL, tipo: 'caixa' }, { nome: 'Cortes', cor: VERMELHO, tipo: 'caixa' }, { nome: 'Meta', cor: VERDE, tipo: 'linha' }, { nome: 'Desafio – Prod.', cor: LARANJA, tipo: 'linha' }]);
}

function retrabalhoDiario(d: Dashboard) {
  const maior = Math.max(0, ...d.retrabalho.diario);
  const passoY = maior > 0.1 ? 0.02 : maior > 0.04 ? 0.01 : 0.005;
  // A folga no topo é para o número em pé não bater no título.
  const g = grade(609, 973, 631, 451, teto(maior * 1.25, 0.05, passoY), passoY, pct);
  const passo = 364 / d.nDias;
  const x = (i: number) => 609 + passo * (i + 0.5);
  let s = cartao(557, 400, 483, 297) + texto(799, 421, `Retrabalho diário - ${d.nomeMes}`, { tam: 17, cor: '#595959' }) + g.s;
  d.retrabalho.diario.forEach((v, i) => {
    if (v > 0) s += barra(x(i), g.y(v), 4.5, 631, AZUL) + texto(x(i) + 4, g.y(v) - 5, br(v, 3), { meio: 'start', gira: true, cor: '#000' });
    if (i % 2 === 0) s += `<text x="${n1(x(i) + 3)}" y="641" font-size="11" fill="#404040" text-anchor="end" transform="rotate(-45 ${n1(x(i) + 3)} 641)">${String(i + 1).padStart(2, '0')}/${String(d.mes).padStart(2, '0')}/${d.ano}</text>`;
  });
  return s + `<rect x="992" y="561" width="8" height="8" fill="${AZUL}"/>` + texto(1003, 570, 'Total', { meio: 'start' });
}

function motivos(d: Dashboard) {
  const itens = d.motivos.itens;
  const maior = Math.max(0, ...itens.map((m) => m.n));
  const passoY = Math.max(2, Math.ceil(maior / 8) * 1);
  const g = grade(71, 463, 872, 770, teto(maior * 1.1, 8, passoY), passoY, (v) => v);
  const passo = 392 / itens.length;
  const x = (i: number) => 71 + passo * (i + 0.5);
  // A planilha não desenha a grade neste gráfico: só os números dos dois eixos.
  let s = cartao(23, 721, 483, 281) + texto(275, 752, `Motivo do Retrabalho - ${d.nomeMes}`, { tam: 17, cor: '#595959' }) + g.s.replace(/<line[^>]*stroke="#d9d9d9"\/>/g, '');
  itens.forEach((m, i) => {
    s += barra(x(i), g.y(m.n), 6, 872, AZUL);
    if (m.n) s += texto(x(i), g.y(m.n) - 6, m.n, { cor: '#000' });
    s += `<text x="${n1(x(i) + 3)}" y="884" font-size="11" fill="#404040" text-anchor="end" transform="rotate(-45 ${n1(x(i) + 3)} 884)">${m.nome}</text>`;
  });
  const yPct = (v: number) => 872 - v * (872 - 770);
  [100, 80, 60, 40, 20, 0].forEach((v) => (s += texto(497, yPct(v / 100) + 4, `${v}%`, { meio: 'end' })));
  s += `<g id="motivos-retrabalho-percentual">` + linha(itens.map((m, i) => [x(i), yPct(m.percentualAcumulado)]), LARANJA, 2.5) + '</g>';
  itens.forEach((m, i) => {
    if (m.n > 0) s += `<circle cx="${n1(x(i))}" cy="${n1(yPct(m.percentualAcumulado))}" r="2.5" fill="${LARANJA}"><title>${m.nome}: ${pct(m.percentualAcumulado)} acumulado</title></circle>`;
  });
  return s + legenda(268, 986, [{ nome: 'Ocorrências', cor: AZUL, tipo: 'caixa' }, { nome: '%', cor: LARANJA, tipo: 'linha' }]);
}

function retrabalhoEvolucao(d: Dashboard) {
  const r = d.retrabalho;
  const maior = Math.max(0, ...r.mensal, ...r.acumulado);
  const passoY = maior > 0.15 ? 0.02 : 0.01;
  const g = grade(606, 1020, 901, 765, teto(maior, 0.09, passoY), passoY, pct);
  const e = eixoMeses(606, 1020, 901, d.mensal.nomes, d.nDias);
  let s = cartao(560, 716, 483, 283) + texto(800, 744, 'Retrabalho - Evolução', { tam: 17, cor: '#595959' }) + g.s + e.s;
  r.mensal.forEach((v, i) => (s += barra(e.xm(i), g.y(v), 3.5, 901, AZUL) + texto(e.xm(i) + 4, g.y(v) - 4, pct(v), { meio: 'start', gira: true, cor: '#000' })));
  s += linha(r.acumulado.map((v, i) => [e.xd(i), g.y(v)]), LARANJA);
  return s + legenda(800, 984, [{ nome: 'REAL - MÊS', cor: AZUL, tipo: 'caixa' }, { nome: 'MÊS', cor: LARANJA, tipo: 'linha' }]);
}

export function desenharDashboard(d: Dashboard, id = 'dashboard-usina'): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}" font-family="Calibri, Carlito, 'Segoe UI', Arial, sans-serif" style="max-width:100%;height:auto">` +
    `<rect width="${LARGURA}" height="${ALTURA}" fill="#fff"/>` +
    `<rect x="0" y="0" width="${LARGURA}" height="40" fill="#003865"/>` +
    `<text x="528" y="27" font-family="Arial, Helvetica, sans-serif" font-size="19" font-weight="700" fill="#fff" text-anchor="middle">DASHBOARD USINA DE TRILHOS - TRIAGEM PAULISTA</text>` +
    `<path transform="translate(945 8) scale(0.98)" d="${TRACO_RUMO}" fill="#fff" fill-rule="evenodd"/>` +
    texto(528, 62, `Referência: ${dataBr(d.ref)}`, { tam: 15, peso: 700 }) +
    producaoDiaria(d) + producaoMensal(d) + porHora(d) + retrabalhoDiario(d) + motivos(d) + retrabalhoEvolucao(d) +
    `<path d="M0.5 40V1022.5H1055.5V40" fill="none" stroke="#000"/></svg>`
  );
}
