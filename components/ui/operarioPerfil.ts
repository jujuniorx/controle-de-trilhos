/**
 * O operário da Rumo de perfil, andando, e o acompanhamento do passo de cada um.
 * Quem se desloca vira primeiro a cabeça, depois o corpo, anda de lado com o passo preso à distância (o pé de apoio fica
 * parado no chão) e volta a ficar de costas ou de frente ao chegar.
 */
import type { RGB } from './cenaSaudacao';

type Ponto = [number, number];
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const cor = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Cada um com o seu jeito: pele, cabelo, barba e altura. */
export type Jeito = { pele: RGB; sombra: RGB; cabelo: RGB; barba: number; altura: number };
const JEITOS: Jeito[] = [
  { pele: [176, 126, 94], sombra: [134, 92, 66], cabelo: [36, 28, 24], barba: 0.55, altura: 1 },
  { pele: [122, 82, 58], sombra: [90, 58, 40], cabelo: [22, 18, 16], barba: 0, altura: 1.03 },
  { pele: [206, 158, 124], sombra: [164, 118, 88], cabelo: [92, 62, 38], barba: 0.8, altura: 0.98 },
  { pele: [150, 102, 72], sombra: [112, 74, 50], cabelo: [28, 22, 20], barba: 0.9, altura: 0.96 },
  { pele: [194, 144, 110], sombra: [150, 106, 78], cabelo: [120, 116, 112], barba: 0.35, altura: 1 },
];
export const jeitoDe = (fase: number): Jeito => JEITOS[(Math.round(fase * 10) * 7) % JEITOS.length]!;

/** Luz da solda na roupa de quem está perto: onde ela está e a força (0 a 1). A cena atualiza a cada quadro. */
export const luzSolda = { x: 0, alcance: 1, forca: 0 };

export type Passo = { sx: number; t: number; v: number; vira: number; olha: number; fase: number; amp: number; parou: number };
const passos = new Map<string, Passo>();
/** Um ciclo (dois passos) cobre 0,66 da altura da pessoa. */
const PASSADA = 0.66;

export function acompanharPasso(quem: string, sx: number, Hs: number, t: number): Passo {
  let a = passos.get(quem);
  const dt = a ? t - a.t : 0;
  if (!a || dt < 0 || dt > 0.5 || Math.abs(sx - a.sx) > Hs * 0.6) {
    a = { sx, t, v: 0, vira: 0, olha: 0, fase: 0.6, amp: 0, parou: sx };
    passos.set(quem, a);
    return a;
  }
  if (dt === 0) return a;
  const dx = sx - a.sx;
  a.v += (dx / Hs / dt - a.v) * Math.min(1, dt * 14);
  const rapido = Math.abs(a.v), sentido = Math.sign(a.v);
  if (rapido < 0.1) a.parou = sx;
  const alvo = rapido > 0.14 && Math.abs(sx - a.parou) > Hs * 0.03 ? sentido : 0;
  a.vira += limita(alvo - a.vira, -dt * 6, dt * 6);
  a.olha += ((rapido > 0.03 ? sentido : 0) - a.olha) * Math.min(1, dt * 16);
  a.amp += (Math.min(1, rapido / 0.55) - a.amp) * Math.min(1, dt * 12);
  a.fase = (a.fase + (Math.abs(dx) / (PASSADA * Hs)) * Math.PI * 2) % (Math.PI * 2);
  a.sx = sx; a.t = t;
  return a;
}

export type PosePerfil = {
  sx: number; piso: number; Hs: number; mq: (c: RGB) => RGB; capacete: RGB; quente?: boolean;
  maoE: Ponto | null; alcE: number; maoD: Ponto | null; alcD: number;
};

