/**
 * O galpão em volta da Schlatter: telha com onda de verdade e ferrugem, mureta de concreto, piso pintado e gasto, chapa
 * xadrez, e as peças amarelas da linha (pedestais, caixa de borra). Tudo é pintado uma vez em telas à parte.
 */
import { pinceis, telaDeManchas, type RGB } from './schlatter';

type C2D = CanvasRenderingContext2D;
type Tinta = (c: RGB) => RGB;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const misturar = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const cor = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const sorteio = (semente: number) => { let s = semente; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const PRETO: RGB = [0, 0, 0], BRANCO: RGB = [255, 255, 255];
const AMARELO: RGB = [226, 172, 34];

/** Telas prontas, por nome. São refeitas quando o tamanho, o tema ou a resolução mudam. */
const telas = new Map<string, { chave: string; tela: HTMLCanvasElement }>();
export function carimbar(ctx: C2D, nome: string, chave: string, x: number, y: number, w: number, h: number, escala: number, pintar: (c: C2D) => void) {
  let t = telas.get(nome);
  if (!t || t.chave !== chave) {
    const tela = document.createElement('canvas'); tela.width = Math.max(1, Math.ceil(w * escala)); tela.height = Math.max(1, Math.ceil(h * escala));
    const c = tela.getContext('2d'); if (c) { c.setTransform(tela.width / w, 0, 0, tela.height / h, 0, 0); pintar(c); }
    t = { chave, tela }; telas.set(nome, t);
  }
  ctx.drawImage(t.tela, x, y, w, h);
}

const nuvem = (c: C2D, w: number, h: number, a: number, s: number, dx = 0) => { c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = a; for (let x = -dx; x < w; x += s) for (let y = 0; y < h; y += s) c.drawImage(telaDeManchas(), x, y, s, s); c.restore(); };

/** Telha trapezoidal: cada onda tem o lado que pega luz, o topo, o lado na sombra e o vale. `y0` a `y1`, largura de um vão. */
export function pintarTelha(c: C2D, w: number, y0: number, y1: number, M: number, tom: Tinta, alto: RGB, baixo: RGB, semente: number) {
  const h = y1 - y0, r = sorteio(semente), n = Math.max(1, Math.round(w / Math.max(4, 0.19 * M))), onda = w / n;
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, cor(tom(alto))); g.addColorStop(1, cor(tom(baixo))); c.fillStyle = g; c.fillRect(0, y0, w, h);
  // chapas com tons um pouco diferentes: umas foram trocadas, outras desbotaram
  const folhas = Math.round(n / 5);
  for (let i = 0; i < folhas; i++) for (let j = 0; j < 2; j++) { const v = r(); c.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.03 + v * 0.16})` : `rgba(255,232,204,${(v - 0.5) * 0.12})`; c.fillRect((i * w) / folhas, y0 + (j * h) / 2, w / folhas, h / 2); }
  for (let i = 0; i < n; i++) { const x = i * onda, q = c.createLinearGradient(x, 0, x + onda, 0); for (const [k, t] of [[0, 'rgba(0,0,0,.5)'], [0.12, 'rgba(0,0,0,.34)'], [0.2, 'rgba(255,236,214,.2)'], [0.3, 'rgba(255,236,214,.09)'], [0.56, 'rgba(0,0,0,.02)'], [0.7, 'rgba(0,0,0,.26)'], [0.84, 'rgba(0,0,0,.52)'], [1, 'rgba(0,0,0,.5)']] as const) q.addColorStop(k, t); c.fillStyle = q; c.fillRect(x, y0, onda + 0.4, h); }
  // ferrugem escorrendo dos parafusos e do pé das folhas, e a sujeira do tempo
  for (let i = 0; i < n * 0.8; i++) { const x = (Math.floor(r() * n) + 0.3) * onda, y = y0 + r() * h * 0.8, l = (0.2 + r() * 1.1) * M, lw = onda * (0.12 + r() * 0.3), q = c.createLinearGradient(0, y, 0, y + l), k: RGB = tom(r() < 0.65 ? [142, 74, 38] : [24, 20, 18]); q.addColorStop(0, cor(k, 0.16 + r() * 0.36)); q.addColorStop(1, cor(k, 0)); c.fillStyle = q; c.fillRect(x, y, lw, l); }
  c.save(); c.beginPath(); c.rect(0, y0, w, h); c.clip(); c.translate(0, y0); nuvem(c, w, h, 0.3, 4.2 * M); c.restore();
}

/** Perfil de aço deitado na parede (terça, calha), com a luz em cima e a sombra que ele joga na telha. */
export function barraNaParede(c: C2D, w: number, y: number, h: number, base: RGB, redonda = false) {
  const s = c.createLinearGradient(0, y + h, 0, y + h * 3.2); s.addColorStop(0, 'rgba(0,0,0,.5)'); s.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = s; c.fillRect(0, y + h, w, h * 2.2);
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, cor(misturar(base, BRANCO, redonda ? 0.1 : 0.34))); g.addColorStop(redonda ? 0.28 : 0.12, cor(misturar(base, BRANCO, redonda ? 0.5 : 0.06))); g.addColorStop(0.6, cor(misturar(base, PRETO, 0.14))); g.addColorStop(1, cor(misturar(base, PRETO, 0.52))); c.fillStyle = g; c.fillRect(0, y, w, h);
}

/** Um vão da parede de baixo, atrás da Schlatter: telha, as terças, a mureta de concreto manchada e o rodapé sujo. */
export function pintarParedeDeBaixo(c: C2D, w: number, h: number, M: number, tom: Tinta) {
  const yM = h - 0.6 * M, r = sorteio(53);
  pintarTelha(c, w, 0, yM, M, tom, [96, 83, 72], [106, 93, 80], 91);
  for (const y of [h - 2.8 * M, h - 1.6 * M]) barraNaParede(c, w, y, 0.07 * M, tom([52, 48, 46]));
  const g = c.createLinearGradient(0, yM, 0, h); g.addColorStop(0, cor(tom([176, 172, 164]))); g.addColorStop(0.5, cor(tom([146, 143, 137]))); g.addColorStop(1, cor(tom([94, 90, 86]))); c.fillStyle = g; c.fillRect(0, yM, w, h - yM);
  c.fillStyle = cor(tom([206, 202, 194])); c.fillRect(0, yM, w, Math.max(1, 0.03 * M));
  c.save(); c.beginPath(); c.rect(0, yM, w, h - yM); c.clip(); c.translate(0, yM); nuvem(c, w, 0.6 * M, 0.55, 2.2 * M); c.restore();
  for (let i = 0; i < 26; i++) { const x = r() * w, l = (0.1 + r() * 0.4) * M, q = c.createLinearGradient(0, yM, 0, yM + l); q.addColorStop(0, `rgba(34,28,24,${0.12 + r() * 0.3})`); q.addColorStop(1, 'rgba(34,28,24,0)'); c.fillStyle = q; c.fillRect(x, yM, (0.03 + r() * 0.12) * M, l); }
  c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = Math.max(0.7, 0.012 * M); c.beginPath(); for (const k of [0.2, 0.7]) { c.moveTo(w * k, yM); c.lineTo(w * k, h); } c.stroke();
  // sombra do encontro com a telha e com o chão
  for (const [y, l, a] of [[yM - 0.16 * M, 0.16 * M, 0.4], [h - 0.18 * M, 0.18 * M, 0.55]] as const) { const q = c.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = q; c.fillRect(0, y, w, l); }
}

/** Uso do piso: pó no canto da parede, marca de pneu da empilhadeira, risco de arrasto e a tinta que saiu. */
function gastarPiso(c: C2D, x: number, w: number, h: number, M: number, r: () => number, quanto: number) {
  c.save(); c.beginPath(); c.rect(x, 0, w, h); c.clip();
  c.save(); c.translate(x, 0); nuvem(c, w, h, 0.5, 2.6 * M, r() * M); c.restore();
  const n = w / M;
  for (let i = 0; i < n * 3 * quanto; i++) { const px = x + r() * w, py = r() ** 0.7 * h, l = (0.2 + r() * 1.5) * M; c.strokeStyle = r() < 0.6 ? `rgba(18,16,16,${0.08 + r() * 0.2})` : `rgba(255,255,255,${0.05 + r() * 0.12})`; c.lineWidth = Math.max(0.6, (0.01 + r() * 0.035) * M); c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + l * 0.5, py + (r() - 0.5) * 0.1 * M, px + l, py + (r() - 0.5) * 0.12 * M); c.stroke(); }
  for (let i = 0; i < n * 5 * quanto; i++) { const t = (0.01 + r() ** 3 * 0.09) * M; c.fillStyle = `rgba(${r() < 0.7 ? '120,112,104' : '30,26,24'},${0.2 + r() * 0.4})`; c.beginPath(); c.ellipse(x + r() * w, r() * h, t * 1.9, t * 0.55, 0, 0, 6.283); c.fill(); }
  c.restore();
}

export interface AreaDoPiso { w: number; h: number; M: number; tom: Tinta; tomMaq: Tinta; /** a chapa vermelha da máquina e o corredor verde da frente, em px a partir da esquerda */ chapa0: number; chapa1: number; verde0: number; verde1: number }

/** O piso em volta da máquina, nas cores das fotos, com brilho de tinta epóxi, chapa xadrez e desgaste. */
export function pintarPisoDaSchlatter(c: C2D, a: AreaDoPiso) {
  const { w, h, M, tom, tomMaq } = a, r = sorteio(37);
  const faixa = (x: number, y: number, l: number, alt: number, base: RGB, luz = 0.16) => { const g = c.createLinearGradient(0, y, 0, y + alt); g.addColorStop(0, cor(misturar(base, PRETO, 0.2))); g.addColorStop(0.35, cor(misturar(base, BRANCO, luz * 0.5))); g.addColorStop(1, cor(misturar(base, BRANCO, luz * 0.2))); c.fillStyle = g; c.fillRect(x, y, l, alt); };
  faixa(0, 0, w, h * 0.42, tom([142, 78, 58])); faixa(0, h * 0.42, w, h * 0.05, tom([214, 170, 48])); faixa(0, h * 0.47, w, h * 0.22, tom([62, 86, 120]));
  const yZ = h * 0.69, hZ = Math.max(2, h * 0.035), pz = Math.max(6, 0.22 * M);
  faixa(0, yZ, w, hZ, tom([214, 170, 48])); c.fillStyle = 'rgba(20,20,22,.88)';
  for (let x = 0; x < w; x += pz) { c.beginPath(); c.moveTo(x, yZ + hZ); c.lineTo(x + pz * 0.35, yZ); c.lineTo(x + pz * 0.6, yZ); c.lineTo(x + pz * 0.25, yZ + hZ); c.closePath(); c.fill(); }
  faixa(0, yZ + hZ, w, h - yZ - hZ, tom([58, 132, 100])); faixa(0, h * 0.86, w, Math.max(2, h * 0.025), tom([214, 170, 48]));
  faixa(a.verde0, h * 0.35, a.verde1 - a.verde0, h * 0.65, tomMaq([44, 112, 80]));
  for (const x of [0, w - 0.07 * M]) faixa(x, h * 0.42, 0.07 * M, h * 0.58, tom([214, 170, 48]));
  gastarPiso(c, 0, w, h, M, r, 1);
  // chapa xadrez vermelha: as gotas em relevo, cada uma com a luz e a sombra
  const cw = a.chapa1 - a.chapa0; faixa(a.chapa0, 0, cw, h, tomMaq([136, 50, 42]), 0.3);
  const passo = Math.max(5, 0.1 * M);
  c.save(); c.beginPath(); c.rect(a.chapa0, 0, cw, h); c.clip(); c.lineCap = 'round';
  for (const [d, k, l] of [[0.055, 'rgba(24,4,4,.5)', 0.2], [0, 'rgba(196,96,82,.5)', 0.16], [-0.03, 'rgba(255,214,200,.3)', 0.06]] as const) {
    c.strokeStyle = k; c.lineWidth = Math.max(0.6, passo * l); c.beginPath();
    for (let y = passo * 0.5, i = 0; y < h + passo; y += passo * 0.62, i++) for (let x = a.chapa0 + (i % 2) * passo * 0.5; x < a.chapa1; x += passo) { const s = i % 2 ? 1 : -1; c.moveTo(x - passo * 0.2, y + s * passo * 0.1 + d * passo * 1.6); c.lineTo(x + passo * 0.2, y - s * passo * 0.1 + d * passo * 1.6); }
    c.stroke();
  }
  // no meio, onde o soldador pisa, a tinta saiu e o aço aparece
  for (const [k, a2, t] of [[0.4, 0.3, 0.9], [0.68, 0.22, 0.6]] as const) { c.save(); c.translate(a.chapa0 + cw * k, h * 0.4); c.scale(t * M, h * 0.5); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(150,146,144,${a2})`); g.addColorStop(1, 'rgba(150,146,144,0)'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }
  c.restore(); gastarPiso(c, a.chapa0, cw, h, M, r, 1.2);
  const b = Math.max(2, 0.045 * M); faixa(a.chapa0, 0, cw, b, tomMaq([224, 178, 48]), 0.6); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(a.chapa0, b, cw, Math.max(1, 0.018 * M)); faixa(a.chapa1 - b, 0, b, h, tomMaq([200, 156, 40]));
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(a.chapa1, 0, 0.05 * M, h); c.fillRect(a.chapa0 - 0.03 * M, 0, 0.03 * M, h);
  // brilho da tinta: a luz de cima escorrega para o fundo
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(0.16, 'rgba(0,0,0,.05)'); g.addColorStop(0.45, 'rgba(255,250,236,.07)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
}

