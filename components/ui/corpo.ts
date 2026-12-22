/**
 * O corpo dos operários: tubos de pano e de pele com volume, luvas, botinas, capacete, abafador e as sombras.
 * Usado por quem está parado (operario.ts) e por quem anda (operarioPerfil.ts), para os dois terem a mesma cara.
 */
import type { RGB } from './cenaSaudacao';

type Ponto = [number, number];
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const misturar = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const cor = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const PRETO: RGB = [0, 0, 0], BRANCO: RGB = [255, 255, 255], BRASA: RGB = [255, 176, 96];

/** Pano do uniforme: azul-marinho da camisa (luz, base, meia-sombra e sombra) e a calça, um tom mais apagada. */
export const TOM = { azulL: [70, 86, 146] as RGB, azul: [38, 49, 98] as RGB, azulM: [31, 40, 82] as RGB, azulS: [17, 22, 50] as RGB, calca: [43, 50, 80] as RGB, calcaM: [33, 38, 64] as RGB };

/** Luz da solda na roupa de quem está perto: onde ela está e a força (0 a 1). A cena atualiza a cada quadro. */
export const luzSolda = { x: 0, alcance: 1, forca: 0 };
/** Quanto do clarão chega em quem está em `x` (0 a 1). */
export const calorNaRoupa = (x: number) => luzSolda.forca * Math.min(1, Math.max(0, 1.15 - Math.abs(luzSolda.x - x) / luzSolda.alcance));

