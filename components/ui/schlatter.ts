/**
 * A Schlatter, a máquina de solda do estaleiro, desenhada a partir das fotos: viga azul gasta com o cilindro de alumínio,
 * caixas creme, telas de arame por onde se vê o trilho passar, base azul com parafusos sextavados e a porta laranja.
 *
 * Tudo aqui é pintado uma vez em telas à parte e só carimbado a cada quadro, então o capricho não pesa na animação.
 * As telas de arame ficam vazadas: o trilho andando e o clarão da solda aparecem através delas.
 */
export type RGB = [number, number, number];

export interface GeoMaquina {
  M: number; mL: number; mR: number; mT: number; wL: number; wR: number; wT: number; wB: number; piso: number;
  estreito: boolean; mq: (c: RGB) => RGB;
  /** família da letra das plaquetas */ letra: string;
}

const AZUL_VIGA: RGB = [84, 120, 158], AZUL_BASE: RGB = [30, 78, 142], CREME: RGB = [190, 182, 166], LARANJA: RGB = [218, 150, 62], ACO: RGB = [98, 106, 118], BRACO: RGB = [150, 128, 104];
const SCH = { AMARELO: [240, 196, 40] as RGB };
const PRETO: RGB = [0, 0, 0], BRANCO: RGB = [255, 255, 255];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const misturar = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const cor = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const sorteio = (semente: number) => { let s = semente; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/** Telas de arame, em metros a partir do canto de cima da máquina: x, y, largura, altura. */
export const TELAS = [[0.04, 1.09, 1.12, 0.8], [2.46, 1.09, 1.1, 0.8]] as const;

/** Mancha suave de tinta velha: ruído em quatro tamanhos, somado uma vez só. */
let manchas: HTMLCanvasElement | null = null;
export function telaDeManchas(): HTMLCanvasElement {
  if (manchas) return manchas;
  manchas = document.createElement('canvas'); manchas.width = manchas.height = 256;
  const c = manchas.getContext('2d'), r = sorteio(77);
  if (!c) return manchas;
  c.fillStyle = 'rgb(128,128,128)'; c.fillRect(0, 0, 256, 256);
  for (const n of [5, 12, 30, 90]) {
    const p = document.createElement('canvas'); p.width = p.height = n;
    const q = p.getContext('2d'); if (!q) continue;
    const d = q.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = r() * 255; d.data.set([v, v, v, 255], i * 4); }
    q.putImageData(d, 0, 0);
    c.globalAlpha = n > 50 ? 0.22 : 0.4; c.drawImage(p, 0, 0, 256, 256);
  }
  c.globalAlpha = 1;
  return manchas;
}

