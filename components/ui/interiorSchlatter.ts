/**
 * O que aparece quando a porta laranja da Schlatter abre (a câmara de solda, com os cilindros, as garras e os mordentes de
 * cobre) e o coletor de pó ao lado da máquina. Pintado uma vez em telas à parte; só as garras de cima se mexem.
 */
import { pinceis, type RGB } from './schlatter';

type C2D = CanvasRenderingContext2D;
type Tinta = (c: RGB) => RGB;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const misturar = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const cor = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const PRETO: RGB = [0, 0, 0], BRANCO: RGB = [255, 255, 255];
const ACO: RGB = [104, 110, 120], COBRE: RGB = [186, 104, 58], CROMO: RGB = [196, 202, 210];

/** Peça redonda em pé (cilindro, haste): a luz corre de cima a baixo num lado só. */
function redonda(c: C2D, x: number, y: number, w: number, h: number, b: RGB, brilho = 0.6) {
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, cor(misturar(b, PRETO, 0.62))); g.addColorStop(0.16, cor(misturar(b, PRETO, 0.2))); g.addColorStop(0.3, cor(misturar(b, BRANCO, brilho))); g.addColorStop(0.4, cor(misturar(b, BRANCO, brilho * 0.3))); g.addColorStop(0.7, cor(misturar(b, PRETO, 0.34))); g.addColorStop(0.93, cor(misturar(b, PRETO, 0.66))); g.addColorStop(1, cor(misturar(b, PRETO, 0.48)));
  c.fillStyle = g; c.fillRect(x, y, w, h);
}

