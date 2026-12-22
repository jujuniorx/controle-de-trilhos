/**
 * O operário da Rumo parado, de costas ou de frente, trabalhando: cada parte do corpo tem volume, o pano faz dobra e a
 * luz da solda pega no contorno de quem está na frente dela. Andando, quem desenha é o operarioPerfil.
 */
import type { RGB } from './cenaSaudacao';
import { fonte } from './fonte';
import { desenharMarcaRumo } from './logoRumo';
import { TOM, botinaDeCostas, calorNaRoupa, luzSolda, perna3, pincelDoCorpo, sombraNoChao } from './corpo';
import { acompanharPasso, clarearComSolda, desenharPerfil, jeitoDe } from './operarioPerfil';

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const misturar = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const cor = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const suave = (a: number, b: number, t: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
export interface PoseOperario {
  sx: number; piso: number; Hs: number; t: number; mq: (c: RGB) => RGB; parado: boolean;
  /** andando (0 parado, 1 andando) e a fase do passo */
  anda: number; passo: number;
  /** aonde vai cada mão (esquerda e direita dele; de costas, a esquerda fica à esquerda da tela) e quanto (0 a 1) */
  maoE: [number, number] | null; alcE: number;
  maoD: [number, number] | null; alcD: number;
  /** mão direita na frente do peito (segurando a espátula): o braço fica escondido atrás das costas */
  dPeito: number;
  /** curva o tronco para a frente (0 a 1), dobra os joelhos (0 a 1), desloca os ombros para o lado (-1 a 1) */
  curva: number; agacha: number; inclina: number;
  capacete: RGB;
  /** para os dois não respirarem no mesmo compasso */
  fase: number;
  /** trabalho a quente (patim e boleteiras): viseira e avental de raspa */
  quente?: boolean;
  /** visto de frente (operário do outro lado da linha, olhando para o trilho e para quem vê a tela) */
  frente?: boolean;
  /** nome de quem se desloca pela cena: com ele, anda de perfil em vez de escorregar de lado */
  quem?: string;
}

/** Dois segmentos (ombro, cotovelo, mão): devolve o cotovelo, dobrando para baixo. */
function cotovelo(ax: number, ay: number, bx: number, by: number, l1: number, l2: number, lado: number): [number, number] {
  const dx = bx - ax, dy = by - ay;
  const d = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, Math.hypot(dx, dy)));
  const a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const base = Math.atan2(dy, dx);
  return [ax + Math.cos(base + a * lado) * l1, ay + Math.sin(base + a * lado) * l1];
}

/**
 * Logo da Rumo como vai nas costas do uniforme: o logotipo oficial em branco e a frase embaixo.
 * (cx, base) é o meio da linha de base; larg é a largura do "rumo"; sy achata quando o corpo se curva.
 */
function desenharLogoRumo(ctx: CanvasRenderingContext2D, cx: number, base: number, larg: number, sy: number, tinta: string) {
  const tam = larg * 0.4;
  desenharMarcaRumo(ctx, cx, base, larg, tinta, sy);
  ctx.save();
  ctx.translate(cx, base);
  ctx.scale(1, sy);
  ctx.fillStyle = tinta;
  ctx.textBaseline = 'alphabetic';
  // "Somos o Brasil em movimento": só escreve quando dá para ler; menor que isso vira um fio
  const tf = tam * 0.21;
  if (tf >= 4.5) {
    ctx.font = `500 ${tf}px ${fonte('--font-barlow', 'Arial, Helvetica, sans-serif')}`;
    ctx.textAlign = 'center';
    ctx.globalAlpha *= 0.9;
    ctx.fillText('Somos o Brasil em movimento', 0, tam * 0.36);
  } else {
    ctx.globalAlpha *= 0.45;
    ctx.fillRect(-larg * 0.42, tam * 0.2, larg * 0.84, Math.max(0.6, tam * 0.06));
  }
  ctx.restore();
}