/** Pedestal amarelo do rolete, com a grade, o número e a tinta batida. Origem: canto de cima, à esquerda, com folga de 0,05 m. */
export function pintarPedestal(c: C2D, M: number, w: number, h: number, mq: Tinta) {
  const { chapa, gastar, rebite } = pinceis(c, M, mq, 61), f = 0.05 * M, meio = w / 2, topoW = 0.36 * M, baseW = 0.62 * M, b = mq(AMARELO);
  c.save(); c.beginPath(); c.moveTo(meio - topoW / 2, f); c.lineTo(meio + topoW / 2, f); c.lineTo(meio + baseW / 2, h); c.lineTo(meio - baseW / 2, h); c.closePath(); c.clip();
  const g = c.createLinearGradient(meio - baseW / 2, 0, meio + baseW / 2, 0); g.addColorStop(0, cor(misturar(b, PRETO, 0.16))); g.addColorStop(0.16, cor(misturar(b, BRANCO, 0.3))); g.addColorStop(0.5, cor(b)); g.addColorStop(1, cor(misturar(b, PRETO, 0.42))); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,.42)'); v.addColorStop(0.2, 'rgba(0,0,0,0)'); v.addColorStop(0.7, 'rgba(0,0,0,.04)'); v.addColorStop(1, 'rgba(30,18,6,.5)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  gastar(0, 0, w, h, 1.7); c.restore();
  chapa(meio - topoW / 2 - 0.02 * M, f - 0.03 * M, topoW + 0.04 * M, 0.055 * M, AMARELO, { uso: 1 });
  const gx = meio - 0.12 * M, gy = f + 0.07 * M, gw = 0.24 * M, gh = 0.15 * M;
  c.fillStyle = 'rgba(14,12,10,.86)'; c.fillRect(gx, gy, gw, gh); c.strokeStyle = 'rgba(206,196,170,.6)'; c.lineWidth = Math.max(0.6, 0.007 * M); c.beginPath(); const p = Math.max(2.5, 0.035 * M);
  for (let x = gx; x <= gx + gw + 0.1; x += p) { c.moveTo(x, gy); c.lineTo(x, gy + gh); } for (let y = gy; y <= gy + gh + 0.1; y += p) { c.moveTo(gx, y); c.lineTo(gx + gw, y); } c.stroke();
  c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(gx, gy + gh, gw, Math.max(0.7, 0.01 * M));
  for (const x of [meio - baseW / 2 + 0.05 * M, meio + baseW / 2 - 0.05 * M]) rebite(x, h - 0.03 * M);
}

