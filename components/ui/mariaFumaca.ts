/**
 * Maria-fumaça iluminada do Natal, inspirada na que a Rumo e a prefeitura fizeram na Estação Ferroviária da Lapa (PR):
 * caldeira preta com dois conjuntos de três rodas motrizes, braçagem vermelha, luzes brancas no contorno e vermelhas na
 * chaminé, nos domos e nas cintas; o tênder com a estrela, o sino e o letreiro azul; a prancha dos presentes e o vagão.
 *
 * Medidas em metros: x conta da ponta do limpa-trilhos para trás, y do boleto para cima. O corpo e as luzes são
 * desenhados uma vez em telas à parte; a cada quadro só entram as rodas, os braços, a fumaça e o brilho.
 */
import { desenharMarcaRumo } from './logoRumo';

type RGB = [number, number, number];
type Tinta = (c: RGB, a?: number) => string;

export const COMPRIMENTO_VAPOR = 43.6;
const ALTO = 5.4, BAIXO = 1.7; // o que a tela guardada cobre acima e abaixo do boleto (embaixo vai a luz na brita)
const CHAMINE = { x: 3.45, y: 4.72 };
const RM = 0.63, MANIVELA = 0.3; // roda motriz e braço da manivela
const MOTRIZES = [[4.75, 6.12, 7.49], [9.2, 10.57, 11.94]] as const;
const CILINDROS = [3.2, 8.12] as const; // meio de cada cilindro
const LIVRES: [number, number][] = [[2.15, 0.43], [13.55, 0.45]];
const EIXOS_CARROS = [17.0, 18.35, 20.7, 22.05, 24.6, 25.8, 30.3, 31.5, 34.6, 35.85, 41.1, 42.35];

const BRANCA: RGB = [255, 244, 222], VERMELHA: RGB = [255, 52, 44], AZUL: RGB = [70, 140, 255], VERDE: RGB = [60, 240, 150], AMBAR: RGB = [255, 176, 84];

const X = (x: number, m: number) => (COMPRIMENTO_VAPOR - x) * m;
const Y = (y: number, m: number) => (ALTO - y) * m;