/** `contra` (0 a 1): a solda está atrás da pessoa, então o contorno acende e o miolo escurece. `espelho` -1 quando o desenho está virado. */
export function pincelDoCorpo(ctx: CanvasRenderingContext2D, Hs: number, mq: (c: RGB) => RGB, contra: number, espelho = 1) {
  const lima = cor(mq([178, 226, 66])), prata = cor(mq([206, 212, 220]));
  /** Luz de galpão num cilindro: borda escura, faixa clara do lado da luz, base e a sombra do outro lado. */
  const volume = (g: CanvasGradient, base: RGB, luzNoComeco: boolean) => {
    const miolo = 0.34 * contra, borda = Math.min(1, contra * 0.95), b = mq(base);
    const em = (k: number, c: RGB) => g.addColorStop(luzNoComeco ? k : 1 - k, cor(c));
    em(0, misturar(misturar(b, PRETO, 0.34), BRASA, borda)); em(0.09, misturar(misturar(b, BRANCO, 0.05), BRASA, borda * 0.45)); em(0.24, misturar(misturar(b, BRANCO, 0.17), PRETO, miolo));
    em(0.48, misturar(b, PRETO, miolo)); em(0.8, misturar(misturar(b, PRETO, 0.36), PRETO, miolo)); em(0.93, misturar(misturar(b, PRETO, 0.5), BRASA, borda * 0.35)); em(1, misturar(misturar(b, PRETO, 0.58), BRASA, borda * 0.85));
  };
  /** Pedaço de braço ou de perna de `a` até `b`, com a largura (fração da altura) mudando de uma ponta à outra. */
  const tubo = (a: Ponto, b: Ponto, la: number, lb: number, base: RGB, pontaRedonda = true) => {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), comp = Math.hypot(b[0] - a[0], b[1] - a[1]), ra = la * Hs / 2, rb = lb * Hs / 2, r = Math.max(ra, rb);
    ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(ang - Math.PI / 2);
    const g = ctx.createLinearGradient(-r, 0, r, 0); volume(g, base, Math.sin(ang) * 0.8 * espelho - Math.cos(ang) * 0.5 >= 0);
    ctx.beginPath(); ctx.arc(0, 0, ra, Math.PI, 0); ctx.lineTo(rb, comp);
    if (pontaRedonda) ctx.arc(0, comp, rb, 0, Math.PI); else { ctx.quadraticCurveTo(0, comp + rb * 0.3, -rb, comp); }
    ctx.closePath(); ctx.strokeStyle = 'rgba(4,6,16,.42)'; ctx.lineWidth = Math.max(0.6, Hs * 0.004); ctx.stroke(); ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  };
  /** Dobra do pano: um vinco escuro com a crista clara do lado da luz. */
  const dobraDePano = (a: Ponto, b: Ponto, curva: number) => {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + Math.abs(curva) * Hs, q = Math.max(0.6, Hs * 0.006);
    const camadas = [[0, 'rgba(2,4,18,.13)', 4.2], [0.2, 'rgba(2,4,18,.17)', 2], [-1.8, 'rgba(170,188,250,.09)', 2.2]] as const;
    // no celular a pessoa tem menos de 100 px: um traço só dá o mesmo efeito
    for (const [d, k, l] of Hs < 100 ? camadas.slice(0, 1) : camadas) { ctx.strokeStyle = k; ctx.lineWidth = q * l; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1] + d * q); ctx.quadraticCurveTo(mx, my + d * q, b[0], b[1] + d * q); ctx.stroke(); }
  };
  /** Faixa refletiva em volta do braço ou da perna. Com o clarão, ela devolve a luz. */
  const faixaRefletiva = (a: Ponto, b: Ponto, f: number, larg: number, alt = 0.034) => {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), l = larg * Hs, h = alt * Hs;
    ctx.save(); ctx.translate(mix(a[0], b[0], f), mix(a[1], b[1], f)); ctx.rotate(ang - Math.PI / 2);
    ctx.fillStyle = lima; ctx.fillRect(-l / 2, -h / 2, l, h); ctx.fillStyle = prata; ctx.fillRect(-l / 2, -h * 0.22, l, Math.max(0.9, h * 0.44));
    sombrear(-l / 2, -h / 2, l, h, Math.sin(ang) * espelho >= 0);
    ctx.restore();
  };
  const sombrear = (x: number, y: number, w: number, h: number, luzNoComeco = true) => {
    const g = ctx.createLinearGradient(x, 0, x + w, 0), em = (k: number, c: string) => g.addColorStop(luzNoComeco ? k : 1 - k, c);
    em(0, 'rgba(0,0,10,.38)'); em(0.2, `rgba(255,255,255,${0.24 + contra * 0.3})`); em(0.5, `rgba(255,240,210,${contra * 0.35})`); em(1, 'rgba(0,0,10,.5)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  };
  const faixaDoTronco = (x: number, y: number, w: number, h: number) => { ctx.fillStyle = lima; ctx.fillRect(x, y, w, h); ctx.fillStyle = prata; ctx.fillRect(x, y + h * 0.29, w, Math.max(1, h * 0.42)); sombrear(x + w * 0.08, y, w * 0.84, h); };
  /** Luva preta com punho e a separação dos dedos. */
  const luva = (m: Ponto, ang: number) => {
    ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, -Hs * 0.026, 0, Hs * 0.026); volume(g, [38, 38, 44], Math.cos(ang) >= 0);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-Hs * 0.036, -Hs * 0.024, Hs * 0.034, Hs * 0.048, Hs * 0.007); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-Hs * 0.008, -Hs * 0.02); ctx.quadraticCurveTo(Hs * 0.026, -Hs * 0.027, Hs * 0.041, -Hs * 0.01); ctx.quadraticCurveTo(Hs * 0.045, Hs * 0.012, Hs * 0.024, Hs * 0.021); ctx.quadraticCurveTo(Hs * 0.006, Hs * 0.028, -Hs * 0.008, Hs * 0.02); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = Math.max(0.5, Hs * 0.003); ctx.beginPath(); for (const y of [-0.009, 0.001, 0.011]) { ctx.moveTo(Hs * 0.016, Hs * y); ctx.lineTo(Hs * 0.039, Hs * (y * 0.8)); } ctx.stroke();
    ctx.restore();
  };
  /** Abafador creme: a concha escura encostada na cabeça e a capa abaulada por fora. */
  const abafador = (x: number, y: number, lado: number, yArco: number) => {
    ctx.strokeStyle = cor(mq([48, 50, 56])); ctx.lineWidth = Math.max(1.2, Hs * 0.01); ctx.beginPath(); ctx.moveTo(x, y - Hs * 0.026); ctx.lineTo(x - lado * Hs * 0.004, yArco); ctx.stroke();
    ctx.fillStyle = cor(mq([44, 42, 40])); ctx.beginPath(); ctx.ellipse(x - lado * Hs * 0.006, y, Hs * 0.019, Hs * 0.034, 0, 0, 6.283); ctx.fill();
    const g = ctx.createRadialGradient(x - Hs * 0.006 * espelho, y - Hs * 0.012, 0, x, y, Hs * 0.036), b: RGB = [214, 200, 156];
    g.addColorStop(0, cor(mq(misturar(b, BRANCO, 0.42)))); g.addColorStop(0.45, cor(mq(misturar(b, PRETO, 0.2 * contra)))); g.addColorStop(1, cor(misturar(mq(misturar(b, PRETO, 0.5)), BRASA, contra * 0.7)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x + lado * Hs * 0.004, y - Hs * 0.001, Hs * 0.018, Hs * 0.031, 0, 0, 6.283); ctx.fill();
  };
  /** Capacete: casco abaulado com brilho, as três nervuras e a aba. `perfil` 0 de frente ou de costas, 1 de lado. */
  const capacete = (cx: number, cy: number, tom: RGB, perfil: number) => {
    const claro = cor(mq(misturar(tom, BRANCO, 0.55))), escuro = mq(misturar(tom, PRETO, 0.5)), r = Hs * mix(0.074, 0.078, perfil), topo = cy - Hs * 0.016;
    // sombra da aba no rosto ou na nuca
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, cy - Hs * 0.004, Hs * 0.05, Hs * 0.013, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = cor(escuro);
    if (perfil) { ctx.beginPath(); ctx.moveTo(cx - Hs * 0.082, cy - Hs * 0.016); ctx.lineTo(cx + Hs * 0.07, cy - Hs * 0.028); ctx.quadraticCurveTo(cx + Hs * 0.106, cy - Hs * 0.016, cx + Hs * 0.109, cy - Hs * 0.004); ctx.lineTo(cx + Hs * 0.05, cy - Hs * 0.005); ctx.quadraticCurveTo(cx - Hs * 0.02, cy + Hs * 0.004, cx - Hs * 0.082, cy - Hs * 0.004); ctx.closePath(); ctx.fill(); }
    else { ctx.beginPath(); ctx.ellipse(cx, cy - Hs * 0.012, Hs * 0.086, Hs * 0.019, 0, 0, 6.283); ctx.fill(); }
    ctx.strokeStyle = cor(mq(misturar(tom, BRANCO, 0.2))); ctx.lineWidth = Math.max(0.6, Hs * 0.005); ctx.beginPath(); ctx.ellipse(cx + perfil * Hs * 0.008, cy - Hs * 0.014, Hs * 0.084, Hs * 0.017, perfil * -0.05, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    const g = ctx.createRadialGradient(cx - r * 0.38 * espelho, topo - r * 0.62, r * 0.04, cx - r * 0.1 * espelho, topo - r * 0.3, r * 1.25);
    g.addColorStop(0, claro); g.addColorStop(0.22, cor(mq(misturar(tom, BRANCO, 0.2)))); g.addColorStop(0.6, cor(mq(misturar(tom, PRETO, 0.12 + 0.25 * contra)))); g.addColorStop(0.92, cor(misturar(escuro, BRASA, contra * 0.5))); g.addColorStop(1, cor(misturar(escuro, BRASA, contra)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - r, topo + Hs * 0.004); ctx.bezierCurveTo(cx - r * 1.02, topo - r * 0.72, cx - r * 0.6, topo - r * 1.02, cx, topo - r * 1.02); ctx.bezierCurveTo(cx + r * 0.6, topo - r * 1.02, cx + r * 1.02, topo - r * 0.72, cx + r, topo + Hs * 0.004); ctx.quadraticCurveTo(cx, topo + Hs * 0.018, cx - r, topo + Hs * 0.004); ctx.fill();
    // nervuras
    for (const k of perfil ? [0] : [-0.36, 0, 0.36]) for (const [d, c] of [[0.5, 'rgba(0,0,0,.26)'], [-0.3, 'rgba(255,255,255,.3)']] as const) {
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(0.6, Hs * 0.005); ctx.beginPath();
      if (perfil) ctx.ellipse(cx, topo + d, r * 0.94, r * 0.95, 0, Math.PI * 1.16, Math.PI * 1.8); else { ctx.moveTo(cx + k * r + d * Hs * 0.006, topo - r * (1 - k * k * 0.9)); ctx.quadraticCurveTo(cx + k * r * 1.7 + d * Hs * 0.006, topo - r * 0.5, cx + k * r * 1.95 + d * Hs * 0.006, topo - r * 0.06); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.beginPath(); ctx.ellipse(cx - r * 0.42 * espelho, topo - r * 0.66, r * 0.2, r * 0.1, -0.6 * espelho, 0, 6.283); ctx.fill();
  };
  return { volume, tubo, dobraDePano, faixaRefletiva, faixaDoTronco, luva, abafador, capacete, lima, prata };
}
export type PincelDoCorpo = ReturnType<typeof pincelDoCorpo>;

/** Coxa, canela e a calça sobrando em cima da botina, com as dobras do joelho e do tornozelo. */
export function perna3(B: PincelDoCorpo, q: Ponto, jo: Ponto, tor: Ponto, longe: boolean, Hs: number) {
  const tom = longe ? TOM.calcaM : TOM.calca, barra: Ponto = [mix(jo[0], tor[0], 0.97), mix(jo[1], tor[1], 0.97)];
  B.tubo(q, jo, 0.108, 0.084, tom); B.tubo(jo, barra, 0.084, 0.082, tom, false);
  const l = Hs * 0.034;
  B.dobraDePano([q[0] - l, mix(q[1], jo[1], 0.5)], [q[0] + l * 0.6, mix(q[1], jo[1], 0.62)], 0.006);
  B.dobraDePano([jo[0] - l, jo[1] - Hs * 0.024], [jo[0] + l * 0.5, jo[1] - Hs * 0.012], 0.006);
  B.dobraDePano([jo[0] + l, jo[1] + Hs * 0.052], [jo[0] - l * 0.5, jo[1] + Hs * 0.068], 0.005);
  B.dobraDePano([barra[0] - l, barra[1] - Hs * 0.046], [barra[0] + l * 0.7, barra[1] - Hs * 0.034], 0.006); B.dobraDePano([barra[0] + l, barra[1] - Hs * 0.022], [barra[0] - l * 0.6, barra[1] - Hs * 0.012], 0.006);
  B.faixaRefletiva(jo, tor, 0.1, 0.086);
}

/** Botina de couro preta vista pelo calcanhar (ou pelo bico, de frente). */
export function botinaDeCostas(ctx: CanvasRenderingContext2D, pe: Ponto, Hs: number, mq: (c: RGB) => RGB, frente: boolean, contra: number) {
  const [x, y] = pe, g = ctx.createRadialGradient(x - Hs * 0.014, y - Hs * 0.05, 0, x, y - Hs * 0.03, Hs * 0.06);
  g.addColorStop(0, cor(mq([92, 90, 94]))); g.addColorStop(0.4, cor(mq([42, 42, 46]))); g.addColorStop(1, cor(misturar(mq([14, 14, 18]), BRASA, contra * 0.5)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x - Hs * 0.041, y - Hs * 0.068, Hs * 0.082, Hs * 0.062, [Hs * 0.028, Hs * 0.028, Hs * 0.012, Hs * 0.012]); ctx.fill();
  if (frente) { ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.ellipse(x - Hs * 0.01, y - Hs * 0.036, Hs * 0.022, Hs * 0.012, 0, 0, 6.283); ctx.fill(); }
  else { ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = Math.max(0.6, Hs * 0.004); ctx.beginPath(); ctx.moveTo(x, y - Hs * 0.062); ctx.lineTo(x, y - Hs * 0.016); ctx.stroke(); }
  ctx.fillStyle = cor(mq([58, 54, 52])); ctx.fillRect(x - Hs * 0.044, y - Hs * 0.014, Hs * 0.088, Hs * 0.014);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * Hs * 0.017 - Hs * 0.003, y - Hs * 0.008, Hs * 0.006, Hs * 0.008);
}

/** Sombra no chão: macia embaixo dos pés e, na hora da solda, comprida, vindo para o lado de quem olha. */
export function sombraNoChao(ctx: CanvasRenderingContext2D, x: number, piso: number, Hs: number, contra: number) {
  ctx.save(); ctx.translate(x, piso);
  if (contra > 0.05) {
    const abre = (x - luzSolda.x) * 0.28, g = ctx.createLinearGradient(0, 0, 0, Hs * 0.42); g.addColorStop(0, `rgba(6,4,10,${0.6 * contra})`); g.addColorStop(1, 'rgba(6,4,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-Hs * 0.09, 0); ctx.lineTo(Hs * 0.09, 0); ctx.lineTo(Hs * 0.2 + abre, Hs * 0.42); ctx.lineTo(-Hs * 0.2 + abre, Hs * 0.42); ctx.fill();
  }
  ctx.scale(1, 0.13); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Hs * 0.2); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.55, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(-Hs * 0.2, -Hs * 0.2, Hs * 0.4, Hs * 0.4); ctx.restore();
}
