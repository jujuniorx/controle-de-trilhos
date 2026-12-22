/**
 * Locomotiva AC44i da Rumo vista de lado, com a frente à direita, na pintura prata e azul das fotos da 8290.
 * As medidas são em metros da máquina real (22,3 m por 4,7 m): x conta da frente para trás, y do boleto para cima.
 * É desenhada uma vez numa tela à parte e só redesenhada quando muda o tamanho ou a luz do dia; as rodas giram por fora.
 */
import { desenharMarcaRumo } from './logoRumo';

type RGB = [number, number, number];
type Tinta = (c: RGB, a?: number) => string;

export const COMPRIMENTO = 22.3;
export const ALTURA = 4.75;
/** Centro dos dois truques, distância entre eixos e raio da roda. */
export const TRUQUES = [4.75, 18.1];
export const ENTRE_EIXOS = 1.95;
export const RAIO_RODA = 0.52;
export const FAROL = { x: 1.26, y: 3.03 };
export const JANELAS = [[3.3, 0.62], [4.03, 0.92]] as const; // x da frente e largura
export const JANELA_Y = [3.52, 4.16] as const;

const PRATA: RGB = [203, 209, 216], AZUL: RGB = [24, 74, 158], AZUL_ESCURO: RGB = [17, 44, 104], CHASSI: RGB = [178, 186, 194], PRETO: RGB = [22, 25, 31], BRANCO: RGB = [250, 252, 255];