/** Bloco amarelo do rolo opressor, sem o número (que é pintado por cima). */
export function pintarBlocoDoRolo(c: C2D, M: number, w: number, h: number, mq: Tinta) {
  const { chapa, sextavado, encosto } = pinceis(c, M, mq, 67), l = w - 0.1 * M, x = 0.05 * M;
  chapa(x, 0, l, h, AMARELO, { uso: 1.8, sombra: 0.42 }); encosto(x, 0, l, 0.2 * M, 0.55);
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = Math.max(0.7, 0.01 * M); c.strokeRect(x + 0.07 * M, 0.22 * M, l - 0.14 * M, h - 0.42 * M); c.strokeStyle = 'rgba(255,255,255,.2)'; c.strokeRect(x + 0.08 * M, 0.23 * M, l - 0.14 * M, h - 0.42 * M);
  for (const px of [x + 0.11 * M, x + l - 0.11 * M]) for (const y of [0.27 * M, h - 0.26 * M]) sextavado(px, y, 0.02 * M);
  chapa(0, h - 0.12 * M, w, 0.12 * M, misturar(AMARELO, PRETO, 0.2), { uso: 1.4 }); for (const k of [0.1, 0.9]) sextavado(w * k, h - 0.06 * M, 0.024 * M);
}

/** Caixa de borra basculante: traseira reta, frente inclinada, reforços, olhais e a base com o encaixe da empilhadeira. */
export function pintarCacamba(c: C2D, M: number, larg: number, h: number, mq: Tinta) {
  const { chapa, gastar, encosto, sextavado } = pinceis(c, M, mq, 71), f = 0.06 * M, cacW = larg - 2 * f, tras = f + 0.06 * M, frente = f + cacW, fundoF = f + cacW * 0.62, topo = f, yB = h - 0.16 * M, b = mq(AMARELO);
  chapa(f, yB, cacW * 0.82, h - yB, misturar(AMARELO, PRETO, 0.18), { uso: 1.6, sombra: 0.5 });
  for (const k of [0.14, 0.52]) { c.fillStyle = 'rgba(8,8,10,.92)'; c.fillRect(f + k * cacW, yB + 0.035 * M, 0.2 * cacW, h - yB - 0.07 * M); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(f + k * cacW, h - 0.035 * M, 0.2 * cacW, Math.max(0.7, 0.01 * M)); }
  c.save(); c.beginPath(); c.moveTo(tras, topo); c.lineTo(frente, topo); c.lineTo(fundoF + 0.12 * M, yB - 0.2 * M); c.quadraticCurveTo(fundoF, yB, fundoF - 0.2 * M, yB); c.lineTo(tras, yB); c.closePath(); c.clip();
  const g = c.createLinearGradient(tras, topo, frente, yB); g.addColorStop(0, cor(misturar(b, BRANCO, 0.26))); g.addColorStop(0.4, cor(b)); g.addColorStop(1, cor(misturar(b, PRETO, 0.45))); c.fillStyle = g; c.fillRect(0, 0, larg, h);
  gastar(0, 0, larg, h, 2.2); encosto(tras, topo + 0.03 * M, cacW, 0.16 * M, 0.5);
  // calor: a chapa escurece e avermelha perto do fundo, de tanta borra quente
  const q = c.createRadialGradient(fundoF - 0.2 * M, yB, 0, fundoF - 0.2 * M, yB, 0.62 * M); q.addColorStop(0, 'rgba(54,22,10,.6)'); q.addColorStop(1, 'rgba(54,22,10,0)'); c.fillStyle = q; c.fillRect(0, 0, larg, h);
  c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.moveTo(frente - 0.12 * M, topo); c.lineTo(frente, topo); c.lineTo(fundoF + 0.12 * M, yB - 0.2 * M); c.lineTo(fundoF + 0.02 * M, yB - 0.22 * M); c.fill();
  c.restore();
  for (const k of [0.28, 0.55]) { const x = tras + k * (frente - tras); chapa(x - 0.03 * M, topo + 0.04 * M, 0.06 * M, yB - topo - 0.08 * M - (k > 0.5 ? 0.04 * M : 0), misturar(AMARELO, PRETO, 0.08), { uso: 0.9 }); }
  chapa(tras - 0.03 * M, topo - 0.04 * M, frente - tras + 0.06 * M, 0.08 * M, AMARELO, { uso: 1.5 });
  for (const x of [tras + 0.12 * M, frente - 0.2 * M]) for (const [l, k, d] of [[0.04, 'rgba(0,0,0,.45)', 0.012], [0.03, cor(misturar(b, PRETO, 0.2)), 0], [0.009, 'rgba(255,255,255,.5)', -0.008]] as const) { c.strokeStyle = k; c.lineWidth = Math.max(0.7, l * M); c.beginPath(); c.arc(x + d * M, topo + (0.13 + d) * M, 0.045 * M, 0, 6.283); c.stroke(); }
  c.lineCap = 'round'; for (const [l, k] of [[0.036, 'rgb(20,20,24)'], [0.01, 'rgba(255,255,255,.35)']] as const) { c.strokeStyle = k; c.lineWidth = l * M; c.beginPath(); c.moveTo(fundoF + 0.05 * M, yB - 0.1 * M); c.lineTo(fundoF + 0.25 * M, yB - 0.32 * M); c.stroke(); }
  sextavado(fundoF + 0.05 * M, yB - 0.1 * M, 0.02 * M);
}

