/**
 * O trilho, a emenda quente e a fumaça da solda na cena do estaleiro.
 * A barra e as baforadas são pintadas uma vez em telas à parte; a cada quadro só entram a luz e o calor.
 */
import type { RGB } from './schlatter';

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const misturar = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const cor = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const limita = (x: number) => Math.min(1, Math.max(0, x));
const suave = (a: number, b: number, t: number) => { const x = limita((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const sorteio = (semente: number) => { let s = semente; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/** Perfil do trilho de cima para baixo (0 no topo polido, 1 embaixo do patim), com a luz do galpão batendo de cima. */
const PERFIL: [number, RGB][] = [
  [0, [168, 178, 190]], [0.02, [246, 250, 255]], [0.055, [206, 214, 224]], [0.075, [120, 126, 136]], // pista polida e a quina
  [0.1, [172, 174, 178]], [0.17, [142, 140, 140]], [0.25, [98, 94, 94]], [0.29, [58, 54, 54]], // lateral do boleto
  [0.32, [30, 26, 26]], [0.38, [50, 42, 38]], [0.52, [104, 84, 70]], [0.68, [96, 76, 62]], [0.745, [62, 50, 42]], // alma, na sombra do boleto
  [0.77, [112, 98, 88]], [0.85, [182, 172, 160]], [0.875, [204, 196, 186]], [0.89, [112, 100, 90]], [0.97, [74, 62, 54]], [1, [26, 22, 22]], // patim
];

/** Uma barra inteira, de emenda a emenda, com a carepa, a ferrugem da alma e a marca do fabricante em relevo. */
export function fazerBarra(L: number, alto: number, escala: number, M: number, escuro: boolean, ceu: RGB, letra: string): HTMLCanvasElement {
  const tela = document.createElement('canvas'); tela.width = Math.max(1, Math.ceil(L * escala)); tela.height = Math.max(1, Math.ceil(alto * escala));
  const c = tela.getContext('2d'); if (!c) return tela;
  c.setTransform(tela.width / L, 0, 0, tela.height / alto, 0, 0);
  const l = (k: RGB): RGB => (escuro ? misturar(k, ceu, 0.26) : k), r = sorteio(19);
  const g = c.createLinearGradient(0, 0, 0, alto); for (const [k, t] of PERFIL) g.addColorStop(k, cor(l(t))); c.fillStyle = g; c.fillRect(0, 0, L, alto);
  const n = L / M;
  // ferrugem em nuvem na alma e no patim; escorridos finos descendo do boleto
  for (let i = 0; i < n * 9; i++) { const x = r() * L, y = (0.4 + r() * 0.55) * alto, w = (0.08 + r() * 0.34) * M, h = (0.05 + r() * 0.13) * alto, q = c.createRadialGradient(0, 0, 0, 0, 0, 1), k: RGB = r() < 0.5 ? [150, 84, 44] : [50, 36, 30]; q.addColorStop(0, cor(k, 0.1 + r() * 0.24)); q.addColorStop(1, cor(k, 0)); c.save(); c.translate(x, y); c.scale(w, h); c.fillStyle = q; c.fillRect(-1, -1, 2, 2); c.restore(); }
  for (let i = 0; i < n * 7; i++) { c.fillStyle = `rgba(${r() < 0.6 ? '128,68,34' : '20,16,16'},${0.08 + r() * 0.2})`; c.fillRect(r() * L, 0.3 * alto, (0.004 + r() * 0.014) * M, (0.1 + r() * 0.34) * alto); }
  // riscos compridos da laminação e das rodas na pista
  for (let i = 0; i < n * 22; i++) { const y = r() * alto, claro = r() < 0.5; c.fillStyle = claro ? `rgba(255,255,255,${0.04 + r() * 0.12})` : `rgba(0,0,0,${0.05 + r() * 0.13})`; c.fillRect(r() * L, y, (0.1 + r() * 0.9) * M, Math.max(0.4, 0.012 * alto)); }
  // marca do laminador em relevo na alma: luz em cima da letra, sombra embaixo
  const t = 0.24 * alto; c.font = `700 ${t}px ${letra}`; c.textBaseline = 'middle';
  for (const x of [1.2, 7.6]) if (x * M < L) for (const [d, k] of [[t * 0.07, 'rgba(0,0,0,.5)'], [-t * 0.05, 'rgba(226,204,184,.4)'], [0, cor(l([110, 88, 74]), 0.9)]] as const) { c.fillStyle = k; c.fillText('TR 68   2026   |||||||', x * M, 0.56 * alto + d); }
  return tela;
}

const BRASA: [number, RGB][] = [[0, [255, 255, 244]], [0.7, [255, 240, 180]], [2.2, [255, 188, 84]], [4.6, [246, 112, 36]], [8.5, [204, 66, 22]], [13, [124, 34, 14]], [18, [52, 14, 10]]];
/** Cor do aço quente pela idade da solda (s) e quanto ele ainda brilha. */
export function calorDaSolda(idade: number): { c: RGB; a: number } {
  if (idade < 0) return { c: [255, 255, 255], a: 0 };
  for (let i = 0; i < BRASA.length - 1; i++) { const [t0, c0] = BRASA[i]!, [t1, c1] = BRASA[i + 1]!; if (idade <= t1) return { c: misturar(c0, c1, (idade - t0) / (t1 - t0)), a: 1 - suave(9.5, 18, idade) }; }
  return { c: [52, 14, 10], a: 0 };
}

/**
 * A emenda depois de soldada. A alma, fina, esfria antes; o boleto, grosso, fica em brasa por mais tempo. O calor corre
 * para os lados mudando de cor, e quando esfria sobra no aço o arco-íris do revenido: palha, roxo e azul.
 */
export function desenharEmendaQuente(ctx: CanvasRenderingContext2D, x: number, y0: number, alto: number, M: number, idade: number) {
  const frio = suave(5, 14, idade);
  if (frio > 0) {
    const w = 0.24 * M; ctx.save(); ctx.globalAlpha = frio;
    for (const s of [-1, 1]) { const g = ctx.createLinearGradient(x, 0, x + s * w, 0); for (const [k, q] of [[0, 'rgba(70,72,80,.5)'], [0.3, 'rgba(54,84,150,.42)'], [0.5, 'rgba(112,64,132,.4)'], [0.68, 'rgba(178,122,54,.4)'], [1, 'rgba(178,140,70,0)']] as const) g.addColorStop(k, q); ctx.fillStyle = g; ctx.fillRect(s > 0 ? x : x - w, y0, w, alto); }
    ctx.restore();
  }
  for (const [a, b, ritmo] of [[0, 0.31, 0.8], [0.31, 0.77, 1.55], [0.77, 1, 1.15]] as const) {
    const i = idade * ritmo, meio = calorDaSolda(i); if (meio.a <= 0.01) continue;
    const w = M * (0.1 + 0.18 * Math.min(1, idade / 6)), g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    for (const [k, atraso, f] of [[1, 9, 0], [0.72, 6, 0.55], [0.42, 2.6, 0.9], [0.16, 0.5, 1], [0, 0, 1]] as const) { const q = calorDaSolda(i + atraso), s = cor(q.c, Math.min(meio.a, 1) * f * (k > 0.6 ? 0.8 : 1)); g.addColorStop(0.5 - k / 2, s); if (k) g.addColorStop(0.5 + k / 2, s); }
    ctx.fillStyle = g; ctx.fillRect(x - w, y0 + a * alto, w * 2, (b - a) * alto + 0.4);
    // o boleto continua redondo mesmo em brasa: filete de luz em cima, sombra na concordância
    const filete = (l: number, tom: string, forca: number) => { const f = ctx.createLinearGradient(x - l, 0, x + l, 0); f.addColorStop(0, `rgba(${tom},0)`); f.addColorStop(0.5, `rgba(${tom},${forca})`); f.addColorStop(1, `rgba(${tom},0)`); return f; };
    ctx.fillStyle = filete(w * 0.45, '255,255,240', 0.55 * meio.a); ctx.fillRect(x - w * 0.45, y0 + a * alto, w * 0.9, Math.max(0.6, alto * 0.025));
    ctx.fillStyle = filete(w * 0.8, '60,10,0', 0.42 * meio.a); ctx.fillRect(x - w * 0.8, y0 + b * alto - alto * 0.05, w * 1.6, alto * 0.05);
  }
}

/** A rebarba que o recalque espreme para fora: um cordão irregular em volta do perfil, mais escuro que o miolo. */
export function desenharRebarba(ctx: CanvasRenderingContext2D, x: number, y0: number, alto: number, M: number, idade: number, quanto: number) {
  const q = calorDaSolda(idade * 1.25), base = misturar([58, 50, 48], q.c, q.a), n = 9;
  ctx.fillStyle = cor(misturar(base, [0, 0, 0], 0.3)); ctx.beginPath();
  for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { const k = s < 0 ? i / n : 1 - i / n, o = 0.75 + 0.45 * Math.abs(Math.sin(i * 5.3 + s * 2.1)), w = (0.03 + 0.012 * o) * M * quanto * (k > 0.34 && k < 0.74 ? 0.7 : 1); const px = x + s * w, py = y0 - 0.022 * M * quanto + k * (alto + 0.044 * M * quanto); if (s < 0 && !i) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = cor(misturar(base, [255, 255, 235], 0.4 * q.a)); ctx.fillRect(x - 0.014 * M * quanto, y0 - 0.012 * M, 0.02 * M * quanto, alto + 0.02 * M);
}

let baforadas: { fria: HTMLCanvasElement[]; acesa: HTMLCanvasElement[] } | null = null;
/** Baforadas em bolotas: a fria é a fumaça na luz do galpão; a acesa é a mesma, com o clarão batendo por baixo. */
function fazerBaforadas() {
  const fazer = (acesa: boolean) => [0, 1, 2].map((v) => {
    const tela = document.createElement('canvas'); tela.width = tela.height = 128;
    const c = tela.getContext('2d'), r = sorteio(v * 31 + 7); if (!c) return tela;
    for (let i = 0; i < 22; i++) {
      const a = r() * 6.283, d = r() ** 0.7 * 35, t = 12 + r() * 17, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.85, k = limita((y - 28) / 72), v0 = (r() - 0.5) * 26;
      const tom: RGB = acesa ? [180 + 75 * k, 110 + 76 * k, 60 + 40 * k] : [176 - 46 * k + v0, 174 - 44 * k + v0, 172 - 38 * k + v0];
      const g = c.createRadialGradient(x - t * 0.15, y + (acesa ? t * 0.3 : -t * 0.3), 0, x, y, t); g.addColorStop(0, cor(tom, 0.42)); g.addColorStop(0.6, cor(misturar(tom, [0, 0, 0], 0.18), 0.2)); g.addColorStop(1, cor(misturar(tom, [0, 0, 0], 0.3), 0));
      c.fillStyle = g; c.beginPath(); c.arc(x, y, t, 0, 6.283); c.fill();
    }
    return tela;
  });
  return { fria: fazer(false), acesa: fazer(true) };
}

export interface Fumo { x: number; y: number; vx: number; r: number; v: number; vida: number; foge: boolean; giro: number; tipo: number }

/** `luz` (0 a 1) é a força do clarão agora: acende a barriga da fumaça que está perto da solda. */
export function desenharFumo(ctx: CanvasRenderingContext2D, fumos: Fumo[], luz: number, xm: number, ym: number, M: number) {
  baforadas ??= fazerBaforadas();
  for (const f of fumos) {
    const k = limita(f.v / f.vida), a = Math.min(1, (1 - k) * 7) * k ** 0.9, d = f.r * 2.4;
    const por = (tela: HTMLCanvasElement, alfa: number) => { ctx.globalAlpha = alfa; ctx.drawImage(tela, -d / 2, -d / 2, d, d); };
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.giro + (1 - k) * 0.7 * (f.tipo % 2 ? 1 : -1));
    por(baforadas.fria[f.tipo]!, a * 0.62);
    const perto = luz * limita(1 - Math.hypot(f.x - xm, f.y - ym) / (3.2 * M)); if (perto > 0.03) { ctx.rotate(-f.giro); por(baforadas.acesa[f.tipo]!, a * perto); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