function pintarCorpo(c: CanvasRenderingContext2D, m: number, l: Tinta) {
  const x_ = (x: number) => X(x, m), y_ = (y: number) => Y(y, m);
  const ret = (x: number, y: number, larg: number, alt: number) => c.fillRect(x_(x + larg), y_(y + alt), larg * m, alt * m);
  const forma = (p: number[][]) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x_(x!), y_(y!)) : c.moveTo(x_(x!), y_(y!)))); c.closePath(); c.fill(); };
  const degrade = (de: number, ate: number, cores: [number, RGB][]) => { const g = c.createLinearGradient(0, y_(de), 0, y_(ate)); for (const [k, s] of cores) g.addColorStop(k, l(s)); return g; };
  const PRETO: RGB = [30, 32, 38], FUNDO: RGB = [18, 19, 24], ACO: RGB = [150, 156, 166];

  // ---------- quadro por baixo ----------
  c.fillStyle = l(FUNDO); ret(1.6, 0.78, 13.2, 0.55); ret(4, 1.2, 9.6, 0.75);
  // fornalha e cinzeiro
  c.fillStyle = degrade(1.95, 0.75, [[0, [46, 46, 52]], [1, [24, 25, 30]]]); forma([[9.9, 1.95], [12.5, 1.95], [12.7, 0.95], [10.2, 0.95]]);

  // ---------- caldeira: chapa preta com o brilho comprido em cima ----------
  const metal: [number, RGB][] = [[0, [70, 70, 74]], [0.12, [128, 122, 112]], [0.26, [76, 74, 74]], [0.55, [34, 35, 41]], [1, [16, 17, 22]]];
  c.fillStyle = degrade(3.62, 1.9, metal); ret(2.55, 1.9, 9.9, 1.72);
  c.fillStyle = degrade(3.62, 1.9, [[0, [52, 52, 56]], [0.14, [100, 96, 92]], [0.4, [44, 45, 50]], [1, [12, 13, 17]]]); ret(2.55, 1.9, 1.85, 1.72); // caixa de fumaça
  c.strokeStyle = l([10, 11, 14], 0.8); c.lineWidth = 0.05 * m;
  for (const x of [4.4, 5.8, 7.5, 9.2, 10.9]) { c.beginPath(); c.moveTo(x_(x), y_(3.6)); c.lineTo(x_(x), y_(1.92)); c.stroke(); }
  // porta da frente, quase de perfil, clara e com os parafusos
  c.fillStyle = l([176, 172, 164]); c.beginPath(); c.ellipse(x_(2.52), y_(2.76), 0.2 * m, 0.87 * m, 0, 0, 6.283); c.fill();
  c.fillStyle = l([128, 124, 118]); c.beginPath(); c.ellipse(x_(2.46), y_(2.76), 0.12 * m, 0.62 * m, 0, 0, 6.283); c.fill();
  // tubo de vapor e corrimão ao longo da caldeira
  c.strokeStyle = l([196, 158, 92]); c.lineWidth = 0.055 * m; c.beginPath(); c.moveTo(x_(2.8), y_(3.12)); c.lineTo(x_(12.3), y_(3.12)); c.stroke();
  // chaminé, sino e domos
  c.fillStyle = l([58, 24, 26]); forma([[3.06, 3.55], [3.84, 3.55], [3.8, 4.5], [3.94, 4.68], [2.96, 4.68], [3.1, 4.5]]);
  c.fillStyle = l([112, 40, 38]); ret(3.12, 3.6, 0.16, 0.95);
  c.fillStyle = l([190, 146, 60]); forma([[4.52, 3.66], [5.0, 3.66], [4.9, 3.8], [4.86, 4.05], [4.66, 4.05], [4.62, 3.8]]);
  for (const [x, w, a] of [[6.05, 1.0, 0.5], [8.05, 1.15, 0.6], [10.0, 0.85, 0.42]] as const) {
    c.fillStyle = degrade(3.6 + a, 3.5, [[0, [96, 92, 88]], [1, [26, 27, 32]]]);
    c.beginPath(); c.moveTo(x_(x - w / 2), y_(3.55)); c.lineTo(x_(x - w / 2), y_(3.5 + a * 0.55)); c.quadraticCurveTo(x_(x), y_(3.66 + a * 1.3), x_(x + w / 2), y_(3.5 + a * 0.55)); c.lineTo(x_(x + w / 2), y_(3.55)); c.closePath(); c.fill();
  }
  // passadiço com as bombas e os tanques de ar pendurados
  c.fillStyle = l([70, 73, 82]); ret(3.4, 1.84, 9.1, 0.1);
  c.fillStyle = degrade(1.84, 1.42, [[0, [156, 160, 168]], [0.5, [84, 88, 98]], [1, [34, 36, 42]]]); ret(5.3, 1.45, 2.5, 0.36); ret(9.4, 1.5, 1.7, 0.3);
  c.fillStyle = l([176, 180, 188]); ret(4.35, 1.5, 0.5, 0.5); ret(8.25, 1.48, 0.42, 0.55);
  // cilindros
  for (const x of CILINDROS) {
    c.fillStyle = degrade(1.5, 0.62, [[0, [104, 108, 118]], [0.25, [62, 65, 74]], [1, [20, 21, 26]]]); ret(x - 0.55, 0.62, 1.1, 0.9);
    c.fillStyle = l(ACO); ret(x - 0.58, 0.66, 0.07, 0.6); ret(x + 0.51, 0.66, 0.07, 0.6);
  }

  // ---------- frente: para-choque vermelho, limpa-trilhos, plataforma e escada ----------
  c.fillStyle = l([176, 34, 30]); ret(0.95, 1.02, 0.42, 0.38); ret(1.3, 1.22, 1.35, 0.16);
  c.fillStyle = l([58, 60, 68]); forma([[1.3, 1.02], [0.95, 1.02], [0.06, 0.14], [1.3, 0.14]]);
  c.strokeStyle = l([232, 226, 212]); c.lineWidth = 0.075 * m;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x_(1.27 - i * 0.055), y_(1.0)); c.lineTo(x_(1.22 - i * 0.215), y_(0.16)); c.stroke(); }
  c.fillStyle = l([96, 100, 110]); ret(1.42, 2.28, 0.5, 0.09); ret(1.6, 1.38, 0.09, 0.92);
  c.fillStyle = l([44, 46, 54]); ret(1.32, 2.38, 0.5, 0.46); c.fillStyle = l([214, 214, 208]); c.beginPath(); c.ellipse(x_(1.32), y_(2.61), 0.1 * m, 0.25 * m, 0, 0, 6.283); c.fill();

  // ---------- cabine ----------
  c.fillStyle = degrade(4.1, 1.6, [[0, [46, 47, 54]], [1, [22, 23, 29]]]); forma([[12.35, 4.08], [15.05, 4.08], [14.9, 1.62], [12.6, 1.62]]);
  c.fillStyle = l([60, 61, 68]); forma([[12.0, 4.08], [15.9, 4.08], [15.9, 4.2], [14.6, 4.36], [12.7, 4.36], [12.0, 4.2]]);
  c.fillStyle = l([18, 19, 24]); ret(12.95, 2.86, 1.6, 0.98);
  c.fillStyle = l(FUNDO); ret(14.6, 0.95, 1.6, 0.3); // estribo entre a cabine e o tênder
  c.strokeStyle = l([90, 94, 104]); c.lineWidth = 0.05 * m; c.beginPath(); c.moveTo(x_(15.35), y_(1.2)); c.lineTo(x_(15.35), y_(3.2)); c.stroke();

  // ---------- tênder ----------
  c.fillStyle = degrade(3.2, 1.05, [[0, [58, 58, 64]], [0.15, [40, 41, 48]], [1, [18, 19, 24]]]); ret(16.1, 1.05, 7.0, 2.15);
  c.fillStyle = l([14, 14, 17]); c.beginPath(); c.moveTo(x_(16.4), y_(3.2)); for (let i = 0; i <= 14; i++) c.lineTo(x_(16.4 + i * 0.44), y_(3.42 + (i % 3) * 0.1 + Math.sin(i * 0.45) * 0.24)); c.lineTo(x_(22.8), y_(3.2)); c.fill();
  c.fillStyle = l([8, 12, 30]); ret(18.15, 3.24, 3.1, 0.82);
  c.fillStyle = l(FUNDO); ret(16.3, 0.72, 6.6, 0.34);

  // ---------- prancha dos presentes ----------
  c.fillStyle = l([34, 36, 43]); ret(23.1, 0.92, 1.1, 0.16);
  c.fillStyle = degrade(1.25, 0.85, [[0, [86, 78, 72]], [1, [32, 32, 38]]]); ret(23.9, 0.86, 8.6, 0.38);
  c.fillStyle = l([60, 62, 70]); ret(23.95, 1.24, 0.16, 2.2); ret(32.3, 1.24, 0.16, 2.2);
  const caixa = (x: number, w: number, a: number, tom: RGB) => { c.fillStyle = l(tom); ret(x, 1.24, w, a); c.fillStyle = l([Math.min(255, tom[0] + 50), tom[1] + 30, tom[2] + 30]); ret(x, 1.24 + a - 0.16, w, 0.16); };
  caixa(24.75, 1.35, 1.15, [128, 26, 28]); caixa(30.3, 1.5, 1.05, [128, 26, 28]); caixa(26.3, 0.85, 0.75, [30, 60, 128]); caixa(29.2, 0.9, 0.8, [150, 108, 34]);
  c.fillStyle = l([84, 58, 40]); ret(28.0, 1.24, 0.3, 0.4);
  c.fillStyle = l([18, 78, 50]); for (const [b, w, a] of [[1.5, 1.15, 1.05], [2.15, 0.9, 0.95], [2.8, 0.62, 0.85]] as const) forma([[28.15 - w, b], [28.15 + w, b], [28.15, b + a]]);

  // ---------- vagão fechado de madeira ----------
  c.fillStyle = l([34, 36, 43]); ret(32.5, 0.92, 1.1, 0.16);
  c.fillStyle = degrade(3.9, 1.0, [[0, [150, 56, 38]], [0.5, [122, 42, 30]], [1, [84, 28, 22]]]); ret(33.6, 1.0, 9.8, 2.9);
  c.strokeStyle = l([70, 24, 18], 0.75); c.lineWidth = 0.035 * m; c.beginPath(); for (let i = 1; i < 12; i++) { c.moveTo(x_(33.6), y_(1.0 + i * 0.242)); c.lineTo(x_(43.4), y_(1.0 + i * 0.242)); } c.stroke();
  c.fillStyle = l([104, 98, 96]); c.beginPath(); c.moveTo(x_(33.4), y_(3.88)); c.quadraticCurveTo(x_(38.5), y_(4.42), x_(43.6), y_(3.88)); c.fill();
  c.fillStyle = l([26, 27, 33]); ret(33.7, 0.74, 9.6, 0.28);
}