/** Poste ou tubo em pé, com volume de cilindro. */
export function posteRedondo(ctx: C2D, x: number, y: number, w: number, h: number, base: RGB) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, cor(misturar(base, PRETO, 0.35))); g.addColorStop(0.24, cor(misturar(base, BRANCO, 0.5))); g.addColorStop(0.46, cor(base)); g.addColorStop(1, cor(misturar(base, PRETO, 0.52))); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}

let espelho: HTMLCanvasElement | null = null, vezDoEspelho = 0;
/**
 * Reflexo no piso encerado: o que está logo acima do chão, de cabeça para baixo e sumindo. É copiado numa tela pequena,
 * quadro sim, quadro não (o reflexo é borrado mesmo). `alto` é quanto da cena entra e `h` a altura do piso.
 */
export function refletirNoPiso(ctx: C2D, cv: HTMLCanvasElement, x0: number, x1: number, piso: number, alto: number, h: number, forca: number) {
  const m = ctx.getTransform(), sx = Math.max(0, m.a * x0 + m.e), dx = Math.min(cv.width, m.a * x1 + m.e), sy = Math.max(0, m.d * (piso - alto) + m.f), dy = Math.min(cv.height, m.d * piso + m.f);
  if (dx - sx < 2 || dy - sy < 2) return;
  const w = Math.min(480, Math.ceil((dx - sx) / 3)), a = 48;
  const novo = !espelho || espelho.width !== w; if (novo) { espelho = document.createElement('canvas'); espelho.width = w; espelho.height = a; }
  const e = espelho as HTMLCanvasElement, c = e.getContext('2d'); if (!c) return;
  if (novo || vezDoEspelho++ % 2 === 0) {
    c.globalCompositeOperation = 'copy'; c.setTransform(1, 0, 0, -1, 0, a); c.drawImage(cv, sx, sy, dx - sx, dy - sy, 0, 0, w, a);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-in'; const g = c.createLinearGradient(0, 0, 0, a); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, a);
  }
  ctx.save(); ctx.globalAlpha = forca; ctx.drawImage(e, (sx - m.e) / m.a, piso, (dx - sx) / m.a, h); ctx.restore();
}