/** A câmara de solda vazia. `w` × `h` é o vão da porta; `yT`, `R`: o topo do trilho (a partir de cima) e a altura dele. */
export function pintarCamara(c: C2D, M: number, w: number, h: number, yT: number, R: number, mq: Tinta) {
  const { chapa, gastar, sextavado, rebite, cano, r } = pinceis(c, M, mq, 131);
  c.fillStyle = cor(mq([12, 13, 17])); c.fillRect(0, 0, w, h);
  // paredes de lado e teto fogem para o fundo: é o que dá a profundidade da caixa
  const fx = 0.13 * M, fy = 0.12 * M, fb = h - 0.1 * M;
  const face = (p: [number, number][], a: RGB, b: RGB, x0: number, y0: number, x1: number, y1: number) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, cor(mq(a))); g.addColorStop(1, cor(mq(b))); c.fillStyle = g; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  chapa(fx, fy, w - fx * 2, fb - fy, [62, 66, 74], { uso: 1.6, luz: 0.14, sombra: 0.5 });
  face([[0, 0], [fx, fy], [fx, fb], [0, h]], [92, 98, 108], [40, 43, 50], 0, 0, fx, 0);
  face([[w, 0], [w - fx, fy], [w - fx, fb], [w, h]], [44, 47, 54], [26, 28, 34], w, 0, w - fx, 0);
  face([[0, 0], [w, 0], [w - fx, fy], [fx, fy]], [22, 24, 28], [40, 43, 50], 0, 0, 0, fy);
  // chapas do fundo: emenda vertical, reforços e parafusos
  for (const x of [w * 0.5]) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(x, fy, Math.max(1, 0.014 * M), fb - fy); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x + 0.014 * M, fy, Math.max(0.7, 0.008 * M), fb - fy); }
  for (const x of [fx + 0.05 * M, w * 0.5 - 0.05 * M, w * 0.5 + 0.06 * M, w - fx - 0.05 * M]) for (let y = fy + 0.1 * M; y < yT - 0.5 * M; y += 0.26 * M) rebite(x, y, 0.013 * M);

  // ---------- em cima: a cabeça hidráulica, com os dois cilindros ----------
  const cab = yT - 1.28 * M;
  chapa(fx * 0.6, cab, w - fx * 1.2, 0.2 * M, ACO, { uso: 1.4, luz: 0.24, sombra: 0.5 });
  c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(fx * 0.6, cab + 0.2 * M, w - fx * 1.2, 0.05 * M);
  for (let i = 0; i < 6; i++) sextavado(w * (0.12 + i * 0.152), cab + 0.1 * M, 0.024 * M);
  for (const k of [0.25, 0.75]) {
    const x = w * k;
    redonda(c, x - 0.115 * M, cab + 0.2 * M, 0.23 * M, 0.34 * M, mq([70, 96, 138]), 0.42);
    chapa(x - 0.145 * M, cab + 0.21 * M, 0.29 * M, 0.05 * M, [120, 126, 134], { uso: 0.8 }); chapa(x - 0.145 * M, cab + 0.5 * M, 0.29 * M, 0.06 * M, [120, 126, 134], { uso: 0.8 });
    for (const d of [-0.11, 0.11]) sextavado(x + d * M, cab + 0.53 * M, 0.016 * M);
  }
  // mangueiras do óleo e o cabo da luminária, presos com abraçadeira
  c.save(); c.beginPath(); c.rect(0, 0, w, cab + 0.6 * M); c.clip();
  for (const [x0, x1, y1, t, k] of [[0.3, 0.16, 0.3, 0.05, [28, 28, 32]], [0.42, 0.34, 0.27, 0.042, [92, 52, 38]], [0.62, 0.66, 0.27, 0.042, [28, 28, 32]], [0.76, 0.86, 0.3, 0.05, [92, 52, 38]]] as [number, number, number, number, RGB][]) {
    const p: number[][] = []; for (let i = 0; i <= 12; i++) { const f = i / 12; p.push([w * mix(x0, x1, f * f) + Math.sin(f * 5) * 0.02 * M, mix(0, cab + y1 * M, f)]); }
    cano(p, t * M, mq(k)); c.fillStyle = cor(mq([170, 172, 176])); const q = p[7]!; c.fillRect(q[0]! - t * 0.62 * M, q[1]!, t * 1.24 * M, 0.018 * M);
  }
  c.restore();

  // ---------- atrás do trilho: barramento de cobre e as cordoalhas que levam a corrente ----------
  chapa(fx, yT - 0.62 * M, w - fx * 2, 0.07 * M, [150, 88, 52], { uso: 1.5, luz: 0.3 });
  for (const k of [0.2, 0.42, 0.58, 0.8]) sextavado(w * k, yT - 0.585 * M, 0.02 * M);
  for (const [a, b] of [[0.14, 0.06], [0.86, 0.94]] as const) for (let i = 0; i < 3; i++) { const p: number[][] = []; for (let j = 0; j <= 10; j++) { const f = j / 10; p.push([w * mix(a, b, Math.sin(f * 1.57)) + i * 0.022 * M, mix(yT - 0.56 * M, yT + R + 0.06 * M, f)]); } cano(p, 0.026 * M, mq(misturar(COBRE, PRETO, 0.12 * i))); }

  // ---------- embaixo: a mesa com as garras fixas e a bandeja da borra ----------
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(fx, yT + R, w - fx * 2, h - yT - R);
  chapa(fx * 0.5, h - 0.075 * M, w - fx, 0.075 * M, [84, 76, 70], { uso: 2 });

  // fuligem subindo da solda e pingos grudados no aço
  { const g = c.createRadialGradient(w / 2, yT, 0, w / 2, yT, 0.95 * M); g.addColorStop(0, 'rgba(10,6,4,.72)'); g.addColorStop(0.5, 'rgba(14,9,6,.36)'); g.addColorStop(1, 'rgba(14,9,6,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = (0.12 + r() ** 0.6 * 0.6) * M, x = w / 2 + Math.cos(a) * d, y = yT + Math.sin(a) * d * 0.9, t = (0.003 + r() ** 2 * 0.011) * M; if (y > h || x < 0 || x > w) continue; c.fillStyle = r() < 0.5 ? 'rgba(168,150,136,.5)' : 'rgba(120,64,36,.6)'; c.beginPath(); c.arc(x, y, t, 0, 6.283); c.fill(); }
  gastar(0, yT - 0.55 * M, w, 0.5 * M, 0.7);
  // luminária de serviço no canto, com a luz descendo pela parede
  { const lx = w * 0.09, ly = cab + 0.3 * M, g = c.createRadialGradient(lx, ly, 0, lx, ly, 0.85 * M); g.addColorStop(0, 'rgba(255,240,206,.5)'); g.addColorStop(0.25, 'rgba(255,232,190,.2)'); g.addColorStop(1, 'rgba(255,226,180,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore(); chapa(lx - 0.05 * M, ly - 0.045 * M, 0.1 * M, 0.05 * M, [60, 62, 68]); c.fillStyle = 'rgb(255,246,222)'; c.fillRect(lx - 0.04 * M, ly + 0.005 * M, 0.08 * M, 0.02 * M); }
  // sombra da beirada da porta em cima e dos lados
  for (const [x, y, x1, y1, a] of [[0, 0, 0, 0.3 * M, 0.75], [0, 0, 0.09 * M, 0, 0.5], [w, 0, w - 0.12 * M, 0, 0.6]] as const) { const g = c.createLinearGradient(x, y, x1, y1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
}

/** Onde a haste de cada garra entra no cilindro, a partir do topo do trilho (para cima), em metros. */
export const FUNDO_DO_CILINDRO = 0.73;
/** Garra de cima, com a haste: tela de 0,48 × 0,42 m; o mordente encosta no pé dela. */
export const GARRA = { w: 0.48, h: 0.42 };

/** Uma garra: bloco usinado, calço, parafusos e o mordente de cobre já marcado pelo calor. `cima`: a que desce no boleto. */
export function pintarGarra(c: C2D, M: number, w: number, h: number, mq: Tinta, cima: boolean, espelho: boolean) {
  const { chapa, gastar, sextavado, encosto } = pinceis(c, M, mq, cima ? 141 : 149);
  c.save(); if (espelho) { c.translate(w, 0); c.scale(-1, 1); }
  const x = 0.03 * M, l = w - 0.06 * M, cb = Math.min(0.075 * M, h * 0.3);
  if (cima) {
    const y = 0.05 * M, a = h - y - cb;
    // corpo com o canto chanfrado do lado da emenda
    c.save(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.lineTo(x + l, y + a * 0.62); c.lineTo(x + l - 0.07 * M, h - cb); c.lineTo(x, h - cb); c.closePath(); c.clip();
    chapa(x, y, l, a + 1, ACO, { uso: 1.7, luz: 0.36, sombra: 0.46 }); gastar(x, y, l, a, 0.8);
    { const g = c.createLinearGradient(x + l, 0, x + l - 0.2 * M, 0); g.addColorStop(0, 'rgba(70,34,18,.75)'); g.addColorStop(1, 'rgba(70,34,18,0)'); c.fillStyle = g; c.fillRect(x, y, l, a); }
    c.restore();
    chapa(x + 0.09 * M, 0, l - 0.18 * M, 0.07 * M, [128, 134, 142], { uso: 0.9 }); // flange da haste
    c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(x + 0.02 * M, y + a * 0.55, l - 0.1 * M, 0.014 * M); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x + 0.02 * M, y + a * 0.55 + 0.014 * M, l - 0.1 * M, Math.max(0.6, 0.006 * M));
    for (const k of [0.16, 0.5]) sextavado(x + l * k + 0.02 * M, y + a * 0.3, 0.026 * M);
    for (const k of [0.14, 0.42, 0.7]) sextavado(x + l * k, y + a * 0.8, 0.015 * M);
    encosto(x, y, l, 0.05 * M, 0.35);
  } else chapa(x, cb, l, h - cb, misturar(ACO, PRETO, 0.12), { uso: 1.8, luz: 0.2, sombra: 0.5 });
  // mordente de cobre: brilho no meio, ponta queimada perto da emenda
  const yc = cima ? h - cb : 0, b = mq(COBRE), g = c.createLinearGradient(0, yc, 0, yc + cb);
  g.addColorStop(0, cor(misturar(b, BRANCO, 0.34))); g.addColorStop(0.35, cor(b)); g.addColorStop(1, cor(misturar(b, PRETO, 0.5))); c.fillStyle = g; c.fillRect(x, yc, l - (cima ? 0.05 * M : 0), cb);
  { const q = c.createLinearGradient(x + l, 0, x + l - 0.17 * M, 0); q.addColorStop(0, 'rgba(26,16,34,.8)'); q.addColorStop(0.45, 'rgba(92,40,30,.5)'); q.addColorStop(1, 'rgba(92,40,30,0)'); c.fillStyle = q; c.fillRect(x, yc, l, cb); }
  c.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 1; i < 6; i++) c.fillRect(x + (l * i) / 6, yc, Math.max(0.6, 0.008 * M), cb);
  c.restore();
}

/** O vermelho da emenda batendo só na garra: a luz nasce no canto de dentro e morre na metade da peça. */
export function pintarBrasaNaGarra(c: C2D, M: number, w: number, h: number, mq: Tinta, cima: boolean, espelho: boolean) {
  pintarGarra(c, M, w, h, mq, cima, espelho);
  const x = espelho ? 0 : w, y = cima ? h + 0.06 * M : -0.02 * M, g = c.createRadialGradient(x, y, 0, x, y, 0.42 * M);
  g.addColorStop(0, 'rgba(255,132,52,1)'); g.addColorStop(0.35, 'rgba(255,92,28,.48)'); g.addColorStop(1, 'rgba(210,50,10,0)');
  c.globalCompositeOperation = 'source-in'; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
}

/** Embaixo do trilho, entre as garras fixas: o vão escuro e a bandeja onde cai a borra. */
export function fundoDaMesa(ctx: C2D, x0: number, x1: number, y0: number, y1: number, M: number, mq: Tinta) {
  const g = ctx.createLinearGradient(0, y0, 0, y1), k = mq([74, 66, 60]);
  g.addColorStop(0, 'rgb(12,11,13)'); g.addColorStop(0.6, cor(misturar(k, PRETO, 0.62))); g.addColorStop(0.66, cor(misturar(k, BRANCO, 0.14))); g.addColorStop(1, cor(misturar(k, PRETO, 0.35)));
  ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

/** Borra raspada na bandeja: cascas quebradas de escória, umas por cima das outras, com a brasa morrendo nas frestas. */
export function borraNaBandeja(ctx: C2D, xm: number, y: number, M: number, resta: number, brasa: number) {
  const n = Math.ceil(26 * resta);
  for (let i = 0; i < n; i++) {
    const s = (k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
    const f = (i % 13) / 13, monte = Math.sin((f * 0.9 + 0.05) * 3.1416), x = xm + (f - 0.62) * 0.62 * M + (s(1) - 0.5) * 0.05 * M, r = (0.018 + s(2) * 0.022) * M, yy = y - r * 0.5 - (i > 12 ? 0.045 * monte * M : 0);
    const p: [number, number][] = []; for (let k = 0; k < 6; k++) { const a = k * 1.047 + s(3), d = r * (0.72 + s(4 + k) * 0.5); p.push([x + Math.cos(a) * d * 1.3, yy + Math.sin(a) * d * 0.72]); }
    if (brasa > 0.04 && s(11) < 0.45) { ctx.fillStyle = `rgba(255,${110 + s(12) * 60},40,${brasa})`; ctx.beginPath(); ctx.ellipse(x, yy + r * 0.2, r * 1.5, r * 0.75, 0, 0, 6.283); ctx.fill(); }
    const t = 34 + s(9) * 26; ctx.fillStyle = `rgb(${t + 10},${t + 3},${t})`; ctx.beginPath(); p.forEach(([a, b], k) => (k ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(190,178,168,.45)'; ctx.lineWidth = Math.max(0.6, 0.006 * M); ctx.beginPath(); ctx.moveTo(p[3]![0], p[3]![1]); ctx.lineTo(p[4]![0], p[4]![1]); ctx.lineTo(p[5]![0], p[5]![1]); ctx.stroke();
  }
}

/** Haste cromada do cilindro até a garra, com a graxa e o reflexo. */
export function haste(ctx: C2D, x: number, y0: number, y1: number, M: number, mq: Tinta) {
  if (y1 <= y0) return; const l = 0.105 * M; redonda(ctx, x - l / 2, y0, l, y1 - y0, mq(CROMO), 0.85);
}

/** Lâmina da rebarbação: chapa afiada nos dois lados do trilho, puxada por cima. */
export function pintarLamina(ctx: C2D, x: number, y: number, M: number) {
  const l = 0.13 * M, h = 0.075 * M, g = ctx.createLinearGradient(0, y - h, 0, y);
  g.addColorStop(0, 'rgb(96,100,108)'); g.addColorStop(0.6, 'rgb(150,156,164)'); g.addColorStop(0.68, 'rgb(236,240,244)'); g.addColorStop(1, 'rgb(120,126,134)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - l, y - h); ctx.lineTo(x + l, y - h); ctx.lineTo(x + l * 0.86, y); ctx.lineTo(x - l * 0.86, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,186,110,.7)'; ctx.fillRect(x - l * 0.8, y - 1, l * 1.6, 1.4);
}

/** Medidas do coletor em metros: largura do corpo, folga dos lados e a altura total até o chão. */
export const COLETOR = { larg: 1.95, folga: 0.3, topo: 0.55 };

/**
 * Coletor de pó: caixa de chapa dobrada com reforços, tubos do jato de ar em cima, porta de inspeção, funil, válvula e o
 * tambor embaixo. `corpo` é a altura da caixa e `h` a da tela inteira (o chão no pé).
 */
export function pintarColetor(c: C2D, M: number, w: number, h: number, corpo: number, mq: Tinta) {
  const { chapa, gastar, sombraEmVolta, encosto, sextavado, rebite, cano, r } = pinceis(c, M, mq, 157);
  const x0 = COLETOR.folga * M, l = COLETOR.larg * M, x1 = x0 + l, yT = COLETOR.topo * M, yB = yT + corpo, meio = (x0 + x1) / 2, CINZA: RGB = [138, 146, 154], PE: RGB = [92, 99, 108];

  // ---------- pernas de cantoneira com travas ----------
  const perna = (x: number, k: RGB) => { chapa(x, yB - 0.1 * M, 0.1 * M, h - yB + 0.1 * M, k, { uso: 1.2, sombra: 0.42 }); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 0.062 * M, yB, 0.038 * M, h - yB); chapa(x - 0.05 * M, h - 0.04 * M, 0.2 * M, 0.04 * M, k); for (const d of [-0.02, 0.12]) sextavado(x + d * M, h - 0.045 * M, 0.014 * M); };
  const trava = (a: number, b: number, c1: number, d: number) => cano([[a, b], [c1, d]], 0.05 * M, mq(PE));
  trava(x0 + 0.12 * M, h - 0.35 * M, x1 - 0.12 * M, yB + 0.35 * M); trava(x1 - 0.12 * M, h - 0.35 * M, x0 + 0.12 * M, yB + 0.35 * M);
  perna(x0 + 0.05 * M, PE); perna(x1 - 0.15 * M, PE);
  chapa(x0 + 0.05 * M, h - 0.42 * M, l - 0.1 * M, 0.06 * M, PE, { uso: 1 });

  // ---------- funil: face da frente e as duas de lado, com costura de solda ----------
  const yF = h - 1.02 * M, bo = 0.17 * M;
  const lado = (p: [number, number][], a: number, b: number) => { const g = c.createLinearGradient(p[0]![0], 0, p[1]![0], 0), k = mq(CINZA); g.addColorStop(0, cor(misturar(k, PRETO, a))); g.addColorStop(1, cor(misturar(k, PRETO, b))); c.fillStyle = g; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  c.save(); c.beginPath(); c.moveTo(x0 + 0.03 * M, yB); c.lineTo(x1 - 0.03 * M, yB); c.lineTo(meio + bo, yF); c.lineTo(meio - bo, yF); c.closePath(); c.clip();
  lado([[x0, yB], [x1, yB], [meio + bo, yF], [meio - bo, yF]], 0.06, 0.4);
  lado([[x0, yB], [x0 + 0.34 * M, yB], [meio - bo * 0.5, yF], [meio - bo, yF]], 0.46, 0.2);
  lado([[x1 - 0.34 * M, yB], [x1, yB], [meio + bo, yF], [meio + bo * 0.5, yF]], 0.42, 0.62);
  for (const [a, b] of [[x0 + 0.34 * M, meio - bo * 0.5], [x1 - 0.34 * M, meio + bo * 0.5]] as const) { c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 0.022 * M; c.beginPath(); c.moveTo(a, yB); c.lineTo(b, yF); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = Math.max(0.7, 0.008 * M); c.setLineDash([0.02 * M, 0.014 * M]); c.beginPath(); c.moveTo(a - 0.008 * M, yB); c.lineTo(b - 0.008 * M, yF); c.stroke(); c.setLineDash([]); }
  gastar(x0, yB, l, yF - yB, 1.5); encosto(x0, yB, l, 0.24 * M, 0.6);
  c.restore();
  // vibrador preso no funil, com o cabo
  cano([[meio + 0.42 * M, yB + 0.42 * M], [meio + 0.66 * M, yB + 0.3 * M], [x1 - 0.1 * M, yB + 0.36 * M]], 0.022 * M, [26, 26, 30]);
  chapa(meio + 0.18 * M, yB + 0.36 * M, 0.2 * M, 0.13 * M, [58, 92, 146], { uso: 0.9 }); for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(meio + (0.21 + i * 0.04) * M, yB + 0.37 * M, 0.012 * M, 0.11 * M); }

  // ---------- válvula rotativa, manga e o tambor da borra em pó ----------
  chapa(meio - 0.23 * M, yF - 0.02 * M, 0.46 * M, 0.055 * M, [150, 156, 162], { uso: 0.8 }); for (const d of [-0.17, 0, 0.17]) sextavado(meio + d * M, yF + 0.008 * M, 0.015 * M);
  redonda(c, meio - 0.17 * M, yF + 0.035 * M, 0.34 * M, 0.15 * M, mq([64, 98, 150]), 0.4); chapa(meio + 0.17 * M, yF + 0.06 * M, 0.16 * M, 0.1 * M, [70, 74, 82], { uso: 0.6 });
  redonda(c, meio - 0.13 * M, yF + 0.185 * M, 0.26 * M, 0.14 * M, mq([168, 158, 138]), 0.3); for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(0,0,0,.24)'; c.fillRect(meio - 0.13 * M, yF + (0.2 + i * 0.033) * M, 0.26 * M, 0.01 * M); }
  { const tT = yF + 0.32 * M, tA = h - tT - 0.02 * M, k = mq([44, 86, 128]); redonda(c, meio - 0.27 * M, tT, 0.54 * M, tA, k, 0.34); for (const f of [0, 0.33, 0.66, 0.965]) { c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(meio - 0.285 * M, tT + tA * f, 0.57 * M, 0.014 * M); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(meio - 0.285 * M, tT + tA * f + 0.014 * M, 0.57 * M, 0.016 * M); } gastar(meio - 0.27 * M, tT, 0.54 * M, tA, 1.6); }

  // ---------- corpo: chapas dobradas, com reforço de ômega, rebites e manchas de chuva ----------
  sombraEmVolta(x0, yT, l, corpo, 0.16 * M);
  const linhas = 4, alt = corpo / linhas;
  for (let i = 0; i < linhas; i++) for (let j = 0; j < 2; j++) {
    const x = x0 + (j * l) / 2, y = yT + i * alt, t = 0.94 + r() * 0.12;
    chapa(x, y, l / 2, alt, [CINZA[0] * t, CINZA[1] * t, CINZA[2] * t], { uso: 1.1, luz: 0.22 - j * 0.09, sombra: 0.2 + j * 0.16 });
    // vinco de rigidez: um losango raso em cada chapa
    const cx = x + l / 4, cy = y + alt / 2, a = l / 4 - 0.12 * M, b = alt / 2 - 0.1 * M;
    for (const [d, k] of [[0.012, 'rgba(0,0,0,.2)'], [0, 'rgba(255,255,255,.18)']] as const) { c.strokeStyle = k; c.lineWidth = Math.max(0.7, 0.012 * M); c.beginPath(); c.moveTo(cx - a, cy + b + d * M); c.lineTo(cx, cy + d * M); c.lineTo(cx + a, cy + b + d * M); c.moveTo(cx - a, cy - b + d * M); c.lineTo(cx, cy + d * M); c.lineTo(cx + a, cy - b + d * M); c.stroke(); }
    for (let k = 0; k < 6; k++) { rebite(x + 0.07 * M + (k * (l / 2 - 0.14 * M)) / 5, y + alt - 0.05 * M, 0.011 * M); }
  }
  for (let i = 1; i < linhas; i++) { chapa(x0 - 0.02 * M, yT + i * alt - 0.035 * M, l + 0.04 * M, 0.07 * M, [124, 132, 140], { uso: 1, luz: 0.34, sombra: 0.4 }); encosto(x0, yT + i * alt + 0.035 * M, l, 0.06 * M, 0.4); }
  for (const x of [x0 - 0.02 * M, meio - 0.035 * M, x1 - 0.05 * M]) { chapa(x, yT, 0.07 * M, corpo, [126, 134, 142], { uso: 1, luz: 0.3, sombra: 0.3 }); for (let y = yT + 0.12 * M; y < yB; y += 0.19 * M) rebite(x + 0.035 * M, y, 0.011 * M); }
  for (let i = 0; i < 16; i++) { const x = x0 + r() * l, y = yT + Math.floor(r() * linhas) * alt + 0.05 * M, a = (0.15 + r() * 0.45) * M, g = c.createLinearGradient(0, y, 0, y + a), k: RGB = r() < 0.6 ? [96, 54, 30] : [30, 32, 36]; g.addColorStop(0, cor(k, 0.2 + r() * 0.26)); g.addColorStop(1, cor(k, 0)); c.fillStyle = g; c.fillRect(x, y, (0.015 + r() * 0.04) * M, a); }
  // o lado de lá da luz escurece
  { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(0.3, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); c.fillStyle = g; c.fillRect(x0 - 0.02 * M, yT, l + 0.04 * M, corpo); }

  // porta de inspeção, com dobradiças, dois fechos e a borracha
  { const px = meio + 0.17 * M, py = yT + alt * 1.16, pw = 0.62 * M, ph = alt * 1.5; sombraEmVolta(px, py, pw, ph, 0.05 * M); chapa(px, py, pw, ph, [150, 157, 164], { uso: 1.2, luz: 0.2, sombra: 0.34 }); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 0.014 * M; c.strokeRect(px + 0.03 * M, py + 0.03 * M, pw - 0.06 * M, ph - 0.06 * M);
    for (const k of [0.18, 0.76]) { chapa(px - 0.035 * M, py + ph * k, 0.07 * M, 0.1 * M, [84, 90, 98]); chapa(px + pw - 0.07 * M, py + ph * k, 0.11 * M, 0.05 * M, [46, 48, 54], { uso: 0.4 }); }
    // plaqueta amarela de atenção (sem texto: triângulo)
    const tx = px + pw * 0.48, ty = py + ph * 0.42, s = 0.085 * M; c.lineJoin = 'round'; c.beginPath(); c.moveTo(tx, ty - s); c.lineTo(tx + s, ty + s * 0.75); c.lineTo(tx - s, ty + s * 0.75); c.closePath(); c.fillStyle = cor(mq([236, 190, 44])); c.fill(); c.strokeStyle = 'rgba(18,16,12,.95)'; c.lineWidth = 0.015 * M; c.stroke(); c.fillStyle = 'rgba(18,16,12,.95)'; c.fillRect(tx - 0.008 * M, ty - s * 0.42, 0.016 * M, s * 0.62); c.beginPath(); c.arc(tx, ty + s * 0.46, 0.011 * M, 0, 6.283); c.fill(); }
  // manômetro da pressão entre as mangas
  { const gx = meio + 0.78 * M, gy = yT + alt * 0.6; cano([[gx, gy + 0.07 * M], [gx, gy + 0.3 * M]], 0.022 * M, mq([150, 90, 56])); c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(gx + 0.01 * M, gy + 0.015 * M, 0.085 * M, 0, 6.283); c.fill(); c.fillStyle = cor(mq([176, 180, 186])); c.beginPath(); c.arc(gx, gy, 0.08 * M, 0, 6.283); c.fill(); c.fillStyle = cor(mq([240, 240, 234])); c.beginPath(); c.arc(gx, gy, 0.062 * M, 0, 6.283); c.fill(); c.strokeStyle = 'rgb(190,40,34)'; c.lineWidth = 0.012 * M; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx - 0.035 * M, gy - 0.035 * M); c.stroke(); }

  // ---------- em cima: tampa, tubo do ar comprimido, as válvulas de pulso e os olhais ----------
  chapa(x0 - 0.06 * M, yT - 0.08 * M, l + 0.12 * M, 0.1 * M, [150, 157, 164], { uso: 1.2, luz: 0.36 }); encosto(x0, yT + 0.02 * M, l, 0.1 * M, 0.5);
  cano([[x0 + 0.12 * M, yT - 0.2 * M], [x1 - 0.3 * M, yT - 0.2 * M]], 0.12 * M, mq([64, 98, 150]));
  for (let i = 0; i < 6; i++) { const x = x0 + (0.24 + i * 0.25) * M; cano([[x, yT - 0.2 * M], [x, yT - 0.05 * M]], 0.045 * M, mq([170, 174, 180])); redonda(c, x - 0.045 * M, yT - 0.36 * M, 0.09 * M, 0.12 * M, mq([40, 42, 48]), 0.3); c.fillStyle = cor(mq([200, 164, 60])); c.fillRect(x - 0.045 * M, yT - 0.25 * M, 0.09 * M, 0.02 * M); }
  for (const x of [x0 + 0.04 * M, x1 - 0.12 * M]) { c.fillStyle = cor(mq([112, 120, 128])); c.beginPath(); c.moveTo(x - 0.05 * M, yT - 0.07 * M); c.lineTo(x + 0.01 * M, yT - 0.25 * M); c.lineTo(x + 0.07 * M, yT - 0.25 * M); c.lineTo(x + 0.13 * M, yT - 0.07 * M); c.closePath(); c.fill(); c.fillStyle = 'rgba(8,8,10,.85)'; c.beginPath(); c.arc(x + 0.04 * M, yT - 0.18 * M, 0.026 * M, 0, 6.283); c.fill(); }
}

/** Boca de entrada do coletor, por cima da ponta do duto: a caixa de transição com o flange parafusado. */
export function pintarBoca(c: C2D, M: number, w: number, h: number, mq: Tinta) {
  const { chapa, sombraEmVolta, sextavado, encosto } = pinceis(c, M, mq, 163);
  const f = 0.06 * M;
  sombraEmVolta(f * 1.6, f, w - f * 3.2, h - f * 1.6, 0.08 * M);
  chapa(f * 1.6, f, w - f * 3.2, h - f * 1.6, [122, 131, 141], { uso: 1.2, luz: 0.26, sombra: 0.4 }); encosto(f * 1.6, f * 1.7, w - f * 3.2, 0.12 * M, 0.55);
  chapa(f * 0.6, f * 0.4, w - f * 1.2, 0.085 * M, [152, 160, 168], { uso: 0.9, luz: 0.36 }); for (let i = 0; i < 5; i++) sextavado(w * (0.17 + i * 0.165), f * 0.4 + 0.042 * M, 0.017 * M);
  for (const y of [0.45, 0.88]) for (const k of [0.27, 0.73]) sextavado(w * k, h * y, 0.014 * M);
}