/** Brilho redondo que some na borda; `achata` deita o brilho no chão. */
function brilhar(c: CanvasRenderingContext2D, x: number, y: number, r: number, tom: RGB, a: number, achata = 1) {
  c.save(); c.translate(x, y); c.scale(1, achata);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${tom},${a})`); g.addColorStop(0.35, `rgba(${tom},${a * 0.4})`); g.addColorStop(1, `rgba(${tom},0)`);
  c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
}

/** Estrela de cinco pontas com o meio em (x, y). */
function estrela(c: CanvasRenderingContext2D, x: number, y: number, r: number, m: number) {
  c.moveTo(X(x, m), Y(y + r, m));
  for (let i = 1; i <= 10; i++) { const a = (i * Math.PI) / 5, k = i % 2 ? r * 0.44 : r; c.lineTo(X(x, m) + Math.sin(a) * k * m, Y(y, m) - Math.cos(a) * k * m); }
}

/** As mangueiras de luz: um traço contínuo que brilha, com os pontinhos de LED por cima. */
function pintarLuzes(c: CanvasRenderingContext2D, m: number, escala: number) {
  const x_ = (x: number) => X(x, m), y_ = (y: number) => Y(y, m);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const fio = (tinta: RGB, tracar: () => void, grosso = 0.085) => {
    c.beginPath(); tracar();
    const s = (a: number) => `rgba(${tinta[0]},${tinta[1]},${tinta[2]},${a})`;
    c.shadowColor = s(1); c.shadowBlur = 0.6 * m * escala; c.strokeStyle = s(0.9); c.lineWidth = Math.max(0.8, grosso * m); c.stroke(); c.shadowBlur = 1.5 * m * escala; c.stroke();
    c.shadowBlur = 0;
    c.strokeStyle = `rgba(${(tinta[0] + 255) >> 1},${(tinta[1] + 235) >> 1},${(tinta[2] + 235) >> 1},.98)`; c.lineWidth = Math.max(0.55, grosso * 0.72 * m);
    c.setLineDash([0.001, Math.max(1.15, 0.13 * m)]); c.stroke(); c.setLineDash([]);
  };
  const linha = (p: number[][]) => p.forEach(([x, y], i) => (i ? c.lineTo(x_(x!), y_(y!)) : c.moveTo(x_(x!), y_(y!))));
  // brancas: contorno da caldeira, passadiço, porta, limpa-trilhos e escada
  fio(BRANCA, () => { linha([[12.3, 3.66], [2.75, 3.66]]); c.quadraticCurveTo(x_(2.36), y_(3.6), x_(2.34), y_(2.95)); });
  fio(BRANCA, () => linha([[12.5, 1.96], [3.3, 1.96]]));
  fio(BRANCA, () => { linha([[1.3, 0.98], [0.95, 0.98], [0.08, 0.16], [1.28, 0.16], [1.3, 0.98]]); for (let i = 1; i < 5; i++) linha([[1.26 - i * 0.065, 0.96], [1.22 - i * 0.23, 0.18]]); }, 0.07);
  fio(BRANCA, () => { linha([[1.75, 1.42], [2.38, 2.42]]); linha([[2.1, 1.42], [2.66, 2.3]]); for (const k of [0.25, 0.55, 0.85]) linha([[1.75 + 0.63 * k, 1.42 + k], [2.1 + 0.56 * k, 1.42 + 0.88 * k]]); }, 0.06);
  // vermelhas: anéis da chaminé, arcos dos domos, cintas da caldeira, para-choque e guarda-corpo da frente
  fio(VERMELHA, () => { for (let i = 0; i < 6; i++) { const y = 3.72 + i * 0.185, w = i === 5 ? 0.5 : 0.41; c.moveTo(x_(3.45 - w), y_(y)); c.quadraticCurveTo(x_(3.45), y_(y - 0.1), x_(3.45 + w), y_(y)); } });
  fio(VERMELHA, () => { for (const [x, w, a] of [[6.05, 1.15, 0.72], [8.05, 1.3, 0.82], [10.0, 1.0, 0.62]] as const) { c.moveTo(x_(x - w / 2), y_(3.68)); c.lineTo(x_(x - w / 2), y_(3.62 + a * 0.6)); c.quadraticCurveTo(x_(x - w / 2), y_(3.62 + a), x_(x), y_(3.62 + a)); c.quadraticCurveTo(x_(x + w / 2), y_(3.62 + a), x_(x + w / 2), y_(3.62 + a * 0.6)); c.lineTo(x_(x + w / 2), y_(3.68)); linha([[x - w / 2, 3.95], [x + w / 2, 3.95]]); } });
  fio(VERMELHA, () => { for (const x of [5.1, 7.05, 9.05, 11.1]) linha([[x, 3.6], [x + 0.06, 2.02]]); });
  fio(VERMELHA, () => { linha([[2.65, 1.4], [0.95, 1.4], [0.95, 1.06]]); linha([[1.12, 1.44], [1.12, 2.86], [1.7, 3.36], [2.2, 3.36], [2.2, 2.5]]); });
  // cabine: contorno branco e janela vermelha
  fio(BRANCA, () => linha([[12.1, 4.2], [15.8, 4.2]]));
  fio(BRANCA, () => linha([[12.42, 4.06], [12.66, 1.66], [14.86, 1.66], [15.0, 4.06], [12.42, 4.06]]));
  fio(VERMELHA, () => linha([[12.95, 3.84], [14.55, 3.84], [14.55, 2.86], [12.95, 2.86], [12.95, 3.84]]));
  // tênder: contorno, estrela, sino com laço e a grade vermelha em cima
  fio(BRANCA, () => linha([[16.14, 3.18], [23.06, 3.18], [23.06, 1.1], [16.14, 1.1], [16.14, 3.18]]));
  fio(VERMELHA, () => linha([[16.3, 3.24], [16.3, 3.84], [18.0, 3.84], [18.0, 4.12], [21.4, 4.12], [21.4, 3.84], [22.9, 3.84], [22.9, 3.24]]));
  fio(BRANCA, () => estrela(c, 17.45, 2.12, 0.78, m), 0.08);
  fio(BRANCA, () => { c.moveTo(x_(22.35), y_(1.62)); c.quadraticCurveTo(x_(22.02), y_(1.75), x_(22.0), y_(2.2)); c.quadraticCurveTo(x_(21.95), y_(2.66), x_(21.6), y_(2.68)); c.quadraticCurveTo(x_(21.25), y_(2.66), x_(21.2), y_(2.2)); c.quadraticCurveTo(x_(21.18), y_(1.75), x_(20.85), y_(1.62)); c.closePath(); c.moveTo(x_(21.6), y_(1.5)); c.lineTo(x_(21.58), y_(1.44)); }, 0.08);
  fio(VERMELHA, () => { for (const q of [-1, 1]) { c.moveTo(x_(21.6), y_(2.72)); c.quadraticCurveTo(x_(21.6 + q * 0.3), y_(3.12), x_(21.6 + q * 0.5), y_(2.84)); c.quadraticCurveTo(x_(21.6 + q * 0.42), y_(2.6), x_(21.6), y_(2.72)); } }, 0.08);
  // letreiro azul da Rumo
  c.shadowColor = 'rgb(40,110,255)'; c.shadowBlur = 0.6 * m * escala;
  desenharMarcaRumo(c, x_(19.7), y_(3.36), 2.6 * m, 'rgb(96,164,255)'); c.shadowBlur = 0;
  desenharMarcaRumo(c, x_(19.7), y_(3.36), 2.6 * m, 'rgba(226,240,255,.6)');
  // prancha: contorno, presentes e pinheiro
  fio(BRANCA, () => { linha([[24.02, 3.44], [24.02, 1.02], [32.38, 1.02], [32.38, 3.44]]); });
  for (const [x, w, a, tom] of [[24.75, 1.35, 1.15, VERMELHA], [30.3, 1.5, 1.05, VERMELHA], [26.3, 0.85, 0.75, AZUL], [29.2, 0.9, 0.8, AMBAR]] as const) {
    fio(tom, () => { linha([[x, 1.26], [x + w, 1.26], [x + w, 1.24 + a], [x, 1.24 + a], [x, 1.26]]); const cx = x + w / 2; for (const q of [-1, 1]) { c.moveTo(x_(cx), y_(1.26 + a)); c.quadraticCurveTo(x_(cx + q * 0.14), y_(1.68 + a), x_(cx + q * 0.36), y_(1.42 + a)); c.lineTo(x_(cx), y_(1.26 + a)); } }, 0.07);
    fio(BRANCA, () => linha([[x + w / 2, 1.26], [x + w / 2, 1.22 + a]]), 0.06);
  }
  fio(VERDE, () => linha([[28.15, 3.68], [27.6, 2.86], [27.86, 2.86], [27.3, 2.2], [27.58, 2.2], [27.0, 1.52], [29.3, 1.52], [28.72, 2.2], [29.0, 2.2], [28.44, 2.86], [28.7, 2.86], [28.15, 3.68]]), 0.08);
  fio(AMBAR, () => estrela(c, 28.15, 3.92, 0.3, m), 0.07);
  // vagão: teto e base em âmbar, montantes vermelhos, painel iluminado
  fio(AMBAR, () => { c.moveTo(x_(33.5), y_(3.9)); c.quadraticCurveTo(x_(38.5), y_(4.44), x_(43.5), y_(3.9)); linha([[33.6, 1.02], [43.4, 1.02]]); });
  fio(VERMELHA, () => { linha([[33.66, 3.84], [33.66, 1.06]]); linha([[43.34, 3.84], [43.34, 1.06]]); linha([[34.4, 3.5], [37.0, 3.5], [37.0, 1.6], [34.4, 1.6], [34.4, 3.5]]); linha([[40.0, 3.5], [42.6, 3.5], [42.6, 1.6], [40.0, 1.6], [40.0, 3.5]]); });
  // lâmpadas brancas do passadiço, brilho dos letreiros e do limpa-trilhos, e a brita clareada por baixo do trem
  const luz = (x: number, y: number, r: number, tom: RGB, a: number, achata = 1) => brilhar(c, x_(x), y_(y), r * m, tom, a, achata);
  for (const x of [4.6, 8.45, 11.6]) luz(x, 1.7, 1.1, [255, 250, 236], 0.8);
  luz(0.8, 0.55, 1.9, [255, 240, 212], 0.6); luz(19.7, 3.62, 2.6, [50, 120, 255], 0.42, 0.6); luz(28.15, 2.4, 2.1, [50, 230, 140], 0.22);
  luz(13.75, 3.35, 1.7, [255, 214, 140], 0.28); luz(35.7, 2.5, 2.6, [255, 210, 150], 0.3); luz(41.3, 2.5, 2.6, [255, 210, 150], 0.3);
  for (let x = 1; x < COMPRIMENTO_VAPOR; x += 6) luz(x, -0.45, 4.6, x < 15 ? [255, 226, 180] : [255, 190, 150], 0.3, 0.26);
}

type Guardada = { chave: string; tela: HTMLCanvasElement };
let corpo: Guardada | null = null, luzes: Guardada | null = null;
function guardar(antes: Guardada | null, chave: string, m: number, escala: number, pintar: (c: CanvasRenderingContext2D) => void): Guardada | null {
  if (antes?.chave === chave) return antes;
  const tela = document.createElement('canvas'); // com 5 m de sobra na frente, para o clarão não ser cortado
  tela.width = Math.ceil((COMPRIMENTO_VAPOR + 5) * m * escala + 8 * escala); tela.height = Math.ceil((ALTO + BAIXO) * m * escala);
  const c = tela.getContext('2d');
  if (!c) return null;
  c.setTransform(escala, 0, 0, escala, 4 * escala, 0);
  pintar(c);
  return { chave, tela };
}

/** Baforada de fumaça em bolotas, com a barriga acesa pelas luzes de baixo; quatro formatos, feitos uma vez só. */
let baforadas: HTMLCanvasElement[] | null = null;
const acaso = (n: number) => { const x = Math.sin(n * 91.7 + 47.3) * 43758.5453; return x - Math.floor(x); };
function fazerBaforadas(): HTMLCanvasElement[] {
  return [0, 1, 2, 3].map((v) => {
    const tela = document.createElement('canvas'); tela.width = tela.height = 160;
    const c = tela.getContext('2d');
    if (!c) return tela;
    for (let i = 0; i < 26; i++) {
      const a = acaso(v * 50 + i) * 6.283, d = acaso(v * 50 + i + 20) ** 0.7 * 44, r = 16 + acaso(v * 50 + i + 40) * 20;
      const x = 80 + Math.cos(a) * d, y = 80 + Math.sin(a) * d * 0.85, k = (y - 36) / 88; // 0 em cima, 1 embaixo
      const g = c.createRadialGradient(x + r * 0.15, y + r * 0.3, 0, x, y, r);
      const tom = [150 + 82 * k, 132 + 34 * k, 134 - 20 * k].map((q) => Math.round(q + (acaso(v * 9 + i) - 0.5) * 34));
      g.addColorStop(0, `rgba(${tom.join(',')},.5)`); g.addColorStop(0.6, `rgba(${tom.map((q) => Math.round(q * 0.8)).join(',')},.27)`); g.addColorStop(1, `rgba(${tom.map((q) => Math.round(q * 0.62)).join(',')},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
    }
    return tela;
  });
}