/** Piso do resto do galpão, que se repete: mesma tinta gasta, com as emendas das placas de concreto. */
export function pintarPisoComum(c: C2D, w: number, h: number, M: number, tom: Tinta) {
  const faixa = (y: number, alt: number, b: RGB) => { const g = c.createLinearGradient(0, y, 0, y + alt); g.addColorStop(0, cor(misturar(b, PRETO, 0.2))); g.addColorStop(0.4, cor(misturar(b, BRANCO, 0.08))); g.addColorStop(1, cor(b)); c.fillStyle = g; c.fillRect(0, y, w, alt); };
  faixa(0, h * 0.42, tom([142, 78, 58])); faixa(h * 0.42, h * 0.05, tom([214, 170, 48])); faixa(h * 0.47, h * 0.53, tom([84, 102, 116]));
  gastarPiso(c, 0, w, h, M, sorteio(83), 0.8);
  c.strokeStyle = 'rgba(0,0,0,.26)'; c.lineWidth = Math.max(0.7, 0.014 * M); c.beginPath(); for (let x = w / 8; x < w; x += w / 4) { c.moveTo(x, 0); c.lineTo(x, h); } c.stroke();
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(0.16, 'rgba(0,0,0,.05)'); g.addColorStop(0.45, 'rgba(255,250,236,.07)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
}

const feixes = new Map<string, HTMLCanvasElement>();
/** Feixe de luz de borda macia, em tela pequena (esticada na hora). `abre` é quantas vezes o pé é mais largo que o alto. */
function telaDoFeixe(luz: RGB, abre: number): HTMLCanvasElement {
  const chave = `${luz.map((v) => Math.round(v / 6)).join()}|${abre}`; let t = feixes.get(chave);
  if (!t) {
    if (feixes.size > 12) feixes.clear();
    t = document.createElement('canvas'); t.width = 96; t.height = 96; const c = t.getContext('2d');
    if (c) for (let y = 0; y < 96; y++) {
      const k = y / 95, m = 48 * mix(1 / abre, 1, k), a = (1 - k) ** 0.85 * Math.min(1, k * 9 + 0.35), g = c.createLinearGradient(48 - m, 0, 48 + m, 0);
      for (const [p, v] of [[0, 0], [0.18, 0.3], [0.38, 0.86], [0.5, 1], [0.62, 0.86], [0.82, 0.3], [1, 0]] as const) g.addColorStop(p, cor(luz, v * a));
      c.fillStyle = g; c.fillRect(48 - m, y, m * 2, 1);
    }
    feixes.set(chave, t);
  }
  return t;
}
/** Carimba um feixe: sai de (x, y0), chega em y1 deslocado de `desce`, com meia largura `pe` no chão. Usar com 'lighter'. */
export function feixeDeLuz(ctx: C2D, x: number, y0: number, y1: number, desce: number, pe: number, abre: number, luz: RGB, forca: number) {
  const h = y1 - y0; ctx.save(); ctx.globalAlpha = Math.min(1, forca); ctx.transform(1, 0, desce / h, 1, x, y0); ctx.drawImage(telaDoFeixe(luz, abre), -pe, 0, pe * 2, h); ctx.restore();
}
/** Poeira boiando dentro do feixe: sobe e desce devagar, some e reaparece conforme vira para a luz. */
export function poeiraNoFeixe(ctx: C2D, x: number, y0: number, y1: number, desce: number, pe: number, abre: number, t: number, M: number, forca: number, semente: number, n: number) {
  const r = sorteio(semente * 977 + 13), h = y1 - y0; ctx.fillStyle = 'rgb(255,246,224)';
  for (let i = 0; i < n; i++) {
    const a = r(), b = r(), v = r(), f = r() * 6.28, k = (((a - t * (0.004 + v * 0.01)) % 1) + 1) % 1, m = pe * mix(1 / abre, 1, k) * 0.8;
    const px = x + desce * k + (b * 2 - 1) * m + Math.sin(t * (0.2 + v * 0.3) + f) * 0.12 * M, brilho = Math.max(0, Math.sin(t * (0.5 + v) + f)) ** 2 * (1 - k * 0.6) * forca, s = Math.max(0.8, (0.008 + v ** 3 * 0.022) * M);
    if (brilho < 0.03) continue; ctx.globalAlpha = Math.min(0.9, brilho); ctx.fillRect(px, y0 + k * h, s, s);
  }
  ctx.globalAlpha = 1;
}

/** Tamanho do desenho da área de corte, em metros: quanto vai para a esquerda e para a direita do centro, e a altura. */
export const AREA_CORTE = { esq: 3.5, dir: 4.9, alto: 4.25 };

/**
 * Área de corte: biombo de chapa preta, cortinas de lona de solda em tiras, plataforma amarela com guarda-corpo e
 * escadas, e os quadros elétricos de 380 V. Origem: canto de cima, à esquerda; o chão fica no pé da tela.
 */
export function pintarAreaDeCorte(c: C2D, M: number, h: number, mq: Tinta, letra: string) {
  const { chapa, gastar, sombraEmVolta, encosto, sextavado, rebite, cano, r } = pinceis(c, M, mq, 101);
  const X = (m: number) => (m + AREA_CORTE.esq) * M, Y = (m: number) => h - m * M;
  const pL = -2, pR = 1.6, alt = 0.95, topoGC = alt + 1.3, AM2 = misturar(AMARELO, PRETO, 0.12);
  const placa = (t: string, x: number, y: number, w: number, a: number, fundo: string, tinta: string) => {
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x + 0.01 * M, y + 0.015 * M, w, a); c.fillStyle = fundo; c.fillRect(x, y, w, a);
    let s = a * 0.74; c.font = `700 ${s}px ${letra}`; const l = c.measureText(t).width; if (l > w * 0.86) { s *= (w * 0.86) / l; c.font = `700 ${s}px ${letra}`; }
    c.fillStyle = tinta; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x + w / 2, y + a * 0.54); c.textAlign = 'left';
  };

  // ---------- biombo: quadro de cantoneira com chapas pretas, queimadas de solda ----------
  const bL = -0.75, bR = 2.6, bT = 3.05, bB = 0.42;
  sombraEmVolta(X(bL), Y(bT), (bR - bL) * M, (bT - bB) * M, 0.2 * M);
  const nP = 3, lP = (bR - bL) / nP;
  for (let i = 0; i < nP; i++) {
    const x = X(bL + i * lP);
    chapa(x, Y(bT), lP * M, (bT - bB) * M, [58, 60, 66], { uso: 1.5, luz: 0.16, sombra: 0.5 });
    // vinco em X da chapa, que dá rigidez, e a fuligem que sobe
    for (const [d, k] of [[0.012, 'rgba(0,0,0,.4)'], [0, 'rgba(255,255,255,.1)']] as const) { c.strokeStyle = k; c.lineWidth = Math.max(0.7, 0.014 * M); c.beginPath(); c.moveTo(x + 0.09 * M, Y(bT - 0.1 - d)); c.lineTo(x + (lP - 0.09) * M, Y(bB + 0.1 - d)); c.moveTo(x + (lP - 0.09) * M, Y(bT - 0.1 - d)); c.lineTo(x + 0.09 * M, Y(bB + 0.1 - d)); c.stroke(); }
    const g = c.createRadialGradient(x + lP * M * 0.5, Y(1.2), 0, x + lP * M * 0.5, Y(1.2), 1.1 * M); g.addColorStop(0, `rgba(8,6,6,${0.4 + r() * 0.2})`); g.addColorStop(1, 'rgba(8,6,6,0)'); c.fillStyle = g; c.fillRect(x, Y(bT), lP * M, (bT - bB) * M);
  }
  for (let i = 0; i <= nP; i++) { const x = X(bL + i * lP) - 0.035 * M; chapa(x, Y(bT), 0.07 * M, bT * M, [88, 92, 100], { uso: 1 }); for (let y = 0.7; y < bT; y += 0.55) rebite(x + 0.035 * M, Y(y)); chapa(x - 0.05 * M, Y(0.035), 0.17 * M, 0.035 * M, [88, 92, 100]); }
  for (const y of [bT, bB + 0.06]) chapa(X(bL) - 0.035 * M, Y(y), (bR - bL + 0.07) * M, 0.065 * M, [96, 100, 108], { uso: 1 });
  // aviso de solda no biombo
  placa('USE VISEIRA', X(1.68), Y(2.76), 0.72 * M, 0.2 * M, cor(mq([32, 84, 160])), 'rgba(255,255,255,.95)');

  // ---------- embaixo da plataforma: sombra, bancada e os tocos de trilho cortados ----------
  { const g = c.createLinearGradient(0, Y(alt), 0, Y(0)); g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(0.7, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = g; c.fillRect(X(pL), Y(alt), (pR - pL) * M, alt * M); }
  for (const [x, y, w] of [[-1.55, 0, 0.95], [-1.4, 0.13, 0.8], [0.3, 0, 0.9]] as const) {
    chapa(X(x), Y(y + 0.05), w * M, 0.05 * M, [104, 74, 56], { uso: 1.6 }); chapa(X(x + 0.01), Y(y + 0.1), (w - 0.02) * M, 0.06 * M, [82, 60, 48], { uso: 1.4 }); chapa(X(x), Y(y + 0.13), w * M, 0.04 * M, [150, 142, 136], { uso: 1 });
  }

  // ---------- cortinas de lona de solda: tiras verde-escuras que passam uma por cima da outra ----------
  const cT = topoGC - 0.1, cB = alt + 0.03;
  for (const [x0, x1] of [[pL + 0.08, -0.24], [-0.06, pR - 0.08]] as const) {
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(X(x0), Y(cT), (x1 - x0) * M, (cT - cB) * M);
    const n = 9, l = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const x = X(x0 + i * l), w = l * 1.22 * M, fim = Y(cB + (r() - 0.5) * 0.05), torce = (r() - 0.5) * 0.05 * M;
      c.save(); c.beginPath(); c.moveTo(x, Y(cT)); c.lineTo(x + w, Y(cT)); c.quadraticCurveTo(x + w + torce, (Y(cT) + fim) / 2, x + w, fim); c.lineTo(x, fim + 0.012 * M); c.quadraticCurveTo(x + torce, (Y(cT) + fim) / 2, x, Y(cT)); c.closePath();
      c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 0.05 * M; c.shadowOffsetX = 0.02 * M;
      const g = c.createLinearGradient(x, 0, x + w, 0), b = mq([44, 74, 58]);
      g.addColorStop(0, cor(misturar(b, PRETO, 0.55))); g.addColorStop(0.2, cor(misturar(b, BRANCO, 0.12))); g.addColorStop(0.3, cor(misturar(b, BRANCO, 0.34 + r() * 0.12))); g.addColorStop(0.42, cor(b)); g.addColorStop(0.75, cor(misturar(b, PRETO, 0.3))); g.addColorStop(0.92, cor(misturar(b, BRANCO, 0.08))); g.addColorStop(1, cor(misturar(b, PRETO, 0.5)));
      c.fillStyle = g; c.fill(); c.shadowColor = 'transparent'; c.clip();
      const v = c.createLinearGradient(0, Y(cT), 0, fim); v.addColorStop(0, 'rgba(255,255,255,.1)'); v.addColorStop(0.35, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = v; c.fillRect(x - w, Y(cT), w * 3, h);
      // furinhos e pingos de solda na parte de baixo
      for (let k = 0; k < 7; k++) { c.fillStyle = r() < 0.4 ? 'rgba(210,150,90,.4)' : 'rgba(4,4,4,.6)'; c.beginPath(); c.arc(x + r() * w, mix(Y(cB), Y(cT), r() ** 2 * 0.6), (0.004 + r() * 0.008) * M, 0, 6.283); c.fill(); }
      c.restore();
      c.strokeStyle = cor(mq([176, 178, 180])); c.lineWidth = Math.max(0.7, 0.012 * M); c.beginPath(); c.arc(x + w * 0.45, Y(cT + 0.03), 0.03 * M, 0, 6.283); c.stroke();
    }
    cano([[X(x0) - 0.02 * M, Y(cT + 0.045)], [X(x1) + 0.04 * M, Y(cT + 0.045)]], 0.03 * M, mq([150, 152, 156]));
  }

  // ---------- escadas dos dois lados: longarina, degrau de chapa xadrez e corrimão ----------
  for (const [topoX, d] of [[pL, -1], [pR, 1]] as const) {
    const pe = topoX + d * 0.95;
    cano([[X(topoX), Y(alt - 0.04)], [X(pe), Y(0.03)]], 0.06 * M, mq(misturar(AMARELO, PRETO, 0.38)));
    for (let k = 1; k <= 4; k++) { const f = k / 4.6, x = mix(topoX, pe, f), y = alt * (1 - f); chapa(X(x) - 0.15 * M, Y(y), 0.3 * M, 0.045 * M, [148, 150, 154], { uso: 1.2 }); encosto(X(x) - 0.13 * M, Y(y) + 0.045 * M, 0.26 * M, 0.07 * M, 0.5); }
    cano([[X(topoX + d * 0.05), Y(alt - 0.02)], [X(pe + d * 0.05), Y(0.03)]], 0.05 * M, mq(AMARELO));
    cano([[X(topoX), Y(topoGC - 0.22)], [X(pe + d * 0.02), Y(0.92)], [X(pe + d * 0.05), Y(0.03)]], 0.042 * M, mq(AMARELO));
    chapa(X(pe + d * 0.05) - 0.07 * M, Y(0.03), 0.14 * M, 0.03 * M, AM2);
  }

  // ---------- plataforma: pernas, mão-francesa, viga e rodapé ----------
  for (const x of [pL + 0.1, -0.16, pR - 0.1]) {
    chapa(X(x) - 0.05 * M, Y(alt), 0.1 * M, alt * M, AMARELO, { uso: 1.5, sombra: 0.45 }); chapa(X(x) - 0.11 * M, Y(0.035), 0.22 * M, 0.035 * M, AM2); encosto(X(x) - 0.05 * M, Y(alt - 0.09), 0.1 * M, 0.2 * M, 0.6);
    for (const k of [-0.08, 0.08]) sextavado(X(x + k), Y(0.045), 0.014 * M);
  }
  for (const [a, b] of [[pL + 0.14, pL + 0.5], [-0.2, -0.56], [-0.12, 0.24], [pR - 0.14, pR - 0.5]] as const) cano([[X(a), Y(alt - 0.46)], [X(b), Y(alt - 0.08)]], 0.04 * M, mq(AM2));
  chapa(X(pL) - 0.03 * M, Y(alt + 0.02), (pR - pL + 0.06) * M, 0.13 * M, AMARELO, { uso: 1.7, sombra: 0.4 });
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(X(pL), Y(alt - 0.02), (pR - pL) * M, Math.max(0.8, 0.012 * M)); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(X(pL), Y(alt - 0.034), (pR - pL) * M, Math.max(0.7, 0.008 * M));
  for (let x = pL + 0.2; x < pR; x += 0.42) rebite(X(x), Y(alt - 0.075));
  chapa(X(pL), Y(alt + 0.13), (pR - pL) * M, 0.11 * M, AM2, { uso: 1.4 }); // rodapé
  { const z = 0.11 * M; c.save(); c.beginPath(); c.rect(X(pL), Y(alt + 0.13), (pR - pL) * M, z); c.clip(); c.fillStyle = 'rgba(16,16,18,.82)'; for (let x = X(pL) - z; x < X(pR) + z; x += z * 2) { c.beginPath(); c.moveTo(x, Y(alt + 0.02)); c.lineTo(x + z, Y(alt + 0.02)); c.lineTo(x + z * 2, Y(alt + 0.13)); c.lineTo(x + z, Y(alt + 0.13)); c.fill(); } c.restore(); gastar(X(pL), Y(alt + 0.13), (pR - pL) * M, z, 1.6); }

  // ---------- guarda-corpo de tubo, com a luz correndo em cima ----------
  for (const x of [pL, -0.15, pR]) { posteRedondo(c, X(x) - 0.03 * M, Y(topoGC), 0.06 * M, (topoGC - alt - 0.02) * M, mq(AMARELO)); chapa(X(x) - 0.07 * M, Y(alt + 0.05), 0.14 * M, 0.035 * M, AM2); }
  cano([[X(pL), Y(topoGC)], [X(pR), Y(topoGC)]], 0.06 * M, mq(AMARELO)); cano([[X(pL), Y(alt + 0.66)], [X(pR), Y(alt + 0.66)]], 0.042 * M, mq(AMARELO));
  placa('ÁREA DE CORTE', X(-1.5), Y(alt + 0.76), 0.86 * M, 0.2 * M, cor(mq([244, 240, 228])), 'rgba(20,20,24,.92)');

  // ---------- quadros elétricos de 380 V, com o leito de cabos subindo pela parede ----------
  const qT = 2.05, qB = 0.14, qw = 0.78, q0 = pR + 1.2;
  chapa(X(q0 + 0.5), Y(AREA_CORTE.alto), 0.5 * M, (AREA_CORTE.alto - qT) * M, [126, 130, 134], { uso: 0.9, sombra: 0.4 });
  for (let i = 0; i < 6; i++) cano([[X(q0 + 0.56 + i * 0.076), Y(AREA_CORTE.alto)], [X(q0 + 0.56 + i * 0.076), Y(qT)]], 0.045 * M, i === 2 ? [96, 40, 34] : [34, 35, 38]);
  for (const y of [2.4, 2.85, 3.3, 3.75]) chapa(X(q0 + 0.47), Y(y), 0.56 * M, 0.04 * M, [168, 172, 176]);
  chapa(X(q0 + 0.42), Y(AREA_CORTE.alto), 0.66 * M, 0.2 * M, [150, 154, 158], { uso: 0.8 }); // caixa que encontra a eletrocalha da parede
  for (let i = 0; i < 2; i++) {
    const a = q0 + i * (qw + 0.03), x = X(a), w = qw * M, creme: RGB = [204, 198, 180];
    sombraEmVolta(x, Y(qT), w, (qT - qB) * M, 0.12 * M);
    chapa(x + 0.02 * M, Y(qB), w - 0.04 * M, qB * M, [52, 54, 60], { uso: 1.2 }); // rodapé
    chapa(x, Y(qT), w, (qT - qB) * M, creme, { uso: 1.1, luz: 0.22, sombra: 0.34 });
    chapa(x - 0.02 * M, Y(qT + 0.045), w + 0.04 * M, 0.06 * M, misturar(creme, BRANCO, 0.14), { uso: 0.8 }); encosto(x, Y(qT - 0.015), w, 0.09 * M, 0.4);
    // a porta, com a borracha em volta, as dobradiças e o fecho
    const px = x + 0.05 * M, pw = w - 0.1 * M, pT = Y(qT - 0.09), pH = (qT - qB - 0.15) * M;
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = Math.max(0.8, 0.014 * M); c.strokeRect(px, pT, pw, pH); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = Math.max(0.6, 0.007 * M); c.strokeRect(px + 0.013 * M, pT + 0.013 * M, pw, pH);
    for (const y of [qT - 0.28, 1.1, qB + 0.24]) chapa(px - 0.022 * M, Y(y), 0.035 * M, 0.11 * M, [120, 122, 124]);
    chapa(px + pw - 0.12 * M, Y(1.22), 0.06 * M, 0.2 * M, [42, 44, 48], { uso: 0.4 }); cano([[px + pw - 0.09 * M, Y(1.17)], [px + pw - 0.09 * M, Y(1.07)]], 0.022 * M, mq([170, 172, 176]));
    // placas: perigo, o raio e a tensão
    placa('PERIGO', px + 0.08 * M, pT + 0.07 * M, pw - 0.16 * M, 0.15 * M, cor(mq([188, 34, 32])), 'rgba(255,255,255,.96)');
    placa('380 V', px + 0.08 * M, pT + 0.235 * M, pw - 0.16 * M, 0.1 * M, cor(mq([240, 238, 230])), 'rgba(20,20,24,.92)');
    { const tx = px + pw * 0.5, ty = pT + 0.5 * M, s = 0.12 * M; c.lineJoin = 'round'; c.beginPath(); c.moveTo(tx, ty - s); c.lineTo(tx + s, ty + s * 0.75); c.lineTo(tx - s, ty + s * 0.75); c.closePath(); c.fillStyle = cor(mq([238, 192, 40])); c.fill(); c.strokeStyle = 'rgba(18,16,12,.95)'; c.lineWidth = 0.018 * M; c.stroke(); c.fillStyle = 'rgba(18,16,12,.95)'; c.beginPath(); c.moveTo(tx + s * 0.16, ty - s * 0.5); c.lineTo(tx - s * 0.3, ty + s * 0.2); c.lineTo(tx - s * 0.02, ty + s * 0.16); c.lineTo(tx - s * 0.14, ty + s * 0.62); c.lineTo(tx + s * 0.32, ty - s * 0.08); c.lineTo(tx + s * 0.04, ty - s * 0.06); c.closePath(); c.fill(); }
    // sinaleiros, a chave geral e a grade de ventilação
    for (const [k, luz] of [[0.2, [70, 214, 110]], [0.34, [236, 178, 52]], [0.48, [214, 52, 44]]] as [number, RGB][]) { const sx = px + pw * k, sy = Y(1.14); c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(sx, sy, 0.034 * M, 0, 6.283); c.fill(); const aceso = k < 0.3, g = c.createRadialGradient(sx - 0.008 * M, sy - 0.01 * M, 0, sx, sy, 0.026 * M); g.addColorStop(0, cor(misturar(luz, BRANCO, aceso ? 0.7 : 0.2))); g.addColorStop(1, cor(misturar(luz, PRETO, aceso ? 0 : 0.5))); c.fillStyle = g; c.beginPath(); c.arc(sx, sy, 0.026 * M, 0, 6.283); c.fill(); }
    { const sx = px + pw * 0.3, sy = Y(0.94); c.fillStyle = cor(mq([232, 190, 44])); c.beginPath(); c.arc(sx, sy, 0.065 * M, 0, 6.283); c.fill(); c.fillStyle = cor(mq([186, 34, 32])); c.beginPath(); c.arc(sx, sy, 0.044 * M, 0, 6.283); c.fill(); chapa(sx - 0.014 * M, sy - 0.055 * M, 0.028 * M, 0.11 * M, [206, 50, 44], { uso: 0.2 }); }
    for (let k = 0; k < 6; k++) { const y = Y(0.66 - k * 0.05); c.fillStyle = 'rgba(0,0,0,.62)'; c.fillRect(px + pw * 0.2, y, pw * 0.6, 0.022 * M); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(px + pw * 0.2, y + 0.022 * M, pw * 0.6, Math.max(0.6, 0.008 * M)); }
  }
  // sombra de tudo no encontro com o chão
  for (const [a, b] of [[pL - 1, pR + 1], [q0 - 0.05, q0 + 1.65]] as const) { const g = c.createLinearGradient(0, Y(0.1), 0, Y(0)); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.42)'); c.fillStyle = g; c.fillRect(X(a), Y(0.1), (b - a) * M, 0.1 * M); }
}