function pintar(c: CanvasRenderingContext2D, m: number, l: Tinta, fonte: string) {
  const X = (x: number) => (COMPRIMENTO - x) * m, Y = (y: number) => (ALTURA - y) * m;
  const ret = (x: number, y: number, larg: number, alt: number) => c.fillRect(X(x + larg), Y(y + alt), larg * m, alt * m);
  const forma = (pontos: number[][]) => { c.beginPath(); pontos.forEach(([x, y], i) => (i ? c.lineTo(X(x!), Y(y!)) : c.moveTo(X(x!), Y(y!)))); c.closePath(); };
  const degrade = (de: number, ate: number, cores: [number, string][]) => { const g = c.createLinearGradient(0, Y(de), 0, Y(ate)); for (const [k, s] of cores) g.addColorStop(k, s); return g; };
  const fino = (w: number) => Math.max(0.35, w * m);

  // ---------- por baixo do estrado: tanque, reservatórios de ar e truques ----------
  c.fillStyle = l(PRETO); ret(1.7, 1.2, 19, 0.5);
  c.fillStyle = degrade(1.5, 0.4, [[0, l([176, 184, 192])], [0.35, l([146, 154, 163])], [1, l([84, 92, 102])]]);
  forma([[7.9, 1.55], [15, 1.55], [15, 0.62], [14.7, 0.4], [8.2, 0.4], [7.9, 0.75]]); c.fill();
  c.fillStyle = l(PRETO, 0.8); ret(9.35, 0.92, 4.5, 0.75);
  for (const x of [9.5, 11.65]) {
    c.fillStyle = degrade(1.62, 0.98, [[0, l([150, 160, 170])], [0.3, l([240, 244, 248])], [0.6, l([168, 178, 188])], [1, l([92, 100, 112])]]);
    c.beginPath(); c.roundRect(X(x + 2), Y(1.62), 2 * m, 0.64 * m, 0.22 * m); c.fill();
    c.fillStyle = l([112, 120, 132], 0.8); ret(x + 0.3, 0.98, 0.07, 0.64); ret(x + 1.63, 0.98, 0.07, 0.64);
  }
  for (const meio of TRUQUES) {
    // lateral fundida clara, com as pontas subindo, as caixas de rolamento e as molas
    c.fillStyle = degrade(1.3, 0.4, [[0, l([206, 212, 218])], [0.5, l(CHASSI)], [1, l([112, 121, 132])]]);
    const e = ENTRE_EIXOS;
    forma([[meio - e - 0.95, 1.12], [meio - e - 0.3, 1.2], [meio - 0.75, 1.02], [meio - 0.4, 1.28], [meio + 0.4, 1.28], [meio + 0.75, 1.02], [meio + e + 0.3, 1.2], [meio + e + 0.95, 1.12],
      [meio + e + 0.8, 0.8], [meio + e + 0.42, 0.78], [meio + e + 0.36, 0.3], [meio + e - 0.36, 0.3], [meio + e - 0.45, 0.74], [meio + 0.45, 0.74], [meio + 0.36, 0.3], [meio - 0.36, 0.3], [meio - 0.45, 0.74],
      [meio - e + 0.45, 0.74], [meio - e + 0.36, 0.3], [meio - e - 0.36, 0.3], [meio - e - 0.42, 0.78], [meio - e - 0.8, 0.8]]);
    c.fill();
    c.fillStyle = l([236, 240, 244], 0.8); ret(meio - 0.4, 1.23, 0.8, 0.05);
    for (const q of [-1, 0, 1]) for (const lado of [-0.54, 0.54]) {
      const x = meio + q * e + lado;
      c.fillStyle = l(PRETO); ret(x - 0.12, 0.34, 0.24, 0.44);
      c.fillStyle = l([190, 198, 206]); for (let i = 0; i < 4; i++) ret(x - 0.12, 0.36 + i * 0.11, 0.24, 0.055);
    }
    // cilindro de freio nas pontas
    c.fillStyle = l([214, 220, 226]); for (const q of [-1, 1]) { c.beginPath(); c.roundRect(X(meio + q * (e + 0.55) + 0.32), Y(1.42), 0.64 * m, 0.26 * m, 0.1 * m); c.fill(); }
    c.fillStyle = l([70, 78, 90]); for (const q of [-0.5, 0.5]) { c.beginPath(); c.arc(X(meio + q * e), Y(0.95), 0.09 * m, 0, 6.283); c.fill(); }
  }

  // ---------- caixa: prata inteira, com os dois azuis por cima ----------
  const caixa = () => {
    c.beginPath();
    c.moveTo(X(1.2), Y(1.9)); c.lineTo(X(1.24), Y(3.3)); c.lineTo(X(1.32), Y(3.4)); // frente quase reta
    c.lineTo(X(2.72), Y(3.52)); // capô curto e alto
    c.lineTo(X(2.96), Y(4.4)); c.lineTo(X(3.2), Y(4.62)); // para-brisa em pé e quina do teto
    c.lineTo(X(5.35), Y(4.66)); c.lineTo(X(5.6), Y(4.5)); // teto da cabine
    c.lineTo(X(9.25), Y(4.42)); c.lineTo(X(9.3), Y(4.3)); // cabine elétrica
    c.lineTo(X(18.1), Y(4.26)); c.lineTo(X(21.6), Y(4.26)); c.lineTo(X(21.6), Y(1.9)); c.closePath();
  };
  c.fillStyle = degrade(4.6, 1.9, [[0, l([240, 243, 247])], [0.16, l(PRATA)], [0.6, l([190, 197, 206])], [1, l([160, 168, 179])]]);
  caixa(); c.fill();
  c.save(); caixa(); c.clip();
  const azul = degrade(4.4, 1.9, [[0, l([52, 110, 200])], [0.2, l(AZUL)], [0.75, l([20, 62, 138])], [1, l([16, 50, 116])]]);
  c.fillStyle = azul;
  // azul da frente: a lateral do capô curto, a curva por baixo da cabine e a faixa que corre junto do estrado até o fim
  c.beginPath(); c.moveTo(X(1.36), Y(1.9)); c.lineTo(X(1.36), Y(3.7)); c.lineTo(X(2.74), Y(3.7)); c.lineTo(X(2.78), Y(3.46));
  c.bezierCurveTo(X(3.6), Y(3.3), X(4.2), Y(2.72), X(5.7), Y(2.52)); c.bezierCurveTo(X(8), Y(2.3), X(14), Y(2.3), X(21.7), Y(2.24)); c.lineTo(X(21.7), Y(1.9)); c.closePath(); c.fill();
  // azul de trás: desce do teto em curva e vai afinando a faixa prata até o radiador
  c.beginPath(); c.moveTo(X(9.72), Y(4.8)); c.lineTo(X(9.72), Y(4.0)); c.bezierCurveTo(X(9.95), Y(3.35), X(10.8), Y(2.86), X(12.6), Y(2.7)); c.bezierCurveTo(X(15), Y(2.5), X(18), Y(2.44), X(21.7), Y(2.4)); c.lineTo(X(21.7), Y(4.8)); c.closePath(); c.fill();
  // portas e emendas da carroceria
  c.fillStyle = l(PRETO, 0.2); for (let x = 10.2; x < 18; x += 0.86) ret(x, 1.95, 0.035, 2.3);
  for (const x of [5.62, 6.35, 7.5, 9.2]) ret(x, 1.95, 0.04, 2.5);
  c.fillStyle = l(BRANCO, 0.4); ret(9.75, 4.18, 12, 0.05); ret(3.3, 4.56, 2.2, 0.06);
  c.restore();
  c.fillStyle = l([228, 232, 237]); ret(1.22, 1.95, 0.14, 1.34); // a face da frente é prata

  // venezianas do capô curto e da frente, em azul
  for (const x of [3.05, 4.15]) { c.fillStyle = l(AZUL_ESCURO); ret(x, 2.0, 0.85, 0.52); c.fillStyle = l([62, 116, 204]); for (let i = 0; i < 6; i++) ret(x + 0.03, 2.03 + i * 0.083, 0.79, 0.032); }
  c.fillStyle = l([206, 213, 221]); for (const x of [6.5, 8.0]) for (let i = 0; i < 4; i++) ret(x, 2.06 + i * 0.075, 0.42, 0.04);
  // grades da cabine elétrica e a tomada de ar do freio dinâmico
  for (const x of [6.55, 7.2, 7.95]) { c.fillStyle = l([238, 241, 245]); ret(x - 0.05, 3.42, 0.6, 0.86); c.fillStyle = l([34, 38, 46]); ret(x, 3.47, 0.5, 0.76); c.fillStyle = l([120, 128, 138], 0.7); for (let i = 1; i < 4; i++) ret(x + i * 0.125, 3.47, 0.025, 0.76); }
  c.fillStyle = l([14, 30, 70]); ret(9.9, 3.58, 0.92, 0.56);

  // radiador: aba larga no alto, grade inclinada por baixo e as frestas
  c.fillStyle = l([12, 28, 66]); forma([[17.9, 3.95], [21.75, 3.95], [21.45, 3.4], [18.2, 3.4]]); c.fill();
  c.fillStyle = l([40, 74, 140], 0.9); for (let i = 0; i < 9; i++) ret(18.35 + i * 0.36, 3.45, 0.05, 0.48);
  c.fillStyle = degrade(4.5, 3.95, [[0, l([74, 130, 214])], [0.4, l(AZUL)], [1, l(AZUL_ESCURO)]]);
  forma([[17.6, 4.42], [17.75, 4.52], [21.9, 4.52], [22.0, 4.42], [22.0, 4.05], [21.8, 3.93], [17.9, 3.93], [17.6, 4.1]]); c.fill();
  c.fillStyle = l([12, 30, 74]); for (let i = 0; i < 7; i++) ret(18.5 + i * 0.42, 2.5, 0.17, 0.72);
  // teto: escapamento, ventiladores e a buzina na cabine
  c.fillStyle = l([44, 50, 60]); ret(12.7, 4.26, 0.9, 0.2); ret(10.9, 4.26, 1.3, 0.1); ret(15, 4.26, 1.5, 0.09);
  c.fillStyle = l([214, 178, 92]); ret(3.7, 4.66, 0.5, 0.08); c.fillStyle = l([150, 158, 168]); ret(4.6, 4.66, 0.3, 0.07);

  // ---------- cabine: para-brisa, janela aberta, porta ----------
  const vidro = degrade(4.2, 3.5, [[0, l([64, 88, 108])], [0.5, l([110, 146, 166])], [1, l([48, 66, 84])]]);
  c.fillStyle = l([26, 30, 37]); forma([[2.78, 3.6], [3.04, 3.6], [3.18, 4.36], [2.99, 4.36]]); c.fill();
  c.fillStyle = l([112, 150, 172]); forma([[2.85, 3.67], [2.99, 3.67], [3.11, 4.29], [3.02, 4.29]]); c.fill();
  c.fillStyle = l([240, 243, 247]); c.beginPath(); c.roundRect(X(5.1), Y(JANELA_Y[1] + 0.07), 1.83 * m, 0.78 * m, 0.1 * m); c.fill();
  for (const [x, larg] of JANELAS) { c.fillStyle = l([28, 32, 40]); c.beginPath(); c.roundRect(X(x + larg), Y(JANELA_Y[1]), larg * m, (JANELA_Y[1] - JANELA_Y[0]) * m, 0.08 * m); c.fill(); c.fillStyle = vidro; ret(x + 0.06, JANELA_Y[0] + 0.06, larg - 0.12, JANELA_Y[1] - JANELA_Y[0] - 0.12); }
  c.fillStyle = l([28, 32, 40]); c.beginPath(); c.roundRect(X(6.12), Y(4.2), 0.34 * m, 0.74 * m, 0.1 * m); c.fill(); // vidro da porta

  // ---------- estrado: azul com a faixa branca, escada e limpa-trilhos ----------
  c.fillStyle = l(AZUL_ESCURO); ret(0.32, 1.58, 21.5, 0.36);
  c.fillStyle = l(BRANCO); ret(0.32, 1.72, 21.5, 0.13);
  c.fillStyle = degrade(1.75, 0.2, [[0, l([24, 62, 136])], [1, l([11, 26, 62])]]);
  forma([[0.34, 1.72], [2.1, 1.72], [2.0, 0.42], [1.2, 0.36], [0.95, 0.2], [0.38, 0.2], [0.34, 0.6]]); c.fill();
  forma([[20.7, 1.72], [22, 1.72], [22.1, 0.7], [21.9, 0.24], [21.2, 0.34], [20.85, 0.6]]); c.fill();
  c.fillStyle = l(PRETO); ret(1.12, 0.45, 0.62, 1.2); ret(21.0, 0.6, 0.5, 1.05);
  c.fillStyle = l([198, 206, 214]); for (let i = 0; i < 4; i++) ret(1.12, 0.48 + i * 0.3, 0.62, 0.055); for (let i = 0; i < 3; i++) ret(21.0, 0.66 + i * 0.32, 0.5, 0.05);
  c.fillStyle = l(PRETO); ret(-0.1, 0.78, 0.4, 0.26); // engate
  c.strokeStyle = l([206, 42, 38]); c.lineWidth = fino(0.07); c.beginPath(); c.moveTo(X(0.34), Y(1.4)); c.quadraticCurveTo(X(0.02), Y(0.9), X(0.28), Y(0.82)); c.stroke(); // mangueira de ar

  // ---------- corrimão: baixo atrás, sobe na altura da cabine elétrica ----------
  c.strokeStyle = l([15, 36, 88]); c.lineWidth = fino(0.075); c.lineJoin = 'round'; c.beginPath();
  c.moveTo(X(21.75), Y(1.94)); c.lineTo(X(21.75), Y(2.88)); c.lineTo(X(10.9), Y(2.94)); c.lineTo(X(10.35), Y(3.42)); c.lineTo(X(6.2), Y(3.42));
  for (let x = 20.2; x > 11; x -= 1.55) { c.moveTo(X(x), Y(1.94)); c.lineTo(X(x), Y(2.9)); }
  for (const x of [10.35, 9.2, 7.8, 6.3]) { c.moveTo(X(x), Y(1.94)); c.lineTo(X(x), Y(3.42)); }
  c.stroke();
  c.lineWidth = fino(0.05); c.beginPath(); c.moveTo(X(21.75), Y(2.42)); c.lineTo(X(10.35), Y(2.46)); c.moveTo(X(10.35), Y(2.95)); c.lineTo(X(6.3), Y(2.95)); c.moveTo(X(10.35), Y(2.46)); c.lineTo(X(6.3), Y(2.46)); c.stroke();
  // plataforma da frente: corrimão de prata e o farol auxiliar na caixa azul
  c.strokeStyle = l([214, 220, 227]); c.lineWidth = fino(0.07); c.beginPath(); c.moveTo(X(1.5), Y(0.7)); c.lineTo(X(1.42), Y(2.0)); c.moveTo(X(0.38), Y(1.94)); c.lineTo(X(0.4), Y(2.8)); c.lineTo(X(0.98), Y(2.84)); c.stroke();
  c.strokeStyle = l([20, 48, 112]); c.lineWidth = fino(0.09); c.beginPath(); c.moveTo(X(0.86), Y(1.94)); c.lineTo(X(0.86), Y(2.84)); c.stroke();
  c.fillStyle = l(AZUL_ESCURO); ret(0.42, 1.95, 0.4, 0.34); c.fillStyle = l([250, 250, 244]); c.beginPath(); c.ellipse(X(0.42), Y(2.13), 0.07 * m, 0.13 * m, 0, 0, 6.283); c.fill();
  c.fillStyle = l([34, 38, 46]); ret(1.17, 2.82, 0.14, 0.42); // faróis principais na face
  c.fillStyle = l([18, 21, 27]); ret(1.17, 2.44, 0.1, 0.26); // placa do número, de perfil

  // ---------- nomes e números ----------
  desenharMarcaRumo(c, X(13.75), Y(3.02), 3.5 * m, l(BRANCO));
  desenharMarcaRumo(c, X(2.12), Y(2.74), 1.25 * m, l(BRANCO));
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = l([26, 30, 38]); c.font = `800 ${0.42 * m}px ${fonte}`; c.fillText('8290', X(4.95), Y(3.2));
  c.fillStyle = l(BRANCO); c.font = `800 ${0.3 * m}px ${fonte}`; c.fillText('8290', X(17.1), Y(3.95));
}