function dobra(a: Ponto, b: Ponto, l1: number, l2: number, lado: number): Ponto {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = limita(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.001);
  const k = Math.acos(limita((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * lado, base = Math.atan2(dy, dx);
  return [a[0] + Math.cos(base + k) * l1, a[1] + Math.sin(base + k) * l1];
}

/** `dir` 1 anda para a direita, -1 para a esquerda; `giro` 0 a 1 é o quanto já terminou de virar. */
export function desenharPerfil(ctx: CanvasRenderingContext2D, p: PosePerfil, dir: number, giro: number, a: Passo, J: Jeito) {
  const { sx, piso, Hs, mq } = p;
  const s = (c: RGB, k = 1) => cor(mq(c), k);
  const azul = s([36, 46, 102]), azulLuz = s([56, 70, 138]), azulSombra = s([23, 30, 70]), calca = s([42, 48, 84]), calcaSombra = s([28, 33, 62]);
  const contorno = s([10, 13, 28]), lima = s([188, 238, 62]), prata = s([210, 216, 222]), preto = s([20, 20, 24]), pretoLuz = s([62, 62, 70]);
  const pele = s(J.pele), peleSombra = s(J.sombra);
  const esc = dir * mix(0.62, 1, giro);
  const { amp, fase } = a;

  ctx.save();
  ctx.translate(sx, piso); ctx.scale(esc, 1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const membro = (pts: Ponto[], larg: number, c: string) => {
    ctx.beginPath(); ctx.moveTo(pts[0]![0], pts[0]![1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]![0], pts[i]![1]);
    ctx.strokeStyle = contorno; ctx.lineWidth = larg + Math.max(1, Hs * 0.008); ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = larg; ctx.stroke();
  };
  const faixa = (de: Ponto, ate: Ponto, f: number, larg: number) => {
    const x = mix(de[0], ate[0], f), y = mix(de[1], ate[1], f), ang = Math.atan2(ate[1] - de[1], ate[0] - de[0]) + Math.PI / 2;
    const dx = Math.cos(ang) * larg * 0.5, dy = Math.sin(ang) * larg * 0.5;
    ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy);
    ctx.strokeStyle = lima; ctx.lineWidth = Hs * 0.032; ctx.stroke(); ctx.strokeStyle = prata; ctx.lineWidth = Math.max(1, Hs * 0.0135); ctx.stroke(); ctx.lineCap = 'round';
  };

  // ---------- pernas ----------
  // o corpo fica mais baixo quando os dois pés estão no chão e sobe quando passa por cima da perna de apoio
  const quadril: Ponto = [0, -Hs * (0.5 - amp * 0.03 * (0.5 + 0.5 * Math.cos(fase * 2)))];
  const pe = (ang: number) => {
    const c = (((ang / (Math.PI * 2)) % 1) + 1) % 1, q = (PASSADA / 4) * Hs * amp;
    let x: number, sobe = 0, bico: number;
    if (c < 0.5) { // apoio: o calcanhar toca, a sola assenta, o corpo passa e o calcanhar descola
      x = mix(q, -q, c / 0.5);
      bico = c < 0.09 ? mix(0.36, 0, c / 0.09) : c > 0.34 ? -0.62 * ((c - 0.34) / 0.16) ** 1.4 : 0;
    } else { // balanço: o pé vai para a frente rente ao chão, com o joelho dobrado
      const k = (c - 0.5) / 0.5, ida = k * k * (3 - 2 * k);
      x = mix(-q, q, ida); sobe = Math.sin(k * Math.PI) * Hs * 0.034;
      bico = mix(-0.62, 0.36, Math.min(1, k * 1.25));
    }
    bico *= amp; sobe *= amp;
    return { torn: [x + Math.max(0, -bico) * Hs * 0.03, -Hs * 0.05 - sobe - Math.max(0, -bico) * Hs * 0.075] as Ponto, bico };
  };
  const perna = (ang: number, desvio: number, perto: boolean) => {
    const f = pe(ang), t: Ponto = [f.torn[0] + desvio, f.torn[1]], q: Ponto = [quadril[0] + desvio * 0.5, quadril[1]];
    const L = Hs * 0.228, j1 = dobra(q, t, L, L, 1), j2 = dobra(q, t, L, L, -1), joelho = j1[0] > j2[0] ? j1 : j2;
    membro([q, joelho, [mix(joelho[0], t[0], 0.84), mix(joelho[1], t[1], 0.84)]], Hs * 0.088, perto ? calca : calcaSombra);
    faixa(joelho, t, 0.08, Hs * 0.09);
    // botina
    ctx.save(); ctx.translate(t[0], t[1]); ctx.rotate(-f.bico);
    ctx.fillStyle = preto; ctx.beginPath();
    ctx.moveTo(-Hs * 0.038, -Hs * 0.04); ctx.lineTo(Hs * 0.034, -Hs * 0.04); ctx.quadraticCurveTo(Hs * 0.046, -Hs * 0.004, Hs * 0.078, Hs * 0.008); ctx.quadraticCurveTo(Hs * 0.1, Hs * 0.018, Hs * 0.098, Hs * 0.04);
    ctx.lineTo(-Hs * 0.044, Hs * 0.04); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pretoLuz; ctx.fillRect(-Hs * 0.046, Hs * 0.036, Hs * 0.146, Hs * 0.014); ctx.restore();
  };

  // ---------- tronco e braços ----------
  const inclina = Hs * 0.035 * amp, ombroY = quadril[1] - Hs * 0.29;
  const barra = quadril[1] + Hs * 0.085, yT = (k: number) => mix(ombroY, barra, k);
  const L1 = Hs * 0.155, L2 = Hs * 0.155, om: Ponto = [inclina * 0.9 - Hs * 0.004, ombroY + Hs * 0.04];
  const braco = (balanco: number, alvo: Ponto | null, alc: number, perto: boolean) => {
    const ang = balanco * 0.42 * amp, dobrado = 0.14 + amp * (0.18 + 0.24 * Math.max(0, balanco));
    let cot: Ponto = [om[0] + Math.sin(ang) * L1, om[1] + Math.cos(ang) * L1];
    let mao: Ponto = [cot[0] + Math.sin(ang + dobrado) * L2, cot[1] + Math.cos(ang + dobrado) * L2];
    if (alvo && alc > 0.02) {
      const m: Ponto = [mix(mao[0], (alvo[0] - sx) / esc, alc), mix(mao[1], alvo[1] - piso, alc)];
      const c1 = dobra(om, m, L1, L2, 1), c2 = dobra(om, m, L1, L2, -1);
      cot = c1[1] > c2[1] ? c1 : c2;
      const d = Math.hypot(m[0] - cot[0], m[1] - cot[1]) || 1;
      mao = d > L2 ? [cot[0] + ((m[0] - cot[0]) / d) * L2, cot[1] + ((m[1] - cot[1]) / d) * L2] : m;
    }
    membro([om, cot, mao], Hs * 0.05, perto ? pele : peleSombra);
    membro([om, [mix(om[0], cot[0], 0.7), mix(om[1], cot[1], 0.7)]], Hs * 0.072, perto ? azul : azulSombra);
    faixa(om, cot, 0.62, Hs * 0.076);
    const g = Math.atan2(mao[1] - cot[1], mao[0] - cot[0]);
    ctx.save(); ctx.translate(mao[0], mao[1]); ctx.rotate(g); ctx.fillStyle = preto;
    ctx.beginPath(); ctx.roundRect(-Hs * 0.034, -Hs * 0.024, Hs * 0.03, Hs * 0.048, Hs * 0.006); ctx.fill();
    ctx.beginPath(); ctx.ellipse(Hs * 0.012, 0, Hs * 0.029, Hs * 0.022, 0, 0, 6.283); ctx.fill(); ctx.restore();
  };
  // quem anda para a direita mostra o lado direito dele
  const pertoD = dir > 0, baL = Math.cos(fase);
  braco(baL, pertoD ? p.maoE : p.maoD, pertoD ? p.alcE : p.alcD, false);
  perna(fase + Math.PI, Hs * 0.012, false);
  perna(fase, -Hs * 0.008, true);

  const corpo = new Path2D();
  corpo.moveTo(inclina - Hs * 0.04, ombroY - Hs * 0.016);
  corpo.quadraticCurveTo(inclina - Hs * 0.084, ombroY + Hs * 0.004, inclina - Hs * 0.082, ombroY + Hs * 0.07);
  corpo.quadraticCurveTo(-Hs * 0.066, quadril[1] - Hs * 0.06, -Hs * 0.08, barra);
  corpo.quadraticCurveTo(0, barra + Hs * 0.012, Hs * 0.076, barra - Hs * 0.004);
  corpo.quadraticCurveTo(Hs * 0.086, quadril[1] - Hs * 0.05, inclina + Hs * 0.082, ombroY + Hs * 0.1);
  corpo.quadraticCurveTo(inclina + Hs * 0.078, ombroY + Hs * 0.012, inclina + Hs * 0.036, ombroY - Hs * 0.012);
  corpo.closePath();
  ctx.lineWidth = Math.max(1, Hs * 0.008); ctx.strokeStyle = contorno; ctx.stroke(corpo);
  const g = ctx.createLinearGradient(-Hs * 0.09, 0, Hs * 0.09, 0); g.addColorStop(0, azulSombra); g.addColorStop(0.45, azul); g.addColorStop(1, azulLuz);
  ctx.fillStyle = g; ctx.fill(corpo);
  ctx.save(); ctx.clip(corpo);
  // a faixa das costas vai até a costura do lado; a da frente desce só do lado direito dele
  ctx.fillStyle = lima; ctx.fillRect(-Hs * 0.12, yT(0.47), Hs * 0.112, Hs * 0.034); ctx.fillStyle = prata; ctx.fillRect(-Hs * 0.12, yT(0.47) + Hs * 0.01, Hs * 0.112, Math.max(1, Hs * 0.0143));
  if (pertoD) {
    ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(inclina + Hs * 0.046, ombroY - Hs * 0.03); ctx.lineTo(Hs * 0.046, barra + Hs * 0.02);
    ctx.strokeStyle = lima; ctx.lineWidth = Hs * 0.03; ctx.stroke(); ctx.strokeStyle = prata; ctx.lineWidth = Math.max(1, Hs * 0.012); ctx.stroke(); ctx.lineCap = 'round';
  }
  if (p.quente) { ctx.fillStyle = s([150, 104, 62]); ctx.fillRect(Hs * 0.03, yT(0.18), Hs * 0.09, Hs); }
  clarearComSolda(ctx, sx, Hs, -Hs * 0.09, Hs * 0.09, ombroY - Hs * 0.03, barra + Hs * 0.03, dir);
  ctx.restore();

  // ---------- cabeça ----------
  const cx = inclina + Hs * 0.014, cy = ombroY - Hs * 0.1;
  ctx.fillStyle = peleSombra; ctx.beginPath(); ctx.roundRect(cx - Hs * 0.034, cy + Hs * 0.015, Hs * 0.056, Hs * 0.09, Hs * 0.012); ctx.fill();
  ctx.fillStyle = azulSombra; ctx.beginPath(); ctx.moveTo(inclina - Hs * 0.046, ombroY - Hs * 0.022); ctx.lineTo(inclina + Hs * 0.036, ombroY - Hs * 0.02); ctx.lineTo(inclina + Hs * 0.046, ombroY + Hs * 0.018); ctx.lineTo(inclina - Hs * 0.05, ombroY + Hs * 0.004); ctx.fill(); // gola
  ctx.fillStyle = pele; ctx.beginPath(); ctx.moveTo(cx - Hs * 0.044, cy - Hs * 0.02); ctx.lineTo(cx + Hs * 0.044, cy - Hs * 0.02);
  ctx.lineTo(cx + Hs * 0.047, cy + Hs * 0.012); ctx.lineTo(cx + Hs * 0.063, cy + Hs * 0.03); ctx.lineTo(cx + Hs * 0.05, cy + Hs * 0.036); // nariz
  ctx.quadraticCurveTo(cx + Hs * 0.053, cy + Hs * 0.052, cx + Hs * 0.044, cy + Hs * 0.066); ctx.quadraticCurveTo(cx + Hs * 0.02, cy + Hs * 0.076, cx - Hs * 0.012, cy + Hs * 0.056); ctx.lineTo(cx - Hs * 0.044, cy + Hs * 0.03); ctx.closePath(); ctx.fill();
  if (J.barba > 0) { ctx.fillStyle = s(J.cabelo, J.barba); ctx.beginPath(); ctx.moveTo(cx + Hs * 0.049, cy + Hs * 0.04); ctx.quadraticCurveTo(cx + Hs * 0.053, cy + Hs * 0.056, cx + Hs * 0.044, cy + Hs * 0.068); ctx.quadraticCurveTo(cx + Hs * 0.02, cy + Hs * 0.078, cx - Hs * 0.012, cy + Hs * 0.056); ctx.lineTo(cx - Hs * 0.004, cy + Hs * 0.032); ctx.quadraticCurveTo(cx + Hs * 0.024, cy + Hs * 0.052, cx + Hs * 0.049, cy + Hs * 0.04); ctx.fill(); }
  ctx.fillStyle = s(J.cabelo); ctx.beginPath(); ctx.ellipse(cx - Hs * 0.032, cy + Hs * 0.004, Hs * 0.018, Hs * 0.028, 0, 0, 6.283); ctx.fill();
  // óculos: haste azul do abafador até a lente
  ctx.strokeStyle = s([30, 98, 196]); ctx.lineWidth = Math.max(1, Hs * 0.008); ctx.beginPath(); ctx.moveTo(cx - Hs * 0.004, cy + Hs * 0.004); ctx.lineTo(cx + Hs * 0.03, cy + Hs * 0.004); ctx.stroke();
  ctx.fillStyle = 'rgba(206,232,244,.55)'; ctx.strokeStyle = s([24, 26, 32]); ctx.lineWidth = Math.max(0.8, Hs * 0.005);
  ctx.beginPath(); ctx.moveTo(cx + Hs * 0.026, cy - Hs * 0.004); ctx.lineTo(cx + Hs * 0.053, cy - Hs * 0.002); ctx.quadraticCurveTo(cx + Hs * 0.056, cy + Hs * 0.014, cx + Hs * 0.043, cy + Hs * 0.021); ctx.quadraticCurveTo(cx + Hs * 0.028, cy + Hs * 0.018, cx + Hs * 0.026, cy - Hs * 0.004); ctx.fill(); ctx.stroke();
  // abafador
  ctx.fillStyle = s([60, 62, 68]); ctx.fillRect(cx - Hs * 0.012, cy - Hs * 0.03, Hs * 0.01, Hs * 0.03);
  ctx.fillStyle = s([160, 146, 104]); ctx.beginPath(); ctx.ellipse(cx - Hs * 0.008, cy + Hs * 0.014, Hs * 0.029, Hs * 0.036, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = s([222, 208, 160]); ctx.beginPath(); ctx.ellipse(cx - Hs * 0.006, cy + Hs * 0.012, Hs * 0.023, Hs * 0.03, 0, 0, 6.283); ctx.fill();
  // capacete com a aba para a frente
  const claro = p.capacete.map((v) => mix(v, 255, 0.3)) as RGB, escuro = p.capacete.map((v) => v * 0.68) as RGB;
  const gc = ctx.createLinearGradient(cx - Hs * 0.07, cy - Hs * 0.09, cx + Hs * 0.08, cy); gc.addColorStop(0, s(claro)); gc.addColorStop(0.55, s(p.capacete)); gc.addColorStop(1, s(escuro));
  ctx.fillStyle = s(escuro); ctx.beginPath(); ctx.moveTo(cx - Hs * 0.08, cy - Hs * 0.012); ctx.lineTo(cx + Hs * 0.07, cy - Hs * 0.024); ctx.quadraticCurveTo(cx + Hs * 0.104, cy - Hs * 0.014, cx + Hs * 0.106, cy - Hs * 0.004); ctx.lineTo(cx + Hs * 0.05, cy - Hs * 0.006); ctx.lineTo(cx - Hs * 0.08, cy + Hs * 0.002); ctx.fill();
  ctx.fillStyle = gc; ctx.beginPath(); ctx.ellipse(cx - Hs * 0.002, cy - Hs * 0.012, Hs * 0.078, Hs * 0.074, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = s(claro); ctx.lineWidth = Math.max(1, Hs * 0.008); ctx.beginPath(); ctx.arc(cx - Hs * 0.002, cy - Hs * 0.012, Hs * 0.07, -2.5, -0.7); ctx.stroke();

  braco(-baL, pertoD ? p.maoD : p.maoE, pertoD ? p.alcD : p.alcE, true);
  ctx.restore();
}

/** Clarão da solda batendo na roupa, do lado em que ela está. Chamar com o recorte do corpo ligado. */
export function clarearComSolda(ctx: CanvasRenderingContext2D, sx: number, Hs: number, x0: number, x1: number, y0: number, y1: number, dir = 1) {
  const { x, alcance, forca } = luzSolda;
  const k = forca * limita(1 - Math.abs(x - sx) / alcance, 0, 1);
  if (k < 0.03) return;
  const daDireita = (x - sx) * dir > 0;
  const g = ctx.createLinearGradient(daDireita ? x1 : x0, 0, daDireita ? x0 : x1, 0);
  g.addColorStop(0, `rgba(255,190,110,${0.62 * k})`); g.addColorStop(0.5, `rgba(255,140,60,${0.2 * k})`); g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}