/** Operário: anda de perfil e trabalha de costas (ou de frente). A virada é curta e a cabeça vai primeiro. */
export function desenharOperario(ctx: CanvasRenderingContext2D, p: PoseOperario) {
  const J = jeitoDe(p.fase);
  p = { ...p, Hs: p.Hs * J.altura };
  let olha = 0;
  if (p.quem && !p.parado) {
    // o clarão incomoda: quem está perto vira o rosto para o outro lado até a solda acabar
    const perto = calorNaRoupa(p.sx), foge = perto > 0.12 ? (p.sx < luzSolda.x ? -0.9 : 0.9) : 0;
    const a = acompanharPasso(p.quem, p.sx, p.Hs, p.t, foge), k = Math.abs(a.vira);
    olha = a.olha;
    if (k > 0.5) return desenharPerfil(ctx, p, Math.sign(a.vira), (k - 0.5) * 2, a, J);
    if (k > 0.02) {
      ctx.save(); ctx.translate(p.sx, 0); ctx.scale(mix(1, 0.62, k * 2), 1); ctx.translate(-p.sx, 0);
      desenharParado(ctx, p, olha);
      ctx.restore();
      return;
    }
  }
  if (!p.parado) {
    const livre = p.alcE < 0.05 && p.alcD < 0.05 && p.anda < 0.05 && p.dPeito < 0.5;
    if (livre) {
      // parado e de mãos livres: de tempos em tempos olha em volta, ajeita o capacete ou põe as mãos na cintura
      const ciclo = 7.5 + (p.fase % 1) * 4, tt = p.t + p.fase * 7, k = tt % ciclo, gesto = Math.floor(tt / ciclo) % 3;
      const vem = suave(0, 0.5, k) * (1 - suave(1.7, 2.3, k));
      if (gesto === 0) olha = Math.sin((Math.min(k, 3.2) / 3.2) * Math.PI * 2) * suave(0, 0.3, k);
      else if (gesto === 1) p = { ...p, maoD: [p.sx + p.Hs * 0.085, p.piso - p.Hs * (0.905 + 0.008 * Math.sin(p.t * 9))], alcD: vem };
      else p = { ...p, maoE: [p.sx - p.Hs * 0.1, p.piso - p.Hs * 0.47], maoD: [p.sx + p.Hs * 0.1, p.piso - p.Hs * 0.47], alcE: vem, alcD: vem };
    } else if (p.inclina === 0) {
      // mão longe do corpo ou no alto: o corpo pende para o lado dela e o joelho dobra antes da força
      const f = Math.max(p.alcE, p.alcD), alvo = p.alcD >= p.alcE ? p.maoD : p.maoE;
      if (alvo && f > 0.02) p = { ...p, inclina: Math.max(-0.4, Math.min(0.4, (alvo[0] - p.sx) / p.Hs)) * f, agacha: p.agacha + 0.1 * Math.sin(Math.PI * f) + 0.03 * f };
    }
  }
  desenharParado(ctx, p, olha);
}

/**
 * Operário da Rumo visto de costas (como nas fotos do estaleiro): capacete com abafador 3M creme dos dois lados,
 * camisa azul-marinho de manga curta e calça com uma faixa refletiva no joelho, luvas e botinas pretas. Nas costas, a
 * logo grande com a frase e a faixa atravessada logo abaixo; na frente, uma faixa só, descendo do ombro direito dele
 * até a barra, e "rumo" pequeno no bolso do outro lado. Braços de fora e óculos 3M Solus 1000. Cada mão pode ir até um alvo; o tronco curva para
 * a frente (para dentro da tela), os joelhos dobram e os ombros pendem para o lado do alvo.
 */