/** Pincéis da máquina: chapa com volume e uso, sombra de encosto, parafuso e cano. */
export function pinceis(c: CanvasRenderingContext2D, M: number, mq: (c: RGB) => RGB, semente: number) {
  const r = sorteio(semente);
  const redondo = (g: CanvasGradient, base: RGB, k = 0) => {
    g.addColorStop(0, cor(misturar(base, PRETO, 0.42 + k))); g.addColorStop(0.24, cor(misturar(base, BRANCO, 0.42 - k)));
    g.addColorStop(0.42, cor(misturar(base, BRANCO, 0.08))); g.addColorStop(1, cor(misturar(base, PRETO, 0.5 + k)));
  };
  /** Suja, risca e mancha o que já foi pintado dentro do retângulo (em cima da forma, sem passar da borda dela). */
  const gastar = (x: number, y: number, w: number, h: number, uso: number, ferrugem: RGB = [86, 52, 30]) => {
    if (uso <= 0) return;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.42 * Math.min(1, uso);
    const s = 1.5 * M; c.drawImage(telaDeManchas(), x - r() * s, y - r() * s, w + s * 1.2, h + s * 1.2);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    const area = (w * h) / (M * M);
    // riscos claros da tinta raspada e sujeira escorrida
    c.lineWidth = Math.max(0.5, 0.005 * M);
    for (let i = 0; i < area * 26 * uso; i++) { const x0 = x + r() * w, y0 = y + r() * h, a = r() * 6.28, l = (0.02 + r() * 0.1) * M; c.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.16})`; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + Math.cos(a) * l * 0.5, y0 + Math.sin(a) * l * 0.7, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < area * 10 * uso; i++) { const x0 = x + r() * w, y0 = y + r() * h * 0.6, l = (0.08 + r() * 0.3) * M, lw = (0.006 + r() * 0.02) * M; const g = c.createLinearGradient(0, y0, 0, y0 + l); g.addColorStop(0, 'rgba(20,16,14,0)'); g.addColorStop(0.3, `rgba(20,16,14,${0.05 + r() * 0.12})`); g.addColorStop(1, 'rgba(20,16,14,0)'); c.fillStyle = g; c.fillRect(x0, y0, lw, l); }
    // lascas: tinta que saiu, mais perto das bordas
    for (let i = 0; i < (w + h) / M * 7 * uso; i++) { const naBorda = r() < 0.7, x0 = naBorda && r() < 0.5 ? x + (r() < 0.5 ? r() * 0.05 * M : w - r() * 0.05 * M) : x + r() * w, y0 = naBorda ? (r() < 0.5 ? y + r() * 0.04 * M : y + h - r() * 0.05 * M) : y + r() * h, t = (0.003 + r() * r() * r() * 0.017) * M; c.fillStyle = cor(r() < 0.6 ? misturar(ferrugem, PRETO, 0.35) : ferrugem, 0.5 + r() * 0.4); c.beginPath(); c.ellipse(x0, y0, t * (1 + r()), t, r() * 3, 0, 6.283); c.fill(); }
    c.restore();
  };
  /** Chapa dobrada: luz de cima, aresta clara em cima e à esquerda, escura embaixo e à direita. */
  const chapa = (x: number, y: number, w: number, h: number, base: RGB, o: { uso?: number; luz?: number; sombra?: number } = {}) => {
    const { uso = 1, luz = 0.2, sombra = 0.3 } = o, b = mq(base);
    const g = c.createLinearGradient(x, y, x + w * 0.12, y + h);
    g.addColorStop(0, cor(misturar(b, BRANCO, luz))); g.addColorStop(0.3, cor(misturar(b, BRANCO, luz * 0.35))); g.addColorStop(0.62, cor(misturar(b, PRETO, sombra * 0.25))); g.addColorStop(1, cor(misturar(b, PRETO, sombra)));
    c.fillStyle = g; c.fillRect(x, y, w, h);
    gastar(x, y, w, h, uso);
    const e = Math.max(0.8, 0.012 * M);
    c.fillStyle = 'rgba(255,255,255,.42)'; c.fillRect(x, y, w, e); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y + e, e, h - e);
    c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(x, y + h - e, w, e); c.fillStyle = 'rgba(0,0,0,.26)'; c.fillRect(x + w - e, y + e, e, h - e * 2);
  };
  /** Sombra que uma peça joga na que está atrás, embaixo e à direita. */
  const sombraEmVolta = (x: number, y: number, w: number, h: number, t: number) => {
    c.save(); c.shadowColor = 'rgba(0,0,0,.62)'; c.shadowBlur = t * (c.getTransform().a || 1); c.shadowOffsetX = t * 0.35 * c.getTransform().a; c.shadowOffsetY = t * 0.6 * c.getTransform().a;
    c.fillStyle = 'rgb(20,20,22)'; c.fillRect(x, y, w, h); c.restore();
  };
  const encosto = (x: number, y: number, w: number, h: number, a = 0.6) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x, y, w, h); };
  /** Parafuso sextavado com arruela, sombra e a face pegando luz. */
  const sextavado = (x: number, y: number, t: number) => {
    c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(x + t * 0.25, y + t * 0.4, t * 1.35, t * 1.2, 0, 0, 6.283); c.fill();
    c.fillStyle = cor(mq([92, 90, 88])); c.beginPath(); c.arc(x, y, t * 1.2, 0, 6.283); c.fill();
    const g = c.createLinearGradient(x - t, y - t, x + t, y + t); g.addColorStop(0, cor(mq([198, 194, 188]))); g.addColorStop(0.5, cor(mq([134, 128, 122]))); g.addColorStop(1, cor(mq([62, 58, 56])));
    c.fillStyle = g; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos(i * 1.047 + 0.3) * t, y + Math.sin(i * 1.047 + 0.3) * t); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = Math.max(0.5, t * 0.12); c.beginPath(); c.arc(x, y, t * 0.62, 0, 6.283); c.stroke();
  };
  const rebite = (x: number, y: number, t = Math.max(0.9, 0.014 * M)) => {
    c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(x, y, t, 0, 6.283); c.fill();
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(x - t * 0.3, y - t * 0.35, t * 0.35, 0, 6.283); c.fill();
  };
  const cano = (p: number[][], t: number, tom: RGB) => {
    const tracar = (dx: number, dy: number, l: number, k: string) => { c.strokeStyle = k; c.lineWidth = l; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x! + dx, y! + dy) : c.moveTo(x! + dx, y! + dy))); c.stroke(); };
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    tracar(t * 0.25, t * 0.35, t * 1.15, 'rgba(0,0,0,.4)'); tracar(0, 0, t, cor(misturar(tom, PRETO, 0.45))); tracar(-t * 0.08, -t * 0.08, t * 0.72, cor(tom)); tracar(-t * 0.18, -t * 0.18, t * 0.24, cor(misturar(tom, BRANCO, 0.45)));
    c.restore();
  };
  return { chapa, gastar, sombraEmVolta, encosto, sextavado, rebite, cano, redondo, r };
}

/** Frente da máquina, sem as partes que mexem. A janela da porta e as duas telas de arame ficam vazadas. */
export function desenharFrenteSchlatter(c: CanvasRenderingContext2D, geo: GeoMaquina) {
  const { M, mL, mR, mT, wL, wR, wT, wB, piso, mq, letra } = geo;
  const { chapa, gastar, sombraEmVolta, encosto, sextavado, rebite, cano, redondo } = pinceis(c, M, mq, 11);
  const X = (x: number) => mL + x * M, Y = (y: number) => mT + y * M;
  const linha = (x1: number, y1: number, x2: number, y2: number, k: string, w = 1) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  const plaqueta = (texto: string, x: number, y: number, w: number, h: number, fundo: string, tinta: string) => {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 1, y + 1.5, w, h); c.fillStyle = fundo; c.fillRect(x, y, w, h);
    let t = h * 0.7; c.font = `700 ${t}px ${letra}`; const l = c.measureText(texto).width; if (l > w * 0.88) { t *= (w * 0.88) / l; c.font = `700 ${t}px ${letra}`; }
    c.fillStyle = tinta; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, x + w / 2, y + h * 0.54); c.textAlign = 'left';
  };

  // ---------- em cima: viga de aço da plataforma e a boca de exaustão com a saia de lona ----------
  chapa(X(0.95), Y(-0.44), 2.25 * M, 0.34 * M, ACO, { uso: 1.4, sombra: 0.45 });
  chapa(X(0.9), Y(-0.49), 2.36 * M, 0.07 * M, [120, 128, 140], { uso: 0.8 });
  for (let i = 0; i < 6; i++) sextavado(X(1.12 + i * 0.4), Y(-0.24), 0.026 * M);
  {
    const sx = X(0.55), g = c.createLinearGradient(sx - 0.24 * M, 0, sx + 0.24 * M, 0); redondo(g, mq([150, 144, 130]));
    c.fillStyle = g; c.beginPath(); c.moveTo(sx - 0.24 * M, Y(-0.08)); c.quadraticCurveTo(sx - 0.2 * M, Y(-0.34), sx - 0.15 * M, Y(-0.55)); c.lineTo(sx + 0.15 * M, Y(-0.55)); c.quadraticCurveTo(sx + 0.2 * M, Y(-0.34), sx + 0.24 * M, Y(-0.08)); c.closePath(); c.fill();
    for (let i = -3; i <= 3; i++) { linha(sx + i * 0.066 * M, Y(-0.09), sx + i * 0.042 * M, Y(-0.53), 'rgba(0,0,0,.3)', Math.max(0.8, 0.016 * M)); linha(sx + (i + 0.35) * 0.066 * M, Y(-0.09), sx + (i + 0.35) * 0.042 * M, Y(-0.53), 'rgba(255,255,255,.16)', Math.max(0.6, 0.01 * M)); }
  }

  // ---------- fundo escuro por trás dos vãos (menos nas telas, que ficam vazadas) ----------
  c.fillStyle = cor(mq([14, 17, 24])); c.fillRect(mL, Y(0.36), wL - mL, 0.73 * M); c.fillRect(mL, Y(1.88), wL - mL, piso - Y(1.88)); c.fillRect(wR, Y(0), mR - wR, 1.09 * M); c.fillRect(wR, Y(1.88), mR - wR, piso - Y(1.88));
  // roda furada da regulagem, aparecendo no vão
  { const rx = X(0.24), ry = Y(0.36), rr = 0.24 * M; c.fillStyle = cor(mq([74, 78, 84])); c.beginPath(); c.arc(rx, ry, rr, 0, Math.PI); c.fill(); c.fillStyle = 'rgba(4,6,10,.95)'; for (let i = 0; i < 9; i++) { const a = 0.2 + i * 0.345; c.beginPath(); c.arc(rx + Math.cos(a) * rr * 0.8, ry + Math.sin(a) * rr * 0.8, 0.018 * M, 0, 6.283); c.fill(); } }

  // ---------- viga azul gasta, de ponta a ponta do lado esquerdo ----------
  chapa(X(-0.06), Y(-0.1), 1.3 * M, 0.48 * M, AZUL_VIGA, { uso: 1.9, luz: 0.3, sombra: 0.42 });
  encosto(X(0), Y(0.38), 1.2 * M, 0.16 * M, 0.75);
  chapa(X(1.2), Y(-0.1), 2.46 * M, 0.11 * M, ACO, { uso: 1.2, sombra: 0.4 });
  // cilindro de alumínio com a tira azul, preso na viga: é ele que puxa a porta
  {
    const y = Y(-0.24), h = 0.17 * M, x = X(0.1), w = 1.04 * M, g = c.createLinearGradient(0, y, 0, y + h), a = mq([176, 184, 194]);
    encosto(x, y + h, w, 0.1 * M, 0.5);
    for (const [k, l] of [[0, 0.35], [0.12, 0.6], [0.2, -0.25], [0.3, 0.3], [0.62, 0.05], [0.72, -0.35], [0.8, 0.2], [1, -0.5]] as const) g.addColorStop(k, cor(misturar(a, l > 0 ? BRANCO : PRETO, Math.abs(l))));
    c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = cor(mq([26, 92, 178])); c.fillRect(x, y + h * 0.42, w, h * 0.13);
    for (const q of [0, w - 0.07 * M]) chapa(x + q, y - 0.012 * M, 0.07 * M, h + 0.024 * M, [120, 126, 134], { uso: 0.3 });
  }

  // ---------- caixa creme de cima, com o aviso ----------
  sombraEmVolta(X(0), Y(0.57), 1.18 * M, 0.5 * M, 0.06 * M);
  chapa(X(0), Y(0.57), 1.18 * M, 0.5 * M, CREME, { uso: 1.3 });
  plaqueta('SCHLATTER', X(0.05), Y(0.65), 0.35 * M, 0.11 * M, 'rgb(36,52,84)', 'rgb(236,238,240)');
  c.fillStyle = 'rgb(226,220,170)'; c.fillRect(X(0.05), Y(0.76), 0.35 * M, 0.1 * M); c.fillStyle = 'rgba(40,40,44,.65)'; for (let i = 0; i < 2; i++) c.fillRect(X(0.09), Y(0.785 + i * 0.034), (0.26 - i * 0.07) * M, Math.max(0.6, 0.012 * M));
  for (const x of [0.04, 1.14]) for (const y of [0.62, 1.02]) rebite(X(x), Y(y));

  // ---------- telas de arame: moldura azul-petróleo, cabos de cobre e a malha ----------
  for (const [i, [tx, ty, tw, th]] of TELAS.entries()) {
    const x = X(tx), y = Y(ty), w = tw * M, h = th * M, f = 0.045 * M, moldura = mq([46, 84, 112]);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    // sombra de dentro: mais escuro em cima e nos cantos
    encosto(x, y, w, h * 0.45, 0.6); c.fillStyle = 'rgba(8,12,18,.08)'; c.fillRect(x, y, w, h);
    const cb = mq([104, 72, 58]);
    for (const p of i ? [[[0.1, 0.9], [0.3, 0.45], [0.42, 0.95]], [[0.62, 0.2], [0.8, 0.5], [1.02, 0.35]]] : [[[-0.02, 0.62], [0.16, 0.24], [0.32, 0.72]], [[0.42, 0.98], [0.56, 0.62], [0.86, 0.5]]]) {
      for (const [l, k] of [[0.05, misturar(cb, PRETO, 0.5)], [0.036, cb], [0.012, misturar(cb, BRANCO, 0.3)]] as const) { c.strokeStyle = cor(k); c.lineWidth = l * M; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + p[0]![0]! * M, y + p[0]![1]! * h); c.quadraticCurveTo(x + p[1]![0]! * M, y + p[1]![1]! * h - 0.1 * M, x + p[2]![0]! * M, y + p[2]![1]! * h); c.stroke(); }
    }
    // malha: fio escuro com um filete de luz
    const passo = Math.max(3.4, 0.06 * M);
    for (const [d, k, l] of [[0.5, 'rgba(0,0,0,.4)', Math.max(0.9, 0.011 * M)], [0, cor(misturar(moldura, BRANCO, 0.22), 0.85), Math.max(0.55, 0.0065 * M)]] as const) {
      c.strokeStyle = k; c.lineWidth = l; c.beginPath();
      for (let gx = x + passo / 2; gx < x + w; gx += passo) { c.moveTo(gx + d, y); c.lineTo(gx + d, y + h); }
      for (let gy = y + passo / 2; gy < y + h; gy += passo) { c.moveTo(x, gy + d); c.lineTo(x + w, gy + d); }
      c.stroke();
    }
    c.restore();
    for (const [qx, qy, qw, qh] of [[0, 0, w, f], [0, h - f, w, f], [0, 0, f, h], [w - f, 0, f, h], [w / 2 - f * 0.9, 0, f * 1.8, h]] as const) chapa(x + qx, y + qy, qw, qh, [46, 84, 112], { uso: 0.5, luz: 0.24 });
    linha(x + w / 2, y + f, x + w / 2, y + h - f, 'rgba(0,0,0,.6)', Math.max(0.8, 0.009 * M));
    for (const q of [0.2, 0.42, 0.62, 0.86]) { chapa(x + w * q - 0.03 * M, y - 0.02 * M, 0.06 * M, 0.05 * M, [160, 158, 152], { uso: 0 }); chapa(x + w * q - 0.03 * M, y + h - 0.03 * M, 0.06 * M, 0.05 * M, [160, 158, 152], { uso: 0 }); }
  }

  // ---------- caixa creme de baixo, chanfrada, e o vão com as mangueiras ----------
  const deBaixo = (x0: number, x1: number, chanfro: number) => {
    // tampo escuro, visto um pouco de cima
    c.fillStyle = cor(mq([40, 44, 54])); c.beginPath(); c.moveTo(X(x0), Y(1.97)); c.lineTo(X(x0 + 0.03), Y(1.89)); c.lineTo(X(x1), Y(1.89)); c.lineTo(X(x1), Y(1.97)); c.closePath(); c.fill();
    const w = (x1 - x0 - chanfro) * M; chapa(X(x0), Y(1.96), w, 0.24 * M, CREME, { uso: 1.4, sombra: 0.4 });
    if (chanfro > 0) { const g = c.createLinearGradient(X(x1 - chanfro), 0, X(x1), 0); g.addColorStop(0, cor(misturar(mq(CREME), PRETO, 0.28))); g.addColorStop(1, cor(misturar(mq(CREME), PRETO, 0.55))); c.fillStyle = g; c.beginPath(); c.moveTo(X(x1 - chanfro), Y(1.96)); c.lineTo(X(x1), Y(1.91)); c.lineTo(X(x1), Y(2.1)); c.lineTo(X(x1 - chanfro), Y(2.2)); c.closePath(); c.fill(); gastar(X(x1 - chanfro), Y(1.92), chanfro * M, 0.26 * M, 0.7); }
    encosto(X(x0), Y(2.2), (x1 - x0) * M, 0.09 * M, 0.7);
  };
  cano([[X(0.2), Y(2.27)], [X(0.3), Y(2.22)], [X(0.42), Y(2.25)], [X(0.44), Y(2.34)]], 0.05 * M, mq([92, 80, 70]));
  deBaixo(0, 1.18, 0.16);

  // ---------- lado direito: chapas creme com veneziana e a tampa de inspeção ----------
  chapa(X(2.4), Y(0.02), 1.2 * M, 0.13 * M, ACO, { uso: 0.8, sombra: 0.5 });
  for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(4,6,10,.9)'; c.beginPath(); c.ellipse(X(2.58 + i * 0.22), Y(0.085), 0.045 * M, 0.036 * M, 0, 0, 6.283); c.fill(); linha(X(2.545 + i * 0.22), Y(0.107), X(2.615 + i * 0.22), Y(0.107), 'rgba(255,255,255,.25)'); }
  chapa(X(2.4), Y(0.17), 1.2 * M, 0.88 * M, misturar(CREME, PRETO, 0.12), { uso: 1.3, sombra: 0.4 });
  for (let i = 0; i < 7; i++) { // veneziana estampada: cada aba tem sombra em cima e luz na borda
    const y = Y(0.32 + i * 0.075), x = X(2.62), w = 0.72 * M, h = 0.045 * M, g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.55, 'rgba(0,0,0,.2)'); g.addColorStop(0.75, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, h, h * 0.45); c.fill();
  }
  for (const x of [2.46, 3.0, 3.54]) for (const y of [0.23, 0.99]) rebite(X(x), Y(y));
  deBaixo(2.42, 3.6, 0);

  // ---------- base azul: reforços, rasgos com parafuso e o arco ----------
  c.fillStyle = cor(mq([30, 32, 38])); c.fillRect(X(0.36), Y(2.24), 0.86 * M, 0.06 * M); // estrado escuro
  chapa(X(0), Y(2.29), 1.2 * M, 0.31 * M, AZUL_BASE, { uso: 1.3, luz: 0.24, sombra: 0.4 });
  chapa(X(1.16), Y(1.98), 1.28 * M, 0.62 * M, AZUL_BASE, { uso: 1.3, luz: 0.2, sombra: 0.42 });
  chapa(X(2.4), Y(2.24), 1.2 * M, 0.36 * M, AZUL_BASE, { uso: 1.3, luz: 0.22, sombra: 0.42 });
  { const g = c.createLinearGradient(0, Y(2.12), 0, Y(2.3)); g.addColorStop(0, cor(misturar(mq(AZUL_BASE), BRANCO, 0.24))); g.addColorStop(1, cor(misturar(mq(AZUL_BASE), PRETO, 0.2))); c.fillStyle = g; c.beginPath(); c.moveTo(X(0.02), Y(2.14)); c.lineTo(X(0.06), Y(2.14)); c.lineTo(X(0.34), Y(2.29)); c.lineTo(X(0.02), Y(2.29)); c.closePath(); c.fill(); }
  encosto(X(1.16), Y(1.98), 1.28 * M, 0.12 * M, 0.6);
  for (const x of [0.13, 0.34, 2.6, 3.4]) { c.fillStyle = 'rgba(4,6,10,.8)'; c.beginPath(); c.roundRect(X(x) - 0.017 * M, Y(2.36), 0.034 * M, 0.13 * M, 0.017 * M); c.fill(); sextavado(X(x), Y(2.48), 0.034 * M); }
  for (const [x, w] of [[0.56, 0.5], [1.55, 0.5], [2.78, 0.46]] as const) {
    c.fillStyle = 'rgba(5,7,12,.92)'; c.beginPath(); c.moveTo(X(x), piso); c.quadraticCurveTo(X(x), Y(2.46), X(x + 0.12), Y(2.46)); c.lineTo(X(x + w - 0.12), Y(2.46)); c.quadraticCurveTo(X(x + w), Y(2.46), X(x + w), piso); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = Math.max(0.7, 0.01 * M); c.stroke();
  }
  for (const x of [1.26, 2.34]) for (const y of [2.12, 2.48]) sextavado(X(x), Y(y), 0.028 * M);
  encosto(X(-0.1), piso - 0.05 * M, 3.8 * M, 0.0501 * M, 0); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(X(-0.04), piso - 0.03 * M, 3.68 * M, 0.03 * M);

  // painel de comando Siemens preso na lateral, à esquerda da porta (como na foto): caixa bege com as duas telas,
  // botão de emergência em cima, fileira de alavancas embaixo e o controle amarelo pendurado no suporte azul
  {
    const pn = PAINEL(M, wL, mT);
    // braço de tubo articulado, preso na viga azul por um flange (como na foto)
    const bxA = pn.x0 + (pn.x1 - pn.x0) * 0.58;
    chapa(bxA - 0.24 * M, mT + 0.27 * M, 0.17 * M, 0.17 * M, BRACO, { uso: 0.4 });
    cano([[bxA - 0.155 * M, mT + 0.36 * M], [bxA - 0.155 * M, mT + 0.55 * M], [bxA, mT + 0.55 * M], [bxA, pn.y0]], 0.085 * M, mq(BRACO));
    chapa(bxA - 0.085 * M, pn.y0 - 0.03 * M, 0.17 * M, 0.04 * M, BRACO, { uso: 0 });
    // cabo preto do controle
    c.strokeStyle = 'rgb(24,24,28)'; c.lineWidth = Math.max(1.2, 0.018 * M);
    c.beginPath(); c.moveTo(pn.px + pn.pw / 2, pn.py0); c.quadraticCurveTo(pn.px + pn.pw * 0.6, pn.y0 - 0.12 * M, pn.x0 + (pn.x1 - pn.x0) * 0.5, pn.y0 - 0.05 * M); c.stroke();
    // caixa
    c.fillStyle = 'rgba(0,0,0,.3)';
    c.fillRect(pn.x0 + 0.02 * M, pn.y0 + 0.02 * M, pn.x1 - pn.x0, pn.y1 - pn.y0);
    sombraEmVolta(pn.x0, pn.y0, pn.x1 - pn.x0, pn.y1 - pn.y0, 0.09 * M);
    chapa(pn.x0, pn.y0, pn.x1 - pn.x0, pn.y1 - pn.y0, [196, 190, 182], { uso: 0.5 });
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1;
    c.strokeRect(pn.x0, pn.y0, pn.x1 - pn.x0, pn.y1 - pn.y0);
    const pw = pn.x1 - pn.x0, ph = pn.y1 - pn.y0;
    // tela de texto (verde) com teclado e o painel de teclas
    c.fillStyle = cor(mq([196, 200, 204]));
    c.fillRect(pn.x0 + pw * 0.1, pn.y0 + ph * 0.24, pw * 0.34, ph * 0.5);
    c.fillStyle = 'rgb(150,196,110)';
    c.fillRect(pn.x0 + pw * 0.14, pn.y0 + ph * 0.28, pw * 0.26, ph * 0.13);
    c.fillStyle = 'rgba(40,60,40,.6)';
    for (let i = 0; i < 2; i++) c.fillRect(pn.x0 + pw * 0.16, pn.y0 + ph * (0.31 + i * 0.05), pw * 0.2, Math.max(0.6, ph * 0.012));
    c.fillStyle = 'rgba(60,64,70,.55)';
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) c.fillRect(pn.x0 + pw * (0.14 + k * 0.065), pn.y0 + ph * (0.46 + r * 0.065), pw * 0.04, ph * 0.04);
    c.fillStyle = cor(mq([228, 230, 228]));
    c.fillRect(pn.x0 + pw * 0.5, pn.y0 + ph * 0.24, pw * 0.4, ph * 0.5);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) {
      const verde = (r * 7 + k * 3) % 5 === 0;
      c.fillStyle = verde ? 'rgb(150,230,60)' : 'rgba(80,84,90,.45)';
      c.fillRect(pn.x0 + pw * (0.53 + k * 0.058), pn.y0 + ph * (0.29 + r * 0.085), pw * 0.04, ph * 0.05);
    }
    // botão de emergência (cogumelo vermelho na base amarela)
    c.fillStyle = cor(SCH.AMARELO);
    c.beginPath(); c.arc(pn.x0 + pw * 0.4, pn.y0 + ph * 0.12, ph * 0.075, 0, 6.283); c.fill();
    c.fillStyle = 'rgb(205,40,36)';
    c.beginPath(); c.arc(pn.x0 + pw * 0.4, pn.y0 + ph * 0.12, ph * 0.055, 0, 6.283); c.fill();
    // fileira de alavanquinhas embaixo (a primeira, maior, é o joystick que faz a barra andar: desenhada à parte)
    for (let k = 1; k < 8; k++) {
      const ax = pn.jx + k * pw * 0.1, ay = pn.jy;
      c.fillStyle = 'rgb(30,32,36)';
      c.fillRect(ax - pw * 0.025, ay - ph * 0.04, pw * 0.05, ph * 0.08);
      c.strokeStyle = 'rgb(20,20,24)'; c.lineWidth = Math.max(1, pw * 0.018);
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + pw * 0.03, ay + ph * 0.07); c.stroke();
    }
    c.fillStyle = 'rgb(40,42,46)';
    c.beginPath(); c.arc(pn.jx, pn.jy, pw * 0.04, 0, 6.283); c.fill();
    // alça cromada embaixo
    c.strokeStyle = 'rgb(196,200,206)'; c.lineWidth = Math.max(1.2, 0.014 * M);
    c.beginPath(); c.moveTo(pn.x0 + pw * 0.75, pn.y1); c.quadraticCurveTo(pn.x0 + pw * 0.95, pn.y1 + ph * 0.18, pn.x1, pn.y1 - ph * 0.08); c.stroke();
    // controle amarelo (botoeira pendente) no suporte azul, do lado esquerdo do painel
    c.fillStyle = cor(mq([44, 84, 170]));
    c.fillRect(pn.px - pn.pw * 0.18, pn.py0 - ph * 0.04, pn.pw * 1.36, Math.max(2, ph * 0.035));
    c.fillRect(pn.px - pn.pw * 0.18, pn.py1, pn.pw * 1.36, Math.max(2, ph * 0.035));
    c.fillRect(pn.px - pn.pw * 0.18, pn.py0 - ph * 0.04, Math.max(1.5, pn.pw * 0.12), pn.py1 - pn.py0 + ph * 0.07);
    chapa(pn.px, pn.py0, pn.pw, pn.py1 - pn.py0, SCH.AMARELO, { uso: 0.3 });
    c.fillStyle = 'rgb(205,40,36)';
    c.beginPath(); c.arc(pn.px + pn.pw / 2, pn.py0 + (pn.py1 - pn.py0) * 0.16, pn.pw * 0.26, 0, 6.283); c.fill();
    c.fillStyle = 'rgb(26,26,30)';
    for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(pn.px + pn.pw / 2, pn.py0 + (pn.py1 - pn.py0) * (0.36 + k * 0.16), pn.pw * 0.2, 0, 6.283); c.fill(); }
  }

  // guias verticais da porta e a moldura da janela
  for (const x of [wL - 0.045 * M, wR + 0.005 * M]) chapa(x, mT + 0.03 * M, 0.04 * M, wB - mT - 0.03 * M, [72, 78, 88], { uso: 0.6 });
  c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = Math.max(2, 0.03 * M); c.strokeRect(wL, wT, wR - wL, wB - wT);

  // pórtico de tubo azul-claro por cima da Schlatter (como nas fotos): dois quadros, um atrás do outro, com as
  // pernas dos dois lados da máquina; o duto de exaustão fica pendurado nele
  {
    const azulT = mq([110, 162, 210]);
    const yV = mT - 1.75 * M, e = Math.max(2.5, 0.095 * M);
    const tuboV = (x: number, y0: number, y1: number, k = 0) => {
      const gp = c.createLinearGradient(x - e / 2, 0, x + e / 2, 0);
      redondo(gp, azulT, k);
      c.fillStyle = gp; c.fillRect(x - e / 2, y0, e, y1 - y0);
    };
    const tuboH = (x0: number, x1: number, y: number, k = 0) => {
      const gp = c.createLinearGradient(0, y - e / 2, 0, y + e / 2);
      redondo(gp, azulT, k);
      c.fillStyle = gp; c.fillRect(x0, y - e / 2, x1 - x0, e);
    };
    // quadro de trás (mais alto e deslocado, um pouco mais escuro): só a viga e a perna da direita aparecem
    const dx = 0.35 * M, dy = 0.3 * M;
    tuboH(mL - 0.25 * M + dx, mR + 0.35 * M + dx, yV - dy, 0.12);
    tuboV(mR + 0.35 * M + dx, yV - dy, piso, 0.12);
    // quadro da frente
    tuboV(mL - 0.25 * M, yV, piso);
    tuboV(mR + 0.35 * M, yV, piso);
    tuboH(mL - 0.25 * M - e / 2, mR + 0.35 * M + e / 2, yV);
    // ligações entre os dois quadros, em cima
    c.strokeStyle = cor(misturar(azulT, [0, 0, 0], 0.15)); c.lineWidth = e * 0.8;
    c.beginPath();
    c.moveTo(mL - 0.25 * M, yV); c.lineTo(mL - 0.25 * M + dx, yV - dy);
    c.moveTo(mR + 0.35 * M, yV); c.lineTo(mR + 0.35 * M + dx, yV - dy);
    c.stroke();
    // sapatas das pernas
    c.fillStyle = cor(misturar(azulT, [0, 0, 0], 0.35));
    for (const x of [mL - 0.25 * M, mR + 0.35 * M]) c.fillRect(x - 0.1 * M, piso - 0.04 * M, 0.2 * M, 0.04 * M);
  }
}

/** Porta laranja: tinta marcada de calor e de fuligem perto da janelinha, com os parafusos pretos da foto. */
export function desenharPortaSchlatter(c: CanvasRenderingContext2D, M: number, w: number, h: number, mq: (c: RGB) => RGB) {
  const { chapa, sombraEmVolta, rebite, gastar } = pinceis(c, M, mq, 29);
  chapa(0, 0, w, h, LARANJA, { uso: 1.5, luz: 0.16, sombra: 0.3 });
  const mancha = (x: number, y: number, r: number, k: string, modo: GlobalCompositeOperation = 'source-over') => { c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.globalCompositeOperation = modo; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };
  mancha(w * 0.8, h * 0.12, 0.95 * M, 'rgba(255,226,150,.34)', 'lighter'); // a luz do galpão batendo em cima
  const j = JANELINHA(M);
  // fuligem saindo da janelinha e subindo, e a tinta queimada em volta
  mancha(j.abX + j.abW * 0.5, j.y - 0.12 * M, 0.5 * M, 'rgba(46,24,10,.5)'); mancha(j.abX + j.abW * 0.6, j.y + j.h * 0.5, 0.42 * M, 'rgba(60,26,8,.5)'); mancha(w * 0.5, h, 0.7 * M, 'rgba(40,22,12,.42)'); mancha(0, h * 0.4, 0.3 * M, 'rgba(70,34,12,.35)');
  // dobra da borda, dos dois lados
  for (const [x, a] of [[0, 0.3], [w - 0.055 * M, 0.2]] as const) { c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(x, 0, 0.055 * M, h); c.fillStyle = 'rgba(255,240,200,.35)'; c.fillRect(x + 0.055 * M, 0, Math.max(0.7, 0.008 * M), h); }
  chapa(0, h - 0.1 * M, w, 0.1 * M, misturar(LARANJA, PRETO, 0.16), { uso: 0.8 });
  // parafusos pretos nas bordas
  for (let i = 0; i < 6; i++) { rebite(0.11 * M + i * ((w - 0.22 * M) / 5), 0.1 * M); rebite(0.11 * M + i * ((w - 0.22 * M) / 5), h - 0.15 * M); }
  for (const y of [0.3, 0.52, 0.74, 1.6]) { rebite(0.1 * M, y * M); rebite(w - 0.1 * M, y * M); }
  // suportes das roldanas em cima
  for (const x of [0.12 * M, w - 0.26 * M]) { chapa(x, -0.01 * M, 0.14 * M, 0.075 * M, [40, 78, 150], { uso: 0.6 }); rebite(x + 0.07 * M, 0.03 * M, 0.018 * M); }
  // puxador de tubo
  c.lineCap = 'round'; for (const [l, k, d] of [[0.036, 'rgba(0,0,0,.5)', 0.012], [0.03, cor(mq([110, 92, 60])), 0], [0.01, 'rgba(255,240,200,.6)', -0.007]] as const) { c.strokeStyle = k; c.lineWidth = l * M; c.beginPath(); c.moveTo((0.125 + d) * M, 0.98 * M); c.lineTo((0.125 + d) * M, 1.24 * M); c.stroke(); }
  // aviso de tensão e a etiqueta de operação
  const tx = w * 0.78, ty = 0.42 * M, ts = 0.1 * M;
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.moveTo(tx + 1, ty - ts + 1.5); c.lineTo(tx + ts + 1, ty + ts * 0.75 + 1.5); c.lineTo(tx - ts + 1, ty + ts * 0.75 + 1.5); c.fill();
  c.fillStyle = cor(SCH.AMARELO); c.beginPath(); c.moveTo(tx, ty - ts); c.lineTo(tx + ts, ty + ts * 0.75); c.lineTo(tx - ts, ty + ts * 0.75); c.closePath(); c.fill(); c.strokeStyle = 'rgb(30,30,30)'; c.lineWidth = Math.max(1, M * 0.012); c.stroke();
  c.beginPath(); c.moveTo(tx + 0.015 * M, ty - 0.05 * M); c.lineTo(tx - 0.022 * M, ty + 0.012 * M); c.lineTo(tx + 0.018 * M, ty + 0.012 * M); c.lineTo(tx - 0.012 * M, ty + 0.06 * M); c.stroke();
  sombraEmVolta(j.caixaX, j.y, j.caixaW, j.h, 0.05 * M); sombraEmVolta(j.abX, j.y, j.abW, j.h, 0.05 * M);

  // conjunto da janelinha: caixa azul com etiqueta amarela, alavanca preta com bola
  // vermelha em cima e, ao lado, a abertura com moldura creme onde desce a grade de barras
  const azulCx = c.createLinearGradient(j.caixaX, 0, j.caixaX + j.caixaW, 0);
  azulCx.addColorStop(0, cor(mq([58, 104, 178]))); azulCx.addColorStop(1, cor(mq([34, 72, 138])));
  c.fillStyle = azulCx;
  c.fillRect(j.caixaX, j.y, j.caixaW, j.h);
  c.fillStyle = cor(SCH.AMARELO);
  c.fillRect(j.caixaX + j.caixaW * 0.55, j.y + j.h * 0.12, j.caixaW * 0.32, j.h * 0.42);
  c.fillStyle = 'rgb(28,30,34)';
  c.fillRect(j.caixaX + j.caixaW * 0.12, j.y + j.h * 0.62, j.caixaW * 0.4, j.h * 0.28);
  c.strokeStyle = 'rgb(28,30,34)'; c.lineWidth = Math.max(1.5, 0.025 * M); c.lineCap = 'round';
  c.beginPath(); c.moveTo(j.caixaX + j.caixaW * 0.7, j.y); c.lineTo(j.caixaX + j.caixaW * 0.7, j.y - 0.1 * M); c.lineTo(j.caixaX + j.caixaW * 0.15, j.y - 0.2 * M); c.stroke();
  c.fillStyle = 'rgb(200,50,40)';
  c.beginPath(); c.arc(j.caixaX + j.caixaW * 0.25, j.y - 0.04 * M, 0.035 * M, 0, 6.283); c.fill();
  c.strokeStyle = 'rgb(28,30,34)';
  c.beginPath(); c.moveTo(j.caixaX + j.caixaW * 0.25, j.y - 0.01 * M); c.lineTo(j.caixaX + j.caixaW * 0.25, j.y); c.stroke();
  // abertura (escura) com a moldura creme
  c.fillStyle = 'rgb(20,22,26)';
  c.fillRect(j.abX, j.y, j.abW, j.h);
  c.strokeStyle = cor(mq([214, 204, 176])); c.lineWidth = Math.max(2, 0.03 * M);
  c.strokeRect(j.abX, j.y, j.abW, j.h);
  gastar(j.caixaX, j.y, j.caixaW, j.h, 0.8);
  // blocos de latão que seguram a grade
  for (const y of [j.y - 0.03 * M, j.y + j.h - 0.09 * M]) chapa(j.abX + j.abW + 0.02 * M, y, 0.07 * M, 0.12 * M, [196, 156, 74], { uso: 0.8 });
}

/** A luz do clarão batendo na frente da máquina: sai das telas, da fresta de baixo e da janelinha. Pintada uma vez. */
export function pintarClarao(c: CanvasRenderingContext2D, geo: GeoMaquina, frente: HTMLCanvasElement, ox: number, oy: number, ow: number, oh: number) {
  const { M, mL, mT, wL, wR, piso } = geo;
  c.fillStyle = 'rgb(0,0,0)'; c.fillRect(ox, oy, ow, oh); // preto não soma nada: só o que a luz tocar acende
  const luz = (x: number, y: number, rx: number, ry: number, a: number, k = '255,186,110') => { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${k},${Math.min(1, a * 1.9)})`); g.addColorStop(0.4, `rgba(${k},${a * 0.8})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
  for (const [tx, ty, tw, th] of TELAS) { const x = mL + (tx + tw / 2) * M, y = mT + (ty + th * 0.6) * M; luz(x + (tx < 1 ? 0.3 : -0.3) * M, y, 1.0 * M, 0.85 * M, 0.5); luz(x, mT + 2.0 * M, 0.9 * M, 0.2 * M, 0.4); }
  const j = JANELINHA(M); luz(wL + j.abX + j.abW / 2, mT + j.y + j.h / 2, 0.75 * M, 0.7 * M, 0.55); luz((wL + wR) / 2, mT + 2.0 * M, 0.95 * M, 0.35 * M, 0.7); luz(mL + 1.8 * M, piso, 2.2 * M, 0.35 * M, 0.35);
  // multiplica pela própria máquina: a chapa clara acende mais, a sombra continua sombra
  c.globalCompositeOperation = 'multiply'; c.drawImage(frente, ox, oy, ow, oh);
  c.globalCompositeOperation = 'destination-in'; c.drawImage(frente, ox, oy, ow, oh); c.globalCompositeOperation = 'source-over';
}

/** Painel de comando Siemens à esquerda da porta: caixa, joystick (jx, jy), botão de solda, lâmpadas e o controle amarelo. */
export function PAINEL(M: number, wL: number, mT: number) {
  const x0 = wL - 0.6 * M, x1 = wL - 0.1 * M, y0 = mT + 0.8 * M, y1 = mT + 1.38 * M;
  const pw = 0.13 * M;
  return {
    x0, x1, y0, y1,
    jx: x0 + (x1 - x0) * 0.12, jy: y1 - (y1 - y0) * 0.1,
    botao: [x0 + (x1 - x0) * 0.62, y0 + (y1 - y0) * 0.45] as [number, number],
    lampLaranja: [x0 + (x1 - x0) * 0.16, y0 - 0.045 * M] as [number, number],
    lampVerde: [x0 + (x1 - x0) * 0.86, y0 - 0.045 * M] as [number, number],
    px: x0 - pw - 0.04 * M, pw, py0: y0 + 0.06 * M, py1: y0 + 0.5 * M,
  };
}

/** Posição da janelinha de visita na porta (em relação ao canto da porta). */
export function JANELINHA(M: number) {
  return { caixaX: 0.2 * M, caixaW: 0.24 * M, abX: 0.48 * M, abW: 0.32 * M, y: 0.95 * M, h: 0.48 * M };
}