let sopro: HTMLCanvasElement | null = null;
function fazerSopro(): HTMLCanvasElement {
  const tela = document.createElement('canvas'); tela.width = tela.height = 48;
  const c = tela.getContext('2d'); if (c) brilhar(c, 24, 24, 24, [240, 236, 230], 0.75);
  return tela;
}

export type QuadroVapor = {
  /** segundos desde a entrada */ t: number;
  /** ponta da frente na tela em cada instante, para a fumaça ficar onde foi solta */ frenteEm: (t: number) => number;
  /** quanto a câmera já andou em cada instante */ cameraEm: (t: number) => number;
  trilho: number; m: number; W: number; l: Tinta;
};

export function desenharVapor(ctx: CanvasRenderingContext2D, q: QuadroVapor) {
  const { t, trilho, m, W, l } = q, frente = q.frenteEm(t), escala = ctx.getTransform().a || 1;
  const percurso = frente + q.cameraEm(t);
  const LX = (x: number) => frente - x * m, LY = (y: number) => trilho - y * m;
  const giro = percurso / (RM * m);
  const clarao = (x: number, y: number, r: number, c: RGB, a: number) => { if (x + r > 0 && x - r < W) brilhar(ctx, x, y, r, c, a); };

  // ---------- fumaça: uma baforada a cada quarto de volta das rodas, que fica no ar onde saiu ----------
  baforadas ??= fazerBaforadas();
  const PASSO = 0.085, VIDA = 5.4;
  for (let n = Math.max(-24, Math.ceil((t - VIDA) / PASSO)); n * PASSO <= t; n++) {
    const nasce = n * PASSO, k = (t - nasce) / VIDA;
    if ((k > 0.14 && n % 2) || (k > 0.45 && n % 4)) continue; // depois que cresceram, menos baforadas enchem o mesmo espaço
    const forte = 0.86 + 0.24 * Math.sin(n * 1.05); // o "tchu" forte e o fraco
    const x = q.frenteEm(nasce) - CHAMINE.x * m - (q.cameraEm(t) - q.cameraEm(nasce)) - (k * 4.6 + k * k * 3) * m + (acaso(n + 60) - 0.5) * 0.7 * m;
    const y = LY(CHAMINE.y + 0.1) - ((1 - (1 - k) ** 4.6) * (3.6 + acaso(n + 80) * 2)) * m;
    const r = (0.98 + (1 - (1 - k) ** 2.4) * (2.5 + acaso(n + 90) * 1)) * m * forte;
    if (x + r < 0 || x - r > W) continue;
    ctx.globalAlpha = Math.min(1, 0.35 + k * 40) * (1 - k) ** 1.1 * 0.9;
    ctx.save(); ctx.translate(x, y); ctx.rotate((acaso(n + 7) - 0.5) * 0.9 + k * 0.5 * (n % 2 ? 1 : -1)); ctx.drawImage(baforadas[((n % 4) + 4) % 4]!, -r * 1.25, -r * 1.25, r * 2.5, r * 2.5); ctx.restore();
  }
  ctx.globalAlpha = 1;
  clarao(LX(CHAMINE.x), LY(CHAMINE.y + 0.5), 1.9 * m, [255, 96, 60], 0.42); // a chaminé acende o começo da fumaça

  // sombra e a luz do trem no chão
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(LX(COMPRIMENTO_VAPOR), trilho - 0.05 * m, (COMPRIMENTO_VAPOR - 0.8) * m, 0.5 * m);

  // ---------- rodas e corpo ----------
  const roda = (x: number, r: number, raios: number, clara: boolean) => {
    const cx = LX(x), cy = trilho - r * m, R = r * m, a = percurso / R;
    if (cx + R < 0 || cx - R > W) return;
    ctx.fillStyle = l([14, 15, 19]); ctx.beginPath(); ctx.arc(cx, cy, R * 1.06, 0, 6.283); ctx.fill();
    ctx.strokeStyle = l(clara ? [255, 252, 240] : [150, 150, 156]); ctx.lineWidth = R * 0.17; ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, 0, 6.283); ctx.stroke();
    ctx.strokeStyle = l(clara ? [226, 222, 212] : [112, 113, 120]); ctx.lineWidth = R * 0.1; ctx.beginPath();
    for (let i = 0; i < raios; i++) { const b = a + (i * 6.283) / raios; ctx.moveTo(cx + Math.cos(b) * R * 0.2, cy + Math.sin(b) * R * 0.2); ctx.lineTo(cx + Math.cos(b) * R * 0.84, cy + Math.sin(b) * R * 0.84); }
    ctx.stroke();
    if (clara) { ctx.fillStyle = l([150, 148, 146]); ctx.beginPath(); ctx.arc(cx, cy, R * 0.84, a + 2.5, a + 3.78); ctx.closePath(); ctx.fill(); } // contrapeso
    ctx.fillStyle = l([72, 74, 82]); ctx.beginPath(); ctx.arc(cx, cy, R * 0.24, 0, 6.283); ctx.fill();
  };
  const chave = [m.toFixed(3), escala, l([255, 255, 255]), l([128, 128, 128])].join('|');
  corpo = guardar(corpo, chave, m, escala, (c) => pintarCorpo(c, m, l));
  luzes = guardar(luzes, `${m.toFixed(3)}|${escala}`, m, escala, (c) => pintarLuzes(c, m, escala));
  const colar = (g: Guardada | null) => { // só o pedaço que está na tela
    if (!g) return;
    const ox = LX(COMPRIMENTO_VAPOR) - 4, x0 = Math.max(0, Math.floor(-ox)), x1 = Math.min(g.tela.width / escala, Math.ceil(W - ox));
    if (x1 > x0) ctx.drawImage(g.tela, x0 * escala, 0, (x1 - x0) * escala, g.tela.height, ox + x0, LY(ALTO), x1 - x0, g.tela.height / escala);
  };
  for (const x of EIXOS_CARROS) roda(x, 0.42, 6, false);
  colar(corpo);
  // laterais dos truques dos carros
  for (let i = 0; i < EIXOS_CARROS.length; i += 2) {
    const a = EIXOS_CARROS[i]!, b = EIXOS_CARROS[i + 1]!; if (LX(a) < -m || LX(b) > W + m) continue;
    ctx.fillStyle = l([58, 61, 70]); ctx.beginPath(); ctx.moveTo(LX(a - 0.3), LY(0.56)); ctx.lineTo(LX((a + b) / 2 - 0.3), LY(0.78)); ctx.lineTo(LX((a + b) / 2 + 0.3), LY(0.78)); ctx.lineTo(LX(b + 0.3), LY(0.56)); ctx.lineTo(LX(b + 0.25), LY(0.34)); ctx.lineTo(LX((a + b) / 2), LY(0.24)); ctx.lineTo(LX(a - 0.25), LY(0.34)); ctx.fill();
    for (const x of [a, b]) { ctx.fillStyle = l([150, 154, 162]); ctx.beginPath(); ctx.arc(LX(x), LY(0.42), 0.12 * m, 0, 6.283); ctx.fill(); }
  }
  for (const [x, r] of LIVRES) roda(x, r, 8, false);
  // ---------- motrizes com a braçagem vermelha ----------
  MOTRIZES.forEach((grupo, g) => {
    if (LX(CILINDROS[g]!) < -5 * m || LX(CILINDROS[g]! - 1) > W + 6 * m) return;
    for (const x of grupo) roda(x, RM, 12, true);
    const a = giro + g * 1.9, dx = Math.cos(a) * MANIVELA * m, dy = Math.sin(a) * MANIVELA * m, eixo = trilho - RM * m;
    const barra = (x0: number, y0: number, x1: number, y1: number, w: number, tom: RGB = [214, 44, 36]) => {
      ctx.lineCap = 'round'; ctx.strokeStyle = 'rgb(74,12,12)'; ctx.lineWidth = w * 1.5 * m; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = `rgb(${tom})`; ctx.lineWidth = w * m; ctx.stroke(); // acesa pelas lâmpadas do passadiço
    };
    // cruzeta: a posição sai da conta da biela (comprimento fixo entre a manivela e a cruzeta)
    const meio = grupo[1]!, BIELA = 2.05 * m, yc = trilho - 0.84 * m, px = LX(meio) + dx, py = eixo + dy;
    const xc = px + Math.sqrt(Math.max(0, BIELA * BIELA - (yc - py) ** 2)), xCil = LX(CILINDROS[g]! + 0.55);
    ctx.strokeStyle = l([186, 190, 198]); ctx.lineCap = 'butt'; ctx.lineWidth = 0.05 * m; ctx.beginPath(); for (const o of [-0.14, 0.14]) { ctx.moveTo(xCil, yc + o * m); ctx.lineTo(xCil - 1.15 * m, yc + o * m); } ctx.stroke(); // guias
    ctx.lineWidth = 0.07 * m; ctx.beginPath(); ctx.moveTo(xCil, yc); ctx.lineTo(xc, yc); ctx.stroke(); // haste
    barra(LX(grupo[0]) + dx, eixo + dy, LX(grupo[2]) + dx, eixo + dy, 0.1); // braço que une as três rodas
    barra(px, py, xc, yc, 0.12, [232, 58, 46]); // biela
    ctx.fillStyle = l([206, 210, 216]); ctx.fillRect(xc - 0.14 * m, yc - 0.15 * m, 0.28 * m, 0.3 * m); // cruzeta
    // setor da distribuição, que balança
    const bx = LX(meio - 0.55), by = LY(1.55), bal = Math.sin(a + 1.57) * 0.2;
    barra(bx, by, bx - Math.sin(bal) * 0.62 * m, by + Math.cos(bal) * 0.62 * m, 0.09); barra(bx - Math.sin(bal) * 0.3 * m, by + 0.3 * m, xCil, LY(1.3), 0.05, [190, 194, 200]);
    for (const x of grupo) { ctx.fillStyle = l([236, 232, 224]); ctx.beginPath(); ctx.arc(LX(x) + dx, eixo + dy, 0.075 * m, 0, 6.283); ctx.fill(); }
    // vapor saindo das torneiras do cilindro
    sopro ??= fazerSopro();
    for (let i = 0; i < 5; i++) {
      const k = (t * 1.5 + i / 5 + g * 0.3) % 1, r = (0.12 + k * 0.62) * m, x = LX(CILINDROS[g]! - 0.35) + (k * 0.9 - 0.1) * m * (i % 2 ? 1 : -0.7), y = LY(0.5 - 0.12 * k);
ctx.globalAlpha = 0.5 * (1 - k); ctx.drawImage(sopro, x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  });
  ctx.lineCap = 'butt';

  // cabine acesa, com o maquinista de braço na alavanca
  {
    const x0 = LX(14.52), y0 = LY(3.81), lj = 1.54 * m, aj = 0.92 * m;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + aj); g.addColorStop(0, 'rgb(214,214,176)'); g.addColorStop(1, 'rgb(150,112,66)'); ctx.fillStyle = g; ctx.fillRect(x0, y0, lj, aj);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, lj, aj); ctx.clip();
    const cx = x0 + lj * 0.42, s = Math.sin(t * 2.1) * 0.02 * m;
    ctx.fillStyle = 'rgb(38,32,38)'; ctx.beginPath(); ctx.ellipse(cx, y0 + aj * 1.0 + s, aj * 0.36, aj * 0.44, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgb(38,32,38)'; ctx.lineWidth = 0.13 * m; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx + aj * 0.18, y0 + aj * 0.75 + s); ctx.lineTo(cx + aj * 0.78, y0 + aj * (0.56 + 0.05 * Math.sin(t * 1.4))); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = 'rgb(96,64,50)'; ctx.beginPath(); ctx.arc(cx + aj * 0.04, y0 + aj * 0.42 + s, aj * 0.17, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgb(24,24,32)'; ctx.beginPath(); ctx.arc(cx + aj * 0.03, y0 + aj * 0.37 + s, aj * 0.19, Math.PI, 0); ctx.fill(); ctx.fillRect(cx, y0 + aj * 0.33 + s, aj * 0.33, aj * 0.055);
    ctx.fillStyle = 'rgba(30,28,32,.9)'; ctx.fillRect(x0 + lj * 0.5, y0, 0.05 * m, aj); ctx.restore();
  }
  // painéis acesos do vagão e a porta azulada, com gente olhando para fora
  for (const x of [34.45, 40.05]) { const g = ctx.createLinearGradient(0, LY(3.46), 0, LY(1.64)); g.addColorStop(0, 'rgb(255,250,232)'); g.addColorStop(0.5, 'rgb(236,206,160)'); g.addColorStop(1, 'rgb(255,246,222)'); ctx.fillStyle = g; ctx.fillRect(LX(x + 2.5), LY(3.46), 2.5 * m, 1.82 * m); }
  ctx.fillStyle = 'rgb(120,190,236)'; ctx.fillRect(LX(39.15), LY(3.4), 1.25 * m, 2.35 * m);
  for (const [x, a, tom] of [[38.8, 1.62, 'rgb(28,52,110)'], [38.25, 1.45, 'rgb(150,40,44)']] as const) { ctx.fillStyle = tom; ctx.beginPath(); ctx.ellipse(LX(x), LY(1.06 + a * 0.42), 0.2 * m, a * 0.44 * m, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = 'rgb(112,76,58)'; ctx.beginPath(); ctx.arc(LX(x), LY(1.06 + a), 0.15 * m, 0, 6.283); ctx.fill(); }
  // enfeites dos painéis: um pinheiro e um sino
  ctx.fillStyle = 'rgb(34,128,74)'; for (const [b, w] of [[1.85, 0.62], [2.25, 0.48], [2.65, 0.32]] as const) { ctx.beginPath(); ctx.moveTo(LX(35.7 - w), LY(b)); ctx.lineTo(LX(35.7 + w), LY(b)); ctx.lineTo(LX(35.7), LY(b + 0.62)); ctx.fill(); }
  ctx.fillStyle = 'rgb(204,44,40)'; ctx.beginPath(); ctx.arc(LX(41.3), LY(2.5), 0.5 * m, 0, 6.283); ctx.fill(); ctx.fillStyle = 'rgb(255,226,150)'; ctx.fillRect(LX(41.36), LY(3.0), 0.12 * m, 1.0 * m); ctx.fillRect(LX(41.8), LY(2.56), 1.0 * m, 0.12 * m);

  // ---------- luzes ----------
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  colar(luzes);
  ctx.restore();
  // pontos que correm pelos fios: a cada instante um LED mais forte
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  const correr = (x0: number, x1: number, y: number, passo: number) => { for (let x = x0 + ((t * 1.6) % passo); x < x1; x += passo) { const px = LX(x); if (px > -2 && px < W + 2) { ctx.beginPath(); ctx.arc(px, LY(y), 0.075 * m, 0, 6.283); ctx.fill(); } } };
  correr(2.8, 12.3, 3.66, 1.35); correr(3.3, 12.5, 1.96, 1.35); correr(16.2, 23, 3.18, 1.35); correr(16.2, 23, 1.1, 1.35); correr(24, 32.3, 1.02, 1.35);
  // farol
  const fx = LX(1.3), fy = LY(2.61), alc = 20 * m, f = ctx.createLinearGradient(fx, 0, fx + alc, 0);
  f.addColorStop(0, 'rgba(255,238,200,.2)'); f.addColorStop(0.35, 'rgba(255,232,190,.09)'); f.addColorStop(1, 'rgba(255,232,190,0)');
  ctx.fillStyle = f; // quatro leques um dentro do outro: a borda do facho some aos poucos
  for (const k of [0.35, 0.58, 0.8, 1]) { ctx.beginPath(); ctx.moveTo(fx, fy - 0.2 * m); ctx.lineTo(fx + alc, fy - 1.7 * k * m); ctx.lineTo(fx + alc, fy + 4.4 * k * m); ctx.lineTo(fx, fy + 0.25 * m); ctx.fill(); }
  clarao(fx, fy, (2.7 + 0.15 * Math.sin(t * 9)) * m, [255, 246, 224], 1);
  ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.arc(fx, fy, 0.24 * m, 0, 6.283); ctx.fill();
}