function desenharParado(ctx: CanvasRenderingContext2D, p: PoseOperario, olha: number) {
  const { sx, piso, Hs, t, mq } = p, J = jeitoDe(p.fase);
  const calor = calorNaRoupa(sx), contra = p.frente ? 0 : calor; // de costas para nós, a solda está atrás dele: contraluz
  const B = pincelDoCorpo(ctx, Hs, mq, contra);
  const { tubo, faixaRefletiva, luva, dobraDePano, capacete, abafador } = B;
  const azulSombra = cor(mq(TOM.azulS)), pele = cor(mq(J.pele)), peleSombra = cor(mq(J.sombra)), branco = cor(mq([236, 238, 242]));

  const vivo = p.parado ? 0 : 1;
  const balanca = Math.sin(t * 0.42 + p.fase);
  const peso = Math.sign(balanca) * Math.abs(balanca) ** 0.5 * vivo * (1 - p.anda); // fica um tempo em cada perna
  const respira = Math.sin(t * 1.7 + p.fase) * Hs * 0.003 * vivo;
  const sobe = Math.abs(Math.cos(p.passo)) * p.anda * Hs * 0.01;
  // de costas, o passo aparece como um pé subindo de cada vez
  const peE: [number, number] = [sx - Hs * 0.058 - p.agacha * Hs * 0.03, piso - Math.max(0, Math.sin(p.passo)) * p.anda * Hs * 0.035];
  const peD: [number, number] = [sx + Hs * 0.058 + p.agacha * Hs * 0.03, piso - Math.max(0, -Math.sin(p.passo)) * p.anda * Hs * 0.035];
  const qx = sx + peso * Hs * 0.016 + p.inclina * Hs * 0.015;
  const qy = piso - Hs * 0.5 + p.agacha * Hs * 0.15 + Math.abs(peso) * Hs * 0.003 - sobe;
  const hT = Hs * 0.3 * (1 - 0.45 * p.curva); // o tronco encurta quando se curva para dentro da tela
  const ox = qx + p.inclina * Hs * 0.06, oy = qy - hT + respira;
  const cab: [number, number] = [ox + p.inclina * Hs * 0.02 + olha * Hs * 0.01, oy - Hs * 0.1 * (1 - 0.7 * p.curva)];

  // sombra no chão: mole embaixo dos pés; na solda, comprida, vindo na nossa direção
  sombraNoChao(ctx, sx, piso, Hs, contra);

  // avental de raspa visto de costas: o couro é mais largo que o quadril e aparece atrás das pernas, da cintura até
  // os joelhos (as pernas são desenhadas por cima)
  if (p.quente && !p.frente) {
    const yC = qy + Hs * 0.06, yJ = qy + Hs * 0.29, la = Hs * 0.1;
    const g = ctx.createLinearGradient(0, yC, 0, yJ);
    g.addColorStop(0, cor(mq([132, 90, 54]))); g.addColorStop(1, cor(mq([104, 70, 40])));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(qx - la * 1.22, yC); ctx.lineTo(qx + la * 1.22, yC); ctx.lineTo(qx + la * 1.45, yJ);
    ctx.quadraticCurveTo(qx, yJ + Hs * 0.025, qx - la * 1.45, yJ); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = cor(mq([80, 54, 30])); ctx.lineWidth = Math.max(1, Hs * 0.006); ctx.stroke();
  }
  // pernas: calça azul-marinho com uma faixa no joelho e botina preta (vista pelo calcanhar)
  const perna = Hs * 0.2232;
  for (const [lado, pe] of [[-1, peE], [1, peD]] as [number, [number, number]][]) {
    const q: [number, number] = [qx + lado * Hs * 0.05, qy];
    const tor: [number, number] = [pe[0], pe[1] - Hs * 0.055];
    const jo = cotovelo(q[0], q[1], tor[0], tor[1], perna, perna, lado < 0 ? 1 : -1);
    perna3(B, q, jo, tor, lado > 0, Hs);
    botinaDeCostas(ctx, pe, Hs, mq, !!p.frente, contra);
  }

  // braços: cada mão vai até o alvo; o cotovelo dobra para fora e para baixo
  const L1 = Hs * 0.165, L2 = Hs * 0.165;
  const braco = (lado: number, alvo: [number, number] | null, alc: number) => {
    const om: [number, number] = [ox + lado * Hs * 0.108, oy + Hs * 0.028];
    const livre: [number, number] = [om[0] + lado * Hs * 0.018, om[1] + Hs * 0.324 - p.anda * Math.abs(Math.sin(p.passo)) * Hs * 0.012];
    const a = alvo ?? livre;
    const mao: [number, number] = [mix(livre[0], a[0], alc), mix(livre[1], a[1], alc)];
    const c1 = cotovelo(om[0], om[1], mao[0], mao[1], L1, L2, 1), c2 = cotovelo(om[0], om[1], mao[0], mao[1], L1, L2, -1);
    const nota = (c: [number, number]) => c[1] + lado * (c[0] - om[0]) * 0.25;
    const cot = nota(c1) >= nota(c2) ? c1 : c2;
    // antebraço de fora, mais fino no punho; por cima, a manga curta e larga com a faixa perto da barra
    const barra: [number, number] = [mix(om[0], cot[0], 0.8), mix(om[1], cot[1], 0.8)];
    tubo([mix(om[0], cot[0], 0.6), mix(om[1], cot[1], 0.6)], cot, 0.05, 0.047, lado < 0 ? J.pele : J.sombra);
    tubo(cot, mao, 0.049, 0.034, lado < 0 ? J.pele : J.sombra);
    tubo(om, barra, 0.082, 0.078, lado < 0 ? TOM.azul : TOM.azulM, false);
    dobraDePano([om[0], om[1] + Hs * 0.02], [barra[0] - lado * Hs * 0.02, barra[1]], 0.02 * lado);
    faixaRefletiva(om, cot, 0.6, 0.079);
    luva(mao, Math.atan2(mao[1] - cot[1], mao[0] - cot[0]));
  };
  // mão direita no peito (espátula): o braço passa por trás das costas, então vem antes do tronco
  if (p.dPeito > 0.5) braco(1, p.maoD, p.alcD);

  // tronco: camisa solta por cima da calça, mais larga nos ombros
  const lo = Hs * 0.125, lq = Hs * 0.1, barra = qy + Hs * 0.085;
  const corpo = new Path2D();
  corpo.moveTo(ox - lo * 0.62, oy - Hs * 0.014);
  corpo.quadraticCurveTo(ox - lo * 1.02, oy - Hs * 0.012, ox - lo, oy + Hs * 0.045);
  corpo.lineTo(qx - lq * 1.04, barra);
  corpo.quadraticCurveTo(qx, barra + Hs * 0.012, qx + lq * 1.04, barra);
  corpo.lineTo(ox + lo, oy + Hs * 0.045);
  corpo.quadraticCurveTo(ox + lo * 1.02, oy - Hs * 0.012, ox + lo * 0.62, oy - Hs * 0.014);
  corpo.closePath();
  ctx.lineWidth = Math.max(0.7, Hs * 0.004); ctx.strokeStyle = 'rgba(4,6,16,.55)'; ctx.stroke(corpo);
  const gC = ctx.createLinearGradient(ox - lo, 0, ox + lo, 0);
  B.volume(gC, TOM.azul, true);
  ctx.fillStyle = gC; ctx.fill(corpo);
  ctx.save(); ctx.clip(corpo);
  const yTronco = (f: number) => mix(oy, barra, f);
  // o peito pega luz em cima e escurece na cintura; a coluna faz um sulco de leve
  const gV = ctx.createLinearGradient(0, oy, 0, barra); gV.addColorStop(0, 'rgba(190,206,255,.17)'); gV.addColorStop(0.35, 'rgba(120,140,220,0)'); gV.addColorStop(0.75, 'rgba(0,0,10,.2)'); gV.addColorStop(1, 'rgba(0,0,10,.36)');
  ctx.fillStyle = gV; ctx.fillRect(ox - lo * 1.4, oy - Hs * 0.03, lo * 2.8, barra - oy + Hs * 0.06);
  // pala, e as dobras: das axilas para dentro, na lombar e puxando para o lado do braço que trabalha
  ctx.strokeStyle = 'rgba(2,4,16,.4)'; ctx.lineWidth = Math.max(0.6, Hs * 0.003);
  ctx.beginPath(); ctx.moveTo(ox - lo, yTronco(0.13)); ctx.quadraticCurveTo(ox, yTronco(0.165), ox + lo, yTronco(0.13)); ctx.stroke();
  const puxa = (p.alcD - p.alcE) * 0.03 * Hs;
  for (const l of [-1, 1]) {
    dobraDePano([ox + l * lo * 0.96, yTronco(0.2)], [ox + l * lo * 0.62 + puxa, yTronco(0.3)], 0.012 * l);
    dobraDePano([ox + l * lo * 0.92, yTronco(0.36)], [qx + l * lq * 0.6, yTronco(0.62)], 0.016 * l);
    dobraDePano([qx + l * lq * 0.98, yTronco(0.66)], [qx + l * lq * 0.45 + puxa, yTronco(0.76)], -0.014 * l);
    dobraDePano([qx + l * lq * 0.9, yTronco(0.86)], [qx + l * lq * 0.36, yTronco(0.97)], -0.01 * l);
  }
  const hf = Hs * 0.034 * (1 - 0.3 * p.curva);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(qx - lq * 1.2, barra - Hs * 0.012, lq * 2.4, Hs * 0.012); // barra da camisa
  if (p.frente) {
    // de frente: abertura curta com botões, uma faixa só do lado direito dele e o bolso com a logo do outro
    ctx.strokeStyle = azulSombra; ctx.lineWidth = Math.max(1, Hs * 0.005);
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(mix(ox, qx, 0.3), yTronco(0.3)); ctx.stroke();
    const x0 = ox - lo * 0.56, x1 = qx - lq * 0.56;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = B.lima; ctx.lineWidth = Hs * 0.036;
    ctx.beginPath(); ctx.moveTo(x0, oy - Hs * 0.02); ctx.lineTo(x1, barra + Hs * 0.01); ctx.stroke();
    ctx.strokeStyle = B.prata; ctx.lineWidth = Math.max(1, Hs * 0.015);
    ctx.beginPath(); ctx.moveTo(x0, oy - Hs * 0.02); ctx.lineTo(x1, barra + Hs * 0.01); ctx.stroke();
    ctx.lineCap = 'round';
    const bx = mix(ox, qx, 0.3) + lo * 0.5, by = yTronco(0.27), bl = lo * 0.66;
    ctx.strokeStyle = azulSombra; ctx.lineWidth = Math.max(0.8, Hs * 0.004);
    ctx.beginPath(); ctx.roundRect(bx - bl / 2, by, bl, Hs * 0.075 * (1 - 0.45 * p.curva), Hs * 0.006); ctx.stroke();
    desenharMarcaRumo(ctx, bx, by + Hs * 0.042 * (1 - 0.45 * p.curva), bl * 0.76, branco, 1 - 0.45 * p.curva);
  } else {
    // de costas: a logo grande, a frase e a faixa atravessada logo abaixo
    desenharLogoRumo(ctx, (ox + qx) / 2 + (ox - qx) * 0.35, yTronco(0.32), lo * 1.26, 1 - 0.45 * p.curva, branco);
    const yf = yTronco(0.47);
    B.faixaDoTronco(ox - lo * 1.2, yf, lo * 2.4, hf);
  }
  if (p.quente) {
    // avental de raspa (couro): de frente cobre do peito aos joelhos; de costas aparecem as tiras cruzadas
    const couro = ctx.createLinearGradient(ox - lo, 0, ox + lo, 0); B.volume(couro, [138, 98, 62], true);
    const couroS = cor(mq([112, 76, 44]));
    if (p.frente) {
      ctx.fillStyle = couro;
      ctx.beginPath(); ctx.moveTo(ox - lo * 0.55, yTronco(0.18)); ctx.lineTo(ox + lo * 0.55, yTronco(0.18)); ctx.lineTo(qx + lq * 1.15, barra + Hs * 0.2); ctx.lineTo(qx - lq * 1.15, barra + Hs * 0.2); ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = couroS; ctx.lineWidth = Hs * 0.016; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(ox - lo * 0.75, oy + Hs * 0.01); ctx.lineTo(qx + lq * 0.7, yTronco(0.78)); ctx.moveTo(ox + lo * 0.75, oy + Hs * 0.01); ctx.lineTo(qx - lq * 0.7, yTronco(0.78)); ctx.stroke();
      ctx.lineCap = 'round';
    }
  }
  if (p.frente) clarearComSolda(ctx, sx, Hs, ox - lo * 1.1, ox + lo * 1.1, oy - Hs * 0.03, barra + Hs * 0.03);
  ctx.restore();
  // gola: virada para baixo; de frente abre em "V"
  ctx.fillStyle = azulSombra;
  ctx.beginPath(); ctx.ellipse(ox, oy - Hs * 0.008, Hs * 0.05, Hs * 0.017, 0, 0, 6.283); ctx.fill();
  if (p.frente) {
    ctx.fillStyle = peleSombra;
    ctx.beginPath(); ctx.moveTo(ox - Hs * 0.03, oy - Hs * 0.012); ctx.lineTo(ox + Hs * 0.03, oy - Hs * 0.012); ctx.lineTo(ox, oy + Hs * 0.034); ctx.fill();
    ctx.fillStyle = cor(mq(TOM.azulL));
    for (const lado of [-1, 1]) { ctx.beginPath(); ctx.moveTo(ox + lado * Hs * 0.05, oy - Hs * 0.014); ctx.lineTo(ox + lado * Hs * 0.026, oy - Hs * 0.018); ctx.lineTo(ox + lado * Hs * 0.004, oy + Hs * 0.034); ctx.lineTo(ox + lado * Hs * 0.034, oy + Hs * 0.026); ctx.fill(); }
  } else {
    const gg = ctx.createLinearGradient(ox - Hs * 0.044, 0, ox + Hs * 0.044, 0); B.volume(gg, TOM.azul, true); ctx.fillStyle = gg;
    ctx.beginPath(); ctx.roundRect(ox - Hs * 0.044, oy - Hs * 0.022, Hs * 0.088, Hs * 0.026, Hs * 0.01); ctx.fill();
  }

  // cabeça vista de trás: nuca, cabelo curto, abafador creme dos dois lados e o capacete com aba
  const cx = cab[0], cy = cab[1];
  // pescoço com volume e a sombra do capacete em cima dele
  const hP = Math.max(Hs * 0.02, oy - cy);
  const gP = ctx.createLinearGradient(cx - Hs * 0.034, 0, cx + Hs * 0.034, 0); B.volume(gP, p.frente ? J.sombra : misturar(J.pele, J.sombra, 0.5), true);
  ctx.fillStyle = gP; ctx.beginPath(); ctx.roundRect(cx - Hs * 0.034, cy + Hs * 0.01, Hs * 0.068, hP, Hs * 0.014); ctx.fill();
  if (!p.frente) {
    // de costas a cabeça é cabelo: só um dedo de nuca aparece, com o corte à máquina sumindo na pele
    const gN = ctx.createLinearGradient(0, cy, 0, cy + Hs * 0.066); gN.addColorStop(0, cor(mq(misturar(J.cabelo, [0, 0, 0], 0.35)))); gN.addColorStop(0.5, cor(mq(J.cabelo))); gN.addColorStop(1, cor(mq(misturar(J.cabelo, J.sombra, 0.75))));
    ctx.fillStyle = gN; ctx.beginPath(); ctx.moveTo(cx - Hs * 0.05, cy - Hs * 0.02); ctx.lineTo(cx + Hs * 0.05, cy - Hs * 0.02); ctx.quadraticCurveTo(cx + Hs * 0.05, cy + Hs * 0.044, cx + Hs * 0.03, cy + Hs * 0.056); ctx.quadraticCurveTo(cx, cy + Hs * 0.068, cx - Hs * 0.03, cy + Hs * 0.056); ctx.quadraticCurveTo(cx - Hs * 0.05, cy + Hs * 0.044, cx - Hs * 0.05, cy - Hs * 0.02); ctx.fill();
    // tira de trás do capacete, com a catraca
    ctx.strokeStyle = cor(mq([34, 36, 42])); ctx.lineWidth = Math.max(0.9, Hs * 0.011); ctx.beginPath(); ctx.moveTo(cx - Hs * 0.048, cy + Hs * 0.004); ctx.quadraticCurveTo(cx, cy + Hs * 0.034, cx + Hs * 0.048, cy + Hs * 0.004); ctx.stroke();
    ctx.fillStyle = cor(mq([52, 54, 62])); ctx.beginPath(); ctx.roundRect(cx - Hs * 0.012, cy + Hs * 0.01, Hs * 0.024, Hs * 0.016, Hs * 0.005); ctx.fill();
  }
  for (const lado of [-1, 1]) abafador(cx + lado * Hs * 0.056 - olha * Hs * (lado === Math.sign(olha) ? 0.004 : 0.016), cy + Hs * 0.012, lado, cy - Hs * 0.024);
  if (!p.frente && Math.abs(olha) > 0.35) { // virando a cabeça, aparece a ponta do rosto
    ctx.fillStyle = pele; ctx.beginPath(); ctx.ellipse(cx + olha * Hs * 0.05, cy + Hs * 0.022, Hs * 0.014, Hs * 0.018, 0, 0, 6.283); ctx.fill();
  }
  if (p.frente) {
    // rosto de frente: pele, sobrancelhas, óculos de proteção e a boca
    const gF = ctx.createLinearGradient(cx - Hs * 0.046, cy - Hs * 0.02, cx + Hs * 0.046, cy + Hs * 0.05); gF.addColorStop(0, cor(mq(misturar(J.pele, [255, 236, 214], 0.22)))); gF.addColorStop(0.5, pele); gF.addColorStop(1, peleSombra);
    ctx.fillStyle = gF; ctx.beginPath(); ctx.moveTo(cx - Hs * 0.046, cy - Hs * 0.02); ctx.lineTo(cx + Hs * 0.046, cy - Hs * 0.02); ctx.quadraticCurveTo(cx + Hs * 0.048, cy + Hs * 0.036, cx + Hs * 0.026, cy + Hs * 0.056); ctx.quadraticCurveTo(cx, cy + Hs * 0.074, cx - Hs * 0.026, cy + Hs * 0.056); ctx.quadraticCurveTo(cx - Hs * 0.048, cy + Hs * 0.036, cx - Hs * 0.046, cy - Hs * 0.02); ctx.fill();
    // sombra da aba na testa e a do nariz
    const gT = ctx.createLinearGradient(0, cy - Hs * 0.02, 0, cy + Hs * 0.022); gT.addColorStop(0, 'rgba(20,8,4,.6)'); gT.addColorStop(1, 'rgba(20,8,4,0)'); ctx.fillStyle = gT; ctx.fillRect(cx - Hs * 0.045, cy - Hs * 0.02, Hs * 0.09, Hs * 0.042);
    ctx.fillStyle = 'rgba(40,14,6,.3)'; ctx.beginPath(); ctx.moveTo(cx + Hs * 0.002, cy + Hs * 0.016); ctx.lineTo(cx + Hs * 0.012, cy + Hs * 0.036); ctx.lineTo(cx - Hs * 0.002, cy + Hs * 0.037); ctx.fill();
    if (J.barba > 0) {
      ctx.fillStyle = cor(mq(J.cabelo), J.barba);
      ctx.beginPath(); ctx.ellipse(cx, cy + Hs * 0.014, Hs * 0.046, Hs * 0.05, 0, 0.35, Math.PI - 0.35); ctx.quadraticCurveTo(cx, cy + Hs * 0.026, cx + Hs * 0.043, cy + Hs * 0.031); ctx.fill();
      ctx.fillStyle = pele; ctx.beginPath(); ctx.ellipse(cx, cy + Hs * 0.034, Hs * 0.014, Hs * 0.005, 0, 0, 6.283); ctx.fill();
    }
    // óculos 3M Solus 1000: duas lentes incolores curvas numa ponte só, vedação preta em volta e haste preta e azul
    const yO = cy + Hs * 0.02;
    for (const lado of [-1, 1]) {
      ctx.fillStyle = cor(mq([40, 34, 32])); // olho e sobrancelha
      ctx.beginPath(); ctx.ellipse(cx + lado * Hs * 0.019, yO + Hs * 0.001, Hs * 0.006, Hs * 0.0045, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = cor(mq([30, 98, 196])); // ponta azul da haste, abraçando o lado do rosto
      ctx.beginPath(); ctx.moveTo(cx + lado * Hs * 0.038, yO - Hs * 0.013); ctx.lineTo(cx + lado * Hs * 0.05, yO - Hs * 0.009); ctx.lineTo(cx + lado * Hs * 0.05, yO - Hs * 0.001); ctx.lineTo(cx + lado * Hs * 0.039, yO + Hs * 0.004); ctx.fill();
      const lente = new Path2D();
      lente.moveTo(cx + lado * Hs * 0.004, yO - Hs * 0.01);
      lente.quadraticCurveTo(cx + lado * Hs * 0.022, yO - Hs * 0.017, cx + lado * Hs * 0.041, yO - Hs * 0.012);
      lente.quadraticCurveTo(cx + lado * Hs * 0.047, yO + Hs * 0.001, cx + lado * Hs * 0.036, yO + Hs * 0.008);
      lente.quadraticCurveTo(cx + lado * Hs * 0.017, yO + Hs * 0.014, cx + lado * Hs * 0.005, yO + Hs * 0.001);
      lente.closePath();
      ctx.fillStyle = 'rgba(206,232,244,.42)'; ctx.fill(lente);
      ctx.strokeStyle = cor(mq([24, 26, 32])); ctx.lineWidth = Math.max(0.8, Hs * 0.004); ctx.lineJoin = 'round'; ctx.stroke(lente);
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = Math.max(0.5, Hs * 0.003); // reflexo na lente
      ctx.beginPath(); ctx.moveTo(cx + lado * Hs * 0.024 - Hs * 0.006, yO + Hs * 0.005); ctx.lineTo(cx + lado * Hs * 0.024 + Hs * 0.003, yO - Hs * 0.008); ctx.stroke();
    }
    ctx.strokeStyle = cor(mq([24, 26, 32])); ctx.lineWidth = Math.max(0.9, Hs * 0.006);
    ctx.beginPath(); ctx.moveTo(cx - Hs * 0.006, yO - Hs * 0.01); ctx.quadraticCurveTo(cx, yO - Hs * 0.013, cx + Hs * 0.006, yO - Hs * 0.01); ctx.stroke(); // ponte
    ctx.fillStyle = peleSombra;
    ctx.fillRect(cx - Hs * 0.012, cy + Hs * 0.044, Hs * 0.024, Math.max(1, Hs * 0.004));
  }
  capacete(cx, cy, p.capacete, 0);
  if (p.quente) {
    // viseira presa no capacete: de frente, a tela transparente na frente do rosto; de costas, só as bordas dos lados
    ctx.fillStyle = 'rgba(200,225,235,.35)'; ctx.strokeStyle = 'rgba(40,44,50,.8)'; ctx.lineWidth = Math.max(1, Hs * 0.005);
    if (p.frente) {
      ctx.beginPath(); ctx.roundRect(cx - Hs * 0.058, cy - Hs * 0.022, Hs * 0.116, Hs * 0.085, Hs * 0.02); ctx.fill(); ctx.stroke();
    } else {
      for (const lado of [-1, 1]) { ctx.beginPath(); ctx.roundRect(cx + lado * Hs * 0.068 - Hs * 0.006, cy - Hs * 0.02, Hs * 0.012, Hs * 0.075, Hs * 0.004); ctx.fill(); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgb(40,42,46)';
    ctx.fillRect(cx - Hs * 0.074, cy - Hs * 0.03, Hs * 0.148, Math.max(1, Hs * 0.012));
  }

  // braço esquerdo e, se não estiver no peito, o direito: por cima das costas
  braco(-1, p.maoE, p.alcE);
  if (p.dPeito <= 0.5) braco(1, p.maoD, p.alcD);
}
