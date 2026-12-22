/**
 * Cena da faixa de saudação, igual em todos os setores: a câmera acompanha o trem da Rumo puxando o trilheiro carregado, com a
 * usina, a mata e a serra passando em velocidades diferentes atrás.
 *
 * O céu segue a hora de Brasília (amanhecer, manhã, meio-dia, tarde, pôr do sol, anoitecer e noite) e cada tema tem
 * as cores dele: suaves no claro, fundas no escuro. A cena pinta o próprio céu, então aparece igual nos dois.
 * Tudo é desenhado com as cores do dia e passa por `luz`, que escurece e tinge conforme a hora; o que tem luz
 * própria (farol, janelas, postes, solda) entra por cima, no fim.
 */
type RGB = [number, number, number];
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

const PRATA: RGB = [214, 220, 228], AZUL: RGB = [24, 66, 152], ESTRADO: RGB = [18, 42, 100], FERRO: RGB = [52, 57, 66], AMARELO: RGB = [244, 198, 46];

export type OpcoesSaudacao = { hora: number; claro: boolean; fonte: string };

export function desenharSaudacao(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, o: OpcoesSaudacao) {
  const { hora, claro } = o;
  const p = daHora(claro ? CLARO : ESCURO, hora);
  // noite: 0 de dia, 1 com tudo escuro. Controla estrelas, farol e janelas.
  const noite = hora < 12 ? 1 - suave(5.1, 6.5, hora) : suave(17.5, 18.7, hora);
  const longe = (c: RGB, k: number) => cor(misturar(L(c), p.nevoa, k));
  function L(c: RGB): RGB { return [(c[0] * p.luz[0]) / 255, (c[1] * p.luz[1]) / 255, (c[2] * p.luz[2]) / 255]; }
  const l = (c: RGB, a = 1) => cor(L(c), a);
  const chao = Math.round(H * 0.87);
  const u = H / 150; // unidade: a cena foi desenhada para 150 de altura
  const VEL = 118 * u;
  const andou = t * VEL;

  // ---------- céu ----------
  const ceu = ctx.createLinearGradient(0, 0, 0, chao);
  ceu.addColorStop(0, cor(p.topo)); ceu.addColorStop(0.55, cor(p.meio)); ceu.addColorStop(1, cor(p.base));
  ctx.fillStyle = ceu; ctx.fillRect(0, 0, W, H);

  if (noite > 0.02) {
    for (let i = 0; i < Math.min(110, W / 6); i++) {
      const y = acaso(i + 40) ** 1.4 * chao * 0.72, brilho = 0.35 + 0.65 * acaso(i + 90);
      ctx.fillStyle = `rgba(255,255,255,${noite * brilho * (0.55 + 0.45 * Math.sin(t * (0.8 + acaso(i)) + i)) * (claro ? 0.75 : 0.95)})`;
      const r = (0.45 + acaso(i + 7) * 0.85) * Math.min(1.3, u);
      ctx.beginPath(); ctx.arc(acaso(i + 1) * W, y, r, 0, 6.283); ctx.fill();
    }
  }
  // sol e lua fazem o arco no lado direito, longe do texto; no celular ficam mais baixos, ao lado da frase curta
  const arco = (f: number): [number, number] => [W * (W < 560 ? 0.86 + 0.09 * f : 0.5 + 0.44 * f), chao * (0.86 - (W < 560 ? 0.34 : 0.7) * Math.sin(Math.PI * Math.min(1, Math.max(0, f))))];
  if (hora > 5.4 && hora < 18.6) {
    const [x, y] = arco((hora - 5.6) / 12.8);
    const quente = Math.max(0, 1 - Math.abs(hora - 6.1) / 1.7, 1 - Math.abs(hora - 17.7) / 1.7);
    const c = misturar([255, 247, 214], [255, 176, 96], quente), r = 11 * u * (1 + quente * 0.35);
    const g = ctx.createRadialGradient(x, y, 0, x, y, H * (0.75 + quente * 0.6));
    g.addColorStop(0, cor(c, 0.75)); g.addColorStop(0.25, cor(c, 0.28)); g.addColorStop(1, cor(c, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, chao);
    ctx.fillStyle = cor(misturar(c, [255, 255, 255], 0.45)); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  }
  if (noite > 0.05) {
    const [x, y] = arco(((hora - 18 + 24) % 24) / 12), r = 9.5 * u;
    const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 7);
    g.addColorStop(0, `rgba(214,226,255,${0.42 * noite})`); g.addColorStop(1, 'rgba(214,226,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
    ctx.fillStyle = `rgba(244,247,255,${noite})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(176,190,222,${0.55 * noite})`;
    for (const [dx, dy, k] of [[-0.35, -0.2, 0.26], [0.3, 0.25, 0.2], [0.1, -0.5, 0.14], [-0.15, 0.45, 0.16]]) { ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, k * r, 0, 6.283); ctx.fill(); }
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
    ctx.fillText('USINA DE TRILHOS ZTP', X(6), Y(23.6));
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
  const A = 35 * u, LL = A * 4.7, balanco = Math.sin(t * 7.3) * 0.25 * u;
  const chega = 1 - suave(0, 2.6, t); // entra vindo de trás na abertura da tela
  const frente = W * (W < 560 ? 0.955 : 0.9) + Math.sin(t * 0.21) * 9 * u - chega * W * 0.9;
  const lx = frente - LL, tr = chao - 0.4 * u;
  const X = (f: number) => lx + (1 - f) * LL, Y = (f: number) => tr - f * A + balanco; // f = 0 é a frente, à direita
  const R = (f: number, y: number, larg: number, alt: number) => ctx.fillRect(X(f + larg), Y(y), larg * LL, alt * A);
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
  // sombra embaixo da composição
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, chao - 1.5 * u, Math.max(0, frente - 3 * u), 5 * u);

  // Trilheiro: pranchas escuras engatadas, com os trilhos inteiriços em camadas passando por dentro das armações amarelas.
  const VG = 98 * u, CAMADAS = 5, PASSO = 3.15 * u, base = tr - 14.4 * u;
  const carga = lx - 11.2 * u; // onde terminam as pontas, atrás da locomotiva
  const vagoes: { x: number; y: number; lg: number }[] = [];
  for (let v = 0; lx - 5 * u - v * VG > -6 * u; v++) {
    const dir = lx - 5 * u - v * VG, lg = VG - 5 * u;
    vagoes.push({ x: dir - lg, y: tr - 11.7 * u + Math.sin(t * 6.1 + v * 1.7) * 0.22 * u, lg });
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

  // locomotiva AC44i da Rumo, de frente para a direita
  const corpo = () => {
    ctx.beginPath(); ctx.moveTo(X(0.012), Y(0.33)); ctx.lineTo(X(0.012), Y(0.6)); ctx.quadraticCurveTo(X(0.014), Y(0.67), X(0.035), Y(0.68)); ctx.lineTo(X(0.078), Y(0.69));
    ctx.lineTo(X(0.09), Y(0.95)); ctx.quadraticCurveTo(X(0.094), Y(1.01), X(0.112), Y(1.015)); ctx.lineTo(X(0.206), Y(1.015)); ctx.quadraticCurveTo(X(0.216), Y(1.01), X(0.216), Y(0.96));
    ctx.lineTo(X(0.216), Y(0.88)); ctx.lineTo(X(0.8), Y(0.88)); ctx.lineTo(X(0.825), Y(0.97)); ctx.lineTo(X(0.988), Y(0.97)); ctx.lineTo(X(0.988), Y(0.33)); ctx.closePath();
  };
  const g1 = ctx.createLinearGradient(0, Y(1), 0, Y(0.33));
  g1.addColorStop(0, l([250, 252, 255])); g1.addColorStop(0.35, l(PRATA)); g1.addColorStop(1, l([160, 170, 184]));
  ctx.fillStyle = g1; corpo(); ctx.fill();
  ctx.save(); corpo(); ctx.clip();
  const g2 = ctx.createLinearGradient(0, Y(0.62), 0, Y(0.33)); g2.addColorStop(0, l([38, 92, 196])); g2.addColorStop(1, l([16, 48, 120]));
  ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(X(0), Y(0.62)); ctx.lineTo(X(0.2), Y(0.62)); ctx.lineTo(X(0.27), Y(0.74)); ctx.lineTo(X(0.36), Y(0.74)); ctx.lineTo(X(0.42), Y(0.62)); ctx.lineTo(X(1), Y(0.62)); ctx.lineTo(X(1), Y(0.33)); ctx.lineTo(X(0), Y(0.33)); ctx.fill();
  ctx.fillStyle = l([255, 255, 255], 0.75); ctx.fillRect(X(1), Y(0.635), LL * 0.58, 0.7 * u);
  ctx.fillStyle = l([60, 70, 86], 0.34); for (let f = 0.44; f < 0.8; f += 0.045) ctx.fillRect(X(f), Y(0.86), 0.7 * u, A * 0.21);
  ctx.fillStyle = l([92, 102, 118]); R(0.84, 0.93, 0.13, 0.2); ctx.fillStyle = l([44, 50, 60]); for (let i = 0; i < 6; i++) R(0.845, 0.915 - i * 0.031, 0.12, 0.013);
  ctx.fillStyle = l([255, 255, 255], 0.65); R(0, 1.02, 1, 0.022);
  ctx.restore();
  // nome, ventilador, chaminé, buzina e corrimão
  ctx.fillStyle = l([255, 255, 255]); ctx.font = `800 ${A * 0.25}px ${o.fonte}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('rumo', X(0.57), Y(0.475));
  ctx.font = `700 ${A * 0.105}px ${o.fonte}`; ctx.fillText('9042', X(0.155), Y(0.475));
  ctx.fillStyle = l([132, 142, 156]); R(0.4, 0.93, 0.13, 0.05); R(0.68, 0.92, 0.07, 0.04); ctx.fillStyle = l(FERRO); R(0.6, 0.955, 0.03, 0.075);
  ctx.strokeStyle = l([244, 246, 250]); ctx.lineWidth = 0.75 * u; ctx.beginPath(); ctx.moveTo(X(0.23), Y(0.47)); ctx.lineTo(X(0.98), Y(0.47));
  ctx.globalAlpha = 0.45; ctx.stroke(); ctx.globalAlpha = 1;
  // janelas da cabine
  const vidro = l([72, 118, 152]);
  ctx.fillStyle = vidro; ctx.beginPath(); ctx.moveTo(X(0.084), Y(0.74)); ctx.lineTo(X(0.094), Y(0.94)); ctx.lineTo(X(0.108), Y(0.94)); ctx.lineTo(X(0.104), Y(0.74)); ctx.fill();
  ctx.beginPath(); ctx.roundRect(X(0.158), Y(0.93), LL * 0.036, A * 0.18, 0.8 * u); ctx.roundRect(X(0.202), Y(0.93), LL * 0.034, A * 0.18, 0.8 * u); ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - noite)})`; ctx.fillRect(X(0.152), Y(0.92), LL * 0.008, A * 0.15); ctx.fillRect(X(0.196), Y(0.92), LL * 0.008, A * 0.15);
  // estrado, tanque, truques, limpa-trilhos
  ctx.fillStyle = l(ESTRADO); R(0.004, 0.335, 0.99, 0.085); ctx.fillStyle = l(AMARELO); R(0.004, 0.262, 0.99, 0.022);
  const g3 = ctx.createLinearGradient(0, Y(0.25), 0, Y(0.09)); g3.addColorStop(0, l([116, 126, 140])); g3.addColorStop(1, l([48, 54, 64]));
  ctx.fillStyle = g3; ctx.beginPath(); ctx.roundRect(X(0.63), Y(0.25), LL * 0.26, A * 0.15, 1.6 * u); ctx.fill();
  // truques de três eixos: rodas maiores, lateral longa, molas entre os eixos e cilindro de freio
  for (const meio of [0.195, 0.805]) {
    const cx = X(meio), r = 4.7 * u, e = 0.095 * LL, eixo = tr - r;
    for (const q of [-1, 0, 1]) roda(cx + q * e, r);
    const g = ctx.createLinearGradient(0, eixo - 3.6 * u, 0, eixo + 1.6 * u); g.addColorStop(0, l([116, 126, 140])); g.addColorStop(1, l([58, 64, 75]));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - e - 5.6 * u, eixo - 3.6 * u); ctx.lineTo(cx + e + 5.6 * u, eixo - 3.6 * u); ctx.lineTo(cx + e + 4.6 * u, eixo - 0.7 * u);
    for (const q of [1, 0, -1]) { ctx.lineTo(cx + q * e + 2.5 * u, eixo - 0.7 * u); ctx.lineTo(cx + q * e + 2.2 * u, eixo + 1.7 * u); ctx.lineTo(cx + q * e - 2.2 * u, eixo + 1.7 * u); ctx.lineTo(cx + q * e - 2.5 * u, eixo - 0.7 * u); }
    ctx.lineTo(cx - e - 4.6 * u, eixo - 0.7 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = l([150, 160, 174]); ctx.fillRect(cx - e - 5.6 * u, eixo - 3.6 * u, 2 * e + 11.2 * u, 0.6 * u);
    for (const q of [-0.5, 0.5]) { mola(cx + q * e - 1.5 * u, eixo - 2.8 * u, 1.7 * u, 3.6 * u); mola(cx + q * e + 1.5 * u, eixo - 2.8 * u, 1.7 * u, 3.6 * u); }
    ctx.fillStyle = l(AMARELO); ctx.fillRect(cx + e + 3.4 * u, eixo - 2.4 * u, 2.2 * u, 1.1 * u);
    for (const q of [-1, 0, 1]) rolamento(cx + q * e, eixo + 0.2 * u, 1.9 * u, r);
  }
  ctx.fillStyle = l([36, 40, 48]); ctx.beginPath(); ctx.moveTo(X(0.03), Y(0.26)); ctx.lineTo(X(-0.012), Y(0.2)); ctx.lineTo(X(-0.02), tr - 1.4 * u); ctx.lineTo(X(0.03), tr - 1.4 * u); ctx.fill();
  ctx.fillStyle = l(AMARELO); for (let i = 0; i < 3; i++) ctx.fillRect(X(0.024 - i * 0.014), Y(0.17), 1.3 * u, A * 0.09);

  // trilho da frente
  ctx.fillStyle = l([92, 82, 80]); ctx.fillRect(0, chao + 1.2 * u, W, 2 * u);
  ctx.fillStyle = l([226, 232, 240]); ctx.fillRect(0, chao - 0.3 * u, W, 1.6 * u);

  // ---------- o que tem luz própria ----------
  if (noite > 0.03) {
    ctx.fillStyle = `rgba(255,214,140,${0.95 * noite})`; ctx.beginPath(); ctx.roundRect(X(0.158), Y(0.93), LL * 0.036, A * 0.18, 0.8 * u); ctx.roundRect(X(0.202), Y(0.93), LL * 0.034, A * 0.18, 0.8 * u); ctx.fill();
    brilho(X(0.16), Y(0.84), 15 * u, [255, 206, 130], 0.4 * noite);
    const fx = X(0.02), fy = Y(0.6);
    const feixe = ctx.createLinearGradient(fx, 0, fx + 150 * u, 0); feixe.addColorStop(0, `rgba(255,240,200,${0.6 * noite})`); feixe.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = feixe; ctx.beginPath(); ctx.moveTo(fx, fy - 1.2 * u); ctx.lineTo(fx + 150 * u, fy - 12 * u); ctx.lineTo(fx + 150 * u, chao + 6 * u); ctx.lineTo(fx, fy + 1.6 * u); ctx.fill();
  }
  brilho(X(0.016), Y(0.6), (6 + 17 * noite) * u, [255, 244, 214], 0.55 + 0.45 * noite);
  ctx.fillStyle = '#fffdf4'; ctx.beginPath(); ctx.arc(X(0.02), Y(0.6), 1.35 * u, 0, 6.283); ctx.fill();

  // mato bem perto da câmera, borrado pela velocidade
  const VF = 1.75, passoF = 64 * u, df = andou * VF;
  for (let k = Math.floor(df / passoF) - 1; k * passoF - df < W + passoF; k++) {
    if (acaso(k + 70) < 0.35) continue;
    const x = k * passoF - df + acaso(k + 71) * 20 * u, lg = (24 + acaso(k + 72) * 34) * u, a = (3.5 + acaso(k + 73) * 4) * u;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, l([88, 132, 66], 0.85)); g.addColorStop(1, l([88, 132, 66], 0));
    ctx.save(); ctx.translate(x, H + 1 * u); ctx.scale(lg, a * 1.6); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore();
  }

  // calmaria atrás do texto, na cor do próprio céu
  const larg = W < 560 ? W * 0.8 : Math.min(W * 0.5, 520);
  ctx.save(); ctx.scale(1, (H * 0.6) / larg);
  const v = ctx.createRadialGradient(0, larg * 0.42, 0, 0, larg * 0.42, larg);
  const cv = claro && noite < 0.5 ? misturar(p.topo, [255, 255, 255], 0.5) : misturar(p.topo, [0, 0, 0], 0.25);
  v.addColorStop(0, cor(cv, 0.62)); v.addColorStop(0.55, cor(cv, 0.3)); v.addColorStop(1, cor(cv, 0));
  ctx.fillStyle = v; ctx.fillRect(0, 0, larg, larg * 1.42); ctx.restore();
}
