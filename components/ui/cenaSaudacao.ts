/**
 * Cena da faixa de saudação, igual em todos os setores: a câmera acompanha o trem da Rumo puxando o trilheiro carregado, com a
 * usina, a mata e a serra passando em velocidades diferentes atrás.
 *
 * O céu segue a hora de Brasília (amanhecer, manhã, meio-dia, tarde, pôr do sol, anoitecer e noite) e cada tema tem
 * as cores dele: suaves no claro, fundas no escuro. A cena pinta o próprio céu, então aparece igual nos dois.
 * Tudo é desenhado com as cores do dia e passa por `luz`, que escurece e tinge conforme a hora; o que tem luz
 * própria (farol, janelas, postes, solda) entra por cima, no fim.
 */
import { COMPRIMENTO_VAPOR, desenharVapor } from './mariaFumaca';
import { COMPRIMENTO, ENTRE_EIXOS, FAROL, JANELAS, JANELA_Y, RAIO_RODA, TRUQUES, desenharLocomotiva } from './locomotivaAC44';

export type RGB = [number, number, number];
type Hora = { h: number; topo: RGB; meio: RGB; base: RGB; luz: RGB; nevoa: RGB };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const misturar = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const cor = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const suave = (a: number, b: number, t: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const h = (s: string): RGB => [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
const H4 = (hora: number, topo: string, meio: string, base: string, luz: string, nevoa: string): Hora => ({ h: hora, topo: h(topo), meio: h(meio), base: h(base), luz: h(luz), nevoa: h(nevoa) });

const ESCURO: Hora[] = [
  H4(0, '050a1a', '0c1833', '1a2f56', '3a4a78', '16284a'),
  H4(4.8, '070d20', '12203f', '2a3b66', '404f7c', '1e3054'),
  H4(5.8, '1b2f60', '6a5488', 'f09a68', 'a898ac', '77608a'),
  H4(7, '1d4f8c', '5b93c4', 'f3c899', 'dccdb8', '8fb0cb'),
  H4(9.5, '15508f', '3c86c4', '93c6e6', 'f2f2ee', '7db2d6'),
  H4(14, '124a88', '3780c0', '8cc0e2', 'f6f4ee', '78add2'),
  H4(16.4, '184a80', '5a8ab4', 'f0c68e', 'ecd8b6', '92a6b6'),
  H4(17.6, '23305f', '8d4f70', 'f58a4a', 'b08a88', '8a5a70'),
  H4(18.3, '111b40', '40386c', 'b8605a', '66608c', '483c66'),
  H4(19.4, '070d22', '111f42', '273a68', '40507e', '1b2d52'),
  H4(24, '050a1a', '0c1833', '1a2f56', '3a4a78', '16284a'),
];
const CLARO: Hora[] = [
  H4(0, '22386e', '3f5a98', '8296cc', '7484b4', '6079b0'),
  H4(4.8, '2b4178', '566ca6', 'a3aed6', '8490bc', '7689b8'),
  H4(5.8, '8a9fd0', 'e2b9c4', 'ffd9b0', 'd8c6cc', 'e0c0c4'),
  H4(7, 'a9d2f2', 'd3e8f6', 'ffeccd', 'fff6e8', 'dcebf2'),
  H4(9.5, '9ccdf3', 'c4e2f8', 'eaf6fd', 'ffffff', 'd5eaf7'),
  H4(14, '95c9f2', 'bfe0f8', 'e6f4fd', 'ffffff', 'd0e7f6'),
  H4(16.4, 'a5cbec', 'dbe4ea', 'ffe5be', 'fff2dc', 'e4e2dc'),
  H4(17.6, 'b4b6e0', 'f6c3b4', 'ffc890', 'f4d8c8', 'eec6b8'),
  H4(18.3, '3c4f8e', '7d74ac', 'eaa08c', 'a096b8', '9080ac'),
  H4(19.4, '263c74', '4862a2', '8c9ed2', '7b8abb', '667eb6'),
  H4(24, '22386e', '3f5a98', '8296cc', '7484b4', '6079b0'),
];

function daHora(lista: Hora[], hora: number): Hora {
  let i = 0;
  while (i < lista.length - 2 && lista[i + 1].h <= hora) i++;
  const a = lista[i], b = lista[i + 1], t = suave(0, 1, (hora - a.h) / (b.h - a.h));
  return { h: hora, topo: misturar(a.topo, b.topo, t), meio: misturar(a.meio, b.meio, t), base: misturar(a.base, b.base, t), luz: misturar(a.luz, b.luz, t), nevoa: misturar(a.nevoa, b.nevoa, t) };
}

/** Sorteio fixo por número: a paisagem é a mesma sempre que o mesmo trecho passa. */
const acaso = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const AZUL: RGB = [24, 66, 152], FERRO: RGB = [52, 57, 66], AMARELO: RGB = [244, 198, 46];

export type OpcoesSaudacao = { hora: number; claro: boolean; fonte: string; /** dia de Brasília, "2026-12-21" */ data?: string };

/** Data comemorativa, se houver. O enfeite dura a semana toda em volta dela: no feriado mesmo a usina está parada. */
export function festaDe(data = ''): 'natal' | 'ano-novo' | 'ferroviario' | null {
  const d = data.slice(5);
  if (d >= '12-15' && d <= '12-26') return 'natal';
  if (d >= '12-27' || (d >= '01-01' && d <= '01-05')) return 'ano-novo';
  return d >= '04-23' && d <= '04-30' ? 'ferroviario' : null; // 30/04/1854: a primeira ferrovia do Brasil
}
/** Um dia em cada cinco amanhece com chuva na cena, sempre o mesmo para todo mundo. É só enfeite, não é a previsão do tempo. */
export function choveEm(data = ''): boolean {
  if (!data || festaDe(data)) return false;
  let n = 7;
  for (const c of data) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return n % 5 === 0;
}

/**
 * Natal: antes do trem de hoje passa a maria-fumaça iluminada, devagar, com a cena à noite para as luzes aparecerem;
 * depois a hora volta ao normal e a AC44i entra. Tempos em segundos desde que a tela abriu.
 */
export const VAPOR = { passa: 11.5, amanhece: 10.6, dia: 12.6 };
/** Ano-Novo: de dia a cena também anoitece na abertura, para todo mundo ver os fogos; depois a hora volta ao normal. */
const FOGOS = { amanhece: 8.4, dia: 10.6 };
const apagar = (festa: ReturnType<typeof festaDe>) => (festa === 'natal' ? VAPOR : festa === 'ano-novo' ? FOGOS : null);
/** A cena está de noite por causa da festa? (a cor do texto acompanha) */
export function noiteDeFesta(t: number, data = ''): boolean { const q = apagar(festaDe(data)); return q !== null && t < q.dia - 0.9; }

export function desenharSaudacao(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, o: OpcoesSaudacao) {
  const { hora, claro } = o;
  const p = daHora(claro ? CLARO : ESCURO, hora), festa = festaDe(o.data), chuva = choveEm(o.data);
  const vapor = festa === 'natal', escurece = apagar(festa), anoitece = escurece ? 1 - suave(escurece.amanhece, escurece.dia, t) : 0;
  if (anoitece > 0) { const n = daHora(claro ? CLARO : ESCURO, 22); for (const k of ['topo', 'meio', 'base', 'luz', 'nevoa'] as const) p[k] = misturar(p[k], claro ? misturar(n[k], [16, 26, 58], 0.45) : n[k], anoitece); }
  if (chuva) { // céu fechado: tudo puxa para o cinza e a luz cai um pouco
    const cinza = (c: RGB): RGB => { const v = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return misturar(c, [v * 0.94, v * 0.99, v * 1.06], 0.72); };
    p.topo = misturar(cinza(p.topo), [70, 80, 96], 0.22); p.meio = misturar(cinza(p.meio), [96, 106, 120], 0.2); p.base = misturar(cinza(p.base), [120, 128, 140], 0.2);
    p.luz = misturar(cinza(p.luz), [150, 160, 176], 0.25); p.nevoa = cinza(p.nevoa);
  }
  // noite: 0 de dia, 1 com tudo escuro. Controla estrelas, farol e janelas.
  const noite = Math.max(anoitece, hora < 12 ? 1 - suave(5.1, 6.5, hora) : suave(17.5, 18.7, hora));
  const longe = (c: RGB, k: number) => cor(misturar(L(c), p.nevoa, k));
  function L(c: RGB): RGB { return [(c[0] * p.luz[0]) / 255, (c[1] * p.luz[1]) / 255, (c[2] * p.luz[2]) / 255]; }
  const l = (c: RGB, a = 1) => cor(L(c), a);
  const chao = Math.round(H * 0.87);
  const u = H / 150; // unidade: a cena foi desenhada para 150 de altura
  const VEL = 118 * u;
  // no Natal a câmera quase não anda enquanto a maria-fumaça passa; depois acompanha a AC44i, ganhando velocidade
  const tTrem = vapor ? t - VAPOR.passa : t;
  const cameraEm = (q: number) => q * 9 * u;
  const andou = !vapor ? t * VEL : tTrem <= 0 ? cameraEm(t) : cameraEm(VAPOR.passa) + (tTrem < 2 ? (tTrem * tTrem) / 4 : tTrem - 1) * VEL + tTrem * 0.1 * u;

  // ---------- céu ----------
  const ceu = ctx.createLinearGradient(0, 0, 0, chao);
  ceu.addColorStop(0, cor(p.topo)); ceu.addColorStop(0.55, cor(p.meio)); ceu.addColorStop(1, cor(p.base));
  ctx.fillStyle = ceu; ctx.fillRect(0, 0, W, H);

  if (noite > 0.02 && !chuva) {
    for (let i = 0; i < Math.min(110, W / 6); i++) {
      const y = acaso(i + 40) ** 1.4 * chao * 0.72, brilho = 0.35 + 0.65 * acaso(i + 90);
      ctx.fillStyle = `rgba(255,255,255,${noite * brilho * (0.55 + 0.45 * Math.sin(t * (0.8 + acaso(i)) + i)) * (claro ? 0.75 : 0.95)})`;
      const r = (0.45 + acaso(i + 7) * 0.85) * Math.min(1.3, u);
      ctx.beginPath(); ctx.arc(acaso(i + 1) * W, y, r, 0, 6.283); ctx.fill();
    }
  }
  // sol e lua fazem o arco no lado direito, longe do texto; no celular ficam mais baixos, ao lado da frase curta
  const arco = (f: number): [number, number] => [W * (W < 560 ? 0.86 + 0.09 * f : 0.5 + 0.44 * f), chao * (0.86 - (W < 560 ? 0.34 : 0.7) * Math.sin(Math.PI * Math.min(1, Math.max(0, f))))];
  if (hora > 5.4 && hora < 18.6 && !chuva && anoitece < 1) {
    ctx.globalAlpha = 1 - anoitece;
    const [x, y] = arco((hora - 5.6) / 12.8);
    const quente = Math.max(0, 1 - Math.abs(hora - 6.1) / 1.7, 1 - Math.abs(hora - 17.7) / 1.7);
    const c = misturar([255, 247, 214], [255, 176, 96], quente), r = 11 * u * (1 + quente * 0.35);
    const g = ctx.createRadialGradient(x, y, 0, x, y, H * (0.75 + quente * 0.6));
    g.addColorStop(0, cor(c, 0.75)); g.addColorStop(0.25, cor(c, 0.28)); g.addColorStop(1, cor(c, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, chao);
    ctx.fillStyle = cor(misturar(c, [255, 255, 255], 0.45)); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (noite > 0.05 && !chuva) {
    const [x, y] = arco(hora > 6 && hora < 18 ? 0.36 : ((hora - 18 + 24) % 24) / 12), r = 9.5 * u;
    const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 7);
    g.addColorStop(0, `rgba(214,226,255,${0.42 * noite})`); g.addColorStop(1, 'rgba(214,226,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
    ctx.fillStyle = `rgba(244,247,255,${noite})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(176,190,222,${0.55 * noite})`;
    for (const [dx, dy, k] of [[-0.35, -0.2, 0.26], [0.3, 0.25, 0.2], [0.1, -0.5, 0.14], [-0.15, 0.45, 0.16]]) { ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, k * r, 0, 6.283); ctx.fill(); }
  }

  // virada do ano: o rojão sobe riscando, estoura, clareia o céu e as pontas caem se apagando; tudo longe do texto
  if (festa === 'ano-novo' && noite > 0.3) {
    const CORES: RGB[] = [[255, 206, 96], [110, 196, 255], [255, 112, 112], [140, 255, 176], [232, 150, 255], [255, 244, 214]];
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < (W < 560 ? 5 : 8); i++) {
      const per = 2.5 + i * 0.31, q = t / per + i * 0.29, n = Math.floor(q), k = (q - n) * per; // segundos deste rojão
      const x = W * ((W < 560 ? 0.62 : 0.46) + acaso(n * 5 + i) * (W < 560 ? 0.35 : 0.52)), y = (15 + acaso(n * 7 + i * 3) * 38) * u;
      const c = CORES[(n * 2 + i) % CORES.length]!, c2 = CORES[(n * 2 + i + 2) % CORES.length]!;
      if (k < 0.5) { // subida
        const s = k / 0.5, yy = mix(chao - 12 * u, y, 1 - (1 - s) ** 2);
        ctx.strokeStyle = cor([255, 220, 160], 0.75 * noite * (1 - s * 0.5)); ctx.lineWidth = 0.9 * u; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + Math.sin(s * 9 + i) * 0.7 * u, yy + 8 * u * (1 - s)); ctx.stroke();
        continue;
      }
      const e = (k - 0.5) / 1.7; if (e > 1) continue;
      const R = (17 + acaso(n + i * 11) * 9) * u, abre = 1 - (1 - e) ** 3.4, some = (1 - e) ** 1.4 * noite, cai = e * e * 9 * u;
      if (e < 0.5) { const f = (1 - e / 0.5) ** 2 * noite, g = ctx.createRadialGradient(x, y, 0, x, y, R * 2.3); g.addColorStop(0, cor(misturar(c, [255, 255, 255], 0.5), 0.6 * f)); g.addColorStop(0.3, cor(c, 0.2 * f)); g.addColorStop(1, cor(c, 0)); ctx.fillStyle = g; ctx.fillRect(x - R * 2.3, y - R * 2.3, R * 4.6, R * 4.6); }
      for (const [parte, tinta, raios] of [[1, c, 22], [0.58, c2, 14]] as const) {
        const de = Math.max(0, abre - 0.3 * (1 - e * 0.6)) * R * parte, ate = abre * R * parte;
        ctx.strokeStyle = cor(tinta, some); ctx.lineWidth = 1.05 * u; ctx.beginPath();
        for (let j = 0; j < raios; j++) { const a = (j / raios) * 6.283 + n * parte, v = 0.86 + acaso(j + n) * 0.2; ctx.moveTo(x + Math.cos(a) * de * v, y + Math.sin(a) * de * v + cai * 0.6); ctx.lineTo(x + Math.cos(a) * ate * v, y + Math.sin(a) * ate * v + cai); }
        ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${some * (0.55 + 0.45 * Math.sin(t * 31 + i))})`; ctx.beginPath();
        for (let j = 0; j < raios; j++) { const a = (j / raios) * 6.283 + n * parte, v = 0.86 + acaso(j + n) * 0.2, px = x + Math.cos(a) * ate * v, py = y + Math.sin(a) * ate * v + cai; ctx.moveTo(px + 0.6 * u, py); ctx.arc(px, py, 0.6 * u, 0, 6.283); }
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // nuvens: montinhos arredondados com a base reta e a barriga na sombra
  const passoN = 210 * u, dn = t * 3.2 * u;
  for (let k = Math.floor(dn / passoN) - 1; k * passoN - dn < W + passoN; k++) {
    const x = k * passoN - dn + acaso(k + 5) * passoN * 0.5, y = (18 + acaso(k + 17) * 44) * u, e = (0.6 + acaso(k + 29) * 0.75) * u;
    const alfa = mix(claro ? 0.92 : 0.6, 0.16, noite);
    const topoN = misturar(misturar(p.base, [255, 255, 255], 0.72), p.meio, noite * 0.6), baseN = misturar(topoN, p.meio, 0.5);
    const g = ctx.createLinearGradient(0, y - 13 * e, 0, y + 5 * e);
    g.addColorStop(0, cor(topoN, alfa)); g.addColorStop(1, cor(baseN, alfa * 0.65));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 32 * e, y + 5 * e);
    for (const [cx, cy, r] of [[-24, 0, 7], [-12, -5, 10], [4, -8, 13], [19, -3, 9], [30, 1, 6]]) ctx.arc(x + cx * e, y + cy * e, r * e, Math.PI, 0);
    ctx.lineTo(x + 36 * e, y + 5 * e); ctx.closePath(); ctx.fill();
  }

  // ---------- serra em três planos ----------
  const serra = (baseY: number, amp: number, vel: number, freq: number, c: RGB, k: number, fase: number) => {
    const d = andou * vel;
    const g = ctx.createLinearGradient(0, baseY - amp * 1.3, 0, chao);
    g.addColorStop(0, longe(c, k)); g.addColorStop(1, longe(c, Math.min(1, k + 0.28)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, chao);
    for (let x = 0; x <= W + 5; x += 5) {
      const q = ((x + d) / u) * freq + fase;
      ctx.lineTo(x, baseY - amp * (0.52 * Math.sin(q) + 0.28 * Math.sin(q * 2.17 + 1.3) + 0.12 * Math.sin(q * 4.7 + 0.6) + 0.05 * Math.sin(q * 11.3)));
    }
    ctx.lineTo(W, chao); ctx.fill();
  };
  serra(chao - 46 * u, 15 * u, 0.018, 0.011, [92, 128, 168], 0.62, 0.4);
  serra(chao - 31 * u, 12 * u, 0.045, 0.017, [70, 118, 128], 0.42, 2.1);
  serra(chao - 17 * u, 8 * u, 0.1, 0.026, [66, 120, 86], 0.2, 4.4);
  if (noite > 0.05) {
    // luzes da cidade no pé da serra
    const d = andou * 0.045, passo = 23 * u;
    for (let k = Math.floor(d / passo); k * passo - d < W + passo; k++) if (acaso(k + 3) > 0.42) {
      ctx.fillStyle = `rgba(255,${200 + (acaso(k) * 40 | 0)},130,${noite * (0.4 + 0.5 * acaso(k + 8))})`;
      ctx.fillRect(k * passo - d, chao - (19 + acaso(k + 2) * 13) * u, 1.5 * u, 1.5 * u);
    }
  }

  // ---------- usina, mata e estação ----------
  const luzes: (() => void)[] = []; // o que brilha na usina entra depois dela
  const brilho = (x: number, y: number, r: number, c: RGB, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, cor(c, a)); g.addColorStop(0.3, cor(c, a * 0.38)); g.addColorStop(1, cor(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const arvore = (x: number, base: number, e: number, tom: number) => {
    const c = misturar([58, 116, 66], [104, 146, 66], tom);
    ctx.fillStyle = longe([92, 70, 54], 0.12); ctx.fillRect(x - 1 * e, base - 9 * e, 2 * e, 9 * e);
    for (const [dx, dy, r, k] of [[0, -13, 7.5, 0], [-5, -10, 5.5, -0.1], [5, -10.500, 5.500, -0.06], [1.500, -17, 5, 0.12]]) {
      ctx.fillStyle = longe(misturar(c, k > 0 ? [190, 214, 120] : [10, 40, 30], Math.abs(k) * 1.8), 0.1);
      ctx.beginPath(); ctx.arc(x + dx * e, base + dy * e, r * e, 0, 6.283); ctx.fill();
    }
  };
  const VM = 0.3, dm = andou * VM, piso = chao - 13 * u;
  ctx.fillStyle = longe([112, 152, 84], 0.12); ctx.fillRect(0, piso - 2 * u, W, chao - piso + 4 * u);
  const TRECHO = 760 * u;
  for (let k = Math.floor((dm - 60 * u) / TRECHO); k * TRECHO - dm < W + 60 * u; k++) {
    const x0 = k * TRECHO - dm;
    // mata em volta, com clareira onde fica a usina
    for (let i = 0; i < 46; i++) {
      const f = i / 46;
      if (f > 0.235 && f < 0.66) continue;
      const x = x0 + (f + acaso(i + 11) * 0.016) * TRECHO;
      if (x > -20 * u && x < W + 20 * u) arvore(x, piso + acaso(i + 3) * 3 * u, (0.75 + acaso(i + 21) * 0.6) * u, acaso(i + 31));
    }
    const X = (a: number) => x0 + (190 + a) * u, Y = (a: number) => piso + (1 - a) * u;
    if (X(330) < -20 * u || X(-20) > W + 20 * u) continue;
    // galpão do estaleiro: telhado em dente de serra, faixa azul e portão aberto
    ctx.fillStyle = longe([206, 213, 220], 0.12); ctx.fillRect(X(0), Y(30), 150 * u, 30 * u);
    ctx.fillStyle = longe([170, 180, 190], 0.12);
    for (let i = 0; i <= 29; i++) ctx.fillRect(X(i * 5.1), Y(30), 0.7 * u, 30 * u);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = longe([148, 160, 174], 0.12); ctx.beginPath(); ctx.moveTo(X(i * 25), Y(30)); ctx.lineTo(X(i * 25), Y(40)); ctx.lineTo(X(i * 25 + 25), Y(30)); ctx.fill();
      ctx.fillStyle = longe([196, 226, 244], 0.05); ctx.fillRect(X(i * 25), Y(38.5), 2.2 * u, 7.5 * u);
    }
    ctx.fillStyle = longe(AZUL, 0.08); ctx.fillRect(X(0), Y(26), 150 * u, 4.5 * u);
    ctx.fillStyle = longe([255, 255, 255], 0); ctx.font = `800 ${4.4 * u}px ${o.fonte}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText(festa === 'ferroviario' && Math.floor(t / 6) % 2 ? 'PARABÉNS, FERROVIÁRIO!' : 'USINA DE TRILHOS ZTP', X(6), Y(23.6));
    ctx.fillStyle = longe([44, 52, 66], 0.05); ctx.fillRect(X(96), Y(18), 34 * u, 18 * u);
    // pórtico rolante com uma barra pendurada
    const cx = X(214 + Math.sin(t * 0.32) * 16), desce = 5 + Math.sin(t * 0.55) * 4;
    ctx.fillStyle = longe(AMARELO, 0.06);
    for (const a of [168, 256]) { ctx.beginPath(); ctx.moveTo(X(a - 4), Y(0)); ctx.lineTo(X(a - 1), Y(34)); ctx.lineTo(X(a + 1), Y(34)); ctx.lineTo(X(a + 4), Y(0)); ctx.lineTo(X(a + 2), Y(0)); ctx.lineTo(X(a), Y(27)); ctx.lineTo(X(a - 2), Y(0)); ctx.fill(); }
    ctx.fillRect(X(160), Y(38), 104 * u, 4.5 * u);
    ctx.fillStyle = longe([196, 146, 20], 0.06); ctx.fillRect(X(160), Y(34.6), 104 * u, 1.1 * u);
    ctx.fillStyle = longe(FERRO, 0.05); ctx.fillRect(cx - 5 * u, Y(40.500), 10 * u, 3.4 * u); ctx.fillRect(cx - 13 * u, Y(33.5), 0.8 * u, (10 + desce) * u); ctx.fillRect(cx + 12.4 * u, Y(33.500), 0.8 * u, (10 + desce) * u);
    ctx.fillStyle = longe([176, 120, 92], 0.03); ctx.fillRect(cx - 32 * u, Y(23.5 - desce), 64 * u, 2.2 * u);
    // pilhas de trilho no pátio
    for (let i = 0; i < 4; i++) { ctx.fillStyle = longe(i % 2 ? [160, 108, 84] : [186, 130, 100], 0.05); ctx.fillRect(X(178 + i * 1.5), Y(2.4 + i * 2.4), (72 - i * 3) * u, 1.9 * u); }
    // postes de luz do pátio
    for (const a of [-12, 158, 268, 312]) {
      ctx.fillStyle = longe([120, 130, 144], 0.05); ctx.fillRect(X(a), Y(44), 1.1 * u, 44 * u); ctx.fillRect(X(a - 4), Y(44.500), 9 * u, 1.3 * u);
      if (noite > 0.05) luzes.push(() => { brilho(X(a + 0.5), Y(43), 26 * u, [255, 226, 170], 0.75 * noite); ctx.fillStyle = `rgba(255,246,222,${noite})`; ctx.fillRect(X(a - 4), Y(43.300), 9 * u, 1.4 * u); });
    }
    if (noite > 0.05) luzes.push(() => {
      ctx.fillStyle = `rgba(255,210,136,${0.92 * noite})`; ctx.fillRect(X(96), Y(18), 34 * u, 18 * u);
      ctx.fillStyle = `rgba(120,70,30,${0.5 * noite})`; ctx.fillRect(X(104), Y(9), 7 * u, 9 * u); ctx.fillRect(X(114), Y(12), 11 * u, 12 * u);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = `rgba(255,232,180,${0.85 * noite})`; ctx.fillRect(X(i * 25), Y(38.5), 2.2 * u, 7.5 * u); }
      brilho(X(113), Y(8), 36 * u, [255, 200, 120], 0.45 * noite);
    });
    // solda no portão: clarão azulado em pulsos, de dia e de noite
    const s = (t * 0.45) % 1;
    if (s < 0.42) luzes.push(() => { const a = (0.5 + 0.5 * Math.sin(t * 61) * Math.sin(t * 37)) * (0.45 + 0.55 * noite); brilho(X(118), Y(8), (14 + 16 * noite) * u, [190, 220, 255], a); brilho(X(118), Y(8), 5 * u, [255, 255, 255], a); });
  }

  // as luzes da usina entram aqui: o trem ainda vai passar na frente delas
  for (const acender of luzes) acender();

  // ---------- postes da linha com fios ----------
  const VP = 0.62, passoP = 172 * u, dp = andou * VP, altoP = chao - 63 * u;
  const postes: number[] = [];
  for (let k = Math.floor(dp / passoP) - 1; k * passoP - dp < W + passoP; k++) postes.push(k * passoP - dp);
  ctx.strokeStyle = l([72, 80, 92], claro ? 0.5 : 0.62); ctx.lineWidth = Math.max(0.7, 0.8 * u); ctx.beginPath();
  for (let i = 0; i < postes.length - 1; i++) for (const [dx, dy] of [[-7, 3], [7, 3], [0, 9]]) {
    const a = postes[i] + dx * u, b = postes[i + 1] + dx * u; ctx.moveTo(a, altoP + dy * u); ctx.quadraticCurveTo((a + b) / 2, altoP + (dy + 11) * u, b, altoP + dy * u);
  }
  ctx.stroke();
  for (const x of postes) { ctx.fillStyle = l([112, 96, 84]); ctx.fillRect(x - 1.1 * u, altoP - 2 * u, 2.2 * u, 65 * u); ctx.fillRect(x - 9 * u, altoP + 3 * u, 18 * u, 1.7 * u); }

  // ---------- via ----------
  const lastro = ctx.createLinearGradient(0, chao - 3 * u, 0, H);
  lastro.addColorStop(0, l([168, 160, 150])); lastro.addColorStop(1, l([118, 112, 108]));
  ctx.fillStyle = lastro; ctx.fillRect(0, chao - 2 * u, W, H - chao + 2 * u);
  const pedra = 7 * u, dv = andou;
  for (let k = Math.floor(dv / pedra); k * pedra - dv < W; k++) { ctx.fillStyle = l(acaso(k) > 0.5 ? [196, 188, 178] : [98, 92, 88], 0.75); ctx.fillRect(k * pedra - dv, chao + (6 + acaso(k + 5) * 11) * u, 2.4 * u, 1.6 * u); }
  const passoD = 19 * u;
  ctx.fillStyle = l([104, 84, 72]);
  for (let k = Math.floor(dv / passoD) - 1; k * passoD - dv < W; k++) ctx.fillRect(k * passoD - dv, chao + 2.6 * u, 10 * u, 3.4 * u);

  // ---------- trem ----------
  // a composição fica mais perto e pega a luz da lua: à noite clareia um pouco em relação ao fundo
  p.luz = misturar(p.luz, [176, 192, 236], noite * 0.42);
  const m = 8.1 * u, LL = COMPRIMENTO * m, balanco = Math.sin(t * 7.3) * 0.25 * u;
  const chega = 1 - suave(0, 2.6, tTrem); // entra vindo de trás na abertura da tela
  const frente = W * (W < 560 ? 0.955 : 0.9) + Math.sin(t * 0.21) * 9 * u - chega * W * 0.9;
  const lx = frente - LL, tr = chao - 0.4 * u;
  const LX = (x: number) => frente - x * m, LY = (y: number) => tr - y * m + balanco; // em metros da locomotiva
  // Rodeiros: roda maciça (sem raios), com o friso encostado no trilho, disco na sombra e pista polida.
  const roda = (x: number, r: number) => {
    const y = tr - r;
    ctx.fillStyle = l([24, 26, 31]); ctx.beginPath(); ctx.arc(x, y + 0.35 * u, r + 0.55 * u, 0, 6.283); ctx.fill(); // friso, atrás
    const g = ctx.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, l([206, 214, 224])); g.addColorStop(0.5, l([138, 146, 158])); g.addColorStop(1, l([92, 98, 110]));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); // pista
    ctx.fillStyle = l([92, 74, 66]); ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 6.283); ctx.fill(); // disco
    ctx.fillStyle = l([124, 102, 90]); ctx.beginPath(); ctx.arc(x, y - r * 0.05, r * 0.6, 0, 6.283); ctx.fill();
    // marca de giz no disco: é ela que mostra a roda girando
    const a = andou / r;
    ctx.strokeStyle = l([226, 220, 208], 0.75); ctx.lineWidth = 0.55 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.68, a, a + 0.75); ctx.stroke(); ctx.lineCap = 'butt';
  };
  /** Tampa do rolamento na ponta do eixo, com os três parafusos girando junto com a roda. */
  const rolamento = (x: number, y: number, r: number, raioRoda: number) => {
    ctx.fillStyle = l([58, 64, 74]); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = l([176, 186, 198]); ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 6.283); ctx.fill();
    ctx.fillStyle = l([52, 58, 68]);
    for (let i = 0; i < 3; i++) { const a = andou / raioRoda + i * 2.094; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, r * 0.17, 0, 6.283); ctx.fill(); }
  };
  const mola = (x: number, y: number, larg: number, alt: number) => {
    ctx.fillStyle = l([24, 27, 33]); ctx.fillRect(x - larg / 2, y, larg, alt);
    ctx.fillStyle = l([196, 148, 60]);
    const n = 4; for (let i = 0; i < n; i++) ctx.fillRect(x - larg / 2, y + (i * alt) / n, larg, (alt / n) * 0.52);
  };
  /** Truque de vagão: dois rodeiros, a lateral fundida em arco, molas no meio e a travessa. */
  const truque = (x: number) => {
    const r = 4 * u, e = 7.4 * u, eixo = tr - r;
    roda(x - e, r); roda(x + e, r);
    const g = ctx.createLinearGradient(0, eixo - 4.6 * u, 0, eixo + 2.6 * u);
    g.addColorStop(0, l([108, 118, 132])); g.addColorStop(1, l([56, 62, 73]));
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(x - e - 2.4 * u, eixo - 1.9 * u); ctx.lineTo(x - e + 0.6 * u, eixo - 2.3 * u); ctx.lineTo(x - 3.4 * u, eixo - 4.6 * u); ctx.lineTo(x + 3.4 * u, eixo - 4.6 * u);
    ctx.lineTo(x + e - 0.6 * u, eixo - 2.3 * u); ctx.lineTo(x + e + 2.4 * u, eixo - 1.9 * u); ctx.lineTo(x + e + 2.2 * u, eixo + 0.3 * u); ctx.lineTo(x + e - 2 * u, eixo + 0.3 * u);
    ctx.lineTo(x + 3 * u, eixo + 2.5 * u); ctx.lineTo(x - 3 * u, eixo + 2.5 * u); ctx.lineTo(x - e + 2 * u, eixo + 0.3 * u); ctx.lineTo(x - e - 2.2 * u, eixo + 0.3 * u); ctx.closePath(); ctx.fill();
    // janela das molas e os dois vãos da lateral
    ctx.fillStyle = l([24, 27, 33]);
    for (const q of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + q * 3.3 * u, eixo - 2.8 * u); ctx.lineTo(x + q * 5.3 * u, eixo - 1.5 * u); ctx.lineTo(x + q * 5.1 * u, eixo - 0.5 * u); ctx.lineTo(x + q * 3.3 * u, eixo + 0.8 * u); ctx.fill(); }
    ctx.fillRect(x - 2.6 * u, eixo - 3.1 * u, 5.2 * u, 4.6 * u);
    ctx.fillStyle = l([128, 138, 152]); ctx.fillRect(x - 2.6 * u, eixo - 3.1 * u, 5.2 * u, 1.3 * u);
    for (const q of [-1.6, 0, 1.6]) mola(x + q * u, eixo - 1.6 * u, 1.2 * u, 3 * u);
    rolamento(x - e, eixo, 1.75 * u, r); rolamento(x + e, eixo, 1.75 * u, r);
  };
  // tudo da AC44i em diante só existe depois que a maria-fumaça sai
  if (vapor && tTrem < 0.05) {
    const mv = 11.2 * u, caminho = W + (COMPRIMENTO_VAPOR + 2) * mv;
    desenharVapor(ctx, { t, frenteEm: (q) => { const k = q / VAPOR.passa; return caminho * (0.8 * k + 0.2 * k * Math.abs(k)) + 1.5 * mv; }, cameraEm, trilho: tr, m: mv, W, l });
  } else {
  // sombra embaixo da composição
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, chao - 1.5 * u, Math.max(0, frente - 3 * u), 5 * u);

  // Trilheiro: pranchas escuras engatadas, com os trilhos inteiriços em camadas passando por dentro das armações amarelas.
  const VG = 98 * u, CAMADAS = 5, PASSO = 3.15 * u, base = tr - 14.4 * u;
  const carga = lx - 11.2 * u; // onde terminam as pontas, atrás da locomotiva
  const vagoes: { x: number; y: number; lg: number }[] = [];
  for (let v = 0; lx - 5 * u - v * VG > -6 * u; v++) {
    const dir = lx - 5 * u - v * VG, lg = VG - 5 * u;
    vagoes.push({ x: dir - lg, y: tr - 11.7 * u + (Math.sin(t * (5.3 + acaso(v + 4) * 1.6) + v * 2.3) * 0.3 + Math.sin(t * 1.7 + v * 1.1) * 0.16) * u, lg });
  }
  // as outras fileiras de trilho, atrás da primeira, fecham o fundo da carga
  if (carga > 0) { ctx.fillStyle = l([70, 45, 37]); ctx.fillRect(0, base - (CAMADAS - 1) * PASSO + 1 * u, Math.max(0, carga - 6 * u), (CAMADAS - 1) * PASSO + 2 * u); }
  // o lado de trás das armações aparece por entre os trilhos
  ctx.fillStyle = l([176, 130, 22]);
  for (const { x, y, lg } of vagoes) for (const f of [0.13, 0.38, 0.63, 0.88]) ctx.fillRect(x + lg * f - 0.2 * u, y - 19.5 * u, 1.6 * u, 19.5 * u);
  for (const { x, y, lg } of vagoes) {
    ctx.fillStyle = l([30, 34, 41]); ctx.fillRect(x + lg - 1 * u, y + 2 * u, 7 * u, 1.7 * u); // engate
    ctx.fillStyle = l([24, 27, 33]); ctx.fillRect(x + lg * 0.3, y + 5 * u, lg * 0.4, 1.4 * u); // timoneria do freio
    truque(x + lg * 0.17); truque(x + lg * 0.83);
    // longarina em barriga de peixe, com os reforços
    const g = ctx.createLinearGradient(0, y, 0, y + 6.4 * u); g.addColorStop(0, l([88, 100, 116])); g.addColorStop(1, l([46, 53, 65]));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lg, y); ctx.lineTo(x + lg, y + 3 * u); ctx.lineTo(x + lg * 0.7, y + 3.2 * u); ctx.lineTo(x + lg * 0.62, y + 6.2 * u); ctx.lineTo(x + lg * 0.38, y + 6.2 * u); ctx.lineTo(x + lg * 0.3, y + 3.2 * u); ctx.lineTo(x, y + 3 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = l([34, 40, 50], 0.7); for (let i = 1; i < 14; i++) ctx.fillRect(x + (lg * i) / 14, y + 1.2 * u, 0.6 * u, (i > 4 && i < 10 ? 4.6 : 1.7) * u);
    ctx.fillStyle = l([150, 162, 178]); ctx.fillRect(x, y, lg, 0.8 * u);
    ctx.fillStyle = l([232, 238, 246], 0.85); ctx.fillRect(x + lg * 0.45, y + 2.4 * u, 6 * u, 0.8 * u); ctx.fillRect(x + lg * 0.45, y + 3.8 * u, 4 * u, 0.7 * u); // inscrição
  }
  const PONTAS: RGB[] = [[208, 52, 44], [44, 98, 196], [244, 198, 46], [208, 52, 44], [244, 198, 46]];
  for (let c = 0; c < CAMADAS; c++) {
    const y = base - c * PASSO, x1 = carga - (c % 2 ? 4.5 : 0) * u - c * 0.9 * u;
    if (x1 < 0) continue;
    const onda = (x: number) => Math.sin(x / (46 * u) + t * 5.2 + c) * 0.14 * u;
    // o perfil do trilho de lado: boleto polido, alma na sombra e patim enferrujado
    const faixa = (dy: number, alt: number, tinta: RGB) => {
      ctx.fillStyle = l(tinta); ctx.beginPath(); ctx.moveTo(0, y + dy + onda(0));
      for (let x = 0; x < x1; x += 14 * u) ctx.lineTo(x, y + dy + onda(x));
      ctx.lineTo(x1, y + dy + onda(x1)); ctx.lineTo(x1, y + dy + alt); ctx.lineTo(0, y + dy + alt); ctx.fill();
    };
    faixa(0, 0.95 * u, [204, 178, 162]); faixa(0.8 * u, 0.95 * u, [92, 58, 46]); faixa(1.6 * u, 0.75 * u, [150, 98, 76]);
    ctx.fillStyle = l([246, 240, 234], 0.8); ctx.fillRect(0, y, x1, 0.32 * u);
    ctx.fillStyle = l(PONTAS[c]); ctx.fillRect(x1 - 0.4 * u, y - 0.1 * u, 1.5 * u, 2.5 * u);
    // reflexo do céu correndo no boleto
    const bx = x1 - ((t * 70 * u + c * 83 * u) % (x1 + 120 * u)), b = ctx.createLinearGradient(bx - 34 * u, 0, bx + 34 * u, 0);
    b.addColorStop(0, 'rgba(255,255,255,0)'); b.addColorStop(0.5, `rgba(255,255,255,${0.75 - 0.4 * noite})`); b.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = b; ctx.fillRect(Math.max(0, bx - 34 * u), y, Math.max(0, Math.min(x1, bx + 34 * u) - Math.max(0, bx - 34 * u)), 0.8 * u);
  }
  // armações amarelas na frente: colunas com pé em triângulo, travessa em cima e o grampo vermelho
  for (const { x, y, lg } of vagoes) {
    for (const f of [0.13, 0.38, 0.63, 0.88]) {
      const cx = x + lg * f, alto = y - 18.6 * u;
      const g = ctx.createLinearGradient(cx - 2 * u, 0, cx + 2 * u, 0); g.addColorStop(0, l([255, 214, 74])); g.addColorStop(1, l([222, 164, 26]));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - 1.1 * u, alto); ctx.lineTo(cx + 1.1 * u, alto); ctx.lineTo(cx + 1.3 * u, y - 9 * u); ctx.lineTo(cx + 4.6 * u, y); ctx.lineTo(cx - 1.4 * u, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = l([198, 48, 40]); ctx.fillRect(cx - 1.7 * u, alto + 1.2 * u, 3.4 * u, 1.3 * u); ctx.fillRect(cx - 1.5 * u, y - 8.2 * u, 3 * u, 1 * u);
    }
    ctx.fillStyle = l([240, 188, 44]); ctx.fillRect(x + lg * 0.13 - 1 * u, y - 0.9 * u, lg * 0.75 + 2 * u, 1.3 * u); // travessa de baixo
  }
  // cabeceira do trilheiro, encostada na locomotiva: quadro alto com a grade de proteção
  if (vagoes.length) {
    const v0 = vagoes[0], x = v0.x + v0.lg - 4.6 * u, alto = v0.y - 21.5 * u;
    ctx.fillStyle = l([255, 208, 62]); ctx.fillRect(x, alto, 1.8 * u, 21.5 * u); ctx.fillRect(x + 3.4 * u, alto, 1.4 * u, 21.5 * u); ctx.fillRect(x - 0.6 * u, alto, 6 * u, 1.6 * u);
    ctx.fillStyle = l([214, 158, 26]); for (let i = 1; i < 5; i++) ctx.fillRect(x + 1.6 * u, alto + i * 4 * u, 2 * u, 0.9 * u);
  }

  // locomotiva AC44i da Rumo, de frente para a direita (desenho em locomotivaAC44.ts); só as rodas são refeitas a cada quadro
  ctx.fillStyle = l([20, 23, 29]); ctx.fillRect(LX(21.4), LY(1.6), 20 * m, 0.75 * m);
  for (const meio of TRUQUES) for (const q of [-1, 0, 1]) roda(LX(meio + q * ENTRE_EIXOS), RAIO_RODA * m);
  desenharLocomotiva(ctx, frente, tr + balanco, m, l, o.fonte);
  for (const meio of TRUQUES) for (const q of [-1, 0, 1]) rolamento(LX(meio + q * ENTRE_EIXOS), tr - RAIO_RODA * m, 0.23 * m, RAIO_RODA * m);

  // maquinista: um vulto na janela da cabine, que de vez em quando acena para quem olha a tela
  {
    const [jx, jl] = JANELAS[1], x0 = LX(jx + jl - 0.07), y0 = LY(JANELA_Y[1] - 0.07), lj = (jl - 0.14) * m, aj = (JANELA_Y[1] - JANELA_Y[0] - 0.14) * m;
    const ciclo = (t + 5) % 13, aceno = suave(0, 0.35, ciclo) * (1 - suave(2, 2.4, ciclo)), sobe = Math.sin(t * 1.3) * 0.02 * m;
    if (noite > 0.03) { ctx.fillStyle = `rgba(255,214,140,${0.95 * noite})`; ctx.fillRect(x0, y0, lj, aj); }
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, lj, aj); ctx.clip();
    const cxM = x0 + lj * 0.46, cyM = y0 + aj * 0.44 + sobe, vulto = misturar([34, 42, 62], [44, 34, 30], noite);
    ctx.fillStyle = cor(L(vulto)); ctx.beginPath(); ctx.ellipse(cxM, y0 + aj * 1.02 + sobe, lj * 0.27, aj * 0.36, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = l([150, 106, 78]); ctx.beginPath(); ctx.arc(cxM, cyM, aj * 0.165, 0, 6.283); ctx.fill();
    ctx.fillStyle = l([24, 56, 126]); ctx.beginPath(); ctx.arc(cxM, cyM - aj * 0.04, aj * 0.18, Math.PI, 0); ctx.fill(); ctx.fillRect(cxM, cyM - aj * 0.07, aj * 0.3, aj * 0.055); // boné
    if (aceno > 0.02) {
      const a = Math.sin(t * 10) * 0.35 * aceno, ox = cxM - lj * 0.2, oy = y0 + aj * (1.05 - 0.35 * aceno);
      ctx.strokeStyle = l([150, 106, 78]); ctx.lineWidth = aj * 0.12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ox, oy + aj * 0.2); ctx.lineTo(ox - Math.sin(0.2 + a) * aj * 0.42, oy - Math.cos(a) * aj * 0.42 * aceno); ctx.stroke(); ctx.lineCap = 'butt';
    }
    ctx.restore();
  }

  // escapamento: a fumaça sai clara e fina, fica para trás e se desfaz
  for (let i = 0; i < 9; i++) {
    const k = (t * 0.62 + i / 9) % 1, n = Math.floor(t * 0.62 + i / 9) * 9 + i;
    const x = LX(13.15) - k * (54 + acaso(n) * 22) * u, y = LY(4.55) - (k ** 0.7 * (15 + acaso(n + 3) * 7) + Math.sin(k * 5 + n) * 1.2) * u, r = (1.3 + k * 7.5) * u;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r), c = misturar(L([150, 154, 160]), p.meio, 0.35);
    g.addColorStop(0, cor(c, 0.5 * (1 - k) ** 1.3)); g.addColorStop(1, cor(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Natal: pisca-pisca no corrimão da locomotiva e no alto das armações, com uma guirlanda na frente
  if (festa === 'natal') {
    const TONS: RGB[] = [[255, 80, 70], [90, 230, 130], [255, 210, 90], [110, 180, 255]];
    const pontos: [number, number][] = [];
    for (let i = 0; i <= 19; i++) { const x = 21.4 - i * 0.94; // termina na quina do teto da cabine: dali para a frente o nariz é mais baixo
      pontos.push([LX(x), LY((x > 10.6 ? 4.32 : x > 5.5 ? 4.5 : 4.68) - 0.14 * Math.abs(Math.sin(i * 1.571)))]); }
    for (const { x, y, lg } of vagoes) for (let i = 0; i < 9; i++) { const f = 0.13 + (i / 8) * 0.75; pontos.push([x + lg * f, y - (18.6 - 1.9 * Math.abs(Math.sin((i / 8) * 9.42))) * u]); }
    ctx.save();
    pontos.forEach(([x, y], i) => {
      if (x < -4 || x > W + 4) return;
      const c = TONS[i % 4]!, a = 0.35 + 0.65 * (Math.sin(t * 3.2 + (i % 4) * 1.57) > -0.2 ? 1 : 0.25);
      ctx.fillStyle = cor(c, a * (0.2 + 0.18 * noite)); ctx.beginPath(); ctx.arc(x, y, 2.3 * u, 0, 6.283); ctx.fill();
      ctx.fillStyle = cor(misturar(c, [255, 255, 255], 0.3), a); ctx.beginPath(); ctx.arc(x, y, 0.8 * u, 0, 6.283); ctx.fill();
    });
    ctx.restore();
    const gx = LX(1.75), gy = LY(2.36);
    ctx.strokeStyle = l([38, 120, 62]); ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.arc(gx, gy, 2.1 * u, 0, 6.283); ctx.stroke();
    ctx.fillStyle = l([224, 48, 44]); ctx.beginPath(); ctx.arc(gx, gy + 2.1 * u, 1 * u, 0, 6.283); ctx.fill();
  }
  // Dia do Ferroviário: bandeirinhas azuis e brancas no alto da carga
  if (festa === 'ferroviario') for (const { x, y, lg } of vagoes) for (let i = 0; i < 12; i++) {
    const bx = x + lg * (0.13 + (i / 12) * 0.75), by = y - (18.4 - 1.6 * Math.sin((i / 12) * 3.14)) * u, v = Math.sin(t * 6 + i) * 0.5 * u;
    ctx.fillStyle = l(i % 2 ? [250, 252, 255] : [34, 92, 196]); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 4.4 * u, by); ctx.lineTo(bx + 2.2 * u + v, by + 4.6 * u); ctx.fill();
  }

  }

  // trilho da frente
  ctx.fillStyle = l([92, 82, 80]); ctx.fillRect(0, chao + 1.2 * u, W, 2 * u);
  ctx.fillStyle = l([226, 232, 240]); ctx.fillRect(0, chao - 0.3 * u, W, 1.6 * u);

  // ---------- o que tem luz própria ----------
  if (tTrem >= 0.05 || !vapor) {
  if (noite > 0.03) {
    ctx.fillStyle = `rgba(255,214,140,${0.95 * noite})`;
    for (const [x, larg] of JANELAS.slice(0, 1)) ctx.fillRect(LX(x + larg - 0.06), LY(JANELA_Y[1] - 0.06), (larg - 0.12) * m, (JANELA_Y[1] - JANELA_Y[0] - 0.12) * m);
    brilho(LX(4.2), LY(3.85), 13 * u, [255, 206, 130], 0.35 * noite);
    const fx = LX(FAROL.x - 0.1), fy = LY(FAROL.y);
    const feixe = ctx.createLinearGradient(fx, 0, fx + 150 * u, 0); feixe.addColorStop(0, `rgba(255,240,200,${0.6 * noite})`); feixe.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = feixe; ctx.beginPath(); ctx.moveTo(fx, fy - 1.2 * u); ctx.lineTo(fx + 150 * u, fy - 12 * u); ctx.lineTo(fx + 150 * u, chao + 6 * u); ctx.lineTo(fx, fy + 1.6 * u); ctx.fill();
  }
  brilho(LX(FAROL.x - 0.1), LY(FAROL.y), (6 + 17 * noite) * u, [255, 244, 214], 0.55 + 0.45 * noite);
  ctx.fillStyle = '#fffdf4'; ctx.beginPath(); ctx.arc(LX(FAROL.x - 0.08), LY(FAROL.y), 1.05 * u, 0, 6.283); ctx.fill();
  }

  // mato bem perto da câmera, borrado pela velocidade
  const VF = 1.75, passoF = 64 * u, df = andou * VF;
  for (let k = Math.floor(df / passoF) - 1; k * passoF - df < W + passoF; k++) {
    if (acaso(k + 70) < 0.35) continue;
    const x = k * passoF - df + acaso(k + 71) * 20 * u, lg = (24 + acaso(k + 72) * 34) * u, a = (3.5 + acaso(k + 73) * 4) * u;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, l([88, 132, 66], 0.85)); g.addColorStop(1, l([88, 132, 66], 0));
    ctx.save(); ctx.translate(x, H + 1 * u); ctx.scale(lg, a * 1.6); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore();
  }

  if (chuva) {
    // chão molhado brilhando, respingos no trilho e a chuva em dois planos
    const g = ctx.createLinearGradient(0, chao, 0, H); g.addColorStop(0, cor(misturar(p.base, [255, 255, 255], 0.3), 0.34)); g.addColorStop(1, cor(p.base, 0.05));
    ctx.fillStyle = g; ctx.fillRect(0, chao + 2.6 * u, W, H - chao);
    const pingos = Math.min(240, W / 4.5), fundo = chao + 8 * u;
    for (const [q, comp, va, larg] of [[0, 7, 300, 0.55], [1, 12, 430, 0.85]] as const) {
      ctx.strokeStyle = `rgba(222,234,248,${(claro ? 0.5 : 0.34) * (q ? 1 : 0.7)})`; ctx.lineWidth = larg * u; ctx.beginPath();
      for (let i = q; i < pingos; i += 2) {
        const cai = (acaso(i) * fundo * 1.3 + t * va * u * (0.85 + acaso(i + 9) * 0.3)) % (fundo + 14 * u) - 12 * u;
        const x = (((acaso(i + 5) * (W + 60 * u) - cai * 0.32 - andou * 0.35) % (W + 60 * u)) + W + 60 * u) % (W + 60 * u) - 20 * u;
        ctx.moveTo(x, cai); ctx.lineTo(x - comp * 0.32 * u, cai + comp * u);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(232,242,252,${claro ? 0.7 : 0.5})`; ctx.lineWidth = 0.6 * u; ctx.beginPath();
    for (let i = 0; i < W / 16; i++) { const k = (t * 2.6 + acaso(i + 60)) % 1, n = Math.floor(t * 2.6 + acaso(i + 60)), x = acaso(i * 3 + n * 17) * W, r = (0.6 + k * 2.6) * u; if (k < 0.6) { ctx.moveTo(x - r, chao - 0.6 * u - k * 2 * u); ctx.lineTo(x - r * 0.5, chao - 0.4 * u); ctx.moveTo(x + r, chao - 0.6 * u - k * 2 * u); ctx.lineTo(x + r * 0.5, chao - 0.4 * u); } }
    ctx.stroke();
  }

  // calmaria atrás do texto, na cor do próprio céu
  const larg = W < 560 ? W * 0.8 : Math.min(W * 0.5, 520);
  ctx.save(); ctx.scale(1, (H * 0.6) / larg);
  const v = ctx.createRadialGradient(0, larg * 0.42, 0, 0, larg * 0.42, larg);
  const cv = claro && noite < 0.5 ? misturar(p.topo, [255, 255, 255], 0.5) : misturar(p.topo, [0, 0, 0], 0.25);
  v.addColorStop(0, cor(cv, 0.62)); v.addColorStop(0.55, cor(cv, 0.3)); v.addColorStop(1, cor(cv, 0));
  ctx.fillStyle = v; ctx.fillRect(0, 0, larg, larg * 1.42); ctx.restore();
}