let guardada: { chave: string; tela: HTMLCanvasElement } | null = null;

/** Desenha a máquina com o para-choque da frente em `frente` e o boleto em `trilho`; `m` é quantos pontos vale um metro. */
export function desenharLocomotiva(ctx: CanvasRenderingContext2D, frente: number, trilho: number, m: number, l: Tinta, fonte: string) {
  const escala = ctx.getTransform().a || 1, folga = 2;
  // enquanto a fonte não chega o nome sai com a reserva; quando ela fica pronta a chave muda e a máquina é refeita uma vez
  const fontePronta = document.fonts?.check?.(`800 20px ${fonte}`) ?? true;
  const chave = [fontePronta, m.toFixed(3), escala, l([255, 255, 255]), l([128, 128, 128]), fonte].join('|');
  if (guardada?.chave !== chave) {
    const tela = document.createElement('canvas');
    tela.width = Math.ceil((COMPRIMENTO * m + folga * 2) * escala); tela.height = Math.ceil((ALTURA * m + folga * 2) * escala);
    const c = tela.getContext('2d');
    if (!c) return;
    c.setTransform(escala, 0, 0, escala, folga * escala, folga * escala);
    pintar(c, m, l, fonte);
    guardada = { chave, tela };
  }
  const { tela } = guardada;
  ctx.drawImage(tela, frente - COMPRIMENTO * m - folga, trilho - ALTURA * m - folga, tela.width / escala, tela.height / escala);
}
