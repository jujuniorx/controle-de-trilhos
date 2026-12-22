'use client';

import { useEffect, useRef } from 'react';
import { ESTACOES_LINHA } from '@/lib/linhaProducao';
import { acompanharPasso, clarearComSolda, desenharPerfil, jeitoDe, luzSolda } from './operarioPerfil';
import { desenharMarcaRumo } from './logoRumo';
import { desenharSaudacao, noiteDoVapor, VAPOR } from '@/components/ui/cenaSaudacao';

/**
 * Cena da ferrovia em canvas, usada no fundo das telas.
 *
 * inicio (tela inicial, logins e abertura do app): o TLS saindo do estaleiro. O trilho longo corre sobre roletes
 *   na parte de baixo e só anda quando o soldador segura o joystick do painel Siemens. Na Schlatter ele fecha a
 *   portinhola, aperta a solda (a emenda centelha e recalca), abre a portinhola e raspa a borra com a espátula.
 *   Logo depois da máquina, o segundo operário deita a régua sobre a emenda e confere o alinhamento. Os dois
 *   aparecem de costas, com a logo da Rumo no uniforme. Atrás, o galpão com as luminárias.
 *   A primeira solda acontece junto com a solda do logo. ("abertura" é o nome antigo e cai aqui também.)
 * saudacao (topo de todos os setores): o trem da Rumo puxando o trilheiro, com a usina e a serra atrás e o céu da
 *   hora (ver cenaSaudacao.ts).
 *
 * No estaleiro as cores vêm das variáveis --cena-* do tema (app/temas.css); a saudação tem as próprias, para o claro e
 * para o escuro. Com "reduzir movimento" fica um quadro parado.
 * O desenho para quando a tela não está visível.
 */

type Modo = 'abertura' | 'saudacao' | 'inicio';
type RGB = [number, number, number];

const CHAVE_INTRO = 'ct_cena_intro';

export function CenaFerrovia({ modo, intro = 'auto' }: { modo: Modo; intro?: 'auto' | 'completa' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    return modo === 'saudacao' ? iniciarSaudacao(cv) : iniciarInicio(cv, intro);
  }, [modo, intro]);
  return <canvas ref={ref} className={`cena-ferrovia cena-${modo}`} aria-hidden="true" />;
}

// ---------- utilidades ----------

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const misturar = (c1: RGB, c2: RGB, t: number): RGB => [mix(c1[0], c2[0], t), mix(c1[1], c2[1], t), mix(c1[2], c2[2], t)];
const cor = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

function lerRGB(estilo: CSSStyleDeclaration, nome: string, padrao: RGB): RGB {
  const v = estilo.getPropertyValue(nome).trim();
  const n = v.split(/[\s,]+/).map(Number);
  return n.length >= 3 && n.every((x) => Number.isFinite(x)) ? [n[0], n[1], n[2]] : padrao;
}
function rgbDeCor(css: string, padrao: RGB): RGB {
  const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(css);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : padrao;
}
function reduzirMovimento() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Família de fonte para o canvas. O canvas não entende var(--...), então lê o valor da variável do tema
 * (a fonte carregada pelo Next) e cai para as genéricas se não houver.
 */
const fontesCache: Record<string, string> = {};
function fonte(variavel: '--font-barlow' | '--font-barlow-cond', reserva: string): string {
  if (fontesCache[variavel]) return fontesCache[variavel];
  let v = '';
  try { v = getComputedStyle(document.body).getPropertyValue(variavel).trim(); } catch { /* fora do navegador */ }
  fontesCache[variavel] = v ? `${v}, ${reserva}` : reserva;
  return fontesCache[variavel];
}

/**
 * Peso da cena conforme o aparelho. Começa completa; se os quadros demoram, desce um nível e fica nele até fechar o
 * app: menos pontos na tela, menos quadros por segundo e, no último, a cena parada.
 */
const NIVEIS = [
  { dpr: 9, intervalo: 0 },
  { dpr: 1.25, intervalo: 32 },
  { dpr: 1, intervalo: 48 },
  { dpr: 0.8, intervalo: 80 },
  { dpr: 1, intervalo: Infinity },
];
/** Saudação: o trem corre de lado e poucos quadros aparecem como tranco. Primeiro perde nitidez, só depois quadros. */
const NIVEIS_SAUDACAO: typeof NIVEIS = [
  { dpr: 9, intervalo: 0 },
  { dpr: 1.25, intervalo: 0 },
  { dpr: 1, intervalo: 0 },
  { dpr: 1, intervalo: 32 },
  { dpr: 1, intervalo: Infinity },
];
// Cada cena guarda o próprio nível: a entrada é muito mais pesada e não pode rebaixar a saudação.
const CHAVE_NIVEL = 'ct_cena_nivel';
const CHAVE_NIVEL_SAUDACAO = 'ct_saudacao_nivel';
function nivelInicial(chave: string, total: number): number {
  try {
    const salvo = Number(sessionStorage.getItem(chave));
    if (salvo > 0 && salvo < total) return salvo;
  } catch { /* sem armazenamento */ }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 2 || nav.connection?.saveData ? 1 : 0;
}

/** Laço de desenho com pausa quando a tela some, ajuste de tamanho e troca de tema. */
function laco(
  cv: HTMLCanvasElement,
  dprMax: number,
  aoMudarTema: () => void,
  quadro: (ctx: CanvasRenderingContext2D, W: number, H: number, t: number, dt: number) => void,
  niveis = NIVEIS,
  chave = CHAVE_NIVEL,
) {
  const ctx = cv.getContext('2d');
  if (!ctx) return () => {};
  const parado = reduzirMovimento();
  let W = 0;
  let H = 0;
  let visivel = true;
  let pedido = 0;
  let inicio = performance.now();
  let ultimo = inicio;
  let tParado = 0;
  let nivel = parado ? 0 : nivelInicial(chave, niveis.length);
  let desenhado = 0; // horário do último quadro desenhado
  let somaQuadros = 0, nQuadros = 0, lentas = 0, ignorar = 25; // os primeiros quadros são a página ainda carregando
  const marcarNivel = () => { if (chave === CHAVE_NIVEL && nivel >= 2) document.documentElement.setAttribute('data-leve', ''); };
  marcarNivel();

  // O tempo entre quadros do navegador conta tudo (conta, pintura e a própria tela), então serve de medida do aparelho.
  const avaliar = (ms: number) => {
    if (ignorar > 0) { ignorar--; return; }
    if (ms > 1000) return; // voltou de outra tela
    somaQuadros += ms; nQuadros++;
    if (nQuadros < 24 && somaQuadros < 1500) return;
    const media = somaQuadros / nQuadros;
    somaQuadros = 0; nQuadros = 0;
    // para parar a cena de vez (último nível), só se nem no mais leve a tela responde
    if (media <= (nivel === niveis.length - 2 ? 50 : 30) || nivel >= niveis.length - 1) { lentas = 0; return; }
    // uma lentidão passageira (outra aba, a página carregando) não rebaixa: precisa de duas medições ruins seguidas
    if (++lentas < 2) return;
    lentas = 0;
    nivel++;
    ignorar = 6;
    try { sessionStorage.setItem(chave, String(nivel)); } catch { /* idem */ }
    marcarNivel();
    medir();
  };

  const medir = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, dprMax, niveis[nivel].dpr);
    if (cv.clientWidth === W && cv.clientHeight === H && cv.width === Math.max(1, Math.round(W * dpr))) return;
    W = cv.clientWidth;
    H = cv.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // mudar o tamanho do canvas apaga o desenho: redesenha na hora, sem esperar o próximo quadro (senão a cena pisca)
    if (parado) desenharUma();
    else if (W > 0 && H > 0) quadro(ctx, W, H, Math.max(0, (ultimo - inicio) / 1000), 0);
  };
  const passo = (agora: number) => {
    pedido = 0;
    // O horário do quadro pode vir um pouco antes do relógio lido ao começar: sem o mínimo em 0, o tempo negativo
    // dava raio negativo num brilho, o desenho parava com erro e a cena congelava sem a máquina e os operários.
    avaliar(agora - ultimo);
    ultimo = agora;
    const { intervalo } = niveis[nivel];
    if (intervalo === Infinity) return; // aparelho muito fraco: fica o último desenho
    if (agora - desenhado < intervalo - 4) {
      if (visivel && !parado) pedido = requestAnimationFrame(passo);
      return;
    }
    const dt = Math.max(0, Math.min(0.09, (agora - desenhado) / 1000));
    desenhado = agora;
    // O próximo quadro é pedido antes de desenhar: um erro num quadro não congela a cena.
    if (visivel && !parado) pedido = requestAnimationFrame(passo);
    if (W > 0 && H > 0) quadro(ctx, W, H, Math.max(0, (agora - inicio) / 1000), dt);
  };
  // Quadro único (movimento reduzido): a cena já pronta, como no fim da abertura.
  const desenharUma = () => {
    if (W > 0 && H > 0) quadro(ctx, W, H, 6 + tParado, 0);
  };
  const retomar = () => {
    if (parado) return desenharUma();
    if (!pedido && visivel) {
      ultimo = desenhado = performance.now();
      ignorar = Math.max(ignorar, 3);
      pedido = requestAnimationFrame(passo);
    }
  };

  const ro = new ResizeObserver(medir);
  ro.observe(cv);
  const io = new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting && !document.hidden;
    if (visivel) retomar();
  });
  io.observe(cv);
  const aoOcultar = () => {
    visivel = !document.hidden;
    if (visivel) retomar();
  };
  document.addEventListener('visibilitychange', aoOcultar);
  const mo = new MutationObserver(() => {
    aoMudarTema();
    if (parado) desenharUma();
    else if (niveis[nivel].intervalo === Infinity && W > 0 && H > 0) quadro(ctx, W, H, Math.max(0, (ultimo - inicio) / 1000), 0);
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema', 'class'] });

  medir();
  retomar();
  return {
    reiniciar: () => {
      inicio = performance.now();
    },
    parar: () => {
      cancelAnimationFrame(pedido);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', aoOcultar);
    },
  };
}

/** Faíscas de solda saindo da emenda dos trilhos do logo, desenhadas no mesmo canvas. */
interface Faisca { x: number; y: number; vx: number; vy: number; v: number; clarao?: boolean; quicou?: number }
function soldarLogo(cv: HTMLCanvasElement, faiscas: Faisca[]) {
  const raiz = cv.closest('main, section, .abertura') ?? document;
  const logo = raiz.querySelector('.logo-animada');
  if (!logo) return;
  const r = logo.getBoundingClientRect();
  const c = cv.getBoundingClientRect();
  if (!r.width) return;
  // Trilhos do logo em y = 15 e 41 na caixa de 56; a emenda fica no meio (x = 28).
  for (const yRel of [15 / 56, 41 / 56]) {
    const x = r.left - c.left + r.width / 2;
    const y = r.top - c.top + r.height * yRel;
    faiscas.push({ x, y, vx: 0, vy: 0, v: 1, clarao: true });
    for (let i = 0; i < 16; i++) {
      // Faíscas saem para os lados e para cima, caem com a gravidade e apagam piscando.
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 3.0;
      const v = 120 + Math.random() * 260;
      faiscas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, v: 0.45 + Math.random() * 0.55 });
    }
  }
}
function desenharFaiscas(ctx: CanvasRenderingContext2D, faiscas: Faisca[], dt: number, H: number, chao = Infinity) {
  for (const s of faiscas) {
    if (s.clarao) { s.v -= dt * 2.6; continue; }
    s.vy += 820 * dt;
    s.vx *= 1 - dt * 0.8;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.v -= dt * (s.quicou ? 1.7 : 1.05);
    // bate no piso, quica baixinho e sai rolando até apagar
    const piso = chao + ((s.x * 7.3) % 9 + 9) % 9;
    if (s.y > piso && s.vy > 0) {
      s.y = piso; s.quicou = (s.quicou ?? 0) + 1;
      s.vy *= s.quicou > 2 ? 0 : -(0.26 + ((s.x * 3.1) % 1 + 1) % 1 * 0.2); s.vx *= 0.66;
    }
  }
  for (let i = faiscas.length - 1; i >= 0; i--) if (faiscas[i].v <= 0 || faiscas[i].y > H) faiscas.splice(i, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const s of faiscas) {
    if (!s.clarao) continue;
    // Clarão da solda: branco no centro, laranja em volta, some rápido.
    const r = 10 + (1 - s.v) * 26;
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
    g.addColorStop(0, `rgba(255,255,240,${0.95 * s.v})`);
    g.addColorStop(0.35, `rgba(255,190,90,${0.6 * s.v})`);
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.283); ctx.fill();
  }
  // As faíscas são desenhadas em cinco grupos por idade (branco-amarelado, laranja, vermelho): um traço só por grupo, em
  // vez de dois por faísca, é o que mais alivia a cena na hora da solda.
  const GRUPOS = 5;
  for (let k = 0; k < GRUPOS; k++) {
    const v = (k + 0.5) / GRUPOS, g = Math.round(110 + 140 * v), b = Math.round(40 + 120 * Math.max(0, v - 0.6)), a = Math.min(1, v * 1.4) * 0.85;
    let tem = false;
    ctx.beginPath();
    for (const s of faiscas) {
      if (s.clarao || Math.min(GRUPOS - 1, Math.floor(s.v * GRUPOS)) !== k) continue;
      tem = true; ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.018 - 0.4, s.y - s.vy * 0.018);
    }
    if (!tem) continue;
    ctx.strokeStyle = `rgba(255,${Math.round(g * 0.7)},40,${a * 0.25})`; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.strokeStyle = `rgba(255,${g},${b},${a})`; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.restore();
}

// ---------- cores da cena (variáveis --cena-* de app/temas.css) ----------

interface PaletaAbertura {
  ceuTopo: RGB; ceuHorizonte: RGB; neblina: RGB; brita: RGB; britaPerto: RGB; dorm: RGB;
  aco: RGB; acoLado: RGB; farol: RGB; poste: RGB; sinal1: RGB; sinal2: RGB; estrelas: number;
}

function paletaAbertura(el: Element): PaletaAbertura {
  const e = getComputedStyle(el);
  return {
    ceuTopo: lerRGB(e, '--cena-ceu-topo', [5, 9, 18]),
    ceuHorizonte: lerRGB(e, '--cena-ceu-horizonte', [26, 42, 66]),
    neblina: lerRGB(e, '--cena-neblina', [44, 66, 98]),
    brita: lerRGB(e, '--cena-brita', [36, 47, 64]),
    britaPerto: lerRGB(e, '--cena-brita-perto', [46, 56, 72]),
    dorm: lerRGB(e, '--cena-dormente', [22, 27, 36]),
    aco: lerRGB(e, '--cena-aco', [232, 241, 252]),
    acoLado: lerRGB(e, '--cena-aco-lado', [74, 97, 128]),
    farol: lerRGB(e, '--cena-farol', [255, 214, 160]),
    poste: lerRGB(e, '--cena-poste', [120, 140, 165]),
    sinal1: lerRGB(e, '--cena-sinal-1', [90, 230, 160]),
    sinal2: lerRGB(e, '--cena-sinal-2', [255, 170, 70]),
    estrelas: Number(e.getPropertyValue('--cena-estrelas').trim() || '1'),
  };
}

// ---------- saudação: a via vista de lado, com o céu da hora ----------

/** Hora decimal de Brasília (o mesmo fuso da saudação), para a cena bater com o cartão. */
function horaDeBrasilia(): number {
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const h = Number(partes.find((x) => x.type === 'hour')?.value ?? 12), m = Number(partes.find((x) => x.type === 'minute')?.value ?? 0);
  return (h % 24) + m / 60;
}
/** Dia de Brasília como "2026-12-21": decide as datas comemorativas e os dias de chuva da saudação. */
const diaDeBrasilia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
/** Desenho em components/ui/cenaSaudacao.ts; aqui ficam o relógio, o tema e o laço. */
function iniciarSaudacao(cv: HTMLCanvasElement) {
  const faixa = cv.closest<HTMLElement>('[data-periodo]');
  const temaClaro = () => document.documentElement.dataset.tema === 'claro';
  let claro = temaClaro();
  let hora = horaDeBrasilia(), data = diaDeBrasilia();
  let conferir = 30;
  const parada = reduzirMovimento(); // com "reduzir movimento" a cena é uma foto: vai direto para o trem de hoje
  let periodo = '';
  const controle = laco(cv, 2, () => { claro = temaClaro(); }, (ctx, W, H, t) => {
    // A hora é conferida a cada 30 s: com a tela aberta, o céu e a cor do texto acompanham o dia.
    if (t > conferir) {
      conferir = t + 30;
      hora = horaDeBrasilia(); data = diaDeBrasilia();
    }
    const tc = parada ? t + VAPOR.passa + 6 : t;
    // a cor do texto acompanha o céu, que no Natal anoitece enquanto a maria-fumaça passa
    const agora = noiteDoVapor(tc, data) || hora < 6 || hora >= 18 ? 'noite' : 'dia';
    if (faixa && agora !== periodo) faixa.dataset.periodo = periodo = agora;
    desenharSaudacao(ctx, W, H, tc, { hora, claro, data, fonte: fonte('--font-barlow', 'Arial, sans-serif') });
  }, NIVEIS_SAUDACAO, CHAVE_NIVEL_SAUDACAO);
  return typeof controle === 'function' ? controle : controle.parar;
}

// ---------- Schlatter e soldador (desenhos do estaleiro) ----------

interface GeoMaquina {
  M: number; mL: number; mR: number; mT: number; wL: number; wR: number; wT: number; wB: number; piso: number;
  estreito: boolean; mq: (c: RGB) => RGB;
}
const SCH = {
  LARANJA: [235, 161, 58] as RGB, CREME: [216, 204, 176] as RGB, AZUL: [44, 90, 147] as RGB, TUBO: [120, 166, 214] as RGB,
  CINZA: [70, 74, 80] as RGB, LONA: [150, 150, 142] as RGB, AMARELO: [240, 196, 40] as RGB,
};

/** Frente da Schlatter, sem as partes que mexem (desenhada uma vez numa tela à parte e reaproveitada). A janela fica vazada. */
function desenharFrenteSchlatter(c: CanvasRenderingContext2D, g: GeoMaquina) {
  const { M, mL, mR, mT, wL, wR, wT, wB, piso, mq } = g;
  const painel = (x: number, y: number, w: number, h: number, base: RGB, claro = 0.1, escuro = 0.14) => {
    const gr = c.createLinearGradient(x, y, x + w * 0.6, y + h);
    gr.addColorStop(0, cor(misturar(mq(base), [255, 255, 255], claro)));
    gr.addColorStop(1, cor(misturar(mq(base), [0, 0, 0], escuro)));
    c.fillStyle = gr;
    c.fillRect(x, y, w, h);
  };
  const linha = (x1: number, y1: number, x2: number, y2: number, cc: string, w = 1) => {
    c.strokeStyle = cc; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  };
  const parafuso = (x: number, y: number) => {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(x, y, Math.max(1, M * 0.012), 0, 6.283); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x - 0.4, y - 0.4, Math.max(0.5, M * 0.006), 0, 6.283); c.fill();
  };
  const sombraAresta = 'rgba(0,0,0,.28)', luzAresta = 'rgba(255,255,255,.22)';

  // caixa do transformador em cima, atrás
  painel(mL + 0.9 * M, mT - 0.45 * M, mR - mL - 1.3 * M, 0.37 * M, misturar(SCH.CREME, [0, 0, 0], 0.18));
  linha(mL + 0.9 * M, mT - 0.45 * M, mR - 0.4 * M, mT - 0.45 * M, luzAresta);
  // saia de lona cinza na boca do tubo de exaustão
  const sx0 = mL + 0.55 * M;
  c.fillStyle = cor(mq(SCH.LONA));
  c.beginPath();
  c.moveTo(sx0 - 0.24 * M, mT - 0.08 * M); c.lineTo(sx0 + 0.24 * M, mT - 0.08 * M);
  c.lineTo(sx0 + 0.15 * M, mT - 0.55 * M); c.lineTo(sx0 - 0.15 * M, mT - 0.55 * M);
  c.closePath(); c.fill();
  for (let i = -2; i <= 2; i++) linha(sx0 + i * 0.07 * M, mT - 0.1 * M, sx0 + i * 0.045 * M, mT - 0.53 * M, 'rgba(0,0,0,.18)');

  // barra azul do topo
  painel(mL - 0.06 * M, mT - 0.1 * M, mR - mL + 0.12 * M, 0.1 * M, SCH.AZUL, 0.15, 0.1);

  // bloco creme da esquerda com duas portas
  painel(mL, mT, wL - mL, wB - mT, SCH.CREME);
  const meio = (mL + wL) / 2;
  for (const [x0, x1] of [[mL + 0.07 * M, meio - 0.025 * M], [meio + 0.025 * M, wL - 0.07 * M]]) {
    c.strokeStyle = sombraAresta; c.lineWidth = 1.2;
    c.strokeRect(x0, mT + 0.12 * M, x1 - x0, wB - mT - 0.24 * M);
    linha(x0 + 1, mT + 0.12 * M + 1, x1 - 1, mT + 0.12 * M + 1, luzAresta);
    // dobradiças e puxador
    c.fillStyle = 'rgba(40,40,40,.55)';
    c.fillRect(x0 - 0.015 * M, mT + 0.3 * M, 0.03 * M, 0.12 * M);
    c.fillRect(x0 - 0.015 * M, wB - 0.42 * M, 0.03 * M, 0.12 * M);
    c.fillRect(x1 - 0.07 * M, (mT + wB) / 2 - 0.08 * M, 0.025 * M, 0.16 * M);
  }
  // venezianas na porta da esquerda
  for (let i = 0; i < 6; i++) {
    const y = mT + 0.3 * M + i * 0.09 * M;
    linha(mL + 0.17 * M, y, meio - 0.12 * M, y, 'rgba(0,0,0,.3)', 1.2);
    linha(mL + 0.17 * M, y + 1.2, meio - 0.12 * M, y + 1.2, 'rgba(255,255,255,.18)');
  }
  // plaqueta da máquina (na porta da esquerda, embaixo das venezianas; a da direita leva o painel de comando)
  const plL = mL + 0.1 * M, plW = PAINEL(M, wL, mT).px - 0.08 * M - plL, plY = mT + 0.86 * M;
  c.fillStyle = 'rgb(200,204,210)';
  c.fillRect(plL, plY, plW, 0.13 * M);
  c.fillStyle = 'rgb(40,44,52)';
  let tam = 0.075 * M;
  c.font = `700 ${tam}px ${fonte('--font-barlow-cond', '"Barlow Condensed", "Arial Narrow", sans-serif')}`;
  const largTexto = c.measureText('SCHLATTER').width;
  if (largTexto > plW * 0.86) { tam *= (plW * 0.86) / largTexto; c.font = `700 ${tam}px ${fonte('--font-barlow-cond', '"Barlow Condensed", "Arial Narrow", sans-serif')}`; }
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillText('SCHLATTER', plL + plW / 2, plY + 0.066 * M);
  c.textAlign = 'left';
  // botoeira de emergência amarela com o botão vermelho
  const bx = mL + 0.16 * M, by = wB - 0.62 * M;
  painel(bx, by, 0.2 * M, 0.24 * M, SCH.AMARELO, 0.15, 0.1);
  c.fillStyle = 'rgb(205,40,36)';
  c.beginPath(); c.arc(bx + 0.1 * M, by + 0.12 * M, 0.06 * M, 0, 6.283); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)';
  c.beginPath(); c.arc(bx + 0.085 * M, by + 0.105 * M, 0.02 * M, 0, 6.283); c.fill();

  // faixa sobre a janela, com uma etiqueta de aviso
  painel(wL, mT, wR - wL, wT - mT, SCH.CREME, 0.06, 0.18);
  c.fillStyle = cor(mq(SCH.AZUL));
  c.fillRect(wL, wT - 0.12 * M, wR - wL, 0.05 * M);
  const tx = (wL + wR) / 2, ty = mT + 0.28 * M, ts = 0.12 * M;
  c.fillStyle = cor(SCH.AMARELO);
  c.beginPath(); c.moveTo(tx, ty - ts); c.lineTo(tx + ts, ty + ts * 0.75); c.lineTo(tx - ts, ty + ts * 0.75); c.closePath(); c.fill();
  c.strokeStyle = 'rgb(30,30,30)'; c.lineWidth = Math.max(1, M * 0.012); c.stroke();
  c.beginPath(); c.moveTo(tx + 0.02 * M, ty - 0.06 * M); c.lineTo(tx - 0.03 * M, ty + 0.01 * M); c.lineTo(tx + 0.02 * M, ty + 0.01 * M); c.lineTo(tx - 0.02 * M, ty + 0.07 * M); c.stroke();

  // corpo da máquina atrás da porta (aparece quando a porta fecha sobre a janela)
  painel(wR, mT, mR - wR, wB - mT, misturar(SCH.CREME, [0, 0, 0], 0.22), 0.04, 0.2);
  for (let i = 0; i < 8; i++) {
    const y = mT + 0.3 * M + i * 0.1 * M;
    linha(wR + 0.2 * M, y, mR - 0.2 * M, y, 'rgba(0,0,0,.28)', 1.2);
  }
  // trilhos da porta (em cima e embaixo, da janela até a direita) e as guias da grade, dos lados da janela
  c.fillStyle = 'rgb(58,62,70)';
  c.fillRect(wL - 0.04 * M, mT - 0.02 * M, mR - wL + 0.04 * M, 0.05 * M);
  c.fillRect(wL - 0.04 * M, wB - 0.03 * M, mR - wL + 0.04 * M, 0.05 * M);
  c.fillRect(wL - 0.1 * M, mT + 0.05 * M, 0.04 * M, wB - mT - 0.05 * M);
  c.fillRect(wR + 0.06 * M, mT + 0.05 * M, 0.04 * M, wB - mT - 0.05 * M);
  // cilindro do hidráulico da porta, em cima da janela da esquerda (puxa a porta da direita para a esquerda)
  const cg = c.createLinearGradient(0, mT - 0.2 * M, 0, mT - 0.08 * M);
  cg.addColorStop(0, 'rgb(90,96,104)'); cg.addColorStop(0.5, 'rgb(150,156,164)'); cg.addColorStop(1, 'rgb(70,74,80)');
  c.fillStyle = cg;
  c.beginPath(); c.roundRect(mL + 0.15 * M, mT - 0.2 * M, wL - mL - 0.15 * M, 0.12 * M, 0.04 * M); c.fill();

  // base azul com a sapata escura e parafusos
  painel(mL, wB, mR - mL, piso - wB, SCH.AZUL, 0.08, 0.2);
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.fillRect(mL - 0.04 * M, piso - 0.08 * M, mR - mL + 0.08 * M, 0.08 * M);
  for (let x = mL + 0.15 * M; x < mR - 0.1 * M; x += 0.3 * M) parafuso(x, wB + 0.08 * M);
  linha(mL, wB, mR, wB, luzAresta);

  // painel de comando Siemens preso na lateral, à esquerda da porta (como na foto): caixa bege com as duas telas,
  // botão de emergência em cima, fileira de alavancas embaixo e o controle amarelo pendurado no suporte azul
  {
    const pn = PAINEL(M, wL, mT);
    // braço articulado que segura o painel, subindo até a viga azul
    c.fillStyle = cor(mq([176, 150, 104]));
    c.fillRect(pn.x0 + (pn.x1 - pn.x0) * 0.55, mT - 0.02 * M, 0.07 * M, pn.y0 - mT + 0.02 * M);
    c.fillStyle = cor(mq([120, 100, 70]));
    c.beginPath(); c.ellipse(pn.x0 + (pn.x1 - pn.x0) * 0.55 + 0.035 * M, pn.y0, 0.07 * M, 0.025 * M, 0, 0, 6.283); c.fill();
    // cabo preto do controle
    c.strokeStyle = 'rgb(24,24,28)'; c.lineWidth = Math.max(1.2, 0.018 * M);
    c.beginPath(); c.moveTo(pn.px + pn.pw / 2, pn.py0); c.quadraticCurveTo(pn.px + pn.pw * 0.6, pn.y0 - 0.12 * M, pn.x0 + (pn.x1 - pn.x0) * 0.5, pn.y0 - 0.05 * M); c.stroke();
    // caixa
    c.fillStyle = 'rgba(0,0,0,.3)';
    c.fillRect(pn.x0 + 0.02 * M, pn.y0 + 0.02 * M, pn.x1 - pn.x0, pn.y1 - pn.y0);
    painel(pn.x0, pn.y0, pn.x1 - pn.x0, pn.y1 - pn.y0, [214, 206, 186], 0.12, 0.12);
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
    painel(pn.px, pn.py0, pn.pw, pn.py1 - pn.py0, SCH.AMARELO, 0.18, 0.08);
    c.fillStyle = 'rgb(205,40,36)';
    c.beginPath(); c.arc(pn.px + pn.pw / 2, pn.py0 + (pn.py1 - pn.py0) * 0.16, pn.pw * 0.26, 0, 6.283); c.fill();
    c.fillStyle = 'rgb(26,26,30)';
    for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(pn.px + pn.pw / 2, pn.py0 + (pn.py1 - pn.py0) * (0.36 + k * 0.16), pn.pw * 0.2, 0, 6.283); c.fill(); }
  }

  // moldura da janela, com chanfro
  c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = Math.max(2, 0.03 * M);
  c.strokeRect(wL, wT, wR - wL, wB - wT);
  linha(wL, wB + 1, wR, wB + 1, luzAresta);

  // pórtico de tubo azul-claro por cima da Schlatter (como nas fotos): dois quadros, um atrás do outro, com as
  // pernas dos dois lados da máquina; o duto de exaustão fica pendurado nele
  {
    const azulT = mq([110, 162, 210]);
    const yV = mT - 1.75 * M, e = Math.max(2.5, 0.095 * M);
    const tuboV = (x: number, y0: number, y1: number, k = 0) => {
      const gp = c.createLinearGradient(x - e / 2, 0, x + e / 2, 0);
      gp.addColorStop(0, cor(misturar(azulT, [255, 255, 255], 0.25 - k))); gp.addColorStop(1, cor(misturar(azulT, [0, 0, 0], 0.25 + k)));
      c.fillStyle = gp; c.fillRect(x - e / 2, y0, e, y1 - y0);
    };
    const tuboH = (x0: number, x1: number, y: number, k = 0) => {
      const gp = c.createLinearGradient(0, y - e / 2, 0, y + e / 2);
      gp.addColorStop(0, cor(misturar(azulT, [255, 255, 255], 0.25 - k))); gp.addColorStop(1, cor(misturar(azulT, [0, 0, 0], 0.25 + k)));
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

/** Porta laranja da Schlatter (desliza da direita para a esquerda, com hidráulico), desenhada a partir de (0, 0). */
function desenharPortaSchlatter(c: CanvasRenderingContext2D, M: number, w: number, h: number, mq: (c: RGB) => RGB) {
  const gr = c.createLinearGradient(0, 0, w * 0.6, h);
  gr.addColorStop(0, cor(misturar(mq(SCH.LARANJA), [255, 255, 255], 0.1)));
  gr.addColorStop(1, cor(misturar(mq(SCH.LARANJA), [0, 0, 0], 0.16)));
  c.fillStyle = gr;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.2;
  c.strokeRect(0.05 * M, 0.08 * M, w - 0.1 * M, h - 0.16 * M);
  c.fillStyle = 'rgba(255,255,255,.2)';
  c.fillRect(0.05 * M, 0.08 * M, w - 0.1 * M, 1);
  for (let i = 0; i < 5; i++) {
    for (const y of [0.14 * M, h - 0.13 * M]) {
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(0.12 * M + i * ((w - 0.24 * M) / 4), y, Math.max(1, M * 0.012), 0, 6.283); c.fill();
    }
  }
  // roldanas em cima (corre no trilho) e o puxador
  c.fillStyle = 'rgb(50,52,58)';
  for (const x of [0.18 * M, w - 0.18 * M]) { c.beginPath(); c.arc(x, 0.03 * M, 0.04 * M, 0, 6.283); c.fill(); }
  c.fillStyle = cor(mq(misturar(SCH.LARANJA, [0, 0, 0], 0.45)));
  c.fillRect(0.12 * M, h * 0.42, 0.05 * M, 0.45 * M);
  // etiqueta zebrada e aviso
  c.fillStyle = cor(SCH.AMARELO);
  c.fillRect(w * 0.35, h - 0.62 * M, 0.3 * M, 0.2 * M);
  c.fillStyle = 'rgb(30,30,30)';
  for (let i = 0; i < 4; i++) c.fillRect(w * 0.35 + i * 0.08 * M, h - 0.62 * M, 0.035 * M, 0.035 * M);
  const tx = w * 0.78, ty = h * 0.2, ts = 0.1 * M;
  c.fillStyle = cor(SCH.AMARELO);
  c.beginPath(); c.moveTo(tx, ty - ts); c.lineTo(tx + ts, ty + ts * 0.75); c.lineTo(tx - ts, ty + ts * 0.75); c.closePath(); c.fill();
  c.strokeStyle = 'rgb(30,30,30)'; c.lineWidth = Math.max(1, M * 0.012); c.stroke();

  // conjunto da janelinha de visita (como na foto): caixa azul com etiqueta amarela, alavanca preta com bola
  // vermelha em cima e, ao lado, a abertura com moldura creme onde desce a grade de barras
  const j = JANELINHA(M);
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
}

/** Painel de comando Siemens à esquerda da porta: caixa, joystick (jx, jy), botão de solda, lâmpadas e o controle amarelo. */
function PAINEL(M: number, wL: number, mT: number) {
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
function JANELINHA(M: number) {
  return { caixaX: 0.2 * M, caixaW: 0.24 * M, abX: 0.48 * M, abW: 0.32 * M, y: 0.95 * M, h: 0.48 * M };
}

// ---------- marcação de caneta de tinta nos trilhos ("S-01", "S-02"...) ----------
// Cada letra é um traço único, como a mão faz, em uma caixa de altura 1 (x de 0 a ~0,6, y para baixo).
// Na hora de desenhar, os pontos tremem um pouco (cada barra com seu sorteio fixo), o traço afina e engrossa,
// falha onde a superfície é áspera e a tinta junta numa bolinha onde a caneta para.
type Traco = [number, number][];
const GLIFOS: Record<string, Traco[]> = {
  S: [[[0.56, 0.1], [0.32, 0], [0.06, 0.12], [0.1, 0.38], [0.34, 0.5], [0.56, 0.64], [0.54, 0.88], [0.3, 1], [0.04, 0.92]]],
  '-': [[[0.02, 0.56], [0.24, 0.55]]],
  '0': [[[0.32, 0.02], [0.08, 0.2], [0.04, 0.6], [0.2, 0.96], [0.44, 0.94], [0.58, 0.55], [0.5, 0.12], [0.3, 0.02]]],
  '1': [[[0.14, 0.22], [0.34, 0.02], [0.34, 1]]],
  '2': [[[0.06, 0.2], [0.3, 0.01], [0.54, 0.16], [0.46, 0.48], [0.02, 0.98], [0.6, 0.98]]],
  '3': [[[0.06, 0.1], [0.32, 0.01], [0.55, 0.16], [0.44, 0.4], [0.24, 0.48], [0.5, 0.58], [0.58, 0.82], [0.34, 1], [0.02, 0.9]]],
  '4': [[[0.46, 1], [0.46, 0.02], [0.02, 0.68], [0.6, 0.68]]],
  '5': [[[0.56, 0.02], [0.12, 0.02], [0.06, 0.44], [0.34, 0.38], [0.58, 0.6], [0.52, 0.9], [0.26, 1], [0.02, 0.9]]],
  '6': [[[0.5, 0.02], [0.2, 0.24], [0.03, 0.64], [0.16, 0.97], [0.46, 0.94], [0.56, 0.68], [0.34, 0.5], [0.08, 0.64]]],
  '7': [[[0.02, 0.03], [0.58, 0.02], [0.24, 1]], [[0.12, 0.54], [0.48, 0.5]]],
  '8': [[[0.52, 0.14], [0.3, 0.01], [0.08, 0.16], [0.16, 0.4], [0.44, 0.58], [0.56, 0.82], [0.3, 1], [0.04, 0.84], [0.16, 0.58], [0.44, 0.38], [0.52, 0.14]]],
  '9': [[[0.56, 0.3], [0.3, 0.46], [0.06, 0.3], [0.16, 0.03], [0.46, 0.04], [0.56, 0.3], [0.46, 1]]],
};
function sorteio(semente: number) {
  let a = (semente * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Curva suave passando pelos pontos (Catmull-Rom). */
function suavizarTraco(pts: Traco, n = 7): Traco {
  if (pts.length < 3) return pts;
  const out: Traco = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
interface MarcaCaneta { tracos: Traco[]; falhas: number[]; largura: number }
const marcasCaneta = new Map<string, MarcaCaneta>();
/** Monta a marcação (em unidades da altura da letra), tremida de um jeito fixo para cada texto. */
function marcaCaneta(texto: string, semente: number): MarcaCaneta {
  const chave = `${texto}|${semente}`;
  const pronta = marcasCaneta.get(chave);
  if (pronta) return pronta;
  const r = sorteio(semente);
  const tracos: Traco[] = [];
  let x = 0;
  for (const ch of texto) {
    const g = GLIFOS[ch];
    if (!g) { x += 0.4; continue; }
    const escala = 0.92 + r() * 0.16, base = (r() - 0.5) * 0.1, inclina = -0.12 + (r() - 0.5) * 0.08;
    let larg = 0;
    for (const tr of g) {
      const pts: Traco = tr.map(([px, py]) => {
        larg = Math.max(larg, px);
        const jx = (r() - 0.5) * 0.06, jy = (r() - 0.5) * 0.06;
        const yy = py * escala + base + jy;
        return [x + (px + jx) * escala + inclina * (yy - 0.5), yy];
      });
      tracos.push(suavizarTraco(pts));
    }
    x += larg * escala + (ch === '-' ? 0.16 : 0.2) + r() * 0.06;
  }
  const falhas = Array.from({ length: 6 }, () => 0.6 + r() * 3);
  const marca = { tracos, falhas, largura: x };
  marcasCaneta.set(chave, marca);
  return marca;
}
/** Desenha a marcação com o canto de cima à esquerda em (x, y) e altura h. */
function desenharMarcaCaneta(ctx: CanvasRenderingContext2D, m: MarcaCaneta, x: number, y: number, h: number, alfa: number) {
  const w = Math.max(1, h * 0.1);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // falhas pequenas no traço, onde a ferrugem não pega tinta
  ctx.setLineDash(m.falhas.flatMap((f, i) => [h * f, i % 2 ? w * 0.9 : w * 0.5]));
  for (const tr of m.tracos) {
    ctx.beginPath();
    ctx.moveTo(x + tr[0][0] * h, y + tr[0][1] * h);
    for (let i = 1; i < tr.length; i++) ctx.lineTo(x + tr[i][0] * h, y + tr[i][1] * h);
    ctx.strokeStyle = `rgba(30,40,46,${0.25 * alfa})`; // leve sombra da tinta em relevo
    ctx.lineWidth = w * 1.5;
    ctx.stroke();
    ctx.strokeStyle = `rgba(232,242,246,${alfa})`;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // bolinha de tinta onde a caneta parou (começo e fim de cada traço)
  ctx.fillStyle = `rgba(240,248,250,${alfa})`;
  for (const tr of m.tracos) {
    for (const [px, py] of [tr[0], tr[tr.length - 1]]) {
      ctx.beginPath(); ctx.arc(x + px * h, y + py * h, w * 0.85, 0, 6.283); ctx.fill();
    }
  }
  ctx.restore();
}

interface PoseOperario {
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
function desenharOperario(ctx: CanvasRenderingContext2D, p: PoseOperario) {
  const J = jeitoDe(p.fase);
  p = { ...p, Hs: p.Hs * J.altura };
  let olha = 0;
  if (p.quem && !p.parado) {
    const a = acompanharPasso(p.quem, p.sx, p.Hs, p.t), k = Math.abs(a.vira);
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
  const azul = cor(mq([36, 46, 102])), azulLuz = cor(mq([56, 70, 138])), azulSombra = cor(mq([23, 30, 70]));
  const calca = cor(mq([42, 48, 84])), calcaLuz = cor(mq([62, 70, 112])), calcaSombra = cor(mq([28, 33, 62]));
  const contorno = cor(mq([10, 13, 28]));
  const faixa = cor(mq([188, 238, 62])), prata = cor(mq([210, 216, 222]));
  const pele = cor(mq(J.pele)), peleSombra = cor(mq(J.sombra)), cabelo = cor(mq(J.cabelo));
  const capL = misturar(p.capacete, [255, 255, 255], 0.3), capS = misturar(p.capacete, [0, 0, 0], 0.32);
  const concha = cor(mq([222, 208, 160])), conchaS = cor(mq([160, 146, 104])), conchaArco = cor(mq([60, 62, 68]));
  const preto = cor(mq([20, 20, 24])), pretoLuz = cor(mq([62, 62, 70]));
  const branco = cor(mq([240, 242, 246]));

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

  const linha = (pts: [number, number][], largura: number, c: string) => {
    ctx.strokeStyle = c; ctx.lineWidth = largura; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  };
  const membro = (pts: [number, number][], largura: number, c: string, luz?: string) => {
    linha(pts, largura + Math.max(1, Hs * 0.008), contorno);
    linha(pts, largura, c);
    if (luz) {
      ctx.save(); ctx.translate(-largura * 0.22, 0);
      linha(pts, largura * 0.2, luz);
      ctx.restore();
    }
  };
  const faixaEm = (a: [number, number], b: [number, number], f: number, largura: number, alt = Hs * 0.032) => {
    const x = mix(a[0], b[0], f), y = mix(a[1], b[1], f);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
    const dx = Math.cos(ang) * largura * 0.47, dy = Math.sin(ang) * largura * 0.47;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = faixa; ctx.lineWidth = alt;
    ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy); ctx.stroke();
    ctx.strokeStyle = prata; ctx.lineWidth = Math.max(1, alt * 0.42);
    ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy); ctx.stroke();
    ctx.lineCap = 'round';
  };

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
  const perna = Hs * 0.226;
  for (const [lado, pe] of [[-1, peE], [1, peD]] as [number, [number, number]][]) {
    const q: [number, number] = [qx + lado * Hs * 0.05, qy];
    const tor: [number, number] = [pe[0], pe[1] - Hs * 0.055];
    const jo = cotovelo(q[0], q[1], tor[0], tor[1], perna, perna, lado < 0 ? 1 : -1);
    membro([q, jo, tor], Hs * 0.088, lado < 0 ? calca : calcaSombra, lado < 0 ? calcaLuz : undefined);
    faixaEm(jo, tor, 0.08, Hs * 0.088);
    ctx.fillStyle = preto;
    ctx.beginPath(); ctx.roundRect(pe[0] - Hs * 0.04, pe[1] - Hs * 0.075, Hs * 0.08, Hs * 0.075, [Hs * 0.03, Hs * 0.03, Hs * 0.012, Hs * 0.012]); ctx.fill();
    ctx.fillStyle = pretoLuz;
    ctx.fillRect(pe[0] - Hs * 0.042, pe[1] - Hs * 0.014, Hs * 0.084, Hs * 0.014);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.ellipse(pe[0] - Hs * 0.012, pe[1] - Hs * 0.05, Hs * 0.012, Hs * 0.018, 0, 0, 6.283); ctx.fill();
  }

  // braços: cada mão vai até o alvo; o cotovelo dobra para fora e para baixo
  const L1 = Hs * 0.165, L2 = Hs * 0.165;
  const braco = (lado: number, alvo: [number, number] | null, alc: number) => {
    const om: [number, number] = [ox + lado * Hs * 0.108, oy + Hs * 0.028];
    const livre: [number, number] = [om[0] + lado * Hs * 0.018, om[1] + Hs * 0.31 - p.anda * Math.abs(Math.sin(p.passo)) * Hs * 0.012];
    const a = alvo ?? livre;
    const mao: [number, number] = [mix(livre[0], a[0], alc), mix(livre[1], a[1], alc)];
    const c1 = cotovelo(om[0], om[1], mao[0], mao[1], L1, L2, 1), c2 = cotovelo(om[0], om[1], mao[0], mao[1], L1, L2, -1);
    const nota = (c: [number, number]) => c[1] + lado * (c[0] - om[0]) * 0.25;
    const cot = nota(c1) >= nota(c2) ? c1 : c2;
    // antebraço de fora; por cima, a manga curta e larga com a faixa perto da barra
    membro([om, cot, mao], Hs * 0.05, lado < 0 ? pele : peleSombra);
    const barraManga: [number, number] = [mix(om[0], cot[0], 0.8), mix(om[1], cot[1], 0.8)];
    ctx.lineCap = 'round';
    membro([om, [mix(om[0], cot[0], 0.62), mix(om[1], cot[1], 0.62)]], Hs * 0.07, lado < 0 ? azul : azulSombra);
    ctx.lineCap = 'butt'; ctx.strokeStyle = lado < 0 ? azul : azulSombra; ctx.lineWidth = Hs * 0.074;
    ctx.beginPath(); ctx.moveTo(mix(om[0], cot[0], 0.4), mix(om[1], cot[1], 0.4)); ctx.lineTo(barraManga[0], barraManga[1]); ctx.stroke();
    faixaEm(om, cot, 0.58, Hs * 0.078);
    // luva preta com punho
    const ang = Math.atan2(mao[1] - cot[1], mao[0] - cot[0]);
    ctx.save(); ctx.translate(mao[0], mao[1]); ctx.rotate(ang);
    ctx.fillStyle = preto;
    ctx.beginPath(); ctx.roundRect(-Hs * 0.034, -Hs * 0.025, Hs * 0.03, Hs * 0.05, Hs * 0.006); ctx.fill();
    ctx.beginPath(); ctx.ellipse(Hs * 0.01, 0, Hs * 0.029, Hs * 0.023, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = pretoLuz;
    ctx.beginPath(); ctx.ellipse(Hs * 0.012, -Hs * 0.009, Hs * 0.015, Hs * 0.006, 0, 0, 6.283); ctx.fill();
    ctx.restore();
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
  ctx.lineWidth = Math.max(1, Hs * 0.008); ctx.strokeStyle = contorno; ctx.stroke(corpo);
  const gC = ctx.createLinearGradient(ox - lo, 0, ox + lo, 0);
  gC.addColorStop(0, azulLuz); gC.addColorStop(0.4, azul); gC.addColorStop(1, azulSombra);
  ctx.fillStyle = gC; ctx.fill(corpo);
  ctx.save(); ctx.clip(corpo);
  const yTronco = (f: number) => mix(oy, barra, f);
  ctx.strokeStyle = azulSombra; ctx.lineWidth = Math.max(1, Hs * 0.004);
  ctx.beginPath(); ctx.moveTo(ox - lo, yTronco(0.14)); ctx.quadraticCurveTo(ox, yTronco(0.17), ox + lo, yTronco(0.14)); ctx.stroke(); // pala
  ctx.beginPath(); ctx.moveTo(qx - lq * 0.5, yTronco(0.62)); ctx.lineTo(qx - lq * 0.5, barra); ctx.moveTo(qx + lq * 0.5, yTronco(0.62)); ctx.lineTo(qx + lq * 0.5, barra); ctx.stroke(); // pences
  const hf = Hs * 0.034 * (1 - 0.3 * p.curva);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(qx - lq * 1.2, barra - Hs * 0.012, lq * 2.4, Hs * 0.012); // barra da camisa
  if (p.frente) {
    // de frente: abertura curta com botões, uma faixa só do lado direito dele e o bolso com a logo do outro
    ctx.strokeStyle = azulSombra; ctx.lineWidth = Math.max(1, Hs * 0.005);
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(mix(ox, qx, 0.3), yTronco(0.3)); ctx.stroke();
    const x0 = ox - lo * 0.56, x1 = qx - lq * 0.56;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = faixa; ctx.lineWidth = Hs * 0.036;
    ctx.beginPath(); ctx.moveTo(x0, oy - Hs * 0.02); ctx.lineTo(x1, barra + Hs * 0.01); ctx.stroke();
    ctx.strokeStyle = prata; ctx.lineWidth = Math.max(1, Hs * 0.015);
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
    ctx.fillStyle = faixa; ctx.fillRect(ox - lo * 1.2, yf, lo * 2.4, hf);
    ctx.fillStyle = prata; ctx.fillRect(ox - lo * 1.2, yf + hf * 0.29, lo * 2.4, Math.max(1, hf * 0.42));
  }
  if (p.quente) {
    // avental de raspa (couro): de frente cobre do peito aos joelhos; de costas aparecem as tiras cruzadas
    const couro = cor(mq([150, 104, 62])), couroS = cor(mq([112, 76, 44]));
    if (p.frente) {
      ctx.fillStyle = couro;
      ctx.beginPath(); ctx.moveTo(ox - lo * 0.55, yTronco(0.18)); ctx.lineTo(ox + lo * 0.55, yTronco(0.18)); ctx.lineTo(qx + lq * 1.15, barra + Hs * 0.2); ctx.lineTo(qx - lq * 1.15, barra + Hs * 0.2); ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = couroS; ctx.lineWidth = Hs * 0.016; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(ox - lo * 0.75, oy + Hs * 0.01); ctx.lineTo(qx + lq * 0.7, yTronco(0.78)); ctx.moveTo(ox + lo * 0.75, oy + Hs * 0.01); ctx.lineTo(qx - lq * 0.7, yTronco(0.78)); ctx.stroke();
      ctx.lineCap = 'round';
    }
  }
  clarearComSolda(ctx, sx, Hs, ox - lo * 1.1, ox + lo * 1.1, oy - Hs * 0.03, barra + Hs * 0.03);
  ctx.restore();
  // gola: virada para baixo; de frente abre em "V"
  ctx.fillStyle = azulSombra;
  ctx.beginPath(); ctx.ellipse(ox, oy - Hs * 0.008, Hs * 0.05, Hs * 0.017, 0, 0, 6.283); ctx.fill();
  if (p.frente) {
    ctx.fillStyle = peleSombra;
    ctx.beginPath(); ctx.moveTo(ox - Hs * 0.03, oy - Hs * 0.012); ctx.lineTo(ox + Hs * 0.03, oy - Hs * 0.012); ctx.lineTo(ox, oy + Hs * 0.034); ctx.fill();
    ctx.fillStyle = azulLuz;
    for (const lado of [-1, 1]) { ctx.beginPath(); ctx.moveTo(ox + lado * Hs * 0.05, oy - Hs * 0.014); ctx.lineTo(ox + lado * Hs * 0.026, oy - Hs * 0.018); ctx.lineTo(ox + lado * Hs * 0.004, oy + Hs * 0.034); ctx.lineTo(ox + lado * Hs * 0.034, oy + Hs * 0.026); ctx.fill(); }
  } else {
    ctx.fillStyle = azul;
    ctx.beginPath(); ctx.roundRect(ox - Hs * 0.044, oy - Hs * 0.022, Hs * 0.088, Hs * 0.026, Hs * 0.01); ctx.fill();
  }

  // cabeça vista de trás: nuca, cabelo curto, abafador creme dos dois lados e o capacete com aba
  const cx = cab[0], cy = cab[1];
  // nuca e pescoço (pele), o cabelo curto só logo abaixo da aba
  ctx.fillStyle = peleSombra;
  ctx.beginPath(); ctx.roundRect(cx - Hs * 0.028, cy + Hs * 0.01, Hs * 0.056, Math.max(Hs * 0.02, oy - cy), Hs * 0.012); ctx.fill();
  ctx.fillStyle = pele;
  ctx.beginPath(); ctx.ellipse(cx, cy + Hs * 0.014, Hs * 0.046, Hs * 0.044, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.ellipse(cx, cy + Hs * 0.05, Hs * 0.03, Hs * 0.01, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = cabelo;
  ctx.beginPath(); ctx.ellipse(cx, cy - Hs * 0.004, Hs * 0.047, Hs * 0.028, 0, 0, 6.283); ctx.fill();
  for (const lado of [-1, 1]) {
    const kx = cx + lado * Hs * 0.054 - olha * Hs * (lado === Math.sign(olha) ? 0.004 : 0.016), ky = cy + Hs * 0.012;
    ctx.strokeStyle = conchaArco; ctx.lineWidth = Math.max(1.5, Hs * 0.01);
    ctx.beginPath(); ctx.moveTo(kx, ky - Hs * 0.028); ctx.lineTo(kx - lado * Hs * 0.004, cy - Hs * 0.024); ctx.stroke();
    ctx.fillStyle = conchaS;
    ctx.beginPath(); ctx.ellipse(kx, ky, Hs * 0.022, Hs * 0.033, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = concha;
    ctx.beginPath(); ctx.ellipse(kx + lado * Hs * 0.004, ky - Hs * 0.002, Hs * 0.018, Hs * 0.029, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = conchaArco;
    ctx.fillRect(kx - Hs * 0.008, ky + Hs * 0.018, Hs * 0.016, Math.max(1, Hs * 0.005));
  }
  if (!p.frente && Math.abs(olha) > 0.35) { // virando a cabeça, aparece a ponta do rosto
    ctx.fillStyle = pele; ctx.beginPath(); ctx.ellipse(cx + olha * Hs * 0.05, cy + Hs * 0.022, Hs * 0.014, Hs * 0.018, 0, 0, 6.283); ctx.fill();
  }
  if (p.frente) {
    // rosto de frente: pele, sobrancelhas, óculos de proteção e a boca
    ctx.fillStyle = pele;
    ctx.beginPath(); ctx.ellipse(cx, cy + Hs * 0.014, Hs * 0.046, Hs * 0.05, 0, 0, 6.283); ctx.fill();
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
  const casco = ctx.createLinearGradient(cx - Hs * 0.07, cy - Hs * 0.1, cx + Hs * 0.07, cy - Hs * 0.01);
  casco.addColorStop(0, cor(mq(capL))); casco.addColorStop(0.55, cor(mq(p.capacete))); casco.addColorStop(1, cor(mq(capS)));
  ctx.fillStyle = cor(mq(capS)); // aba que contorna o casco
  ctx.beginPath(); ctx.ellipse(cx, cy - Hs * 0.012, Hs * 0.084, Hs * 0.019, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = casco;
  ctx.beginPath(); ctx.ellipse(cx, cy - Hs * 0.016, Hs * 0.073, Hs * 0.07, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = cor(mq(capL)); ctx.lineWidth = Math.max(1, Hs * 0.01); // nervura do casco
  ctx.beginPath(); ctx.moveTo(cx, cy - Hs * 0.082); ctx.quadraticCurveTo(cx + Hs * 0.004, cy - Hs * 0.05, cx, cy - Hs * 0.02); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  ctx.beginPath(); ctx.ellipse(cx - Hs * 0.03, cy - Hs * 0.055, Hs * 0.018, Hs * 0.01, -0.5, 0, 6.283); ctx.fill();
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

// ---------- início: o TLS saindo do estaleiro ----------

/**
 * O trilho longo atravessa a parte de baixo da tela, de lado e um pouco visto de cima, deslizando sobre roletes.
 * A cada barra, ele para no meio, a emenda é soldada (clarão e faíscas) e segue andando enquanto a solda esfria:
 * branca, amarela, laranja, vermelha e depois aço. Atrás, o galpão do estaleiro: colunas, luminárias que acendem
 * uma a uma na abertura, fachos de luz, brasas subindo e o clarão de outra estação soldando ao fundo.
 */
function iniciarInicio(cv: HTMLCanvasElement, intro: 'auto' | 'completa') {
  const caixa = cv.parentElement ?? cv;
  let pal = paletaAbertura(caixa);
  let completa = intro === 'completa';
  try {
    if (intro === 'auto') completa = !sessionStorage.getItem(CHAVE_INTRO);
    sessionStorage.setItem(CHAVE_INTRO, '1');
  } catch {
    /* sem armazenamento: abertura curta */
  }
  const parado = reduzirMovimento();
  // Abertura em plano contínuo: na primeira visita da sessão à tela inicial, o script do <head> marca o <html> com
  // data-intro. A "câmera" começa perto da Schlatter com o galpão escuro, as luzes acendem, o trilho chega com o
  // soldador no joystick e a solda acende o logo (data-cena="solda"); depois a câmera se afasta enquanto o logo sobe
  // para o lugar e o resto da tela entra (data-cena="recua"). Um toque pula para o fim.
  const raizHtml = document.documentElement;
  // No celular (tela estreita) não tem a abertura em plano contínuo: a página já entra com a cena no lugar (a câmera
  // aproximando e se afastando ali deixava a tela vazia e engasgada).
  const telaEstreita = window.innerWidth < 600;
  const cinema = completa && !reduzirMovimento() && raizHtml.hasAttribute('data-intro') && !telaEstreita;
  if (!cinema && raizHtml.hasAttribute('data-intro')) { raizHtml.removeAttribute('data-intro'); raizHtml.removeAttribute('data-cena'); }
  // A primeira emenda chega na Schlatter em CHEGA; o centelhamento passa por SOLDA, junto com a emenda do logo.
  const CHEGA = cinema ? 1.6 : 0.55, SOLDA = CHEGA + 0.7;
  const CENA = { solda: SOLDA - 1.15, recua0: SOLDA + 1.1, recua1: SOLDA + 2.5, fim: SOLDA + 3.3 };
  let estagio = '';
  let pulo = 0;
  const encerrarIntro = () => { raizHtml.removeAttribute('data-intro'); raizHtml.removeAttribute('data-cena'); };
  const pular = () => { if (estagio !== 'fim') pulo = Math.max(pulo, CENA.recua1 - ultimoTCena); };
  let ultimoTCena = 0;
  if (cinema) {
    // posição do logo na tela inicial: o logo começa no meio da tela, maior, e sobe até ali
    const logo = (cv.closest('main') ?? document).querySelector('.logo-animada');
    if (logo) {
      const r = logo.getBoundingClientRect();
      const ty = new DOMMatrix(getComputedStyle(logo).transform === 'none' ? undefined : getComputedStyle(logo).transform).m42;
      const centro = r.top + r.height / 2 - ty;
      raizHtml.style.setProperty('--intro-dy', `${Math.round(window.innerHeight * 0.3 - centro)}px`);
    }
    window.addEventListener('pointerdown', pular, { once: true });
    window.addEventListener('keydown', pular, { once: true });
  }
  // Ciclo de cada emenda (s desde que ela parou dentro da Schlatter), como no estaleiro:
  // o soldador solta o joystick, vai até a portinhola e fecha a grade com a mão direita, volta ao painel e aperta a
  // solda; as garras descem, centelha, recalca, sobem; ele volta, abre a grade, pega a espátula no gancho e raspa a
  // borra (a casca em volta da solda) pela janelinha. Guarda a espátula, volta ao painel e empurra o joystick para a
  // esquerda: a barra anda até a régua, onde o segundo operário confere o alinhamento; depois mais um empurrão leva a
  // próxima emenda para dentro da máquina.
  // A cada duas soldas (emendas ímpares) entra a limpeza depois da raspagem: a porta amarela abre sozinha, ele pega a
  // pá no guarda-corpo, puxa a borra com a espátula para dentro da pá, despeja na caçamba amarela, devolve a pá e a
  // porta fecha. Os tempos são relativos ao fim da raspagem; o que vem depois anda DL segundos.
  // (os passos do soldador na limpeza estão junto do desenho dele; aqui, só a porta)
  const PORTA = { abre0: 0.3, abre1: 1.1, fecha0: 6.6, fecha1: 7.4 };
  const DL = 6.5;
  const limpaNa = (k: number) => k % 2 === 1;
  const FB = {
    // cada ida e volta entre o painel e a janelinha (1,3 m) leva perto de um segundo, passo de gente andando
    solta: 0.15, vaiJan: 0.25, chegaJan: 1.2, gradeFecha0: 1.25, gradeFecha1: 1.8,
    voltaCtrl0: 1.85, voltaCtrl1: 2.8, botao0: 2.85, botao1: 3.15,
    garraIni: 3.2, garra: 3.5, centelha: 4.9, recalque: 5.1, rebarba: 5.4, sobe: 5.7,
    vaiJan2: 5.8, chegaJan2: 6.75, gradeAbre0: 6.8, gradeAbre1: 7.35,
    pega0: 7.4, pega1: 7.9, raspa0: 7.95, raspa1: 10.65, guarda0: 10.7, guarda1: 11.2,
    voltaCtrl2: 11.25, chegaCtrl2: 12.2,
    moveA0: 12.35, moveA1: 13.8,
    regua0: 13.95, regua1: 17.3,
    moveB0: 17.5, moveB1: 20.2, fim: 20.4,
  };
  // F é o ciclo da emenda atual (com a limpeza, guardar a espátula e tudo depois anda DL segundos)
  const F = { ...FB };
  const DEPOIS = ['guarda0', 'guarda1', 'voltaCtrl2', 'chegaCtrl2', 'moveA0', 'moveA1', 'regua0', 'regua1', 'moveB0', 'moveB1', 'fim'] as const;
  const ajustarCiclo = (k: number) => { const d = limpaNa(k) ? DL : 0; for (const c of DEPOIS) F[c] = FB[c] + d; };
  const fimDe = (k: number) => FB.fim + (limpaNa(k) ? DL : 0);
  let cacamba = 0.35; // quanto de borra já tem na caçamba (0 a 1)
  let cicloK = 0;
  let cicloInicio = CHEGA - FB.voltaCtrl1; // na abertura ele já fechou a grade e está chegando no painel
  let ciclo: { k: number; inicio: number } | null = null;
  const fumaca: { x: number; y: number; r: number; v: number; foge: boolean; giro: number }[] = [];
  let frente: HTMLCanvasElement | null = null; // frente da máquina desenhada uma vez e reaproveitada
  let chaveFrente = '';
  let portaCache: HTMLCanvasElement | null = null;
  let chavePortaCache = '';
  const faiscas: Faisca[] = [];
  const brasas: { x: number; y: number; vy: number; vx: number; v: number }[] = [];
  // pedaços da borra que a espátula solta e caem pela janelinha
  // (chao: onde o pedaço para; os da pá param no monte da caçamba e somem dentro dela)
  const cascas: { x: number; y: number; vx: number; vy: number; r: number; v: number; giro: number; quente: number; chao?: number }[] = [];
  let soldouLogo = false;
  let camera: { Z: number; ax: number; ay: number; fx: number; fy: number } | null = null;
  // seção do passeio: progresso da rolagem (0 a 1) e a altura da parte de cima da tela inicial
  // entra: quanto a seção já entrou na tela (0 quando o topo dela está embaixo da tela, 1 quando chega no alto);
  // legenda: onde termina o cartão da legenda (px da tela), para a cena ocupar o espaço de baixo no celular
  const passeio = (): { p: number; alturaTopo: number; entra: number; legenda: number } | null => {
    const el = document.querySelector<HTMLElement>('.linha-tour');
    const topo = cv.closest('main');
    if (!el || !topo || el.offsetParent === null) return null;
    const r = el.getBoundingClientRect();
    const total = Math.max(1, r.height - window.innerHeight);
    const leg = el.querySelector<HTMLElement>('.linha-tour-topo')?.getBoundingClientRect();
    return {
      p: Math.min(1, Math.max(0, -r.top / total)),
      alturaTopo: topo.offsetHeight,
      entra: Math.min(1, Math.max(0, 1 - r.top / Math.max(1, window.innerHeight))),
      legenda: leg ? Math.max(0, leg.bottom - Math.max(0, r.top)) : window.innerHeight * 0.3,
    };
  };
  let roloApertado = false;
  // telas à parte com o que se repete no fundo (ver desenharFundoGalpao)
  let fundoCache: { chave: string; longe: HTMLCanvasElement; meio: HTMLCanvasElement; galpao: HTMLCanvasElement; trem: HTMLCanvasElement; P: number } | null = null;
  let tlsCamadas = 9, tlsCiclo = -1; // pilha do TLS no pátio: cresce a cada içamento das talhas
  const sopros: { x: number; y: number; vx: number; vy: number; r: number; v: number }[] = [];

  // Emendas: k = 0 é a que chega no meio na abertura. Guarda quando cada uma foi soldada (s).
  const soldada = new Map<number, number>();
  if (!completa) for (let k = -6; k < 0; k++) soldada.set(k, -60);
  if (reduzirMovimento()) for (let k = -6; k <= 6; k++) soldada.set(k, -60);
  let u = 0; // quanto o trilho andou desde que a emenda 0 ficou no meio (px)
  let uAntes: number | null = null;
  let vel = 0;
  let ultimoT = 0;

  // Textura do aço (pontinhos e manchas), desenhada uma vez e repetida.
  const tex = document.createElement('canvas');
  tex.width = 256; tex.height = 64;
  const tc = tex.getContext('2d');
  if (tc) {
    let sem = 3;
    const r = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 520; i++) {
      tc.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.05 + r() * 0.08})` : `rgba(0,0,0,${0.08 + r() * 0.12})`;
      tc.fillRect(r() * 256, r() * 64, 1 + r() * 2, 1);
    }
    for (let i = 0; i < 14; i++) {
      tc.fillStyle = `rgba(120,70,40,${0.05 + r() * 0.06})`;
      tc.beginPath(); tc.ellipse(r() * 256, r() * 64, 6 + r() * 14, 2 + r() * 4, 0, 0, 6.283); tc.fill();
    }
  }
  let padrao: CanvasPattern | null = null;
  let horaCena = horaDeBrasilia(), conferirHora = 60;

  /** Cor da solda pela idade (s): branco, amarelo, laranja, vermelho, e então some (fica o aço). */
  const calor = (idade: number): { c: RGB; a: number } => {
    if (idade < 0) return { c: [255, 255, 255], a: 0 };
    const pontos: [number, RGB][] = [[0, [255, 255, 245]], [0.35, [255, 236, 170]], [1.4, [255, 170, 70]], [3.2, [232, 84, 28]], [6.5, [150, 30, 14]], [11, [90, 20, 10]]];
    for (let i = 0; i < pontos.length - 1; i++) {
      const [t0, c0] = pontos[i], [t1, c1] = pontos[i + 1];
      if (idade <= t1) return { c: misturar(c0, c1, (idade - t0) / (t1 - t0)), a: 1 - suave(6.5, 11, idade) * 0.999 };
    }
    return { c: [90, 20, 10], a: 0 };
  };


  // no celular a tela já é densa: 1,5 basta e deixa a cena bem mais leve
  const controle = laco(cv, window.innerWidth < 700 ? 1.5 : 2, () => { pal = paletaAbertura(caixa); padrao = null; fundoCache = null; }, (ctx, W, H, tReal, dt) => {
    const t = tReal + pulo;
    // Passeio pela linha (tela inicial): o canvas fica fixo atrás da página. Enquanto a parte de cima rola, a cena
    // rola junto (offY), com a altura do "mundo" igual à da parte de cima; quando a seção .linha-tour entra, a câmera
    // anda de lado de estação em estação (camX), conforme a rolagem dela.
    const Htela = H;
    const tour = passeio();
    if (tour) H = Math.max(Htela, tour.alturaTopo);
    const offY = tour ? Math.min(Math.max(0, window.scrollY), Math.max(0, H - Htela)) : 0;
    ultimoTCena = tReal;
    if (cinema) {
      const novo = t >= CENA.fim ? 'fim' : t >= CENA.recua0 ? 'recua' : t >= CENA.solda ? 'solda' : '';
      if (novo !== estagio) {
        estagio = novo;
        if (novo === 'fim') encerrarIntro();
        else if (novo) raizHtml.setAttribute('data-cena', novo);
      }
    }
    if (t > conferirHora) { conferirHora = t + 60; horaCena = horaDeBrasilia(); }
    const dia = suave(5.6, 7.6, horaCena) * (1 - suave(16.8, 18.6, horaCena)); // 0 à noite, 1 com sol
    const escuro = pal.estrelas > 0;
    const xc = W / 2;
    // Escala de verdade: a máquina (2,6 m de altura) ocupa cerca de 30% da altura da tela; o soldador tem 1,75 m.
    // O perfil (TR68, 186 mm) sai só um pouco maior que o real (23 cm), para continuar lendo como trilho.
    // No celular a máquina fica menor e embaixo de tudo (a tela inicial e o login reservam esse espaço no CSS).
    // no celular cabem 9 m de linha: a máquina, o operário da régua e o rolo opressor aparecem juntos (entrada e logins)
    const M = W < 600 ? Math.max(34, Math.min(62, W / 9)) : Math.max(40, Math.min(H * 0.115, W / 11)); // um metro
    const R = 0.23 * M; // altura do perfil
    const L = 12 * M; // uma barra de 12 m
    const piso = H * 0.95;
    const topo = piso - 1.05 * M; // o trilho corre a cerca de 1,05 m do chão (altura da cintura), sobre os roletes
    const rr = 0.1 * M; // rolete de 20 cm

    // Schlatter à direita no computador (fora dos cartões); no celular, mais para a direita também.
    // máquina à direita, com espaço para a caçamba amarela do lado direito dela
    const xm = Math.min(W >= 900 ? W * 0.79 : W * 0.58, W - 3.35 * M);
    // estação da régua depois da máquina (o trilho anda para a esquerda): a cerca de 2 m da saída da Schlatter; no
    // celular, um pouco mais perto, para o rolo opressor caber na tela
    const d1 = (W < 900 ? 2.8 : 3.8) * M;
    const xR = xm - d1;
    // aproximação do passeio no celular (ver a câmera mais abaixo): a linha até uns 6 m de altura cabe embaixo da
    // legenda. No computador a tela é deitada e já cabe tudo (zt = 1).
    let zt = 1;
    const entra = tour ? tour.entra : 0;
    if (tour && Htela > W * 1.15) {
      const livre = Htela - tour.legenda - 0.02 * Htela;
      const alvo = Math.min(1.9, Math.max(1, livre / (6.2 * M + (H - piso))));
      zt = mix(1, alvo, suave(0.35, 1, entra));
    }
    const Wv = W / zt; // largura do mundo que aparece na tela
    // O trilho anda a cerca de 1,2 m/s, com arrancada e freada: cada empurrão no joystick dura o que a distância pede
    {
      const durA = d1 / M / 1.2 + 0.7, durB = (L - d1) / M / 1.2 + 0.7;
      FB.moveA1 = FB.moveA0 + durA; FB.regua0 = FB.moveA1 + 0.15; FB.regua1 = FB.regua0 + 3.35;
      FB.moveB0 = FB.regua1 + 0.2; FB.moveB1 = FB.moveB0 + durB; FB.fim = FB.moveB1 + 0.2;
    }

    // ---------- movimento do trilho e ciclo da solda ----------
    // O trilho só anda enquanto o soldador segura o joystick do painel: um empurrão leva a emenda soldada até a
    // régua (d1), outro leva a próxima emenda para dentro da máquina (o resto da barra de 12 m).
    if (!parado) while (t - cicloInicio >= fimDe(cicloK)) { cicloInicio += fimDe(cicloK); cicloK++; }
    const fase = parado ? 7.6 : t - cicloInicio;
    const kAtual = parado ? 0 : cicloK;
    ajustarCiclo(kAtual);
    const limpa = !parado && limpaNa(kAtual);
    const lf = fase - FB.raspa1; // tempo dentro da limpeza
    if (!parado && t < CHEGA) {
      // abertura: o trilho entra pela direita e freia com a emenda 0 dentro da máquina
      const D = completa ? W * 0.95 : W * 0.35;
      const e = 1 - Math.pow(1 - t / CHEGA, 3);
      u = -D * (1 - e);
    } else {
      u = kAtual * L + d1 * suave(F.moveA0, F.moveA1, fase) + (L - d1) * suave(F.moveB0, F.moveB1, fase);
    }
    vel = uAntes === null || dt <= 0 ? 0 : (u - uAntes) / dt;
    uAntes = u;
    ciclo = { k: kAtual, inicio: cicloInicio };
    if (fase >= F.centelha && !soldada.has(kAtual)) soldada.set(kAtual, cicloInicio + F.centelha);
    // centelhamento: chuva de faíscas saindo da fresta para os dois lados
    const centelhando = !parado && ciclo !== null && fase > F.garra && fase < F.centelha;
    const forcaCentelha = centelhando ? suave(F.garra, F.garra + 0.3, fase) * (0.75 + 0.25 * Math.sin(t * 40)) : 0;
    if (centelhando) {
      // a porta está fechada: as faíscas escapam pelas frestas de baixo e da borda esquerda
      const n = Math.round(170 * dt * forcaCentelha + Math.random() * 0.6);
      const mWL = xm - 0.6 * M, mWB = topo + R + 0.2 * M, mWT = topo - 0.45 * M;
      for (let i = 0; i < n; i++) {
        if (Math.random() < 0.6) {
          faiscas.push({ x: mWL + Math.random() * 1.2 * M, y: mWB, vx: (Math.random() - 0.5) * 160, vy: 30 + Math.random() * 80, v: 0.25 + Math.random() * 0.35 });
        } else {
          faiscas.push({ x: mWL - 1, y: mWT + Math.random() * (mWB - mWT), vx: -(80 + Math.random() * 260), vy: -(20 + Math.random() * 160), v: 0.25 + Math.random() * 0.4 });
        }
      }
      // a Schlatter é aberta dos lados, onde o trilho entra e sai: ali vaza bastante faísca, em leque, para fora
      const nLado = Math.round(420 * dt * forcaCentelha + Math.random() * 0.6);
      for (let i = 0; i < nLado; i++) {
        const esq = Math.random() < 0.5;
        const x0 = esq ? xm - 1.8 * M + 2 : xm + 1.8 * M - 2;
        const y0 = topo - 0.25 * M + Math.random() * (R + 0.45 * M);
        const vx = (esq ? -1 : 1) * (140 + Math.random() * 420);
        faiscas.push({ x: x0, y: y0, vx, vy: -(Math.random() * 300) + 40, v: 0.35 + Math.random() * 0.5 });
      }
      // e um pouco pela grade da janelinha, entre as barras
      const jg = JANELINHA(M);
      const gx = xm - 0.6 * M + jg.abX, gy = piso - 2.6 * M + jg.y;
      const nGrade = Math.round(45 * dt * forcaCentelha + Math.random() * 0.3);
      for (let i = 0; i < nGrade; i++) {
        faiscas.push({ x: gx + Math.random() * jg.abW, y: gy + Math.random() * jg.h, vx: (Math.random() - 0.3) * 160, vy: -(Math.random() * 120), v: 0.2 + Math.random() * 0.3 });
      }
    }
    // garras: 0 em cima, 1 apertando o trilho
    const garra = !ciclo ? 0 : fase < F.garra ? suave(F.garraIni, F.garra, fase) : fase < F.rebarba ? 1 : 1 - suave(F.rebarba, F.sobe, fase);
    ultimoT = t;

    // ---------- câmera da abertura: começa perto da máquina e se afasta até o quadro normal ----------
    const kCam = cinema ? suave(CENA.recua0, CENA.recua1, t) : 1;
    if (kCam < 1) {
      const Z = mix(W < 600 ? 1.75 : 1.9, 1, kCam);
      const fx = xm, fy = piso - 1.2 * M;
      // no celular a página é mais alta que a tela: mira a parte do canvas que está visível
      const Hv = Math.max(H * 0.3, Math.min(H, window.innerHeight - cv.getBoundingClientRect().top));
      const axZ = Math.min(Math.max(W * 0.5, W - Z * (W - fx)), Z * fx);
      const ayZ = Math.max(Hv * 0.74, Hv - Z * (H - fy));
      const ax = mix(axZ, fx, kCam), ay = mix(ayZ, fy, kCam);
      ctx.fillStyle = cor(pal.ceuTopo);
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(ax, ay); ctx.scale(Z, Z); ctx.translate(-fx, -fy);
      camera = { Z, ax, ay, fx, fy };
    } else {
      camera = null;
      ctx.save();
      ctx.translate(0, -offY);
      // no celular (tela em pé) a cena fica pequena embaixo da legenda: no passeio, a câmera aproxima, com o chão
      // preso na beirada de baixo da tela, até a linha encher o espaço entre a legenda e o chão
      if (zt > 1.001) {
        const ancora = offY + Htela;
        ctx.translate(0, ancora); ctx.scale(zt, zt); ctx.translate(0, -ancora);
      }
    }
    // câmera do passeio: centraliza a estação da vez (entre uma e outra, desliza suave)
    let camX = 0;
    if (tour && !parado) {
      // na tela estreita a preparação não cabe inteira: mira o PR 01, com o operador dele e a Geismar ao lado
      const estreita = Wv < 10 * M;
      const foco = (e: (typeof ESTACOES_LINHA)[number]) =>
        (e.id === 'regua' ? xR : e.id === 'rolo' ? xR - 1.75 * M : e.id === 'preparacao' && estreita ? xm + 24 * M - d1 + 1.6 * M : xm + e.metros * M) - Wv * 0.5;
      const marcos: [number, number][] = [[0, 0], ...ESTACOES_LINHA.map((e): [number, number] => [e.p, foco(e)]), [1, foco(ESTACOES_LINHA[ESTACOES_LINHA.length - 1])]];
      for (let i = 0; i < marcos.length - 1; i++) {
        const [p0, c0] = marcos[i], [p1, c1] = marcos[i + 1];
        if (tour.p >= p0 && tour.p <= p1) { camX = mix(c0, c1, suave(p0, p1, tour.p)); break; }
      }
    }
    const vx0 = camX, vx1 = camX + Wv;

    // base: a cor do tema por baixo de tudo (o fundo de verdade é desenhado no mundo, logo abaixo)
    ctx.fillStyle = cor(pal.ceuTopo);
    ctx.fillRect(0, 0, W, H);

    // ---------- fundo (desenhado no mundo): o galpão e o que se vê lá fora ----------
    // Como nas fotos: o galpão não é fechado até o chão. A parede de telha escura fica no alto (com o cano vermelho de
    // incêndio e as eletrocalhas) e embaixo dela é aberto: aparece o pátio de brita, o capim, o barranco, os prédios
    // brancos com a faixa azul, os vagões e o guindaste parados e, lá longe, os galpões velhos de telhado enferrujado.
    // O que está lá fora anda mais devagar que a linha (parallax). Depois do fim do galpão é o pátio, a céu aberto.
    // Para ficar leve no celular, o que se repete (um vão do galpão, a mata de longe, o barranco) é desenhado uma vez
    // em telas à parte e só carimbado a cada quadro.
    const desenharFundoGalpao = () => {
      const tom = (c: RGB, k = 0.6): RGB => (escuro ? misturar(c, pal.ceuTopo, k) : c);
      // lá fora é dia de sol, em qualquer tema: nos temas escuros só um pouco mais apagado
      const tomF = (c: RGB, _k = 0): RGB => (escuro ? misturar(c, pal.ceuTopo, 0.14) : c);
      // truque de vagão de carga visto de lado (como nas fotos): duas rodas de aço com o friso, a caixa de rolamento
      // amarela no meio de cada roda, a lateral fundida com o arco e a janela onde ficam as molas e a ponta da travessa,
      // e as sapatas de freio. e = pixels por metro.
      const truqueVagao = (c: CanvasRenderingContext2D, bx: number, yR: number, e: number) => {
        const r = 0.42 * e, d = 0.86 * e, yC = yR - r;
        // rodas
        for (const sx of [-1, 1]) {
          const wx = bx + sx * d;
          c.fillStyle = cor(tomF([34, 35, 38])); c.beginPath(); c.arc(wx, yC, r, 0, 6.283); c.fill(); // friso
          const gR = c.createRadialGradient(wx - r * 0.3, yC - r * 0.3, 0, wx, yC, r * 0.9);
          gR.addColorStop(0, cor(tomF([132, 134, 138]))); gR.addColorStop(1, cor(tomF([70, 72, 76])));
          c.fillStyle = gR; c.beginPath(); c.arc(wx, yC, r * 0.86, 0, 6.283); c.fill(); // pista
          c.fillStyle = cor(tomF([56, 58, 62])); c.beginPath(); c.arc(wx, yC, r * 0.66, 0, 6.283); c.fill(); // disco
          c.strokeStyle = cor(tomF([96, 98, 104])); c.lineWidth = Math.max(1, 0.02 * e);
          c.beginPath(); c.arc(wx, yC, r * 0.5, 0, 6.283); c.stroke();
          // caixa de rolamento
          c.fillStyle = cor(tomF([196, 160, 56])); c.fillRect(wx - 0.13 * e, yC - 0.13 * e, 0.26 * e, 0.26 * e);
          c.fillStyle = cor(tomF([40, 40, 44])); c.beginPath(); c.arc(wx, yC, 0.06 * e, 0, 6.283); c.fill();
          // sapata de freio encostada na roda, do lado de dentro
          c.fillStyle = cor(tomF([46, 48, 52]));
          c.fillRect(wx - sx * (r + 0.02 * e) - (sx > 0 ? 0.06 * e : 0), yC - 0.18 * e, 0.06 * e, 0.36 * e);
        }
        // lateral do truque: barra de baixo (entre as caixas), a de cima em arco e a janela das molas
        c.fillStyle = cor(tomF([58, 60, 64]));
        c.beginPath();
        c.moveTo(bx - d - 0.16 * e, yC - 0.16 * e);
        c.lineTo(bx - 0.42 * e, yC - 0.5 * e); c.lineTo(bx + 0.42 * e, yC - 0.5 * e);
        c.lineTo(bx + d + 0.16 * e, yC - 0.16 * e);
        c.lineTo(bx + d + 0.16 * e, yC + 0.06 * e);
        c.lineTo(bx + d - 0.15 * e, yC + 0.06 * e);
        c.lineTo(bx + 0.4 * e, yC + 0.2 * e); c.lineTo(bx - 0.4 * e, yC + 0.2 * e);
        c.lineTo(bx - d + 0.15 * e, yC + 0.06 * e);
        c.lineTo(bx - d - 0.16 * e, yC + 0.06 * e);
        c.closePath(); c.fill();
        // janela com as molas e a ponta da travessa
        const jL = bx - 0.3 * e, jR = bx + 0.3 * e, jT = yC - 0.38 * e, jB = yC + 0.12 * e;
        c.fillStyle = cor(tomF([24, 25, 28])); c.fillRect(jL, jT, jR - jL, jB - jT);
        c.fillStyle = cor(tomF([70, 72, 76])); c.fillRect(jL - 0.03 * e, jT - 0.02 * e, jR - jL + 0.06 * e, 0.12 * e); // travessa
        c.strokeStyle = cor(tomF([176, 164, 120])); c.lineWidth = Math.max(1, 0.025 * e);
        c.beginPath();
        for (const mx of [-0.18, 0, 0.18]) {
          const x = bx + mx * e;
          for (let y = jT + 0.12 * e; y < jB - 0.02 * e; y += 0.05 * e) { c.moveTo(x - 0.06 * e, y); c.lineTo(x + 0.06 * e, y + 0.025 * e); }
        }
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(bx - d - 0.16 * e, yC - 0.17 * e, 2 * d + 0.32 * e, Math.max(1, 0.02 * e));
      };
      const Xm = (m: number) => xm + m * M;
      const fimG = Xm(-80);
      const yAbre = piso - 3.9 * M; // embaixo disso a parede é aberta
      const yParede = piso - 8.6 * M; // topo da parede: começa o telhado
      const yTileG = yParede - 2.0 * M; // a tela do vão do galpão começa um pouco acima das tesouras
      const yVisTopo = offY + Htela - Htela / zt - 4; // o alto do que aparece na tela (no mundo)
      const yTopo = Math.min(yTileG, yVisTopo);
      const lf = (xw: number, k: number) => camX + Wv / 2 + (xw - camX - Wv / 2) * k;
      const hash = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
      const vao = 7.5 * M;
      // resolução das telas à parte: a da tela, um pouco mais no celular em pé (lá a câmera do passeio aproxima)
      const dprF = Math.min(3, (cv.width / Math.max(1, W)) * (Htela > W * 1.15 ? 1.5 : 1));
      // ---- telas à parte (refeitas se mudar o tamanho, o tema ou a resolução) ----
      const chave = `${Math.round(M * 100)}|${escuro}|${pal.ceuTopo.join(',')}|${dprF}`;
      if (!fundoCache || fundoCache.chave !== chave) {
        const nova = (w: number, h: number, d: number) => {
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.ceil(w * d)); c.height = Math.max(1, Math.ceil(h * d));
          const x = c.getContext('2d');
          if (x) x.setTransform(d, 0, 0, d, 0, 0);
          return { c, x };
        };
        const P = 24 * M; // período das camadas de fora
        // mata e galpões velhos (lá longe), na resolução 1: é fundo
        const longe = nova(P, 4.6 * M, 1);
        if (longe.x) {
          const c = longe.x, y0 = piso - 4.6 * M, S = 4 * M, n = 6;
          const hm = (i: number) => hash(((i % n) + n) % n);
          c.fillStyle = cor(tomF([82, 128, 74]));
          for (let i = -2; i <= n + 1; i++) for (let j = 0; j < 4; j++) {
            const r = (0.7 + hash((((i % n) + n) % n) * 4 + j) * 0.8) * M;
            c.beginPath(); c.ellipse(i * S + j * 1.3 * M, piso - (2.9 + hash((((i % n) + n) % n) + j * 9) * 1.1) * M - y0, r * 1.3, r, 0, 0, 6.283); c.fill();
          }
          for (let i = -2; i <= n + 1; i++) {
            continue; // sem casas lá longe: só a mata (como nas fotos)
            if (hm(i + 40) < 0.45) continue;
            const x = i * S, w = (3 + hm(i + 41) * 3) * M, yR = piso - (2.5 + hm(i + 42) * 0.4) * M - y0;
            c.fillStyle = cor(tomF([150, 146, 140])); c.fillRect(x, yR + 0.35 * M, w, 1.2 * M);
            const gR = c.createLinearGradient(0, yR, 0, yR + 0.45 * M);
            gR.addColorStop(0, cor(tomF([168, 92, 56]))); gR.addColorStop(1, cor(tomF([118, 62, 40])));
            c.fillStyle = gR;
            c.beginPath(); c.moveTo(x - 0.2 * M, yR + 0.45 * M); c.lineTo(x + 0.3 * M, yR); c.lineTo(x + w - 0.3 * M, yR); c.lineTo(x + w + 0.2 * M, yR + 0.45 * M); c.closePath(); c.fill();
            c.fillStyle = cor(tomF([90, 50, 34]), 0.5);
            for (let rx = 0.4 * M; rx < w - 0.3 * M; rx += 0.9 * M) if (hash(i * 31 + rx / M) > 0.5) c.fillRect(x + rx, yR + 0.05 * M, 0.35 * M, 0.38 * M);
          }
        }
        // barranco de capim e o pátio de brita (meio)
        const meio = nova(P, 2.0 * M, dprF);
        if (meio.x) {
          const c = meio.x, y0 = piso - 2.0 * M, yB = piso - 0.5 * M - y0;
          c.fillStyle = cor(tomF([104, 152, 72]));
          c.beginPath(); c.moveTo(0, yB);
          for (let x = 0; x <= P + 1; x += 0.4 * M) {
            const q = x / P;
            c.lineTo(x, piso - (1.35 + 0.35 * Math.sin(q * 2 * Math.PI * 2) + 0.15 * Math.sin(q * 2 * Math.PI * 9)) * M - y0);
          }
          c.lineTo(P, yB); c.closePath(); c.fill();
          c.strokeStyle = cor(tomF([132, 176, 88])); c.lineWidth = Math.max(1, 0.03 * M);
          c.beginPath();
          const nT = Math.round(P / (0.22 * M));
          for (let k = 0; k < nT; k++) { const x = (k * P) / nT, h = (0.25 + hash(k) * 0.45) * M; c.moveTo(x, yB); c.lineTo(x + 0.06 * M, yB - h); }
          c.stroke();
          c.fillStyle = cor(tomF([170, 164, 154])); c.fillRect(0, yB, P, 2.0 * M - yB);
          c.fillStyle = cor(tomF([120, 114, 106]), 0.6);
          for (let x = 0; x < P; x += 7) c.fillRect(x + ((x * 13) % 5), yB + 2 + (((x * 7) % 9) / 9) * (2.0 * M - yB - 4), 2, 1.5);
        }
        // um vão do galpão: parede de telha, cano, eletrocalhas, viga, telhado com a tesoura e a coluna de treliça
        const hG = piso - yTileG;
        const gal = nova(vao, hG, dprF);
        if (gal.x) {
          const c = gal.x, Y = (y: number) => y - yTileG, cx = 0.4 * M;
          const parede = c.createLinearGradient(0, Y(yParede), 0, Y(yAbre));
          parede.addColorStop(0, cor(tom([62, 54, 48], 0.5))); parede.addColorStop(1, cor(tom([84, 72, 62], 0.5)));
          c.fillStyle = parede; c.fillRect(0, Y(yParede), vao, yAbre - yParede);
          const onda = vao / Math.max(1, Math.round(vao / Math.max(4, 0.16 * M)));
          c.fillStyle = cor(tom([40, 34, 30], 0.5), 0.55);
          for (let x = 0; x < vao - 0.5; x += onda) c.fillRect(x, Y(yParede), Math.max(1, onda * 0.3), yAbre - yParede);
          c.fillStyle = cor(tom([120, 106, 92], 0.5), 0.35);
          for (let x = onda * 0.55; x < vao; x += onda) c.fillRect(x, Y(yParede), 1, yAbre - yParede);
          c.fillStyle = cor(tom([30, 28, 26], 0.5), 0.8);
          for (const y of [piso - 5.2 * M, piso - 6.9 * M]) c.fillRect(0, Y(y), vao, Math.max(1.5, 0.05 * M));
          c.fillStyle = `rgba(255,255,255,${escuro ? 0.12 : 0.5})`;
          for (let x = 0; x < vao - 0.5; x += vao / 15) c.fillRect(x, Y(piso - 4.35 * M), 1.5, 1.5);
          c.fillStyle = cor(tom([196, 40, 40], 0.45)); c.fillRect(0, Y(piso - 7.6 * M), vao, Math.max(2, 0.09 * M));
          c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, Y(piso - 7.6 * M), vao, Math.max(1, 0.02 * M));
          const furo = vao / Math.max(1, Math.round(vao / (0.12 * M)));
          for (const y of [yAbre - 0.32 * M, piso - 6.0 * M]) {
            c.fillStyle = cor(tom([168, 172, 176], 0.5)); c.fillRect(0, Y(y), vao, Math.max(3, 0.13 * M));
            c.fillStyle = cor(tom([90, 94, 98], 0.5));
            for (let x = 0; x < vao - 0.5; x += furo) c.fillRect(x, Y(y) + 0.04 * M, Math.max(1, 0.04 * M), Math.max(1, 0.04 * M));
          }
          c.fillStyle = cor(tom([52, 52, 54], 0.5)); c.fillRect(0, Y(yAbre) - 0.12 * M, vao, 0.14 * M);
          c.fillStyle = cor(tom([46, 48, 52], 0.5)); c.fillRect(0, 0, vao, Y(yParede));
          c.fillStyle = cor(tom([70, 72, 76], 0.5), 0.6);
          for (let y = Y(yParede) - 1.6 * M; y > 0; y -= 0.22 * M) c.fillRect(0, y, vao, 1);
          const yt0 = Y(yParede - 0.1 * M), yt1 = Y(yParede - 1.3 * M);
          c.strokeStyle = cor(tom([96, 100, 106], 0.5)); c.lineWidth = Math.max(1, 0.05 * M);
          c.beginPath();
          c.moveTo(0, yt0); c.lineTo(vao, yt0); c.moveTo(0, yt1); c.lineTo(vao, yt1);
          for (let k = 0; k < 10; k++) { const x = (k * vao) / 10; c.moveTo(x, k % 2 === 0 ? yt0 : yt1); c.lineTo(x + vao / 10, k % 2 === 0 ? yt1 : yt0); }
          c.stroke();
          const corC = cor(tom([128, 132, 138], 0.5));
          c.fillStyle = corC;
          c.fillRect(cx - 0.2 * M, yt1, 0.07 * M, hG - yt1);
          c.fillRect(cx + 0.13 * M, yt1, 0.07 * M, hG - yt1);
          c.strokeStyle = corC; c.lineWidth = Math.max(1, 0.025 * M);
          c.beginPath();
          for (let y = hG; y > yt1; y -= 0.45 * M) { c.moveTo(cx - 0.17 * M, y); c.lineTo(cx + 0.17 * M, y - 0.22 * M); c.lineTo(cx - 0.17 * M, y - 0.45 * M); }
          c.stroke();
          c.fillStyle = cor(tom([90, 94, 100], 0.5)); c.fillRect(cx - 0.32 * M, hG - 0.06 * M, 0.64 * M, 0.06 * M);
          c.fillStyle = cor(tom([60, 62, 66], 0.5)); c.fillRect(cx + vao / 2 - 0.25 * M, yt1 + 0.24 * M, 0.5 * M, 0.08 * M);
        }
        // guincho burro (o guindaste ferroviário) no vagão plataforma dele e o vagão azul PDR 332 5792, como na foto:
        // desenhados uma vez aqui e carimbados. Origem: x = 0 na ponta esquerda, y = 0 no topo do trilho lá fora.
        const TW = 27 * M, TH = 5.2 * M;
        const trem = nova(TW, TH + 0.1 * M, dprF);
        if (trem.x) {
          const c = trem.x, yR = TH; // topo do trilho
          const ocre: RGB = [206, 164, 92], ocreS: RGB = [170, 128, 64], ocreL: RGB = [226, 190, 122];
          const truque = (bx: number) => truqueVagao(c, bx, yR, M);
          // vagão plataforma do guincho (chassi escuro)
          const pfL = 0, pfR = 10 * M, yDeck = yR - 1.05 * M;
          c.fillStyle = cor(tomF([58, 60, 64])); c.fillRect(pfL, yDeck, pfR - pfL, 0.32 * M);
          c.fillStyle = cor(tomF([38, 40, 44])); c.fillRect(pfL, yDeck + 0.32 * M, pfR - pfL, 0.08 * M);
          truque(pfL + 1.6 * M); truque(pfR - 1.6 * M);
          // corpo do guincho: casa de máquinas com o contrapeso atrás (traseira em ângulo) e a cabine na frente
          const gL = 2.2 * M, gR = 7.4 * M, gT = yDeck - 3.2 * M;
          c.fillStyle = cor(tomF([70, 72, 76])); c.fillRect(gL + 0.6 * M, yDeck - 0.35 * M, 4.2 * M, 0.35 * M); // giro
          const gC = c.createLinearGradient(gL, 0, gR, 0);
          gC.addColorStop(0, cor(tomF(ocreS))); gC.addColorStop(0.5, cor(tomF(ocre))); gC.addColorStop(1, cor(tomF(ocreL)));
          c.fillStyle = gC;
          c.beginPath();
          c.moveTo(gL, yDeck - 0.35 * M); c.lineTo(gL, gT + 1.1 * M); c.lineTo(gL + 0.9 * M, gT + 0.15 * M);
          c.lineTo(gL + 3.0 * M, gT); c.lineTo(gR - 0.5 * M, gT); c.lineTo(gR, gT + 0.6 * M); c.lineTo(gR, yDeck - 0.35 * M); c.closePath(); c.fill();
          // contrapeso (a traseira inclinada, mais escura) e as grades de ventilação
          c.fillStyle = cor(tomF(ocreS));
          c.beginPath(); c.moveTo(gL, yDeck - 0.35 * M); c.lineTo(gL, gT + 1.1 * M); c.lineTo(gL + 0.9 * M, gT + 0.15 * M); c.lineTo(gL + 1.2 * M, gT + 0.15 * M); c.lineTo(gL + 0.5 * M, yDeck - 0.35 * M); c.closePath(); c.fill();
          c.fillStyle = cor(tomF([150, 112, 56]));
          for (let k = 0; k < 6; k++) c.fillRect(gL + 1.3 * M + k * 0.13 * M, gT + 0.6 * M, 0.06 * M, 0.7 * M);
          // escadinha subindo pela lateral
          c.strokeStyle = cor(tomF([120, 90, 46])); c.lineWidth = Math.max(1, 0.03 * M);
          c.beginPath(); c.moveTo(gL + 2.3 * M, yDeck - 0.35 * M); c.lineTo(gL + 3.0 * M, gT + 0.2 * M); c.moveTo(gL + 2.6 * M, yDeck - 0.35 * M); c.lineTo(gL + 3.3 * M, gT + 0.2 * M);
          for (let k = 1; k < 9; k++) { const f = k / 9; c.moveTo(mix(gL + 2.3 * M, gL + 3.0 * M, f), mix(yDeck - 0.35 * M, gT + 0.2 * M, f)); c.lineTo(mix(gL + 2.6 * M, gL + 3.3 * M, f), mix(yDeck - 0.35 * M, gT + 0.2 * M, f)); }
          c.stroke();
          // placa branca colada na lateral
          c.fillStyle = cor(tomF([236, 236, 230])); c.fillRect(gL + 1.0 * M, gT + 1.7 * M, 0.75 * M, 0.55 * M);
          // cabine: vidros escuros do lado e os dois vidros grandes na frente
          c.fillStyle = cor(tomF([56, 66, 74]));
          c.beginPath(); c.moveTo(gR - 2.0 * M, gT + 0.35 * M); c.lineTo(gR - 1.0 * M, gT + 0.35 * M); c.lineTo(gR - 1.0 * M, gT + 1.6 * M); c.lineTo(gR - 2.0 * M, gT + 1.6 * M); c.closePath(); c.fill();
          c.fillStyle = cor(tomF([84, 98, 108]));
          c.fillRect(gR - 0.85 * M, gT + 0.75 * M, 0.38 * M, 0.95 * M); c.fillRect(gR - 0.4 * M, gT + 0.85 * M, 0.3 * M, 0.85 * M);
          c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(gR - 1.9 * M, gT + 0.45 * M, 0.12 * M, 0.9 * M);
          c.strokeStyle = cor(tomF(ocreS)); c.lineWidth = Math.max(1, 0.04 * M); c.strokeRect(gR - 2.0 * M, gT + 0.35 * M, 1.0 * M, 1.25 * M);
          // pé da lança e a lança de treliça subindo de leve, com a roldana na ponta
          const p0: [number, number] = [gR - 0.6 * M, yDeck - 0.9 * M], p1: [number, number] = [TW - 0.6 * M, gT + 0.2 * M];
          const nx = p1[0] - p0[0], ny = p1[1] - p0[1], comp = Math.hypot(nx, ny), ux = nx / comp, uy = ny / comp, px = -uy, py = ux;
          const altura = (f: number) => mix(0.55, 0.3, f) * M;
          const ponto = (f: number, lado: number): [number, number] => [p0[0] + nx * f + px * altura(f) * lado * 0.5, p0[1] + ny * f + py * altura(f) * lado * 0.5];
          c.strokeStyle = cor(tomF(ocre)); c.lineWidth = Math.max(1.5, 0.07 * M); c.lineCap = 'round';
          c.beginPath();
          const a0 = ponto(0, -1), a1 = ponto(1, -1), b0 = ponto(0, 1), b1 = ponto(1, 1);
          c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]); c.moveTo(b0[0], b0[1]); c.lineTo(b1[0], b1[1]); c.stroke();
          c.lineWidth = Math.max(1, 0.035 * M);
          c.beginPath();
          const nTr = 16;
          for (let k = 0; k < nTr; k++) {
            const f0 = k / nTr, f1 = (k + 1) / nTr;
            const s0 = ponto(f0, k % 2 ? 1 : -1), s1 = ponto(f1, k % 2 ? -1 : 1);
            c.moveTo(s0[0], s0[1]); c.lineTo(s1[0], s1[1]);
          }
          c.stroke();
          c.fillStyle = cor(tomF(ocreS)); c.beginPath(); c.arc(p1[0], p1[1], 0.22 * M, 0, 6.283); c.fill();
          c.fillStyle = cor(tomF([60, 60, 62])); c.beginPath(); c.arc(p1[0], p1[1], 0.08 * M, 0, 6.283); c.fill();
          c.fillStyle = cor(tomF(ocre)); c.fillRect(p0[0] - 0.3 * M, p0[1] - 0.2 * M, 0.6 * M, 0.5 * M); // pé da lança
          // cabo de içamento da cabine até a ponta
          c.strokeStyle = cor(tomF([60, 62, 66])); c.lineWidth = 1;
          c.beginPath(); c.moveTo(gR - 1.2 * M, gT); c.lineTo(p1[0], p1[1] - 0.2 * M); c.stroke();
          c.lineCap = 'butt';
          // vagão azul PDR, com os montantes e os reforços em triângulo, a ferrugem escorrendo
          const vL = 10.3 * M, vR = TW - 0.2 * M, vT = yR - 2.75 * M, vB = yR - 0.75 * M;
          truque(vL + 1.8 * M); truque(vR - 1.8 * M);
          c.fillStyle = cor(tomF([46, 48, 52])); c.fillRect(vL - 0.3 * M, vB - 0.05 * M, 0.4 * M, 0.18 * M); // engate
          const azul: RGB = [150, 186, 212];
          c.fillStyle = cor(tomF(azul));
          c.beginPath(); c.moveTo(vL, vT); c.lineTo(vR, vT); c.lineTo(vR, vB - 0.25 * M); c.lineTo(vR - 0.6 * M, vB); c.lineTo(vL + 0.6 * M, vB); c.lineTo(vL, vB - 0.25 * M); c.closePath(); c.fill();
          c.fillStyle = cor(tomF([124, 160, 188])); c.fillRect(vL, vT, vR - vL, 0.12 * M); c.fillRect(vL, vB - 0.32 * M, vR - vL, 0.1 * M);
          // ferrugem
          for (let k = 0; k < 9; k++) {
            const rx = vL + (0.6 + hash(k + 70) * 0.9 * ((vR - vL) / M - 1.2)) * M;
            const g = c.createLinearGradient(0, vT + 0.1 * M, 0, vT + (0.5 + hash(k + 80)) * M);
            g.addColorStop(0, cor(tomF([164, 92, 54]), 0.75)); g.addColorStop(1, cor(tomF([164, 92, 54]), 0));
            c.fillStyle = g; c.fillRect(rx, vT + 0.1 * M, (0.15 + hash(k + 90) * 0.5) * M, (0.5 + hash(k + 80)) * M);
          }
          // montantes e os triângulos
          const nP = 6, passo = (vR - vL) / nP;
          c.strokeStyle = cor(tomF([118, 154, 182])); c.lineWidth = Math.max(1.5, 0.08 * M);
          c.beginPath();
          for (let k = 0; k <= nP; k++) { const x = vL + k * passo; c.moveTo(x, vT); c.lineTo(x, vB - 0.3 * M); }
          for (let k = 0; k < nP; k++) {
            const x = vL + k * passo;
            c.moveTo(x + passo * 0.12, vB - 0.35 * M); c.lineTo(x + passo * 0.42, vT + 0.15 * M);
            c.moveTo(x + passo * 0.58, vT + 0.15 * M); c.lineTo(x + passo * 0.88, vB - 0.35 * M);
          }
          c.stroke();
          c.fillStyle = 'rgba(255,255,255,.18)';
          for (let k = 0; k <= nP; k++) c.fillRect(vL + k * passo - 0.02 * M, vT, 0.03 * M, vB - vT - 0.3 * M);
          // furos, o número e o volante do freio de mão
          c.fillStyle = cor(tomF([40, 44, 50]));
          for (let k = 0; k < nP; k++) for (const d of [0.38, 0.5]) { c.beginPath(); c.arc(vL + k * passo + passo * d, vB - 0.48 * M, 0.06 * M, 0, 6.283); c.fill(); }
          c.fillStyle = cor(tomF([236, 240, 244]));
          c.font = `600 ${0.24 * M}px ${fonte('--font-barlow', 'Arial, Helvetica, sans-serif')}`;
          c.textBaseline = 'middle'; c.fillText('PDR 332 5792', vL + passo * 3.2, vB - 0.48 * M);
          const fx = vR - passo * 0.45, fy = vB - 0.7 * M;
          c.strokeStyle = cor(tomF([240, 240, 236])); c.lineWidth = Math.max(1, 0.04 * M);
          c.beginPath(); c.arc(fx, fy, 0.32 * M, 0, 6.283);
          for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; c.moveTo(fx, fy); c.lineTo(fx + Math.cos(a) * 0.32 * M, fy + Math.sin(a) * 0.32 * M); }
          c.stroke();
        }
        fundoCache = { chave, longe: longe.c, meio: meio.c, galpao: gal.c, trem: trem.c, P };
      }
      const fc = fundoCache;
      // céu
      const ceu = ctx.createLinearGradient(0, piso - 12 * M, 0, piso);
      ceu.addColorStop(0, cor(tomF([84, 146, 214], 0.72)));
      ceu.addColorStop(0.7, cor(tomF([170, 206, 236], 0.72)));
      ceu.addColorStop(1, cor(tomF([224, 234, 240], 0.72)));
      ctx.fillStyle = ceu; ctx.fillRect(vx0, yTopo, vx1 - vx0, piso - yTopo);
      // o sol, sobre o pátio do TLS (a céu aberto)
      {
        const sx = lf(Xm(-98), 0.12), sy = piso - 9.5 * M;
        if (sx > vx0 - 3 * M && sx < vx1 + 3 * M) {
          const gs = ctx.createRadialGradient(sx, sy, 0, sx, sy, 3 * M);
          gs.addColorStop(0, 'rgba(255,250,225,.95)'); gs.addColorStop(0.18, 'rgba(255,236,170,.6)'); gs.addColorStop(1, 'rgba(255,230,160,0)');
          ctx.fillStyle = gs; ctx.fillRect(sx - 3 * M, sy - 3 * M, 6 * M, 6 * M);
          ctx.fillStyle = 'rgb(255,252,236)'; ctx.beginPath(); ctx.arc(sx, sy, 0.45 * M, 0, 6.283); ctx.fill();
        }
      }
      // nuvens, bem devagar
      ctx.fillStyle = cor(tomF([255, 255, 255], 0.8), escuro ? 0.25 : 0.85);
      {
        const S = 9 * M, k = 0.1, base = camX * (1 - k) - (parado ? 0 : t * 0.15 * M);
        const i0 = Math.floor((vx0 - base) / S) - 1, i1 = Math.ceil((vx1 - base) / S) + 1;
        for (let i = i0; i <= i1; i++) {
          if (hash(i) < 0.35) continue;
          const nx = base + i * S + hash(i + 7) * 3 * M, ny = piso - (6 + hash(i + 3) * 4) * M, r = (0.4 + hash(i + 5) * 0.4) * M;
          ctx.beginPath();
          for (const [dx, dy, rr] of [[0, 0, 1], [0.9, -0.35, 0.85], [1.8, 0, 0.95], [0.9, 0.2, 1]] as [number, number, number][]) {
            ctx.moveTo(nx + dx * r * 1.4 + rr * r * 1.5, ny + dy * r);
            ctx.ellipse(nx + dx * r * 1.4, ny + dy * r, rr * r * 1.5, rr * r * 0.8, 0, 0, 6.283);
          }
          ctx.fill();
        }
      }
      // as camadas de fora, carimbadas
      const carimbo = (img: HTMLCanvasElement, k: number, y0: number, h: number) => {
        const base = camX * (1 - k);
        for (let j = Math.floor((vx0 - base) / fc.P); base + j * fc.P < vx1; j++) ctx.drawImage(img, base + j * fc.P, y0, fc.P, h);
      };
      carimbo(fc.longe, 0.25, piso - 4.6 * M, 4.6 * M);
      carimbo(fc.meio, 0.5, piso - 2.0 * M, 2.0 * M);
      // o barranco de capim alto, por todo o fundo (como nas fotos e no vídeo do pátio); atrás do pátio do TLS (como no vídeo): logo atrás da pilha, a rua de serviço clara e o guarda-corpo de tubo;
      // depois sobe um barranco grande de capim que tampa quase todo o fundo. Lá em cima do barranco: o monte de brita
      // escura, o contêiner, as pilhas de dormentes velhos, os vagões velhos avermelhados e as árvores.
      {
        const pa = vx0, pb = vx1;
        if (pa < pb) {
          const k = 0.6, pr = (m: number) => lf(Xm(m), k);
          const visL = (a: number, b: number) => b > pa - M && a < pb + M;
          const yCrista = piso - 3.3 * M; // alto do barranco
          const crista = (x: number) => yCrista + (0.18 * Math.sin((x - camX * (1 - k)) / M * 0.35) + 0.1 * Math.sin((x - camX * (1 - k)) / M * 1.3)) * M;
          // árvores atrás do barranco
          ctx.fillStyle = cor(tomF([74, 116, 64]));
          for (let x = Math.floor((pa - camX * (1 - k)) / (1.6 * M)) * 1.6 * M + camX * (1 - k); x < pb + M; x += 1.6 * M) {
            const q = Math.round((x - camX * (1 - k)) / (1.6 * M));
            if (hash(q + 300) < 0.35) continue;
            const r = (0.7 + hash(q + 301) * 0.7) * M;
            ctx.beginPath(); ctx.ellipse(x, crista(x) - r * 0.6, r * 1.2, r, 0, 0, 6.283); ctx.fill();
          }
          // coisas em cima do barranco
          const yTopo2 = (x: number) => crista(x) + 0.08 * M;
          // composição de vagões velhos (gôndolas avermelhadas, como no vídeo) parada num desvio lá em cima do barranco,
          // engatados, com o lastro e o trilho embaixo
          {
            const e = 0.55 * M, wv = 9.5 * e, gap = 0.5 * e;
            const x0c = pr(-80);
            const yRv = yCrista - 0.28 * M; // trilho do desvio
            const n = 4, xFim = x0c - n * (wv + gap);
            if (visL(xFim - M, x0c + M)) {
              ctx.fillStyle = cor(tomF([140, 132, 120]));
              ctx.beginPath(); ctx.moveTo(xFim - 2 * M, yRv + 0.6 * M); ctx.lineTo(xFim - 1.4 * M, yRv + 0.05 * M); ctx.lineTo(x0c + 1.4 * M, yRv + 0.05 * M); ctx.lineTo(x0c + 2 * M, yRv + 0.6 * M); ctx.closePath(); ctx.fill();
              ctx.fillStyle = cor(tomF([88, 66, 50])); for (let x = xFim - 1.3 * M; x < x0c + 1.3 * M; x += 0.5 * M) ctx.fillRect(x, yRv, 0.26 * M, 0.06 * M);
              ctx.fillStyle = cor(tomF([150, 146, 142])); ctx.fillRect(xFim - 1.4 * M, yRv - 0.04 * M, x0c - xFim + 2.8 * M, 0.05 * M);
              const corpos: RGB[] = [[132, 62, 46], [120, 70, 52], [140, 58, 44], [112, 66, 54]];
              for (let i = 0; i < n; i++) {
                const vR = x0c - i * (wv + gap), vL = vR - wv;
                if (!visL(vL, vR)) continue;
                const yChassi = yRv - 0.95 * e, vT = yChassi - 2.1 * e;
                truqueVagao(ctx, vL + 1.6 * e, yRv, e); truqueVagao(ctx, vR - 1.6 * e, yRv, e);
                ctx.fillStyle = cor(tomF([46, 48, 52])); ctx.fillRect(vL - 0.1 * e, yChassi, wv + 0.2 * e, 0.22 * e);
                ctx.fillRect(vR, yChassi + 0.05 * e, gap / 2, 0.1 * e); ctx.fillRect(vL - gap / 2, yChassi + 0.05 * e, gap / 2, 0.1 * e); // engates
                const c0 = corpos[i % corpos.length];
                const gC = ctx.createLinearGradient(0, vT, 0, yChassi);
                gC.addColorStop(0, cor(tomF(misturar(c0, [255, 255, 255], 0.08)))); gC.addColorStop(1, cor(tomF(misturar(c0, [0, 0, 0], 0.18))));
                ctx.fillStyle = gC; ctx.fillRect(vL, vT, wv, yChassi - vT);
                // ferrugem e manchas
                for (let k2 = 0; k2 < 6; k2++) {
                  const rx = vL + hash(i * 13 + k2) * (wv - 0.8 * e);
                  ctx.fillStyle = cor(tomF([168, 98, 58]), 0.45);
                  ctx.fillRect(rx, vT + hash(i * 7 + k2) * 1.2 * e, (0.4 + hash(k2 + i) * 0.8) * e, (0.3 + hash(k2 * 3 + i) * 0.6) * e);
                }
                // montantes e as faixas de cima e de baixo
                ctx.fillStyle = cor(tomF(misturar(c0, [0, 0, 0], 0.32)));
                const nm = 8;
                for (let k2 = 0; k2 <= nm; k2++) ctx.fillRect(vL + (k2 * (wv - 0.12 * e)) / nm, vT, 0.12 * e, yChassi - vT);
                ctx.fillRect(vL, vT, wv, 0.14 * e); ctx.fillRect(vL, yChassi - 0.18 * e, wv, 0.18 * e);
                ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(vL, vT, wv, Math.max(1, 0.04 * e));
                // número pintado e o volante do freio numa das pontas
                ctx.fillStyle = cor(tomF([232, 228, 220]), 0.85);
                ctx.font = `600 ${0.32 * e}px ${fonte('--font-barlow', 'Arial, Helvetica, sans-serif')}`;
                ctx.textBaseline = 'middle'; ctx.fillText(`GDT ${(612000 + i * 1373) % 999999}`, vL + 0.5 * e, yChassi - 0.42 * e);
                if (i % 2 === 0) {
                  ctx.strokeStyle = cor(tomF([220, 220, 216])); ctx.lineWidth = Math.max(1, 0.05 * e);
                  ctx.beginPath(); ctx.arc(vR - 0.5 * e, vT + 0.7 * e, 0.3 * e, 0, 6.283); ctx.stroke();
                }
              }
            }
          }
          const bx = pr(-93);
          if (visL(bx - 2 * M, bx + 2 * M)) {
            const yb = yTopo2(bx);
            ctx.fillStyle = cor(tomF([84, 88, 98]));
            ctx.beginPath(); ctx.moveTo(bx - 1.7 * M, yb); ctx.quadraticCurveTo(bx - 0.5 * M, yb - 1.0 * M, bx, yb - 1.05 * M); ctx.quadraticCurveTo(bx + 0.5 * M, yb - 1.0 * M, bx + 1.7 * M, yb); ctx.closePath(); ctx.fill();
            ctx.fillStyle = cor(tomF([120, 124, 134]), 0.5);
            for (let q = 0; q < 30; q++) ctx.fillRect(bx + (hash(q) - 0.5) * 2.4 * M, yb - hash(q + 9) * 0.8 * M, 2, 2);
          }
          const ctn = pr(-101);
          if (visL(ctn, ctn + 2.6 * M)) {
            const yb = yTopo2(ctn + 1.3 * M);
            ctx.fillStyle = cor(tomF([92, 120, 140])); ctx.fillRect(ctn, yb - 1.1 * M, 2.6 * M, 1.1 * M);
            ctx.strokeStyle = cor(tomF([70, 96, 114])); ctx.lineWidth = 1; ctx.beginPath();
            for (let x = ctn + 0.12 * M; x < ctn + 2.6 * M; x += 0.12 * M) { ctx.moveTo(x, yb - 1.1 * M); ctx.lineTo(x, yb); } ctx.stroke();
          }
          const dx = pr(-86);
          if (visL(dx, dx + 3.6 * M)) {
            const yb = yTopo2(dx + 1.8 * M);
            for (let r = 0; r < 3; r++) for (let q = 0; q < 6; q++) {
              ctx.fillStyle = cor(tomF(hash(r * 7 + q) > 0.5 ? [96, 70, 50] : [114, 86, 62]));
              ctx.fillRect(dx + q * 0.58 * M + (r % 2) * 0.2 * M, yb - (r + 1) * 0.18 * M, 0.5 * M, 0.15 * M);
            }
          }
          // o barranco de capim, cobrindo do alto até a rua
          const yRua = piso - 0.7 * M;
          const gB = ctx.createLinearGradient(0, yCrista, 0, yRua);
          gB.addColorStop(0, cor(tomF([116, 166, 74]))); gB.addColorStop(1, cor(tomF([96, 146, 62])));
          ctx.fillStyle = gB;
          ctx.beginPath(); ctx.moveTo(pa - M, yRua);
          for (let x = pa - M; x <= pb + M; x += 0.3 * M) ctx.lineTo(x, crista(x));
          ctx.lineTo(pb + M, yRua); ctx.closePath(); ctx.fill();
          // tufos e moitas no barranco
          ctx.strokeStyle = cor(tomF([128, 176, 84]), 0.7); ctx.lineWidth = Math.max(1, 0.025 * M);
          ctx.beginPath();
          for (let x = Math.floor(pa / (0.18 * M)) * 0.18 * M; x < pb; x += 0.18 * M) {
            const q = Math.round(x / (0.18 * M));
            const y = mix(crista(x), yRua, hash(q + 500));
            const h = (0.06 + hash(q + 501) * 0.1) * M;
            ctx.moveTo(x - 0.04 * M, y); ctx.lineTo(x, y - h); ctx.lineTo(x + 0.04 * M, y);
          }
          ctx.stroke();
          ctx.fillStyle = cor(tomF([78, 124, 56]), 0.8);
          for (let x = Math.floor(pa / (1.3 * M)) * 1.3 * M; x < pb; x += 1.3 * M) {
            const q = Math.round(x / (1.3 * M));
            if (hash(q + 600) < 0.5) continue;
            const y = mix(crista(x) + 0.4 * M, yRua - 0.2 * M, hash(q + 601));
            ctx.beginPath(); ctx.ellipse(x, y, 0.4 * M, 0.2 * M, 0, 0, 6.283); ctx.fill();
          }
          // rua de serviço clara e o guarda-corpo de tubo, só no pátio (a céu aberto)
          const pbR = Math.min(pb, fimG);
          if (pa < pbR) {
          ctx.fillStyle = cor(tomF([212, 208, 200])); ctx.fillRect(pa, yRua, pbR - pa, piso - yRua);
          ctx.fillStyle = cor(tomF([186, 182, 174])); ctx.fillRect(pa, yRua, pbR - pa, 0.05 * M);
          ctx.fillStyle = cor(tomF([150, 154, 160])); ctx.fillRect(pa, yRua - 0.5 * M, pbR - pa, 0.06 * M);
          ctx.fillStyle = cor(tomF([214, 218, 222])); ctx.fillRect(pa, yRua - 0.5 * M, pbR - pa, 0.02 * M);
          ctx.fillStyle = cor(tomF([130, 134, 140]));
          for (let x = Math.floor(pa / (2 * M)) * 2 * M; x < pbR; x += 2 * M) ctx.fillRect(x, yRua - 0.5 * M, 0.05 * M, 0.5 * M);
          }
        }
      }
      // o que está parado lá fora (camada do meio)
      {
        const k = 0.5, sz = 0.85;
        const pr = (m: number) => lf(Xm(m), k);
        const visL = (a: number, b: number) => b > vx0 - M && a < vx1 + M;
        const predio = (x0: number, w: number, h: number, porta: boolean) => {
          if (!visL(x0, x0 + w)) return;
          const yT = piso - 0.45 * M - h;
          ctx.fillStyle = cor(tomF([236, 236, 230])); ctx.fillRect(x0, yT, w, h);
          ctx.fillStyle = cor(tomF([36, 84, 168])); ctx.fillRect(x0, yT + h * 0.68, w, h * 0.32);
          ctx.fillStyle = cor(tomF([196, 196, 190])); ctx.fillRect(x0 - 0.15 * M, yT - 0.18 * M, w + 0.3 * M, 0.2 * M);
          ctx.strokeStyle = cor(tomF([235, 235, 232])); ctx.lineWidth = 1;
          for (let jx = x0 + 0.5 * M; jx < x0 + w - 1.0 * M; jx += 1.7 * M) {
            ctx.fillStyle = cor(tomF([90, 100, 110])); ctx.fillRect(jx, yT + h * 0.22, 0.8 * M * sz, 0.6 * M * sz);
            ctx.beginPath();
            for (let g = 1; g < 4; g++) { ctx.moveTo(jx + g * 0.2 * M * sz, yT + h * 0.22); ctx.lineTo(jx + g * 0.2 * M * sz, yT + h * 0.22 + 0.6 * M * sz); }
            ctx.moveTo(jx, yT + h * 0.22 + 0.3 * M * sz); ctx.lineTo(jx + 0.8 * M * sz, yT + h * 0.22 + 0.3 * M * sz);
            ctx.stroke();
          }
          if (porta) { ctx.fillStyle = cor(tomF([214, 216, 214])); ctx.fillRect(x0 + w - 1.0 * M, yT + h * 0.3, 0.7 * M, h * 0.7); }
        };
        // sala do Setor de Metalurgia, atrás das boleteiras (como na foto): bloco branco com a barra azul embaixo, a
        // platibanda, a calha, as janelas basculantes com grade e vidro, a porta de chapa azul, o ar-condicionado, a
        // luminária e o extintor na parede
        {
          const w = 9 * M * sz, h = 3.0 * M * sz, x0 = pr(-58), yT = piso - 0.45 * M - h;
          if (visL(x0 - M, x0 + w + M)) {
            const gP = ctx.createLinearGradient(0, yT, 0, yT + h);
            gP.addColorStop(0, cor(tomF([244, 244, 240]))); gP.addColorStop(1, cor(tomF([224, 224, 218])));
            ctx.fillStyle = gP; ctx.fillRect(x0, yT, w, h);
            // barra azul com um leve brilho e o rodapé
            const gA = ctx.createLinearGradient(0, yT + h * 0.66, 0, yT + h);
            gA.addColorStop(0, cor(tomF([46, 98, 186]))); gA.addColorStop(1, cor(tomF([30, 72, 150])));
            ctx.fillStyle = gA; ctx.fillRect(x0, yT + h * 0.66, w, h * 0.34);
            ctx.fillStyle = cor(tomF([24, 56, 120])); ctx.fillRect(x0, yT + h - 0.08 * M, w, 0.08 * M);
            // platibanda e calha
            ctx.fillStyle = cor(tomF([214, 214, 208])); ctx.fillRect(x0 - 0.18 * M, yT - 0.32 * M, w + 0.36 * M, 0.34 * M);
            ctx.fillStyle = cor(tomF([186, 186, 180])); ctx.fillRect(x0 - 0.18 * M, yT - 0.02 * M, w + 0.36 * M, 0.05 * M);
            ctx.fillStyle = cor(tomF([170, 172, 174])); ctx.fillRect(x0 + w - 0.12 * M, yT, 0.07 * M, h); // condutor da calha
            // janelas basculantes: moldura, vidro escuro com reflexo, grade
            const nJ = 4, jw = 0.95 * M * sz, jh = 0.75 * M * sz, jy = yT + h * 0.2;
            for (let k2 = 0; k2 < nJ; k2++) {
              const jx = x0 + 0.55 * M + k2 * 1.55 * M;
              ctx.fillStyle = cor(tomF([200, 200, 196])); ctx.fillRect(jx - 0.05 * M, jy - 0.05 * M, jw + 0.1 * M, jh + 0.12 * M);
              const gV = ctx.createLinearGradient(jx, jy, jx + jw, jy + jh);
              gV.addColorStop(0, cor(tomF([96, 120, 140]))); gV.addColorStop(1, cor(tomF([60, 74, 88])));
              ctx.fillStyle = gV; ctx.fillRect(jx, jy, jw, jh);
              ctx.fillStyle = 'rgba(255,255,255,.18)';
              ctx.beginPath(); ctx.moveTo(jx, jy + jh * 0.6); ctx.lineTo(jx + jw * 0.4, jy); ctx.lineTo(jx + jw * 0.55, jy); ctx.lineTo(jx, jy + jh * 0.85); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = cor(tomF([236, 236, 232])); ctx.lineWidth = Math.max(1, 0.025 * M);
              ctx.beginPath();
              for (let g = 1; g < 4; g++) { ctx.moveTo(jx + (g * jw) / 4, jy); ctx.lineTo(jx + (g * jw) / 4, jy + jh); }
              for (let g = 1; g < 3; g++) { ctx.moveTo(jx, jy + (g * jh) / 3); ctx.lineTo(jx + jw, jy + (g * jh) / 3); }
              ctx.stroke();
              ctx.fillStyle = cor(tomF([180, 180, 176])); ctx.fillRect(jx - 0.08 * M, jy + jh + 0.06 * M, jw + 0.16 * M, 0.05 * M); // peitoril
            }
            // porta de chapa azul com a vista e a maçaneta
            const px = x0 + w - 1.15 * M, pw = 0.8 * M, py = yT + h * 0.26;
            ctx.fillStyle = cor(tomF([200, 200, 196])); ctx.fillRect(px - 0.06 * M, py - 0.06 * M, pw + 0.12 * M, yT + h - py + 0.06 * M);
            ctx.fillStyle = cor(tomF([58, 104, 170])); ctx.fillRect(px, py, pw, yT + h - py - 0.08 * M);
            ctx.strokeStyle = cor(tomF([40, 82, 146])); ctx.lineWidth = 1;
            ctx.beginPath(); for (let y = py + 0.2 * M; y < yT + h - 0.2 * M; y += 0.12 * M) { ctx.moveTo(px + 0.08 * M, y); ctx.lineTo(px + pw - 0.08 * M, y); } ctx.stroke();
            ctx.fillStyle = cor(tomF([210, 210, 206])); ctx.fillRect(px + pw - 0.18 * M, py + 0.9 * M * sz, 0.1 * M, 0.04 * M);
            // luminária sobre a porta
            ctx.fillStyle = cor(tomF([70, 72, 76])); ctx.fillRect(px + pw / 2 - 0.15 * M, py - 0.28 * M, 0.3 * M, 0.1 * M);
            ctx.fillStyle = cor(tomF([255, 246, 210])); ctx.fillRect(px + pw / 2 - 0.12 * M, py - 0.18 * M, 0.24 * M, 0.03 * M);
            // ar-condicionado com a grade e o dreno
            const ax = x0 + 0.5 * M + 4 * 1.55 * M - 0.3 * M, ay = yT + h * 0.24;
            if (ax + 0.7 * M < px - 0.2 * M) {
              ctx.fillStyle = cor(tomF([232, 232, 228])); ctx.fillRect(ax, ay, 0.7 * M, 0.5 * M);
              ctx.strokeStyle = cor(tomF([170, 172, 174])); ctx.lineWidth = 1;
              ctx.beginPath(); ctx.arc(ax + 0.42 * M, ay + 0.25 * M, 0.16 * M, 0, 6.283);
              for (let y = ay + 0.08 * M; y < ay + 0.45 * M; y += 0.06 * M) { ctx.moveTo(ax + 0.05 * M, y); ctx.lineTo(ax + 0.2 * M, y); }
              ctx.stroke();
              ctx.strokeStyle = cor(tomF([150, 152, 156])); ctx.beginPath(); ctx.moveTo(ax + 0.1 * M, ay + 0.5 * M); ctx.lineTo(ax + 0.1 * M, yT + h * 0.66); ctx.stroke();
            }
            // extintor na parede, com a placa
            const ex2 = x0 + 0.2 * M;
            ctx.fillStyle = cor(tomF([210, 40, 36])); ctx.fillRect(ex2, yT + h * 0.06, 0.24 * M, 0.24 * M);
            ctx.fillStyle = cor(tomF([200, 36, 32])); ctx.beginPath(); ctx.roundRect(ex2 + 0.05 * M, yT + h * 0.44, 0.14 * M, 0.42 * M, 0.05 * M); ctx.fill();
            // sombra da platibanda na parede
            ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(x0, yT + 0.03 * M, w, 0.12 * M);
          }
        }
        const conteiner = (x0: number, c: RGB, texto: string, esc = sz, base = piso - 0.45 * M) => {
          const w = 3.6 * M * esc, h = 1.6 * M * esc, yT = base - h;
          if (!visL(x0, x0 + w)) return;
          ctx.fillStyle = cor(tomF(c)); ctx.fillRect(x0, yT, w, h);
          ctx.strokeStyle = cor(tomF(misturar(c, [0, 0, 0], 0.25))); ctx.lineWidth = 1;
          ctx.beginPath(); for (let x = x0 + 0.12 * M; x < x0 + w; x += 0.12 * M) { ctx.moveTo(x, yT); ctx.lineTo(x, yT + h); } ctx.stroke();
          ctx.fillStyle = cor(tomF([245, 245, 245]));
          ctx.font = `700 ${0.36 * M * esc}px ${fonte('--font-barlow', 'Arial, Helvetica, sans-serif')}`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          if (texto === 'rumo') desenharMarcaRumo(ctx, x0 + w / 2, yT + h * 0.5, w * 0.3, cor(tomF([245, 245, 245])));
          else ctx.fillText(texto, x0 + w / 2, yT + h * 0.35);
          ctx.textAlign = 'left';
        };
        // o da Rumo fica lá atrás, um pouco na frente do capim alto
        conteiner(lf(Xm(34), 0.35), [44, 104, 184], 'rumo', 0.55, piso - 1.9 * M);
        predio(pr(22), 8 * M * sz, 2.8 * M * sz, true); // a oficina, atrás da preparação
        conteiner(pr(-15), [120, 128, 134], 'AGILIBOX');
        {
          // vagão-tanque branco lá em cima do barranco, longe, atrás do guincho burro (como nas fotos), com o contêiner
          // azul pequeno do lado. Fica parado lá fora: tanque com as pontas abauladas, a faixa de reforço,
          // o domo com a escotilha, a passarela com o guarda-corpo, a escadinha, a placa laranja de produto e os truques
          const szT = 0.5, x0 = lf(Xm(-35), 0.35), w = 6 * M * szT, hT = 1.05 * M * szT, yRl = piso - 1.75 * M;
          const yT = yRl - 1.02 * M * szT - hT;
          if (visL(x0 - M, x0 + w + M)) {
            // chassi e truques (rodas acima da cerca, com o eixo)
            ctx.fillStyle = cor(tomF([54, 56, 60])); ctx.fillRect(x0 - 0.2 * M * szT, yT + hT, w + 0.4 * M * szT, 0.16 * M * szT);
            for (const bx of [x0 + 1.0 * M * szT * 2, x0 + w - 1.0 * M * szT * 2]) truqueVagao(ctx, bx, yRl, M * szT);
            // tanque
            const gT = ctx.createLinearGradient(0, yT, 0, yT + hT);
            gT.addColorStop(0, cor(tomF([246, 246, 244]))); gT.addColorStop(0.45, cor(tomF([226, 228, 228]))); gT.addColorStop(1, cor(tomF([178, 180, 184])));
            ctx.fillStyle = gT;
            ctx.beginPath(); ctx.roundRect(x0, yT, w, hT, hT * 0.5); ctx.fill();
            ctx.strokeStyle = cor(tomF([170, 172, 176])); ctx.lineWidth = Math.max(1, 0.03 * M);
            ctx.beginPath(); for (const fx of [0.3, 0.7]) { ctx.moveTo(x0 + w * fx, yT + 0.02 * M); ctx.lineTo(x0 + w * fx, yT + hT - 0.02 * M); } ctx.stroke();
            // domo com a escotilha e a passarela com guarda-corpo
            ctx.fillStyle = cor(tomF([200, 202, 204])); ctx.fillRect(x0 + w * 0.44, yT - 0.22 * M, w * 0.12, 0.26 * M);
            ctx.fillStyle = cor(tomF([150, 152, 156])); ctx.fillRect(x0 + w * 0.42, yT - 0.26 * M, w * 0.16, 0.05 * M);
            ctx.strokeStyle = cor(tomF([110, 112, 118])); ctx.lineWidth = Math.max(1, 0.025 * M);
            ctx.beginPath();
            ctx.moveTo(x0 + w * 0.3, yT - 0.35 * M); ctx.lineTo(x0 + w * 0.7, yT - 0.35 * M);
            for (const fx of [0.3, 0.4, 0.6, 0.7]) { ctx.moveTo(x0 + w * fx, yT - 0.35 * M); ctx.lineTo(x0 + w * fx, yT + 0.03 * M); }
            // escadinha na lateral
            ctx.moveTo(x0 + w * 0.36, yT + 0.05 * M); ctx.lineTo(x0 + w * 0.36, yT + hT + 0.15 * M);
            ctx.moveTo(x0 + w * 0.39, yT + 0.05 * M); ctx.lineTo(x0 + w * 0.39, yT + hT + 0.15 * M);
            for (let k2 = 1; k2 < 6; k2++) { const y = yT + 0.05 * M + (k2 * (hT + 0.1 * M)) / 6; ctx.moveTo(x0 + w * 0.36, y); ctx.lineTo(x0 + w * 0.39, y); }
            ctx.stroke();
            // placa laranja de produto e o losango
            ctx.fillStyle = cor(tomF([232, 128, 40])); ctx.fillRect(x0 + w * 0.6, yT + hT * 0.4, 0.42 * M, 0.26 * M);
            ctx.fillStyle = cor(tomF([30, 30, 32])); ctx.fillRect(x0 + w * 0.6, yT + hT * 0.4 + 0.12 * M, 0.42 * M, 0.02 * M);
            const lx = x0 + w * 0.8, ly = yT + hT * 0.52;
            ctx.fillStyle = cor(tomF([250, 250, 248])); ctx.strokeStyle = cor(tomF([200, 40, 36]));
            ctx.beginPath(); ctx.moveTo(lx, ly - 0.17 * M); ctx.lineTo(lx + 0.17 * M, ly); ctx.lineTo(lx, ly + 0.17 * M); ctx.lineTo(lx - 0.17 * M, ly); ctx.closePath(); ctx.fill(); ctx.stroke();
          }
          // contêiner azul pequeno ao lado do tanque
          {
            const cx0 = lf(Xm(-35), 0.35) - 1.3 * M;
            if (visL(cx0, cx0 + 1.1 * M)) {
              ctx.fillStyle = cor(tomF([40, 110, 190])); ctx.fillRect(cx0, piso - 1.75 * M - 0.6 * M, 1.1 * M, 0.6 * M);
              ctx.strokeStyle = cor(tomF([30, 86, 156])); ctx.lineWidth = 1; ctx.beginPath();
              for (let x = cx0 + 0.1 * M; x < cx0 + 1.1 * M; x += 0.1 * M) { ctx.moveTo(x, piso - 2.35 * M); ctx.lineTo(x, piso - 1.75 * M); } ctx.stroke();
            }
          }
        }
        // guincho burro e o vagão azul, mais perto (atrás do galpão, na altura do acabamento), com o gancho balançando
        {
          const kT = 0.7, eT = 0.62;
          // a linha lá fora fica num aterro, acima da cerca: assim os rodeiros aparecem inteiros
          const x0 = lf(Xm(-41), kT), w = 27 * M * eT, h = 5.3 * M * eT, yB = piso - 1.3 * M;
          if (visL(x0, x0 + w)) {
            // aterro com lastro de brita e o trilho por onde eles correm
            const aL = x0 - 4 * M, aR = x0 + w + 4 * M, yChao = piso - 0.45 * M;
            ctx.fillStyle = cor(tomF([150, 140, 128]));
            ctx.beginPath(); ctx.moveTo(aL, yChao); ctx.lineTo(aL + 0.9 * M, yB + 0.06 * M); ctx.lineTo(aR - 0.9 * M, yB + 0.06 * M); ctx.lineTo(aR, yChao); ctx.closePath(); ctx.fill();
            ctx.fillStyle = cor(tomF([118, 110, 100]), 0.6);
            for (let x = aL + 0.9 * M; x < aR - 0.9 * M; x += 6) ctx.fillRect(x + ((x * 7) % 4), yB + 0.12 * M + ((x * 13) % 9) / 9 * (yChao - yB - 0.2 * M), 2, 1.5);
            ctx.fillStyle = cor(tomF([92, 70, 52])); for (let x = aL + 1.0 * M; x < aR - 1.0 * M; x += 0.6 * M) ctx.fillRect(x, yB, 0.32 * M, 0.08 * M);
            ctx.fillStyle = cor(tomF([128, 122, 118])); ctx.fillRect(aL + 0.9 * M, yB - 0.05 * M, aR - aL - 1.8 * M, 0.06 * M);
            ctx.fillStyle = cor(tomF([200, 200, 204])); ctx.fillRect(aL + 0.9 * M, yB - 0.05 * M, aR - aL - 1.8 * M, Math.max(1, 0.015 * M));
            ctx.drawImage(fc.trem, x0, yB - h, w, h);
            const pt: [number, number] = [x0 + (27 - 0.6) * M * eT, yB - h + 1.15 * M * eT]; // a roldana na ponta da lança
            const ang = parado ? 0 : Math.sin(t * 0.9) * 0.06;
            const cabo = 2.2 * M * eT;
            const gx = pt[0] + Math.sin(ang) * cabo, gy = pt[1] + Math.cos(ang) * cabo;
            ctx.strokeStyle = cor(tomF([60, 62, 66])); ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(pt[0], pt[1]); ctx.lineTo(gx, gy); ctx.stroke();
            ctx.fillStyle = cor(tomF([60, 62, 66])); ctx.fillRect(gx - 0.1 * M * eT, gy, 0.2 * M * eT, 0.25 * M * eT);
            ctx.strokeStyle = cor(tomF([200, 160, 60])); ctx.lineWidth = Math.max(1, 0.04 * M * eT);
            ctx.beginPath(); ctx.arc(gx, gy + 0.36 * M * eT, 0.09 * M * eT, -Math.PI / 2, Math.PI); ctx.stroke();
          }
        }
      }
      // o galpão: o vão carimbado ao longo da linha, o telhado acima dele, e por coluna a luz, o extintor ou o ventilador
      const gx0 = Math.max(vx0, fimG), gx1 = vx1;
      if (gx0 < gx1) {
        if (yTopo < yTileG) { ctx.fillStyle = cor(tom([46, 48, 52], 0.5)); ctx.fillRect(gx0, yTopo, gx1 - gx0, yTileG - yTopo + 1); }
        const c0 = Math.floor((gx0 - xm) / vao) - 1, c1 = Math.ceil((gx1 - xm) / vao) + 1;
        // atrás da Schlatter e da régua o galpão é fechado até o chão (como nas fotos): telha escura com as terças, a
        // eletrocalha e uma mureta de concreto embaixo. O capim só aparece onde o galpão é aberto.
        {
          const fL = Math.max(gx0, xm - 3 * vao + 0.4 * M), fR = Math.min(gx1, xm + vao + 0.4 * M);
          if (fL < fR) {
            const yM = piso - 0.6 * M; // mureta
            const gW = ctx.createLinearGradient(0, yAbre, 0, yM);
            gW.addColorStop(0, cor(tom([78, 68, 60], 0.5))); gW.addColorStop(1, cor(tom([92, 82, 72], 0.5)));
            ctx.fillStyle = gW; ctx.fillRect(fL, yAbre - 1, fR - fL, yM - yAbre + 1);
            const onda = Math.max(4, 0.16 * M);
            ctx.fillStyle = cor(tom([46, 40, 36], 0.5), 0.55);
            for (let x = Math.floor(fL / onda) * onda; x < fR; x += onda) ctx.fillRect(Math.max(x, fL), yAbre, Math.max(1, onda * 0.3), yM - yAbre);
            ctx.fillStyle = cor(tom([130, 116, 100], 0.5), 0.3);
            for (let x = Math.floor(fL / onda) * onda + onda * 0.55; x < fR; x += onda) ctx.fillRect(x, yAbre, 1, yM - yAbre);
            ctx.fillStyle = cor(tom([30, 28, 26], 0.5), 0.8);
            for (const y of [piso - 1.6 * M, piso - 2.8 * M]) ctx.fillRect(fL, y, fR - fL, Math.max(1.5, 0.05 * M));
            ctx.fillStyle = cor(tom([150, 150, 146], 0.5)); ctx.fillRect(fL, yM, fR - fL, piso - yM);
            ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(fL, yM, fR - fL, Math.max(1, 0.04 * M));
          }
        }
        ctx.save();
        ctx.beginPath(); ctx.rect(gx0, yTopo, gx1 - gx0, piso - yTopo); ctx.clip();
        for (let c = c0; c <= c1; c++) ctx.drawImage(fc.galpao, xm + c * vao, yTileG, vao, piso - yTileG);
        ctx.restore();
        const liga = parado ? 1 : suave(0.15, 0.6, t * (completa ? 1 : 3));
        const yLuz = yParede - 1.3 * M + 0.32 * M;
        // De dia o sol entra pelas telhas transparentes do telhado, mais deitado de manhã e à tarde; à noite quem ilumina
        // são as luminárias, cada uma com o seu cone de luz.
        {
          const deita = Math.max(-1, Math.min(1, (horaCena - 12) / 6)), fim = piso, alto = yTopo;
          const solC = misturar([255, 244, 214], [255, 190, 120], Math.abs(deita) ** 2);
          const fS = dia * (escuro ? 0.13 : 0.26), fL = (1 - dia) * liga * (escuro ? 0.15 : 0.12);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          if (fS > 0.01) {
            const g = ctx.createLinearGradient(0, alto, 0, fim); g.addColorStop(0, cor(solC, fS)); g.addColorStop(0.7, cor(solC, fS * 0.45)); g.addColorStop(1, cor(solC, 0));
            ctx.fillStyle = g; ctx.beginPath();
            const desce = -deita * (fim - alto) * 0.55;
            for (let c = c0 - 1; c <= c1 + 1; c++) if (hash(c + 40) < 0.62) {
              const x = xm + c * vao + vao * 0.2, l = vao * 0.17;
              ctx.moveTo(x, alto); ctx.lineTo(x + l, alto); ctx.lineTo(x + l * 1.5 + desce, fim); ctx.lineTo(x - l * 0.3 + desce, fim); ctx.closePath();
            }
            ctx.fill();
          }
          if (fL > 0.01) {
            const g = ctx.createLinearGradient(0, yLuz, 0, fim); g.addColorStop(0, `rgba(255,232,190,${fL})`); g.addColorStop(1, 'rgba(255,220,170,0)');
            ctx.fillStyle = g; ctx.beginPath();
            for (let c = c0; c <= c1; c++) { const lx = xm + c * vao + 0.4 * M + vao / 2; if (lx < fimG) continue; ctx.moveTo(lx - 0.24 * M, yLuz); ctx.lineTo(lx + 0.24 * M, yLuz); ctx.lineTo(lx + 1.7 * M, fim); ctx.lineTo(lx - 1.7 * M, fim); ctx.closePath(); }
            ctx.fill();
          }
          ctx.restore();
        }
        for (let c = c0; c <= c1; c++) {
          const cx = xm + c * vao + 0.4 * M;
          if (cx < fimG + 0.2 * M || cx > gx1 + vao) continue;
          if (liga > 0) {
            const lx = cx + vao / 2;
            ctx.fillStyle = `rgba(255,250,235,${0.95 * liga})`; ctx.fillRect(lx - 0.22 * M, yLuz, 0.44 * M, Math.max(1.5, 0.03 * M));
          }
          const h = hash(c + 100);
          if (h < 0.35) {
            ctx.fillStyle = cor(tom([200, 36, 36], 0.4));
            ctx.beginPath(); ctx.roundRect(cx + 0.24 * M, piso - 1.5 * M, 0.16 * M, 0.5 * M, 0.06 * M); ctx.fill();
            ctx.fillStyle = cor(tom([40, 40, 44], 0.4)); ctx.fillRect(cx + 0.29 * M, piso - 1.6 * M, 0.06 * M, 0.1 * M);
          } else if (h < 0.6) {
            const vx = cx + 0.55 * M, vy = piso - 3.0 * M, r = 0.38 * M;
            ctx.strokeStyle = cor(tom([30, 30, 34], 0.4)); ctx.lineWidth = Math.max(1, 0.02 * M);
            ctx.beginPath(); ctx.arc(vx, vy, r, 0, 6.283); ctx.stroke();
            ctx.fillStyle = cor(tom([30, 30, 34], 0.4), 0.85);
            const g = parado ? 0 : t * 9 + c;
            ctx.beginPath();
            for (let k = 0; k < 3; k++) { const a = g + (k * 2 * Math.PI) / 3; ctx.moveTo(vx, vy); ctx.ellipse(vx + Math.cos(a) * r * 0.48, vy + Math.sin(a) * r * 0.48, r * 0.45, r * 0.16, a, 0, 6.283); }
            ctx.fill();
            ctx.fillRect(cx + 0.18 * M, vy - 0.03 * M, 0.37 * M - r * 0.1, 0.06 * M);
          }
        }
      }
      // fim do galpão: a última coluna e a beirada do telhado sobre o pátio
      if (fimG > vx0 - M && fimG < vx1 + M) {
        ctx.fillStyle = cor(tom([96, 100, 106], 0.5));
        ctx.fillRect(fimG - 0.16 * M, yParede - 1.3 * M, 0.32 * M, piso - yParede + 1.3 * M);
        ctx.fillRect(fimG - 1.2 * M, yParede - 1.45 * M, 1.4 * M, 0.2 * M);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(fimG + 0.16 * M, yParede - 1.3 * M, 0.08 * M, piso - yParede + 1.3 * M);
      }
      // na parte de cima da tela inicial, uma sombra suave só no alto, atrás do título (some quando o passeio entra)
      const sombraTopo = tour ? 1 - suave(0.1, 0.7, entra) : 1;
      if (sombraTopo > 0.01) {
        const yA = offY, yB = offY + Htela * 0.42;
        const g = ctx.createLinearGradient(0, yA, 0, yB);
        g.addColorStop(0, cor(pal.ceuTopo, 0.7 * sombraTopo)); g.addColorStop(1, cor(pal.ceuTopo, 0));
        ctx.fillStyle = g; ctx.fillRect(vx0, yA, vx1 - vx0, yB - yA);
      }
    };

    // daqui em diante, tudo é do mundo: anda de lado com a câmera do passeio
    ctx.save();
    ctx.translate(-camX, 0);
    desenharFundoGalpao();
    // piso do estaleiro
    const chao = ctx.createLinearGradient(0, piso, 0, H);
    chao.addColorStop(0, cor(misturar(pal.brita, pal.ceuTopo, 0.25)));
    chao.addColorStop(1, cor(pal.ceuTopo));
    ctx.fillStyle = chao;
    ctx.fillRect(vx0, piso, W, H - piso);
    ctx.fillStyle = cor(pal.aco, escuro ? 0.06 : 0.25);
    ctx.fillRect(vx0, piso, W, 1);
    // piso pintado do galpão (como nas fotos): a faixa da linha avermelhada, a borda amarela e o corredor
    // cinza-azulado na frente. No pátio, a céu aberto, o chão é outro (desenhado mais adiante).
    {
      const gx0 = Math.max(vx0, xm - 80 * M), hc = H - piso;
      if (gx0 < vx1) {
        const tom = (c: RGB): RGB => (escuro ? misturar(c, pal.ceuTopo, 0.5) : c);
        ctx.fillStyle = cor(tom([158, 78, 54]), 0.85); ctx.fillRect(gx0, piso, vx1 - gx0, hc * 0.42);
        ctx.fillStyle = cor(tom([226, 182, 44]), 0.9); ctx.fillRect(gx0, piso + hc * 0.42, vx1 - gx0, Math.max(2, hc * 0.05));
        ctx.fillStyle = cor(tom([84, 104, 120]), 0.85); ctx.fillRect(gx0, piso + hc * 0.47, vx1 - gx0, hc * 0.53);
        // na Schlatter (como nas fotos): a área da máquina pintada de azul e o corredor da frente verde, com a faixa
        // amarela e preta separando os dois
        const sL = Math.max(gx0, xm - 9 * M), sR = Math.min(vx1, xm + 8 * M);
        if (sL < sR) {
          ctx.fillStyle = cor(tom([64, 92, 132]), 0.95); ctx.fillRect(sL, piso + hc * 0.47, sR - sL, hc * 0.22);
          const yZ = piso + hc * 0.69, hZ = Math.max(2, hc * 0.035);
          ctx.fillStyle = cor(tom([226, 182, 44])); ctx.fillRect(sL, yZ, sR - sL, hZ);
          ctx.fillStyle = 'rgba(20,20,22,.9)';
          const pz = Math.max(6, 0.22 * M);
          for (let x = Math.floor(sL / pz) * pz; x < sR; x += pz) {
            ctx.beginPath(); ctx.moveTo(Math.max(sL, x), yZ + hZ); ctx.lineTo(Math.max(sL, x + pz * 0.35), yZ); ctx.lineTo(Math.min(sR, x + pz * 0.6), yZ); ctx.lineTo(Math.min(sR, x + pz * 0.25), yZ + hZ); ctx.closePath(); ctx.fill();
          }
          ctx.fillStyle = cor(tom([62, 148, 110]), 0.95); ctx.fillRect(sL, yZ + hZ, sR - sL, piso + hc - yZ - hZ);
          ctx.fillStyle = cor(tom([226, 182, 44]), 0.9); ctx.fillRect(sL, piso + hc * 0.86, sR - sL, Math.max(2, hc * 0.025));
        }
      }
    }
    {
      const escMaq = (c: RGB): RGB => (escuro ? misturar(c, pal.ceuTopo, 0.35) : c);
      const cL = Math.max(vx0, xm - 2.2 * M), cR = Math.min(vx1, xm + 3.0 * M), hc = H - piso;
      ctx.fillStyle = cor(escMaq([150, 48, 40]));
      ctx.fillRect(cL, piso, cR - cL, hc);
      ctx.strokeStyle = 'rgba(0,0,0,.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const passo = Math.max(5, 0.09 * M);
      for (let y = piso + passo / 2, i = 0; y < H; y += passo, i++) {
        for (let x = cL + (i % 2) * passo / 2; x < cR; x += passo) { ctx.moveTo(x - passo * 0.18, y + passo * 0.1); ctx.lineTo(x + passo * 0.18, y - passo * 0.1); }
      }
      ctx.stroke();
      ctx.fillStyle = cor(escMaq([235, 190, 40]));
      ctx.fillRect(cL, piso, cR - cL, Math.max(2, 0.04 * M));
      ctx.fillRect(cR - Math.max(2, 0.04 * M), piso, Math.max(2, 0.04 * M), hc);
      ctx.fillStyle = cor(escMaq([40, 120, 80]), 0.85);
      ctx.fillRect(Math.max(0, cL - 3.2 * M), piso + hc * 0.35, Math.min(cL, 3.0 * M), hc * 0.65);
    }

    // o clarão da solda pisca na parede, no teto e no chão do galpão; a roupa de quem está perto também acende
    luzSolda.x = xm; luzSolda.alcance = 4.6 * M; luzSolda.forca = forcaCentelha * (0.72 + 0.28 * Math.sin(t * 57) * Math.sin(t * 23));
    if (luzSolda.forca > 0.02) {
      const r = 6.5 * M;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(xm, topo);
      const g = ctx.createRadialGradient(0, 0, 0.4 * M, 0, 0, r);
      g.addColorStop(0, `rgba(255,196,120,${0.34 * luzSolda.forca})`); g.addColorStop(0.35, `rgba(255,150,80,${0.15 * luzSolda.forca})`); g.addColorStop(1, 'rgba(255,120,50,0)');
      ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r + H - topo); ctx.restore();
    }

    // ---------- Schlatter: medidas e o interior escuro que aparece pela janela ----------
    const mq = (c: RGB): RGB => (escuro ? misturar(c, pal.ceuTopo, 0.3) : c);
    const mL = xm - 1.8 * M, mR = xm + 1.8 * M, mT = piso - 2.6 * M; // a máquina tem 3,6 m de largura e 2,6 m de altura
    const wL = xm - 0.6 * M, wR = xm + 0.6 * M, wT = topo - 0.45 * M, wB = topo + R + 0.2 * M;
    ctx.fillStyle = 'rgb(22,24,28)';
    ctx.fillRect(wL, wT, wR - wL, wB - wT);
    if (forcaCentelha > 0) {
      const g = ctx.createRadialGradient(xm, topo + R * 0.4, 0, xm, topo + R * 0.4, 0.9 * M);
      g.addColorStop(0, `rgba(255,200,120,${0.55 * forcaCentelha})`); g.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = g; ctx.fillRect(wL, wT, wR - wL, wB - wT);
    }

    // ---------- estação da régua (atrás do trilho): tela de arame, pés de trás dos portais e o bloco amarelo "01" ----------
    const amarelo = (c: RGB): string => cor(escuro ? misturar(c, pal.ceuTopo, 0.3) : c);
    const AM: RGB = [236, 186, 36], AM_S: RGB = [176, 132, 18], AM_L: RGB = [252, 214, 90];
    const portais = [xR - 0.85 * M, xR + 0.78 * M];
    const x01 = xR - 2.15 * M, w01 = 0.8 * M; // rolo opressor "01", antes da régua: é ele que dá tração ao trilho
    // Rolo opressor: só tem o rolo de baixo (motriz). Os cilindros ficam em cima e seguram, por duas chapas amarelas
    // que descem pelos lados do trilho, o eixo do rolo. Quando o soldador empurra o joystick, os cilindros recolhem
    // (sopro de ar na válvula), as chapas sobem e o rolo encosta firme embaixo do patim; o motor gira e o trilho anda.
    // Soltou, o motor para, os cilindros estendem com outro sopro e o rolo desce, deixando o trilho só apoiado.
    const apertoEm = (a: number, b: number) => suave(a - 0.4, a - 0.1, fase) * (1 - suave(b + 0.05, b + 0.35, fase));
    const aperto = parado ? 0 : Math.max(1 - suave(CHEGA + 0.05, CHEGA + 0.35, t), apertoEm(F.moveA0, F.moveA1), apertoEm(F.moveB0, F.moveB1));
    if (!parado && (aperto > 0.5) !== roloApertado) {
      roloApertado = aperto > 0.5;
      for (let i = 0; i < 7; i++) sopros.push({ x: x01 + w01 * (0.25 + Math.random() * 0.5), y: topo - 0.72 * M, vx: (Math.random() - 0.5) * 0.6 * M, vy: -(0.1 + Math.random() * 0.3) * M, r: 0.03 * M, v: 1 });
    }
    const xRolo = x01 + w01 / 2, rRolo = 0.12 * M, girou = u / rRolo;
    const subida = 0.05 * M * aperto;
    const yRb = topo + R + rRolo + 0.05 * M - subida; // centro do rolo: 5 cm abaixo do patim solto, encostado apertando
    // o desenho de um rolo opressor, em duas partes: atrás do trilho (bloco, rolo, motor) e na frente (cilindros)
    const roloAtras = (x0: number, rotulo: string) => {
      if (x0 + w01 < vx0 - M || x0 > vx1 + M) return;
      const xr = x0 + w01 / 2;
      // bloco amarelo, embaixo do trilho
      {
        const gb = ctx.createLinearGradient(x0, 0, x0 + w01, 0);
        gb.addColorStop(0, amarelo(AM_L)); gb.addColorStop(1, amarelo(AM_S));
        ctx.fillStyle = gb;
        ctx.fillRect(x0, topo + R, w01, piso - topo - R);
        ctx.fillStyle = amarelo(AM_S);
        ctx.fillRect(x0 - 0.05 * M, piso - 0.12 * M, w01 + 0.1 * M, 0.12 * M);
        ctx.fillStyle = 'rgba(20,20,20,.85)';
        ctx.font = `700 ${0.26 * M}px ${fonte('--font-barlow-cond', '"Barlow Condensed", "Arial Narrow", sans-serif')}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(rotulo, x0 + w01 * 0.5, (topo + R + piso) / 2);
        ctx.textAlign = 'left';
        // rolo de baixo (motriz), logo embaixo do patim, girando com o trilho
        ctx.fillStyle = 'rgb(56,58,64)';
        ctx.beginPath(); ctx.arc(xr, yRb, rRolo, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgb(150,154,162)'; ctx.lineWidth = Math.max(1, 0.018 * M);
        for (let k = 0; k < 4; k++) {
          const a = -girou + (k * Math.PI) / 2;
          ctx.beginPath(); ctx.moveTo(xr + Math.cos(a) * rRolo * 0.25, yRb + Math.sin(a) * rRolo * 0.25); ctx.lineTo(xr + Math.cos(a) * rRolo * 0.85, yRb + Math.sin(a) * rRolo * 0.85); ctx.stroke();
        }
        ctx.fillStyle = 'rgb(200,204,210)';
        ctx.beginPath(); ctx.arc(xr, yRb, rRolo * 0.2, 0, 6.283); ctx.fill();
        // motor e redutor ao lado
        ctx.fillStyle = cor(misturar([120, 124, 130], pal.ceuTopo, escuro ? 0.3 : 0));
        ctx.beginPath(); ctx.ellipse(x0 - 0.18 * M, piso - 0.42 * M, 0.2 * M, 0.17 * M, 0, 0, 6.283); ctx.fill();
        // tampa da ventoinha do motor: as aletas giram enquanto ele puxa
        ctx.strokeStyle = 'rgba(40,42,46,.7)'; ctx.lineWidth = Math.max(1, 0.012 * M);
        for (let k = 0; k < 6; k++) {
          const a = -girou * 3 + (k * Math.PI) / 3;
          ctx.beginPath(); ctx.moveTo(x0 - 0.3 * M, piso - 0.42 * M); ctx.lineTo(x0 - 0.3 * M + Math.cos(a) * 0.07 * M, piso - 0.42 * M + Math.sin(a) * 0.12 * M); ctx.stroke();
        }
        // lâmpada verde do "01": acesa enquanto o rolo está apertado
        const lx01 = x0 + w01 * 0.85, ly01 = topo + R + 0.12 * M;
        if (aperto > 0.5) {
          const gl = ctx.createRadialGradient(lx01, ly01, 0, lx01, ly01, 0.12 * M);
          gl.addColorStop(0, 'rgba(90,230,120,.55)'); gl.addColorStop(1, 'rgba(90,230,120,0)');
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(lx01, ly01, 0.12 * M, 0, 6.283); ctx.fill();
        }
        ctx.fillStyle = aperto > 0.5 ? 'rgb(110,240,140)' : 'rgb(40,90,56)';
        ctx.beginPath(); ctx.arc(lx01, ly01, 0.03 * M, 0, 6.283); ctx.fill();
        ctx.fillStyle = amarelo(AM);
        ctx.fillRect(x0 - 0.06 * M, piso - 0.6 * M, 0.1 * M, 0.36 * M);
      }
    };
    const roloFrente = (x0: number) => {
      if (x0 + w01 < vx0 - M || x0 > vx1 + M) return;
      const xr = x0 + w01 / 2;
      // travessa de cima com os dois cilindros pneumáticos
      {
        const yb = topo - 0.62 * M;
        ctx.fillStyle = amarelo(AM_S);
        ctx.fillRect(x0 - 0.02 * M, yb, 0.08 * M, topo - yb);
        ctx.fillStyle = amarelo(AM);
        ctx.fillRect(x0 - 0.05 * M, yb - 0.1 * M, w01 + 0.1 * M, 0.12 * M);
        // cilindros recolhendo puxam a travessa e as chapas laterais, que levantam o eixo do rolo de baixo
        const yTrav = topo - 0.28 * M - subida;
        for (const cx of [x0 + w01 * 0.18, x0 + w01 * 0.82]) {
          const gc = ctx.createLinearGradient(cx - 0.06 * M, 0, cx + 0.06 * M, 0);
          gc.addColorStop(0, 'rgb(150,154,160)'); gc.addColorStop(0.45, 'rgb(232,234,238)'); gc.addColorStop(1, 'rgb(120,124,130)');
          ctx.fillStyle = gc;
          ctx.fillRect(cx - 0.06 * M, yb + 0.02 * M, 0.12 * M, 0.2 * M);
          ctx.fillStyle = 'rgb(196,200,206)'; // haste: encurta quando o cilindro recolhe
          ctx.fillRect(cx - 0.018 * M, yb + 0.22 * M, 0.036 * M, Math.max(0, yTrav - yb - 0.22 * M));
        }
        ctx.fillStyle = amarelo(AM);
        ctx.fillRect(x0 + w01 * 0.1, yTrav - 0.03 * M, w01 * 0.8, 0.06 * M);
        // chapa lateral (a do lado de cá do trilho), da travessa até o eixo do rolo, com o parafuso do eixo
        const gch = ctx.createLinearGradient(xr - 0.06 * M, 0, xr + 0.06 * M, 0);
        gch.addColorStop(0, amarelo(AM_L)); gch.addColorStop(1, amarelo(AM_S));
        ctx.fillStyle = gch;
        ctx.beginPath(); ctx.roundRect(xr - 0.06 * M, yTrav, 0.12 * M, yRb - yTrav + 0.06 * M, 0.03 * M); ctx.fill();
        ctx.fillStyle = 'rgb(60,62,68)';
        ctx.beginPath(); ctx.arc(xr, yRb, 0.028 * M, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.beginPath(); ctx.arc(xr - 0.008 * M, yRb - 0.008 * M, 0.009 * M, 0, 6.283); ctx.fill();
        // válvula com o sopro de ar quando os cilindros mexem
        ctx.fillStyle = 'rgb(60,64,72)';
        ctx.fillRect(x0 + w01 * 0.45, yb - 0.16 * M, 0.1 * M, 0.07 * M);
      }
    };
    {
      // tela de arame de proteção ao fundo
      const tL = xR - 1.5 * M, tR = xR + 1.45 * M, tT = piso - 1.7 * M;
      ctx.strokeStyle = cor(misturar(pal.acoLado, pal.ceuTopo, 0.5), 0.35); ctx.lineWidth = 1;
      ctx.beginPath();
      const pt = Math.max(4, 0.07 * M);
      for (let x = tL; x <= tR; x += pt) { ctx.moveTo(x, tT); ctx.lineTo(x, piso); }
      for (let y = tT; y <= piso; y += pt) { ctx.moveTo(tL, y); ctx.lineTo(tR, y); }
      ctx.stroke();
      ctx.fillStyle = cor(misturar(pal.acoLado, pal.ceuTopo, 0.55));
      for (const x of [tL, (tL + tR) / 2, tR]) ctx.fillRect(x - 0.02 * M, tT, 0.04 * M, piso - tT);
      ctx.fillRect(tL, tT, tR - tL, 0.03 * M);
      // pés de trás dos portais (do outro lado do trilho)
      for (const px of portais) {
        ctx.fillStyle = amarelo(AM_S);
        ctx.fillRect(px + 0.12 * M, piso - 1.5 * M, 0.06 * M, 1.5 * M - 0.06 * M);
      }
      roloAtras(x01, "01");
    }

    // ---------- a linha inteira (passeio): posições e o que fica atrás do trilho ----------
    // Cada estação fica onde a emenda para: a barra para a cada 12 m (Geismar 12 m antes da Schlatter; patim e
    // boleteiras 36, 48 e 60 m depois, nos roletes 35, 40 e 45, como nas fotos). A preparação fica na ponta de cima,
    // os rolos opressores 02 a 04 depois do rolete 49 e o pátio do TLS depois do galpão.
    const X = (m: number) => xm + m * M;
    const xGes = X(12), xPat = X(-36), xB1 = X(-48), xB2 = X(-60), xPatio = X(-80);
    const xPassarela = X(-42);
    const xPR3 = X(-28), xCorte = X(-16.5);
    const rolosFim = [X(-72.5), X(-75), X(-77.5)].map((x) => x - w01 / 2);
    const vis = (a: number, b: number) => b > vx0 - 2 * M && a < vx1 + 2 * M;
    const parada = parado || Math.abs(vel) < 0.5;
    const trabalha = (a: number, b: number) => !parado && parada && fase > a && fase < b && t >= CHEGA;
    // boleteira: o operador empurra a máquina pendurada pelo trilho e puxa de volta (uma ida e volta inteira)
    const empurra = (a: number, b: number) => (trabalha(a, b) ? Math.sin(((fase - a) / (b - a)) * 2 * Math.PI) * 0.55 * M : 0);
    const xBol1 = xB1 + empurra(0.8, 7.8), xBol2 = xB2 + empurra(2.0, 9.0);
    // preparação, colada na Geismar: a barra nova desce nos roletes logo depois do primeiro empurrão (com a régua
    // conferindo), e o trilho da linha passa a terminar 12 m mais adiante. Parada, a ponta da linha fica 12 m depois da
    // Geismar, que lixa a emenda entre essa barra e a de antes.
    const xb0 = X(24) - d1;
    const tDesce0 = F.regua0 + 0.3, tDesce1 = F.regua0 + 1.6;
    const fimTrilho = X(24) - (u - kAtual * L) + (!parado && fase >= tDesce1 ? L : 0);
    const camadaPilha = 0.19 * M;
    // uma barra de trilho solta (na pilha ou pendurada nas talhas), vista de lado como o trilho da linha: boleto
    // brilhando em cima, a alma recuada na sombra e o patim embaixo; nas pontas, o corte com o perfil em "I".
    // ferrugem puxa para o marrom (barras paradas no pátio).
    const perfilTrilho = (x0: number, x1: number, y: number, h: number, ferrugem = 0) => {
      if (x1 < vx0 - M || x0 > vx1 + M) return;
      const tinge = (c: RGB): RGB => misturar(c, [128, 74, 44], ferrugem);
      const escAco = misturar(pal.acoLado, pal.ceuTopo, 0.62);
      const bandas: [number, number, RGB, RGB][] = [
        [-0.06, 0.0, misturar(pal.aco, pal.acoLado, 0.15), pal.aco],
        [0.0, 0.27, misturar(pal.aco, pal.acoLado, 0.45), misturar(pal.acoLado, pal.ceuTopo, 0.2)],
        [0.27, 0.33, misturar(pal.acoLado, pal.ceuTopo, 0.3), escAco],
        [0.33, 0.76, escAco, misturar(pal.acoLado, pal.ceuTopo, 0.42)],
        [0.76, 0.85, misturar(pal.acoLado, pal.ceuTopo, 0.3), misturar(pal.aco, pal.acoLado, 0.45)],
        [0.85, 1.0, misturar(pal.acoLado, pal.ceuTopo, 0.15), misturar(pal.acoLado, pal.ceuTopo, 0.55)],
      ];
      for (const [a, b, c0, c1] of bandas) {
        const ya = y + a * h, yb = y + b * h;
        const g = ctx.createLinearGradient(0, ya, 0, yb);
        g.addColorStop(0, cor(tinge(c0))); g.addColorStop(1, cor(tinge(c1)));
        ctx.fillStyle = g; ctx.fillRect(x0, ya, x1 - x0, yb - ya + 0.5);
      }
      ctx.fillStyle = `rgba(255,255,255,${escuro ? 0.45 : 0.7})`; ctx.fillRect(x0, y - h * 0.06, x1 - x0, 1);
      // as pontas cortadas: o "I" do perfil, em aço claro
      for (const xe of [x0, x1]) {
        const d = xe === x0 ? 1 : -1;
        ctx.fillStyle = cor(tinge(misturar(pal.aco, pal.acoLado, 0.25)));
        ctx.fillRect(xe, y - h * 0.06, d * Math.max(1.5, 0.025 * M), h * 0.33);
        ctx.fillRect(xe, y + h * 0.76, d * Math.max(1.5, 0.025 * M), h * 0.24);
        ctx.fillStyle = cor(tinge(misturar(pal.acoLado, pal.ceuTopo, 0.3)));
        ctx.fillRect(xe, y + h * 0.27, d * Math.max(1, 0.015 * M), h * 0.49);
      }
    };
    const faiscasEm = (x: number, y: number, taxa: number, vx: number, vy: number, abre: number) => {
      const n = Math.round(taxa * dt + Math.random() * 0.6);
      for (let i = 0; i < n; i++) faiscas.push({ x, y, vx: vx + (Math.random() - 0.5) * abre, vy: vy + (Math.random() - 0.5) * abre * 0.6, v: 0.25 + Math.random() * 0.4 });
    };
    // chão do pátio, a céu aberto: concreto claro com brita
    if (vx0 < xPatio) {
      const x1 = Math.min(vx1, xPatio);
      ctx.fillStyle = cor(escuro ? misturar([200, 196, 188], pal.ceuTopo, 0.14) : [206, 202, 194]); // brita clara, no sol
      ctx.fillRect(vx0, piso, x1 - vx0, H - piso);
      ctx.fillStyle = 'rgba(0,0,0,.12)';
      for (let x = Math.floor(vx0 / 9) * 9; x < x1; x += 9) ctx.fillRect(x + ((x * 7) % 5), piso + 3 + ((x * 13) % 11), 2, 1.5);
    }
    // preparação: as talhas não se colocam sozinhas. Os dois operadores (um em cada pórtico) vão até a pilha, que fica
    // do outro lado da linha, engatam o gancho na barra e, pela botoeira pendurada, erguem a barra; quando ela desce nos
    // roletes, vão de novo até os ganchos e soltam. Ficam atrás da linha, de frente para quem vê a tela.
    const yVigaPrep = piso - 4.6 * M;
    const ganchosPrep = [xb0 + 0.8 * M, xb0 + L - 0.8 * M];
    const prepT = (() => {
      const yAlto = topo - 2.2 * M, yPilhaG = piso - 4 * camadaPilha - 0.02 * M, yCarga = topo - 1.4 * M, yLinha = topo - R * 0.06;
      let yG = yAlto, comBarra = false;
      if (!parado) {
        const f = fase;
        yG = mix(yAlto, yPilhaG, suave(0.6, 1.8, f));
        if (f > 3.7) yG = mix(yPilhaG, yCarga, suave(3.7, 5.3, f));
        if (f > tDesce0) yG = mix(yCarga, yLinha, suave(tDesce0, tDesce1, f));
        if (f > tDesce1 + 1.25) yG = mix(yLinha, yAlto, suave(tDesce1 + 1.25, tDesce1 + 2.25, f));
        comBarra = f > 3.65 && f < tDesce1;
      }
      return { yG, comBarra };
    })();
    // operário atrás da linha: desenhado um pouco menor e mais para o fundo; as mãos vão aonde pedimos (no mundo)
    const sAtras = 0.92;
    const atras = (ox: number, m: [number, number]): [number, number] => [ox + (m[0] - ox) / sAtras, piso + (m[1] - (piso - 0.25 * M)) / sAtras];
    const operarioAtras = (pose: PoseOperario) => {
      ctx.save(); ctx.translate(pose.sx, piso - 0.25 * M); ctx.scale(sAtras, sAtras); ctx.translate(-pose.sx, -piso);
      desenharOperario(ctx, { ...pose, maoE: pose.maoE ? atras(pose.sx, pose.maoE) : null, maoD: pose.maoD ? atras(pose.sx, pose.maoD) : null, frente: true });
      ctx.restore();
    };
    if (vis(xb0 - 2.5 * M, xb0 + L + 2.5 * M)) {
      const f = parado ? -1 : fase;
      ganchosPrep.forEach((gx, i) => {
        const lado = i === 0 ? 1 : -1;
        const descanso = gx + lado * 2.3 * M, perto = gx + lado * 0.42 * M;
        const vai = suave(0.2, 1.5, f) - suave(2.6, 3.5, f) + suave(tDesce1, tDesce1 + 0.6, f) - suave(tDesce1 + 1.2, tDesce1 + 1.9, f);
        const sx = mix(descanso, perto, vai);
        const andando = (f > 0.2 && f < 1.5) || (f > 2.6 && f < 3.5) || (f > tDesce1 && f < tDesce1 + 0.6) || (f > tDesce1 + 1.2 && f < tDesce1 + 1.9);
        const engata1 = suave(1.55, 1.85, f) * (1 - suave(2.35, 2.65, f));
        const engata2 = suave(tDesce1 + 0.6, tDesce1 + 0.8, f) * (1 - suave(tDesce1 + 1.05, tDesce1 + 1.2, f));
        const engata = Math.max(engata1, engata2);
        const segura = suave(3.4, 3.65, f) * (1 - suave(5.3, 5.6, f)) + suave(tDesce0 - 0.3, tDesce0, f) * (1 - suave(tDesce1 - 0.05, tDesce1 + 0.15, f));
        const chama = i === 1 ? suave(tDesce0 - 1.5, tDesce0 - 1.2, f) * (1 - suave(tDesce0 - 0.6, tDesce0 - 0.35, f)) : 0; // "pode vir"
        const yG = prepT.yG;
        // botoeira: na mão enquanto ergue ou baixa; senão, pendurada pelo cabo ao lado do lugar dele
        const naMao: [number, number] = [sx - lado * 0.12 * M, piso - 1.18 * M];
        const solta: [number, number] = [descanso + lado * 0.25 * M, piso - 1.25 * M];
        const bot: [number, number] = [mix(solta[0], naMao[0], segura), mix(solta[1], naMao[1], segura)];
        const gancho: [number, number] = [gx + lado * 0.06 * M, yG - 0.05 * M];
        operarioAtras({
          quem: `prep${i}`, sx, piso, Hs: 1.72 * M, t, mq, parado, anda: andando ? 1 : 0, passo: (sx - descanso) / (0.22 * M),
          maoE: engata > 0.01 ? gancho : segura > 0.01 ? bot : null, alcE: engata > 0.01 ? engata : segura,
          maoD: engata > 0.01 ? [gancho[0] + lado * 0.08 * M, gancho[1] + 0.04 * M] : chama > 0.01 ? [sx + 0.3 * M, piso - (1.72 + 0.14 * Math.sin(t * 11)) * M] : null, alcD: engata > 0.01 ? engata : chama,
          dPeito: 0, curva: 0.45 * engata1 + 0.2 * engata2, agacha: 0.42 * engata1, inclina: 0,
          capacete: i === 0 ? [150, 156, 162] : [196, 44, 38], fase: 0.4 + i * 1.3,
        });
        // cabo da botoeira até a talha e a botoeira amarela
        ctx.strokeStyle = 'rgb(28,28,32)'; ctx.lineWidth = Math.max(1, 0.012 * M);
        ctx.beginPath(); ctx.moveTo(gx + lado * 0.3 * M, yVigaPrep + 0.3 * M); ctx.quadraticCurveTo(bot[0], mix(yVigaPrep, bot[1], 0.7), bot[0], bot[1] - 0.12 * M); ctx.stroke();
        ctx.fillStyle = amarelo(AM); ctx.fillRect(bot[0] - 0.05 * M, bot[1] - 0.14 * M, 0.1 * M, 0.2 * M);
        ctx.fillStyle = 'rgb(200,40,36)'; ctx.beginPath(); ctx.arc(bot[0], bot[1] - 0.1 * M, 0.025 * M, 0, 6.283); ctx.fill();
      });
    }
    // pilha de barras da preparação, atrás da linha, com calços de madeira
    if (vis(xb0, xb0 + L)) {
      for (let i = 0; i < 4; i++) {
        const yb = piso - (i + 1) * camadaPilha;
        ctx.fillStyle = cor(misturar([140, 96, 60], pal.ceuTopo, escuro ? 0.4 : 0.1));
        for (let x = xb0 + 0.6 * M; x < xb0 + L; x += 2.6 * M) ctx.fillRect(x, yb + camadaPilha * 0.72, 0.16 * M, camadaPilha * 0.28);
        perfilTrilho(xb0 + i * 0.12 * M, xb0 + L - i * 0.12 * M, yb + camadaPilha * 0.04, camadaPilha * 0.7, 0.12);
      }
    }
    // talha elétrica de cabo de aço (como a da foto): carrinho na viga, corpo amarelo com o tambor preto, a tampa com o
    // disco vermelho e o motor azul; dois cabos descem até o moitão laranja de 2 t com o gancho amarelo
    const talha = (gx: number, yViga: number, yG: number, esc = 1) => {
      const m = M * esc;
      ctx.fillStyle = 'rgb(40,42,46)';
      for (const wx of [gx - 0.2 * m, gx + 0.2 * m]) { ctx.beginPath(); ctx.arc(wx, yViga + 0.08 * m, 0.06 * m, 0, 6.283); ctx.fill(); }
      ctx.fillStyle = amarelo(AM_S); ctx.fillRect(gx - 0.36 * m, yViga + 0.1 * m, 0.72 * m, 0.06 * m);
      ctx.fillStyle = amarelo(AM); ctx.fillRect(gx - 0.3 * m, yViga + 0.16 * m, 0.56 * m, 0.3 * m);
      ctx.fillStyle = 'rgb(26,26,30)'; ctx.fillRect(gx - 0.2 * m, yViga + 0.2 * m, 0.34 * m, 0.22 * m);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      for (let k = 0; k < 5; k++) ctx.fillRect(gx - 0.2 * m + k * 0.07 * m, yViga + 0.2 * m, 1, 0.22 * m);
      ctx.fillStyle = amarelo(AM_L); ctx.beginPath(); ctx.roundRect(gx + 0.14 * m, yViga + 0.14 * m, 0.16 * m, 0.34 * m, 0.05 * m); ctx.fill();
      ctx.fillStyle = 'rgb(206,36,36)'; ctx.beginPath(); ctx.arc(gx + 0.22 * m, yViga + 0.31 * m, 0.065 * m, 0, 6.283); ctx.fill();
      ctx.fillStyle = cor(mq([40, 84, 170])); ctx.beginPath(); ctx.roundRect(gx - 0.5 * m, yViga + 0.2 * m, 0.22 * m, 0.18 * m, 0.04 * m); ctx.fill();
      // cabos de aço até o moitão
      const yM = yG - 0.3 * m;
      ctx.strokeStyle = 'rgb(84,86,92)'; ctx.lineWidth = Math.max(1, 0.012 * m);
      ctx.beginPath(); ctx.moveTo(gx - 0.06 * m, yViga + 0.42 * m); ctx.lineTo(gx - 0.05 * m, yM); ctx.moveTo(gx + 0.06 * m, yViga + 0.42 * m); ctx.lineTo(gx + 0.05 * m, yM); ctx.stroke();
      // moitão laranja e o gancho
      ctx.fillStyle = cor(mq([232, 112, 40])); ctx.beginPath(); ctx.roundRect(gx - 0.1 * m, yM, 0.2 * m, 0.2 * m, 0.04 * m); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(gx - 0.1 * m, yM + 0.15 * m, 0.2 * m, 0.05 * m);
      ctx.strokeStyle = 'rgb(236,186,36)'; ctx.lineWidth = Math.max(1.5, 0.035 * m);
      ctx.beginPath(); ctx.moveTo(gx, yM + 0.2 * m); ctx.lineTo(gx, yG - 0.12 * m); ctx.arc(gx, yG - 0.06 * m, 0.06 * m, -Math.PI / 2, Math.PI * 0.9); ctx.stroke();
    };
    if (vis(xb0 - 2.5 * M, xb0 + L + 2.5 * M)) {
      for (const gx of ganchosPrep) talha(gx, yVigaPrep, prepT.yG);
      if (prepT.comBarra) perfilTrilho(xb0, xb0 + L, prepT.yG + R * 0.06, R);
    }
    if (vis(xPR3 - 2.5 * M, xPR3 + 2.5 * M)) talha(xPR3, yVigaPrep, topo - 2.0 * M);
    // área de corte: plataforma amarela com escadinhas dos dois lados e as cortinas pretas de solda em cima, atrás da
    // linha; ao lado, os quadros elétricos de 380 V. Se uma solda dá errado, o trecho é cortado aqui.
    if (vis(xCorte - 4 * M, xCorte + 4 * M)) {
      const pL = xCorte - 2.0 * M, pR = xCorte + 1.6 * M, yP = piso - 0.95 * M;
      // painel preto alto atrás de tudo
      ctx.fillStyle = cor(mq([26, 28, 32])); ctx.fillRect(xCorte - 0.6 * M, piso - 3.0 * M, 3.2 * M, 2.4 * M);
      // plataforma e as pernas
      ctx.fillStyle = amarelo(AM_S);
      for (const lx of [pL + 0.1 * M, xCorte - 0.2 * M, pR - 0.15 * M]) ctx.fillRect(lx, yP, 0.08 * M, piso - yP);
      ctx.fillStyle = amarelo(AM); ctx.fillRect(pL, yP - 0.08 * M, pR - pL, 0.1 * M);
      // cortinas pretas (lona de solda), com o brilho do plástico
      for (const [cx0, cw] of [[pL + 0.1 * M, 1.7 * M], [xCorte - 0.1 * M, 1.5 * M]] as [number, number][]) {
        const gc = ctx.createLinearGradient(cx0, 0, cx0 + cw, 0);
        gc.addColorStop(0, 'rgb(20,30,26)'); gc.addColorStop(0.5, 'rgb(44,56,50)'); gc.addColorStop(1, 'rgb(18,24,22)');
        ctx.fillStyle = gc; ctx.fillRect(cx0, yP - 1.25 * M, cw, 1.15 * M);
        ctx.fillStyle = 'rgba(255,255,255,.18)';
        for (let k = 0; k < 4; k++) ctx.fillRect(cx0 + (0.2 + k * 0.4) * M, yP - 1.15 * M, Math.max(1, 0.03 * M), 0.5 * M);
      }
      // guarda-corpo de tubo amarelo
      ctx.strokeStyle = amarelo(AM); ctx.lineWidth = Math.max(1.5, 0.05 * M);
      ctx.beginPath();
      ctx.moveTo(pL, yP - 1.3 * M); ctx.lineTo(pR, yP - 1.3 * M);
      for (const lx of [pL, xCorte - 0.15 * M, pR]) { ctx.moveTo(lx, yP - 0.05 * M); ctx.lineTo(lx, yP - 1.3 * M); }
      // escadinhas dos dois lados
      ctx.moveTo(pL, yP); ctx.lineTo(pL - 0.9 * M, piso); ctx.moveTo(pR, yP); ctx.lineTo(pR + 0.9 * M, piso);
      ctx.stroke();
      ctx.lineWidth = Math.max(1, 0.03 * M);
      ctx.beginPath();
      for (let k = 1; k < 4; k++) { const f = k / 4; for (const [a0, a1] of [[pL, pL - 0.9 * M], [pR, pR + 0.9 * M]]) { const sx = mix(a0, a1, f), sy = mix(yP, piso, f); ctx.moveTo(sx - 0.15 * M, sy); ctx.lineTo(sx + 0.15 * M, sy); } }
      ctx.stroke();
      // quadros elétricos bege com as placas vermelhas de perigo
      for (const qx of [pR + 1.2 * M, pR + 2.0 * M]) {
        ctx.fillStyle = cor(mq([206, 200, 182])); ctx.fillRect(qx, piso - 2.0 * M, 0.75 * M, 1.85 * M);
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(qx + 0.37 * M, piso - 2.0 * M, 1, 1.85 * M);
        ctx.fillStyle = cor(mq([196, 40, 40])); ctx.fillRect(qx + 0.1 * M, piso - 1.85 * M, 0.55 * M, 0.2 * M);
        ctx.fillStyle = 'rgb(250,250,250)'; ctx.fillRect(qx + 0.15 * M, piso - 1.6 * M, 0.45 * M, 0.12 * M);
        ctx.fillStyle = cor(mq([90, 92, 96])); ctx.fillRect(qx + 0.05 * M, piso - 0.15 * M, 0.1 * M, 0.15 * M); ctx.fillRect(qx + 0.6 * M, piso - 0.15 * M, 0.1 * M, 0.15 * M);
      }
    }
    // grade de tela preta com postes amarelos atrás da linha, por todo o galpão (como nas fotos); abre na Schlatter,
    // na área de corte e na passarela
    {
      const trechos: [number, number][] = [[X(-79), X(-43.2)], [X(-40.8), X(-21)], [X(-12), X(-2.4)], [X(2.4), X(36)]];
      const yT = piso - 1.25 * M, malha = Math.max(5, 0.12 * M);
      for (const [a, b] of trechos) {
        const a0 = Math.max(a, vx0 - M), a1 = Math.min(b, vx1 + M);
        if (a0 >= a1) continue;
        ctx.strokeStyle = cor(mq([40, 42, 46]), escuro ? 0.5 : 0.6); ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = a + Math.ceil((a0 - a) / malha) * malha; x <= a1; x += malha) { ctx.moveTo(x, yT); ctx.lineTo(x, piso - 0.05 * M); }
        for (let y = yT; y <= piso - 0.05 * M; y += malha) { ctx.moveTo(a0, y); ctx.lineTo(a1, y); }
        ctx.stroke();
        ctx.fillStyle = cor(mq([34, 36, 40])); ctx.fillRect(a0, yT - 0.04 * M, a1 - a0, 0.06 * M);
        for (let x = a + Math.ceil((a0 - a) / (2.5 * M)) * 2.5 * M; x <= a1 + 1; x += 2.5 * M) {
          ctx.fillStyle = amarelo(AM_S); ctx.fillRect(x - 0.035 * M, yT - 0.05 * M, 0.07 * M, piso - yT + 0.05 * M);
          ctx.fillStyle = 'rgba(20,20,22,.8)'; ctx.fillRect(x - 0.035 * M, yT + 0.1 * M, 0.07 * M, 0.08 * M);
        }
      }
    }
    // painel de comando do patim, atrás da linha: armário bege com os botões, o giroflex vermelho em cima e a placa
    // amarela de cuidado
    if (vis(xPat + 1.2 * M, xPat + 3.2 * M)) {
      const qx = xPat + 1.6 * M, qT = piso - 2.6 * M, qw = 1.1 * M;
      ctx.fillStyle = cor(mq([60, 62, 66])); ctx.fillRect(qx + 0.15 * M, piso - 0.9 * M, 0.08 * M, 0.9 * M); ctx.fillRect(qx + qw - 0.23 * M, piso - 0.9 * M, 0.08 * M, 0.9 * M);
      ctx.fillStyle = cor(mq([206, 204, 196])); ctx.fillRect(qx, qT, qw, 1.7 * M);
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(qx + qw - 0.04 * M, qT, 0.04 * M, 1.7 * M);
      for (let k = 0; k < 3; k++) { ctx.fillStyle = 'rgb(200,40,36)'; ctx.beginPath(); ctx.arc(qx + 0.4 * M + k * 0.14 * M, qT + 0.3 * M, 0.035 * M, 0, 6.283); ctx.fill(); }
      ctx.fillStyle = 'rgb(40,170,90)'; ctx.beginPath(); ctx.arc(qx + 0.4 * M, qT + 0.55 * M, 0.035 * M, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgb(220,140,40)'; ctx.beginPath(); ctx.arc(qx + 0.68 * M, qT + 0.55 * M, 0.035 * M, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgb(200,40,36)'; ctx.beginPath(); ctx.arc(qx + 0.54 * M, qT + 0.78 * M, 0.04 * M, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgb(240,200,40)'; ctx.fillRect(qx + 0.3 * M, qT + 1.0 * M, 0.5 * M, 0.55 * M);
      ctx.fillStyle = 'rgb(30,30,32)'; ctx.fillRect(qx + 0.34 * M, qT + 1.04 * M, 0.42 * M, 0.1 * M);
      ctx.fillStyle = 'rgb(250,250,248)'; ctx.fillRect(qx + 0.36 * M, qT + 1.2 * M, 0.2 * M, 0.28 * M);
      for (const [lx, c] of [[0.2, [240, 130, 50]], [0.85, [220, 30, 30]]] as [number, RGB][]) {
        ctx.fillStyle = cor(mq([170, 170, 166])); ctx.fillRect(qx + lx * M - 0.06 * M, qT - 0.08 * M, 0.12 * M, 0.08 * M);
        ctx.fillStyle = cor(c); ctx.beginPath(); ctx.roundRect(qx + lx * M - 0.07 * M, qT - 0.3 * M, 0.14 * M, 0.22 * M, 0.04 * M); ctx.fill();
        if (!parado && Math.sin(t * 5 + lx * 3) > 0.3) { const g = ctx.createRadialGradient(qx + lx * M, qT - 0.19 * M, 0, qx + lx * M, qT - 0.19 * M, 0.3 * M); g.addColorStop(0, cor(c, 0.45)); g.addColorStop(1, cor(c, 0)); ctx.fillStyle = g; ctx.fillRect(qx + lx * M - 0.3 * M, qT - 0.5 * M, 0.6 * M, 0.6 * M); }
      }
    }
    // tubo azul que sai das mangueiras da Geismar e o coletor de pó Donaldson (caixa azul) ao lado
    if (vis(xGes - M, xGes + 5 * M)) {
      const yTubo = piso - 3.6 * M, cX = xGes + 3.4 * M, cW = 1.3 * M, cTop = piso - 2.4 * M;
      const azul = (k = 0) => cor(mq([38 + k, 92 + k, 172 + k]));
      ctx.fillStyle = azul(4);
      ctx.fillRect(xGes - 0.45 * M, yTubo - 0.13 * M, cX + cW * 0.5 - xGes + 0.45 * M, 0.26 * M);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(xGes - 0.45 * M, yTubo - 0.13 * M, cX + cW * 0.5 - xGes + 0.45 * M, 0.06 * M);
      ctx.fillStyle = azul(4); ctx.fillRect(cX + cW * 0.5 - 0.13 * M, yTubo, 0.26 * M, cTop - yTubo - 0.3 * M);
      // coletor: caixa azul com a chaminé em cima, a porta e as pernas
      ctx.fillStyle = azul(-6); ctx.fillRect(cX, cTop, cW, piso - cTop - 0.25 * M);
      ctx.fillStyle = azul(8); ctx.fillRect(cX + cW * 0.3, cTop - 0.3 * M, cW * 0.4, 0.3 * M);
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(cX + cW * 0.35, cTop + 0.5 * M, cW * 0.35, 1.0 * M);
      ctx.fillStyle = azul(-20);
      for (const lx of [cX + 0.05 * M, cX + cW - 0.13 * M]) ctx.fillRect(lx, piso - 0.25 * M, 0.08 * M, 0.25 * M);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.font = `700 ${0.11 * M}px ${fonte('--font-barlow-cond', '"Barlow Condensed", "Arial Narrow", sans-serif')}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Donaldson', cX + cW / 2, cTop + 0.25 * M);
      ctx.textAlign = 'left';
    }
    // balancim azul das boleteiras: viga no alto com colunas; a boleteira 1 fica pendurada nele
    const yBal = piso - 3.9 * M;
    if (vis(X(-63), X(-45))) {
      const azul = (k = 0) => cor(mq([40 + k, 86 + k, 160 + k]));
      for (const cx of [X(-45.5), X(-54), X(-62.5)]) { ctx.fillStyle = azul(-8); ctx.fillRect(cx - 0.1 * M, yBal, 0.2 * M, piso - yBal); }
      ctx.fillStyle = azul(6); ctx.fillRect(X(-62.8), yBal - 0.18 * M, X(-45.2) - X(-62.8), 0.2 * M);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(X(-62.8), yBal - 0.18 * M, X(-45.2) - X(-62.8), 0.05 * M);
    }
    // passarela: a escada do outro lado da linha (depois de passar por cima do trilho, desce do lado de lá)
    const yDeck = piso - 2.1 * M, pas0 = xPassarela - 0.7 * M, pas1 = xPassarela + 0.7 * M;
    if (vis(pas0 - 3 * M, pas1 + 3 * M)) {
      const am = cor(mq(escuro ? [150, 120, 30] : [176, 140, 32]));
      ctx.strokeStyle = am; ctx.lineWidth = Math.max(1.5, 0.05 * M);
      const e0 = pas0, e1 = pas0 - 2.2 * M;
      ctx.beginPath();
      ctx.moveTo(e0, yDeck); ctx.lineTo(e1, piso - 0.5 * M);
      ctx.moveTo(e0, yDeck - 0.95 * M); ctx.lineTo(e1, piso - 1.4 * M);
      for (const px of [pas0, pas1]) { ctx.moveTo(px, yDeck); ctx.lineTo(px, piso - 0.5 * M); }
      ctx.stroke();
      ctx.lineWidth = Math.max(1, 0.03 * M);
      ctx.beginPath();
      for (let k = 1; k < 9; k++) { const f = k / 9; const sx = mix(e0, e1, f), sy = mix(yDeck, piso - 0.5 * M, f); ctx.moveTo(sx - 0.1 * M, sy); ctx.lineTo(sx + 0.1 * M, sy); }
      ctx.stroke();
    }
    // boleteira 2: o operador fica do outro lado da linha, atrás da máquina e de frente para quem vê a tela, com as
    // duas mãos na barra de cima
    if (vis(xBol2 - M, xBol2 + 2 * M)) {
      const quente2 = trabalha(2.0, 9.0);
      const yBarra2 = topo - 0.36 * M;
      operarioAtras({
        sx: xBol2 + 0.02 * M, piso, Hs: 1.72 * M, t, mq, parado, anda: quente2 ? 0.6 : 0, passo: (xBol2 - xB2) / (0.12 * M),
        maoE: [xBol2 - 0.32 * M, yBarra2], alcE: 1, maoD: [xBol2 + 0.32 * M, yBarra2], alcD: 1, dPeito: 0,
        curva: 0.1, agacha: 0.05, inclina: 0, capacete: [196, 44, 38], fase: 2.4, quente: true,
      });
    }
    // três rolos opressores no fim da linha (bloco e rolo atrás do trilho)
    rolosFim.forEach((x0, i) => roloAtras(x0, String(i + 2).padStart(2, '0')));
    // pilha do TLS no pátio, atrás da linha (como no vídeo): um paredão comprido de trilhos longos em muitas camadas,
    // separadas por calços, sobre dormentes no chão de brita. Cresce enquanto a pessoa fica olhando.
    const tlsX0 = X(-112), tlsX1 = X(-82);
    if (vis(tlsX0, tlsX1)) {
      ctx.fillStyle = cor(misturar([70, 52, 40], pal.ceuTopo, escuro ? 0.15 : 0));
      for (let x = tlsX0 + 0.4 * M; x < tlsX1; x += 2.2 * M) ctx.fillRect(x - 0.12 * M, piso - 0.2 * M, 0.24 * M, 0.2 * M);
      for (let i = 0; i < tlsCamadas; i++) {
        const yb = piso - 0.2 * M - (i + 1) * 0.15 * M;
        perfilTrilho(tlsX0 + (i % 2) * 0.25 * M, tlsX1 - ((i + 1) % 2) * 0.25 * M, yb + 0.03 * M, 0.11 * M, 0.2 + (i % 3) * 0.06);
        ctx.fillStyle = cor(misturar([84, 62, 46], pal.ceuTopo, escuro ? 0.15 : 0));
        for (let x = tlsX0 + 0.4 * M + (i % 2) * 1.1 * M; x < tlsX1; x += 2.2 * M) ctx.fillRect(x - 0.1 * M, yb, 0.2 * M, 0.04 * M);
      }
    }

    // onde já tem máquina embaixo do trilho não vai rolete
    const ocupado = (x: number) =>
      [x01, ...rolosFim].some((x0) => x > x0 - 0.3 * M && x < x0 + w01 + 0.3 * M) ||
      Math.abs(x - xGes) < 1.8 * M || Math.abs(x - xPat) < 1.6 * M;

    // ---------- roletes ----------
    // Rolos de aço deitados atravessando o trilho (não são bolas), em suportes de chapa amarela parafusados no chão,
    // um a cada 2,5 m e numerados como na linha (o número cresce no sentido em que o trilho anda, para a esquerda).
    // Giram com o trilho só quando ele anda. Onde fica o rolo opressor "01" não tem rolete.
    const esp = 2.5 * M;
    const yRol = topo + R + rr;
    const fx = rr * 2.4, fy = -rr * 1.2; // o comprimento do rolo indo para trás (vista um pouco de cima)
    for (let x = xc + Math.floor((vx0 - xc) / esp - 1) * esp; x < vx1 + esp; x += esp) {
      if (ocupado(x)) continue;
      const num = Math.round((X(50) - x) / esp) + 1; // o 1 fica no começo da preparação
      const amPe = amarelo(AM), amPeS = amarelo(AM_S), amPeL = amarelo(AM_L);
      const pe = (px: number, py: number, claro: string, escuroC: string) => {
        // suporte reto de chapa dobrada, com o mancal em cima
        const g = ctx.createLinearGradient(px - rr * 0.6, 0, px + rr * 0.6, 0);
        g.addColorStop(0, claro); g.addColorStop(1, escuroC);
        ctx.fillStyle = g;
        ctx.fillRect(px - rr * 0.45, py, rr * 0.9, piso - py - 0.04 * M);
        ctx.fillRect(px - rr * 0.75, py - rr * 0.45, rr * 1.5, rr * 0.9); // mancal
      };
      // pé e mancal de trás (do outro lado do trilho)
      pe(x + fx, yRol + fy, amPeS, amPeS);
      // corpo do rolo, de trás para a frente
      ctx.save(); ctx.translate(x, yRol); ctx.rotate(Math.atan2(fy, fx));
      const gc = ctx.createLinearGradient(0, -rr, 0, rr);
      gc.addColorStop(0, cor(misturar(pal.aco, [255, 255, 255], 0.15))); gc.addColorStop(0.45, cor(misturar(pal.aco, pal.acoLado, 0.45))); gc.addColorStop(1, cor(misturar(pal.acoLado, pal.ceuTopo, 0.4)));
      ctx.fillStyle = gc;
      ctx.fillRect(0, -rr, Math.hypot(fx, fy), rr * 2);
      ctx.restore();
      // face redonda da frente, com as marcas que giram com o trilho
      const gf = ctx.createRadialGradient(x - rr * 0.3, yRol - rr * 0.35, rr * 0.1, x, yRol, rr);
      gf.addColorStop(0, cor(misturar(pal.aco, [255, 255, 255], 0.2))); gf.addColorStop(1, cor(misturar(pal.acoLado, pal.ceuTopo, 0.25)));
      ctx.fillStyle = gf; ctx.beginPath(); ctx.arc(x, yRol, rr, 0, 6.283); ctx.fill();
      const giro = -u / rr;
      ctx.strokeStyle = cor(misturar(pal.acoLado, [0, 0, 0], 0.5), 0.6); ctx.lineWidth = Math.max(1, rr * 0.12);
      for (let k = 0; k < 3; k++) {
        const a = giro + (k * 2 * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * rr * 0.3, yRol + Math.sin(a) * rr * 0.3); ctx.lineTo(x + Math.cos(a) * rr * 0.8, yRol + Math.sin(a) * rr * 0.8); ctx.stroke();
      }
      // pedestal da frente (como nas fotos): trapézio amarelo com a grade de ventilação em cima e o número grande
      {
        const yP = yRol + rr * 0.35, topoW = 0.36 * M, baseW = 0.62 * M;
        const gp = ctx.createLinearGradient(x - baseW / 2, 0, x + baseW / 2, 0);
        gp.addColorStop(0, amPeL); gp.addColorStop(1, amPeS);
        ctx.fillStyle = gp;
        ctx.beginPath();
        ctx.moveTo(x - topoW / 2, yP); ctx.lineTo(x + topoW / 2, yP); ctx.lineTo(x + baseW / 2, piso); ctx.lineTo(x - baseW / 2, piso); ctx.closePath(); ctx.fill();
        ctx.fillStyle = amPe; ctx.fillRect(x - topoW / 2 - 0.02 * M, yP - 0.03 * M, topoW + 0.04 * M, 0.05 * M);
        // grade de ventilação
        const gx0 = x - 0.12 * M, gy0 = yP + 0.07 * M, gw = 0.24 * M, gh = 0.15 * M;
        ctx.fillStyle = 'rgba(20,20,22,.6)'; ctx.fillRect(gx0, gy0, gw, gh);
        ctx.strokeStyle = 'rgba(200,200,200,.55)'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let gx = gx0; gx <= gx0 + gw + 0.1; gx += Math.max(2.5, 0.035 * M)) { ctx.moveTo(gx, gy0); ctx.lineTo(gx, gy0 + gh); }
        for (let gy = gy0; gy <= gy0 + gh + 0.1; gy += Math.max(2.5, 0.035 * M)) { ctx.moveTo(gx0, gy); ctx.lineTo(gx0 + gw, gy); }
        ctx.stroke();
        // eixo do rolo saindo do mancal
        ctx.fillStyle = cor(misturar(pal.acoLado, [0, 0, 0], 0.5));
        ctx.beginPath(); ctx.arc(x, yRol, rr * 0.22, 0, 6.283); ctx.fill();
        // número pintado de preto
        if (num >= 1 && num <= 49) {
          const tn = Math.max(7, 0.17 * M);
          ctx.fillStyle = 'rgba(16,16,18,.88)';
          ctx.font = `700 ${tn}px ${fonte('--font-barlow-cond', '"Barlow Condensed", "Arial Narrow", sans-serif')}`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(num).padStart(2, '0'), x, (gy0 + gh + piso) / 2);
          ctx.textAlign = 'left';
        }
        ctx.fillStyle = 'rgba(0,0,0,.4)';
        for (const bx of [x - baseW / 2 + 0.05 * M, x + baseW / 2 - 0.05 * M]) { ctx.beginPath(); ctx.arc(bx, piso - 0.022 * M, Math.max(1, 0.012 * M), 0, 6.283); ctx.fill(); }
      }
    }

    // ---------- o trilho (perfil de lado, um pouco visto de cima) ----------
    // a linha termina na última barra que o pórtico colocou (do lado da preparação)
    ctx.save();
    ctx.beginPath(); ctx.rect(vx0 - 10, -H, Math.max(0, fimTrilho - vx0 + 10), H * 3); ctx.clip();
    const escuroAco = misturar(pal.acoLado, pal.ceuTopo, 0.62);
    const faixas: { y0: number; y1: number; topo: RGB; base: RGB }[] = [
      { y0: -0.06, y1: 0.0, topo: misturar(pal.aco, pal.acoLado, 0.15), base: pal.aco }, // superfície de rolamento, polida
      { y0: 0.0, y1: 0.25, topo: misturar(pal.aco, pal.acoLado, 0.45), base: misturar(pal.acoLado, pal.ceuTopo, 0.2) }, // lateral do boleto
      { y0: 0.25, y1: 0.31, topo: misturar(pal.acoLado, pal.ceuTopo, 0.3), base: escuroAco }, // concordância, entrando na sombra
      { y0: 0.31, y1: 0.76, topo: escuroAco, base: misturar(pal.acoLado, pal.ceuTopo, 0.42) }, // alma, recuada na sombra do boleto
      { y0: 0.76, y1: 0.85, topo: misturar(pal.acoLado, pal.ceuTopo, 0.3), base: misturar(pal.aco, pal.acoLado, 0.45) }, // rampa do patim, pegando a luz
      { y0: 0.85, y1: 1.0, topo: misturar(pal.acoLado, pal.ceuTopo, 0.15), base: misturar(pal.acoLado, pal.ceuTopo, 0.55) }, // borda do patim
    ];
    // sombra no piso
    const sombra = ctx.createLinearGradient(0, piso, 0, piso + R * 0.5);
    sombra.addColorStop(0, 'rgba(0,0,0,.35)'); sombra.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sombra; ctx.fillRect(vx0, piso, W, R * 0.5);
    for (const f of faixas) {
      const y0 = topo + f.y0 * R, y1 = topo + f.y1 * R;
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, cor(f.topo)); g.addColorStop(1, cor(f.base));
      ctx.fillStyle = g;
      ctx.fillRect(vx0, y0, W, y1 - y0 + 0.5);
    }
    // fios de luz nas arestas (boleto e patim) e a sombra do boleto caindo na alma
    ctx.fillStyle = `rgba(255,255,255,${escuro ? 0.55 : 0.8})`;
    ctx.fillRect(vx0, topo - R * 0.06, W, 1.2);
    ctx.fillStyle = `rgba(255,255,255,${escuro ? 0.22 : 0.4})`;
    ctx.fillRect(vx0, topo + R * 0.765, W, 1);
    const somb = ctx.createLinearGradient(0, topo + R * 0.29, 0, topo + R * 0.42);
    somb.addColorStop(0, 'rgba(0,0,0,.35)'); somb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = somb; ctx.fillRect(vx0, topo + R * 0.29, W, R * 0.13);
    // textura do aço andando com o trilho
    if (!padrao) padrao = ctx.createPattern(tex, 'repeat');
    if (padrao) {
      ctx.save();
      ctx.translate(Math.floor(vx0 / 256) * 256 - (u % 256), topo - R * 0.07);
      ctx.fillStyle = padrao;
      ctx.globalAlpha = escuro ? 0.9 : 0.55;
      ctx.fillRect(0, 0, W + 512, R * 1.07);
      ctx.restore();
    }
    // brilho que corre na lateral do boleto
    const pos = ((t * 0.05) % 1.6) - 0.3;
    const brilho = ctx.createLinearGradient(vx0, 0, vx1, 0);
    brilho.addColorStop(0, 'rgba(255,255,255,0)');
    brilho.addColorStop(Math.min(1, Math.max(0, pos)), 'rgba(255,255,255,0)');
    brilho.addColorStop(Math.min(1, Math.max(0, pos + 0.12)), `rgba(255,255,255,${escuro ? 0.22 : 0.35})`);
    brilho.addColorStop(Math.min(1, Math.max(0, pos + 0.24)), 'rgba(255,255,255,0)');
    brilho.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = brilho;
    ctx.fillRect(vx0, topo + R * 0.04, W, R * 0.05);
    ctx.fillRect(vx0, topo + R * 0.79, W, R * 0.03);

    // emendas e a marcação de caneta de tinta na alma de cada barra: S-01, S-02... (a S-01 é a que já está
    // passando pela máquina na abertura; as barras de antes ficam sem número)
    const kMin = Math.floor((u + vx0 - xm) / L) - 1, kMax = Math.ceil((u + vx1 - xm) / L) + 1;
    const hMarca = Math.max(7, R * 0.52);
    for (let k = kMin; k <= kMax; k++) {
      const x = xm + k * L - u;
      const nBarra = k + 2;
      const xg = x + L * 0.42;
      if (nBarra >= 1 && xg > vx0 - 100 && xg < vx1 + 100) {
        const marca = marcaCaneta(`S-${String(nBarra).padStart(2, '0')}`, nBarra);
        desenharMarcaCaneta(ctx, marca, xg - (marca.largura * hMarca) / 2, topo + R * 0.55 - hMarca / 2, hMarca, escuro ? 0.62 : 0.9);
      }
      if (x < vx0 - R || x > vx1 + R) continue;
      // emendas que já passaram da Schlatter antes de a cena começar (lá no fim da linha e no pátio) já estão soldadas
      const quando = soldada.get(k) ?? (x < xm - 0.6 * M ? -600 : undefined);
      const naMaquina = ciclo !== null && ciclo.k === k;
      if (quando === undefined) {
        // Emenda ainda não soldada: as duas barras estão separadas por uma fresta (uns 7 cm, um pouco exagerada para
        // aparecer), com o corte de cada ponta à mostra. Depois da Geismar as pontas ficam lixadas (aço brilhante dos
        // dois lados). Na Schlatter a fresta vai fechando no centelhamento e some no recalque.
        const fresta = 0.07 * M;
        const lixada = parado || k <= kAtual || (k === kAtual + 1 && fase > 3.5);
        const fecha = naMaquina ? suave(F.garra, F.recalque, fase) : 0;
        const gw = Math.max(1, fresta * (1 - fecha));
        const yT = topo - R * 0.06, hT = R * 1.06;
        if (lixada) {
          const lb = 0.16 * M;
          const g = ctx.createLinearGradient(x - gw / 2 - lb, 0, x + gw / 2 + lb, 0);
          g.addColorStop(0, 'rgba(235,240,246,0)'); g.addColorStop(0.42, `rgba(235,240,246,${escuro ? 0.45 : 0.6})`);
          g.addColorStop(0.58, `rgba(235,240,246,${escuro ? 0.45 : 0.6})`); g.addColorStop(1, 'rgba(235,240,246,0)');
          ctx.fillStyle = g; ctx.fillRect(x - gw / 2 - lb, yT, gw + 2 * lb, R * 0.33);
          ctx.fillRect(x - gw / 2 - lb, topo + R * 0.76, gw + 2 * lb, R * 0.24);
        }
        // a fresta (o vão entre as barras) e o corte das pontas, em "I"
        ctx.fillStyle = 'rgba(14,15,18,.92)'; ctx.fillRect(x - gw / 2, yT, gw, hT);
        const faceC = cor(misturar(pal.aco, pal.acoLado, lixada ? 0.1 : 0.4));
        const faceA = cor(misturar(pal.acoLado, pal.ceuTopo, 0.25));
        const fw = Math.max(1, Math.min(gw * 0.35, 0.02 * M));
        for (const [xe, d] of [[x - gw / 2, 1], [x + gw / 2, -1]] as [number, number][]) {
          ctx.fillStyle = faceC; ctx.fillRect(xe, yT, d * fw, R * 0.39); ctx.fillRect(xe, topo + R * 0.76, d * fw, R * 0.24);
          ctx.fillStyle = faceA; ctx.fillRect(xe, topo + R * 0.33, d * fw * 0.6, R * 0.43);
        }
        if (naMaquina && fase > F.garra) {
          // centelhamento: as pontas em brasa se aproximando, com a fresta brilhando
          const brilho = Math.min(1, forcaCentelha + 0.2);
          const g = ctx.createLinearGradient(x - 0.12 * M, 0, x + 0.12 * M, 0);
          g.addColorStop(0, 'rgba(255,120,40,0)');
          g.addColorStop(0.5, `rgba(255,200,110,${0.85 * brilho})`);
          g.addColorStop(1, 'rgba(255,120,40,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - 0.12 * M, yT, 0.24 * M, hT);
          ctx.fillStyle = `rgba(255,250,230,${brilho})`;
          ctx.fillRect(x - gw / 2, yT, gw, hT);
        }
        continue;
      }
      const idade = ultimoT - quando;
      // rebordo do recalque (a borra): aparece na hora e sai com a espátula do soldador
      const rebordo = idade < F.recalque - F.centelha ? 1 : 1 - suave(F.raspa0 - F.centelha, F.raspa1 - F.centelha, idade);
      // marca fina da emenda depois de rebarbada e esmerilhada
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.fillRect(x - 0.03 * M, topo - R * 0.06, 0.06 * M, R * 0.06);
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(x - 0.75, topo, 1.5, R);
      const h = calor(idade);
      if (h.a > 0.01) {
        // zona quente espalhando pelo trilho dos dois lados da emenda
        const hw = M * (0.08 + 0.17 * Math.min(1, idade / 5)); // a zona quente vai se espalhando
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x, topo + R * 0.45, 0, x, topo + R * 0.45, 0.7 * M);
        g.addColorStop(0, cor(h.c, 0.45 * h.a)); g.addColorStop(0.4, cor(h.c, 0.14 * h.a)); g.addColorStop(1, cor(h.c, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, topo + R * 0.45, 0.7 * M, 0, 6.283); ctx.fill();
        const gp = ctx.createRadialGradient(x, piso + 2, 0, x, piso + 2, 0.5 * M);
        gp.addColorStop(0, cor(h.c, 0.3 * h.a)); gp.addColorStop(1, cor(h.c, 0));
        ctx.fillStyle = gp; ctx.fillRect(x - 0.5 * M, piso, M, 0.2 * M);
        ctx.restore();
        const zona = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
        zona.addColorStop(0, cor(h.c, 0));
        zona.addColorStop(0.5, cor(misturar(h.c, [255, 255, 240], 0.25), 0.95 * h.a));
        zona.addColorStop(1, cor(h.c, 0));
        ctx.fillStyle = zona;
        ctx.fillRect(x - hw, topo - R * 0.06, hw * 2, R * 1.06);
        if (rebordo > 0.01) {
          ctx.fillStyle = cor(misturar(h.c, [255, 255, 235], 0.4), h.a);
          ctx.beginPath();
          ctx.roundRect(x - 0.03 * M, topo - R * 0.06 - 0.02 * M * rebordo, 0.06 * M, R * 1.06 + 0.04 * M * rebordo, 0.01 * M);
          ctx.fill();
        }
        // o ar treme em cima da emenda quente
        if (!parado && h.a > 0.12) {
          ctx.strokeStyle = `rgba(255,226,196,${(escuro ? 0.16 : 0.3) * h.a})`; ctx.lineWidth = Math.max(1, 0.018 * M); ctx.beginPath();
          for (let i = -2; i <= 2; i++) {
            const bx = x + i * hw * 0.42, alt = (0.5 - Math.abs(i) * 0.09) * M, sobe = (t * 1.5 + i * 0.37) % 1;
            for (let k = 0; k <= 7; k++) { const f = k / 7, y = topo - R * 0.1 - f * alt - sobe * 0.05 * M, xx = bx + Math.sin(f * 9 - t * 9 + i * 2) * 0.026 * M * (0.4 + f); if (k) ctx.lineTo(xx, y); else ctx.moveTo(xx, y); }
          }
          ctx.stroke();
        }
        // brasas subindo da solda quente
        if (!parado && h.a > 0.35 && Math.random() < dt * 14 * h.a) {
          brasas.push({ x: x + (Math.random() - 0.5) * R * 0.4, y: topo, vy: -(20 + Math.random() * 40), vx: (Math.random() - 0.5) * 14, v: 1 });
        }
      }
    }
    ctx.restore(); // fim do recorte do trilho
    if (fimTrilho > vx0 && fimTrilho < vx1 + R) {
      // ponta da barra cortada
      ctx.fillStyle = cor(misturar(pal.acoLado, pal.ceuTopo, 0.2));
      ctx.fillRect(fimTrilho - 2, topo - R * 0.06, 2, R * 1.06);
    }
    // brasas
    if (brasas.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const b of brasas) {
        b.x += (b.vx + Math.sin(b.y * 0.05) * 6 - vel) * dt; b.y += b.vy * dt; b.v -= dt * 0.45;
        ctx.fillStyle = `rgba(255,${(120 + 100 * b.v) | 0},60,${Math.max(0, b.v) * 0.9})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, 1.4, 0, 6.283); ctx.fill();
      }
      ctx.restore();
      for (let i = brasas.length - 1; i >= 0; i--) if (brasas[i].v <= 0) brasas.splice(i, 1);
    }

    // ---------- estação da régua (na frente do trilho): portais de tubo amarelo, cilindros da "01" e faixa zebrada ----------
    {
      // faixa zebrada no chão entre os portais
      const zL = portais[0] - 0.1 * M, zR = portais[1] + 0.25 * M, zY = piso + 2, zH = Math.max(4, 0.11 * M);
      ctx.save();
      ctx.beginPath(); ctx.rect(zL, zY, zR - zL, zH); ctx.clip();
      ctx.fillStyle = amarelo(AM); ctx.fillRect(zL, zY, zR - zL, zH);
      ctx.fillStyle = 'rgba(18,18,20,.9)';
      for (let x = zL - zH; x < zR + zH; x += zH * 1.6) {
        ctx.beginPath(); ctx.moveTo(x, zY + zH); ctx.lineTo(x + zH * 0.8, zY + zH); ctx.lineTo(x + zH * 1.6, zY); ctx.lineTo(x + zH * 0.8, zY); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // portais: o pé da frente, a travessa de cima indo para trás e a base
      for (const px of portais) {
        const tw = 0.065 * M, alto = piso - 1.45 * M;
        ctx.fillStyle = amarelo(AM_S);
        ctx.beginPath(); ctx.moveTo(px, alto); ctx.lineTo(px + 0.18 * M, alto - 0.05 * M); ctx.lineTo(px + 0.18 * M, alto - 0.05 * M + tw); ctx.lineTo(px + tw, alto + tw); ctx.closePath(); ctx.fill();
        const gp = ctx.createLinearGradient(px, 0, px + tw, 0);
        gp.addColorStop(0, amarelo(AM_L)); gp.addColorStop(1, amarelo(AM_S));
        ctx.fillStyle = gp;
        ctx.fillRect(px, alto, tw, piso - alto);
        ctx.fillStyle = amarelo(AM);
        ctx.fillRect(px - 0.04 * M, piso - 0.03 * M, tw + 0.08 * M, 0.03 * M);
        // chapa preta inclinada (calha) presa no portal, como na foto
        ctx.fillStyle = 'rgba(22,22,26,.92)';
        const lado = px < xR ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(px + tw / 2, topo - 0.42 * M); ctx.lineTo(px + tw / 2 + lado * 0.05 * M, topo - 0.46 * M);
        ctx.lineTo(px + tw / 2 + lado * 0.42 * M, piso - 0.45 * M); ctx.lineTo(px + tw / 2 + lado * 0.36 * M, piso - 0.42 * M);
        ctx.closePath(); ctx.fill();
      }
      roloFrente(x01);
      for (const b of sopros) { b.x += b.vx * dt; b.y += b.vy * dt; b.r += dt * 0.25 * M; b.v -= dt * 1.6; }
      for (let i = sopros.length - 1; i >= 0; i--) if (sopros[i].v <= 0) sopros.splice(i, 1);
      for (const b of sopros) {
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, `rgba(235,240,245,${0.35 * b.v})`); g.addColorStop(1, 'rgba(235,240,245,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.fill();
      }
    }

    // ---------- a linha inteira (passeio): máquinas e gente na frente do trilho ----------
    {
      const Hp = 1.75 * M;
      const cinzaMaq = (c: number) => cor(mq([c, c + 4, c + 10]));
      // Geismar BRA 32 (como na foto): corpo amarelo sobre a base azul, com a janelinha do disco e a placa "BRA 32".
      // A máquina fica parada: o operador só aperta os botões da botoeira e quem mexe são os rebolos lá dentro,
      // descendo até o trilho e indo e voltando ao longo da ponta.
      // As duas mangueiras pretas sobem do corpo até o tubo azul que leva o pó para o coletor (desenhado atrás).
      if (vis(xGes - 2 * M, xGes + 3.5 * M)) {
        const lixa = trabalha(1.0, 6.5);
        const cx = xGes;
        const rebolo = lixa ? Math.sin((fase - 1.0) * 1.6) * 0.09 * M : 0;
        const azul = (k = 0) => cor(mq([38 + k, 92 + k, 172 + k]));
        // base azul no chão e os dois pilares azuis que prendem o trilho, um de cada lado
        ctx.fillStyle = azul(-10);
        ctx.fillRect(xGes - 1.65 * M, piso - 0.14 * M, 3.3 * M, 0.14 * M);
        for (const px of [xGes - 1.5 * M, xGes + 1.5 * M]) {
          ctx.fillStyle = azul(0);
          ctx.fillRect(px - 0.1 * M, topo - 0.32 * M, 0.2 * M, piso - topo + 0.32 * M);
          ctx.fillStyle = azul(18);
          ctx.fillRect(px - 0.07 * M, topo - 0.62 * M, 0.14 * M, 0.3 * M); // cilindro em cima
          ctx.fillStyle = 'rgba(0,0,0,.25)';
          ctx.fillRect(px - 0.1 * M, topo + R + 0.02 * M, 0.2 * M, 0.06 * M);
        }
        // gabinete amarelo (como na foto): a janela grande de canto arredondado com a borracha preta, por onde se vê o
        // rebolo de flap girando sobre a ponta do trilho; embaixo, o funil onde cai o pó
        const gL = cx - 0.62 * M, gR = cx + 0.62 * M, gT = topo - 1.35 * M, gB = topo + R + 0.3 * M;
        const gC = ctx.createLinearGradient(gL, 0, gR, 0);
        gC.addColorStop(0, amarelo(AM_L)); gC.addColorStop(1, amarelo(AM_S));
        ctx.fillStyle = gC; ctx.fillRect(gL, gT, gR - gL, gB - gT);
        ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(gL, gB - 0.04 * M, gR - gL, 0.04 * M);
        // funil e a boca embaixo, com as pernas
        ctx.fillStyle = amarelo(AM_S);
        ctx.beginPath(); ctx.moveTo(gL + 0.12 * M, gB); ctx.lineTo(gR - 0.12 * M, gB); ctx.lineTo(cx + 0.14 * M, piso - 0.45 * M); ctx.lineTo(cx - 0.14 * M, piso - 0.45 * M); ctx.closePath(); ctx.fill();
        ctx.fillStyle = amarelo(AM); ctx.fillRect(cx - 0.11 * M, piso - 0.46 * M, 0.22 * M, 0.32 * M);
        for (const lx of [gL + 0.04 * M, gR - 0.16 * M]) {
          ctx.fillStyle = amarelo(AM);
          ctx.beginPath(); ctx.moveTo(lx, gB); ctx.lineTo(lx + 0.12 * M, gB); ctx.lineTo(lx + 0.12 * M + (lx < cx ? 0.06 : -0.06) * M, piso - 0.14 * M); ctx.lineTo(lx + (lx < cx ? 0.06 : -0.06) * M, piso - 0.14 * M); ctx.closePath(); ctx.fill();
        }
        // janela
        const jx = gL + 0.13 * M, jy = topo - 0.98 * M, jw = 0.86 * M, jh = 1.22 * M, jr = 0.12 * M;
        ctx.fillStyle = 'rgb(24,24,26)'; ctx.beginPath(); ctx.roundRect(jx - 0.05 * M, jy - 0.05 * M, jw + 0.1 * M, jh + 0.1 * M, jr + 0.05 * M); ctx.fill();
        ctx.save();
        ctx.beginPath(); ctx.roundRect(jx, jy, jw, jh, jr); ctx.clip();
        ctx.fillStyle = cor(mq([96, 82, 52])); ctx.fillRect(jx, jy, jw, jh);
        ctx.fillStyle = cor(mq([70, 60, 40])); ctx.fillRect(jx + jw * 0.25, jy + 0.1 * M, jw * 0.42, jh * 0.6);
        // a ponta do trilho lá dentro
        ctx.fillStyle = cor(misturar(pal.acoLado, pal.ceuTopo, 0.3)); ctx.fillRect(jx, topo - R * 0.06, jw, R * 1.06);
        ctx.fillStyle = cor(pal.aco); ctx.fillRect(jx, topo - R * 0.06, jw, R * 0.2);
        // rebolo de flap (franja marrom e o cubo de alumínio)
        const dcx = jx + jw * 0.55 + rebolo, dcy = topo - (lixa ? 0.2 : 0.36) * M, dr = 0.21 * M;
        ctx.fillStyle = 'rgb(104,74,52)'; ctx.beginPath(); ctx.arc(dcx, dcy, dr, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(40,26,18,.6)'; ctx.lineWidth = 1;
        const giraD = parado ? 0 : t * (lixa ? 30 : 0.4);
        ctx.beginPath();
        for (let k = 0; k < 24; k++) { const a = giraD + (k * Math.PI) / 12; ctx.moveTo(dcx + Math.cos(a) * dr * 0.62, dcy + Math.sin(a) * dr * 0.62); ctx.lineTo(dcx + Math.cos(a) * dr, dcy + Math.sin(a) * dr); }
        ctx.stroke();
        const gh = ctx.createRadialGradient(dcx - dr * 0.2, dcy - dr * 0.2, 0, dcx, dcy, dr * 0.6);
        gh.addColorStop(0, 'rgb(236,238,240)'); gh.addColorStop(1, 'rgb(150,154,160)');
        ctx.fillStyle = gh; ctx.beginPath(); ctx.arc(dcx, dcy, dr * 0.58, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(80,84,90,.7)'; ctx.beginPath(); ctx.arc(dcx, dcy, dr * 0.4, 0, 6.283); ctx.stroke();
        ctx.fillStyle = 'rgb(60,62,66)';
        for (const [ox, oy] of [[-0.03, 0], [0.03, 0]]) { ctx.beginPath(); ctx.arc(dcx + ox * M, dcy + oy * M, 0.012 * M, 0, 6.283); ctx.fill(); }
        if (lixa) {
          const g = ctx.createRadialGradient(dcx, topo, 0, dcx, topo, 0.5 * M);
          g.addColorStop(0, 'rgba(255,190,110,.6)'); g.addColorStop(1, 'rgba(255,140,60,0)');
          ctx.fillStyle = g; ctx.fillRect(jx, jy, jw, jh);
        }
        // reflexo no vidro
        ctx.fillStyle = 'rgba(255,255,255,.1)';
        ctx.beginPath(); ctx.moveTo(jx, jy + jh * 0.2); ctx.lineTo(jx + jw * 0.35, jy); ctx.lineTo(jx + jw * 0.5, jy); ctx.lineTo(jx, jy + jh * 0.42); ctx.closePath(); ctx.fill();
        ctx.restore();
        if (lixa) {
          faiscasEm(gL - 0.02 * M, topo + R * 0.3, 90, -180, -30, 200);
          faiscasEm(gR + 0.02 * M, topo + R * 0.3, 70, 180, -30, 200);
        }
        // puxador da porta
        ctx.fillStyle = 'rgb(56,58,62)'; ctx.fillRect(gR - 0.11 * M, topo - 0.3 * M, 0.05 * M, 0.28 * M);
        // mecanismo amarelo do lado, com os parafusos
        ctx.fillStyle = amarelo(AM_S); ctx.fillRect(gR, topo - 0.5 * M, 0.34 * M, piso - 0.3 * M - topo + 0.5 * M);
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        for (const [bx, by] of [[0.08, -0.4], [0.26, -0.4], [0.08, 0.5], [0.26, 0.5]]) { ctx.beginPath(); ctx.arc(gR + bx * M, topo + by * M, 0.02 * M, 0, 6.283); ctx.fill(); }
        ctx.fillStyle = azul(10); ctx.fillRect(gR + 0.06 * M, piso - 1.05 * M, 0.22 * M, 0.2 * M);
        // placa "BRA 32": branca, letras azuis e o risco azul embaixo
        const yTop = gT;
        ctx.fillStyle = 'rgb(244,244,240)';
        ctx.beginPath(); ctx.roundRect(gL + 0.13 * M, gT + 0.07 * M, 0.86 * M, 0.24 * M, 0.03 * M); ctx.fill();
        ctx.fillStyle = cor(mq([46, 98, 196]));
        ctx.font = `800 ${0.17 * M}px ${fonte('--font-barlow', 'Arial, Helvetica, sans-serif')}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('BRA 32', gL + 0.56 * M, gT + 0.17 * M);
        ctx.textAlign = 'left';
        ctx.strokeStyle = cor(mq([46, 98, 196])); ctx.lineWidth = Math.max(1, 0.015 * M);
        ctx.beginPath(); ctx.moveTo(gL + 0.2 * M, gT + 0.27 * M); ctx.quadraticCurveTo(gL + 0.56 * M, gT + 0.24 * M, gL + 0.92 * M, gT + 0.28 * M); ctx.stroke();
        // bocais e as duas mangueiras pretas sanfonadas subindo até o tubo azul (o tubo e o coletor ficam atrás)
        const yTubo = piso - 3.6 * M;
        for (const [ox, tx] of [[-0.38, -0.25], [0.3, 0.55]] as [number, number][]) {
          const bx = cx + ox * M;
          const x2 = xGes + tx * M;
          ctx.strokeStyle = 'rgb(26,27,30)'; ctx.lineWidth = Math.max(3, 0.17 * M); ctx.lineCap = 'butt';
          ctx.beginPath(); ctx.moveTo(bx, yTop + 0.02 * M);
          ctx.bezierCurveTo(bx, yTop - 1.0 * M, x2, yTubo + 0.9 * M, x2, yTubo + 0.1 * M); ctx.stroke();
          ctx.strokeStyle = 'rgba(210,190,150,.22)'; ctx.lineWidth = Math.max(2, 0.15 * M);
          ctx.setLineDash([Math.max(1, 0.02 * M), Math.max(2, 0.045 * M)]);
          ctx.beginPath(); ctx.moveTo(bx, yTop + 0.02 * M);
          ctx.bezierCurveTo(bx, yTop - 1.0 * M, x2, yTubo + 0.9 * M, x2, yTubo + 0.1 * M); ctx.stroke();
          ctx.setLineDash([]);
        }
        // botoeira num poste amarelo, ao lado da máquina, e o operador apertando os botões
        const bpx = xGes + 1.95 * M, byT = piso - 1.42 * M;
        ctx.fillStyle = amarelo(AM_S); ctx.fillRect(bpx - 0.04 * M, byT + 0.32 * M, 0.08 * M, piso - byT - 0.32 * M);
        ctx.fillStyle = cor(mq([196, 200, 204])); ctx.fillRect(bpx - 0.13 * M, byT, 0.26 * M, 0.34 * M);
        ctx.fillStyle = 'rgb(200,40,36)'; ctx.beginPath(); ctx.arc(bpx, byT - 0.02 * M, 0.05 * M, Math.PI, 0); ctx.fill();
        const botoes: [number, number, string][] = [[-0.06, 0.09, 'rgb(40,170,90)'], [0.06, 0.09, 'rgb(220,60,50)'], [-0.06, 0.2, 'rgb(240,190,40)'], [0.06, 0.2, 'rgb(50,110,200)']];
        for (const [bx, by, c] of botoes) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(bpx + bx * M, byT + by * M, 0.03 * M, 0, 6.283); ctx.fill(); }
        // aperta um botão quando a máquina começa, outro quando ela troca de lado
        const aperta = !parado && ((fase > 0.6 && fase < 1.1) || (fase > 3.6 && fase < 4.0) || (fase > 6.3 && fase < 6.7));
        desenharOperario(ctx, {
          sx: bpx + 0.38 * M, piso, Hs: Hp, t, mq, parado, anda: 0, passo: 0,
          maoE: [bpx + (aperta ? 0.02 : 0.08) * M, byT + (aperta ? 0.1 : 0.16) * M], alcE: aperta ? 1 : 0.55, maoD: null, alcD: 0, dPeito: 0,
          curva: 0.05, agacha: 0, inclina: 0, capacete: [196, 44, 38], fase: 0.9,
        });
      }
      // patim (como nas fotos): caixa amarela com as portas de tela, rodando num trilho amarelo no chão sobre quatro
      // rodas com capa em meia-lua e tela preta. Em cima, a capa preta do cabeçote (por onde o trilho passa) e a gaiola
      // de tela que cobre o trilho. Na frente, o volante grande e o pequeno; no alto, a botoeira cinza num braço com a
      // mangueira; do lado direito, a rampa amarela e a caixa elétrica bege com os conduítes. Ele lixa embaixo da
      // emenda (tira o volume da solda) indo e voltando; o operador fica na ponta, girando os volantes.
      if (vis(xPat - 3.5 * M, xPat + 3.5 * M)) {
        const lixa = trabalha(1.5, 7.5);
        const vai = lixa ? Math.sin((fase - 1.5) * 1.05) * 0.6 * M : 0;
        const px = xPat + vai;
        // trilho amarelo do chão (duas abas, com a canaleta escura)
        ctx.fillStyle = amarelo(AM_S); ctx.fillRect(xPat - 3.4 * M, piso - 0.09 * M, 6.8 * M, 0.09 * M);
        ctx.fillStyle = amarelo(AM); ctx.fillRect(xPat - 3.4 * M, piso - 0.09 * M, 6.8 * M, 0.03 * M);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(xPat - 3.4 * M, piso - 0.055 * M, 6.8 * M, 0.015 * M);
        const yBase = piso - 0.18 * M, yTopo = topo + R + 0.04 * M; // a caixa vai do pé até logo embaixo do trilho
        const cL = px - 0.85 * M, cR = px + 0.62 * M;
        // caixa amarela
        const gP = ctx.createLinearGradient(cL, 0, cR, 0);
        gP.addColorStop(0, amarelo(AM_L)); gP.addColorStop(1, amarelo(AM_S));
        ctx.fillStyle = gP; ctx.fillRect(cL, yTopo, cR - cL, yBase - yTopo);
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(cL, yTopo, cR - cL, 0.04 * M);
        // portas de tela (moldura amarela, tela escura)
        const tela = (gx: number, gy: number, gw: number, gh: number) => {
          ctx.fillStyle = 'rgba(22,22,24,.45)'; ctx.fillRect(gx, gy, gw, gh);
          ctx.strokeStyle = 'rgba(40,36,20,.55)'; ctx.lineWidth = 1;
          ctx.beginPath();
          const pm = Math.max(2.5, 0.045 * M);
          for (let x = gx; x <= gx + gw; x += pm) { ctx.moveTo(x, gy); ctx.lineTo(x, gy + gh); }
          for (let y = gy; y <= gy + gh; y += pm) { ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); }
          ctx.stroke();
          ctx.strokeStyle = amarelo(AM_S); ctx.lineWidth = Math.max(1.5, 0.025 * M); ctx.strokeRect(gx, gy, gw, gh);
        };
        const gyP = yTopo + 0.14 * M, ghP = yBase - gyP - 0.06 * M;
        tela(cL + 0.08 * M, gyP, 0.6 * M, ghP);
        tela(cL + 0.74 * M, gyP, 0.62 * M, ghP);
        // rodas com a capa em meia-lua e a tela preta
        for (const wx of [cL + 0.25 * M, cR - 0.2 * M]) {
          const rw = 0.2 * M, yb = piso - 0.09 * M;
          ctx.fillStyle = 'rgb(28,28,30)'; ctx.beginPath(); ctx.arc(wx, yb - 0.13 * M, 0.13 * M, 0, 6.283); ctx.fill();
          ctx.fillStyle = amarelo(AM);
          ctx.beginPath(); ctx.moveTo(wx - rw, yb); ctx.lineTo(wx - rw, yb - 0.14 * M); ctx.arc(wx, yb - 0.14 * M, rw, Math.PI, Math.PI * 1.5); ctx.lineTo(wx, yb); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(20,20,22,.75)';
          ctx.beginPath(); ctx.moveTo(wx, yb); ctx.lineTo(wx, yb - 0.34 * M); ctx.arc(wx, yb - 0.14 * M, rw, Math.PI * 1.5, Math.PI * 2); ctx.lineTo(wx + rw, yb); ctx.closePath(); ctx.fill();
        }
        // lado direito: gaiola de tela por cima do trilho, a rampa amarela embaixo e a caixa elétrica bege
        const gaL = cR - 0.1 * M, gaR = cR + 0.95 * M, gaT = topo - 0.16 * M, gaB = topo + R + 0.1 * M;
        ctx.fillStyle = amarelo(AM_S); ctx.fillRect(gaL, gaB, gaR - gaL, 0.12 * M);
        ctx.fillStyle = amarelo(AM);
        ctx.beginPath(); ctx.moveTo(cR, gaB + 0.12 * M); ctx.lineTo(cR + 0.62 * M, gaB + 0.12 * M); ctx.lineTo(cR + 0.4 * M, piso - 0.62 * M); ctx.lineTo(cR, piso - 0.62 * M); ctx.closePath(); ctx.fill();
        ctx.fillStyle = cor(mq([214, 210, 196])); ctx.fillRect(cR + 0.45 * M, gaB + 0.2 * M, 0.42 * M, 0.5 * M);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(cR + 0.6 * M, gaB + 0.4 * M, 0.025 * M, 0, 6.283); ctx.fill();
        ctx.strokeStyle = cor(mq([120, 124, 128])); ctx.lineWidth = Math.max(2, 0.04 * M);
        ctx.beginPath(); ctx.moveTo(cR + 0.85 * M, gaB + 0.3 * M); ctx.bezierCurveTo(cR + 1.2 * M, gaB + 0.6 * M, cR + 1.15 * M, piso - 0.1 * M, cR + 0.9 * M, piso - 0.25 * M);
        ctx.bezierCurveTo(cR + 0.7 * M, piso - 0.4 * M, cR + 1.0 * M, piso - 0.5 * M, cR + 1.05 * M, piso - 0.15 * M); ctx.stroke();
        // gaiola: tela preta com a moldura amarela
        ctx.fillStyle = 'rgba(16,16,18,.55)'; ctx.fillRect(gaL, gaT, gaR - gaL, gaB - gaT);
        ctx.strokeStyle = 'rgba(70,70,74,.7)'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = gaL; x <= gaR; x += Math.max(2.5, 0.04 * M)) { ctx.moveTo(x, gaT); ctx.lineTo(x + 0.04 * M, gaB); }
        ctx.stroke();
        ctx.strokeStyle = amarelo(AM); ctx.lineWidth = Math.max(1.5, 0.035 * M);
        ctx.beginPath(); ctx.moveTo(gaL, gaB); ctx.lineTo(gaL, gaT); ctx.lineTo(gaR, gaT); ctx.lineTo(gaR, gaB); ctx.stroke();
        // capa preta do cabeçote sobre o trilho, com a alça
        const kL = cL + 0.38 * M, kR = cR - 0.1 * M, kT = topo - 0.3 * M;
        ctx.fillStyle = 'rgb(30,31,34)'; ctx.fillRect(kL, kT, kR - kL, yTopo - kT);
        ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(kL, kT, kR - kL, 0.04 * M);
        ctx.strokeStyle = 'rgb(16,16,18)'; ctx.lineWidth = Math.max(1.5, 0.025 * M);
        ctx.beginPath(); ctx.moveTo(kL + 0.12 * M, kT); ctx.lineTo(kL + 0.18 * M, kT - 0.08 * M); ctx.lineTo(kL + 0.4 * M, kT - 0.08 * M); ctx.lineTo(kL + 0.46 * M, kT); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(kL + 0.1 * M, yTopo - 0.12 * M, 0.3 * M, 0.02 * M);
        if (lixa) {
          faiscasEm(kL + 0.05 * M, topo + R + 0.02 * M, 260, -280, 40, 320);
          faiscasEm(kR - 0.05 * M, topo + R + 0.02 * M, 100, 200, 60, 240);
        }
        // botoeira cinza num braço preto, com a mangueira descendo
        const bx = cL + 0.2 * M, by = kT - 0.28 * M;
        ctx.fillStyle = 'rgb(36,36,40)'; ctx.fillRect(bx + 0.06 * M, by + 0.12 * M, 0.06 * M, yTopo - by - 0.12 * M);
        ctx.save(); ctx.translate(bx, by); ctx.rotate(-0.25);
        ctx.fillStyle = cor(mq([96, 100, 106])); ctx.fillRect(-0.12 * M, 0, 0.5 * M, 0.16 * M);
        ctx.fillStyle = 'rgb(220,40,36)'; ctx.beginPath(); ctx.arc(0.0, 0.08 * M, 0.035 * M, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgb(40,170,90)'; ctx.beginPath(); ctx.arc(0.12 * M, 0.08 * M, 0.02 * M, 0, 6.283); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = cor(mq([90, 94, 100])); ctx.lineWidth = Math.max(1.5, 0.03 * M);
        ctx.beginPath(); ctx.moveTo(bx - 0.05 * M, by + 0.14 * M); ctx.quadraticCurveTo(bx - 0.12 * M, yTopo, bx - 0.02 * M, yTopo + 0.2 * M); ctx.stroke();
        // volantes pretos na frente: o grande sai para fora da caixa, o pequeno ao lado (giram com o operador)
        const vol = (vx: number, vy: number, r: number) => {
          ctx.strokeStyle = 'rgb(26,27,30)'; ctx.lineWidth = Math.max(2, r * 0.18);
          ctx.beginPath(); ctx.arc(vx, vy, r, 0, 6.283); ctx.stroke();
          const g = parado ? 0 : t * (lixa ? 1.6 : 0);
          ctx.lineWidth = Math.max(1.5, r * 0.12);
          for (let k = 0; k < 4; k++) { const a = g + (k * Math.PI) / 2 + 0.4; ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx + Math.cos(a) * r, vy + Math.sin(a) * r); ctx.stroke(); }
          ctx.fillStyle = 'rgb(26,27,30)'; ctx.beginPath(); ctx.arc(vx, vy, r * 0.22, 0, 6.283); ctx.fill();
          ctx.fillStyle = 'rgb(110,112,118)'; ctx.beginPath(); ctx.arc(vx, vy, r * 0.08, 0, 6.283); ctx.fill();
        };
        const v1: [number, number] = [cL - 0.02 * M, yTopo + 0.3 * M], v2: [number, number] = [cL + 0.52 * M, yTopo + 0.3 * M];
        vol(v1[0], v1[1], 0.3 * M); vol(v2[0], v2[1], 0.2 * M);
        // operador na frente da máquina (de costas para quem vê), entre os dois volantes: a mão esquerda no grande, a
        // direita no pequeno; anda junto com o patim
        const giraMao = lixa ? Math.sin(t * 1.6) * 0.08 * M : 0;
        desenharOperario(ctx, {
          sx: (v1[0] + v2[0]) / 2, piso, Hs: Hp, t, mq, parado, anda: lixa ? 0.4 : 0, passo: vai / (0.2 * M),
          maoE: [v1[0] - 0.05 * M + giraMao, v1[1] - 0.28 * M], alcE: 1, maoD: [v2[0] + 0.04 * M, v2[1] - 0.18 * M + giraMao], alcD: 1, dPeito: 0,
          curva: 0.35, agacha: 0.25, inclina: 0, capacete: [150, 156, 162], fase: 1.3, quente: true,
        });
      }
      // Boleteira (esmerilhadeira MP12, como nas fotos): o corpo amarelo roda em cima do trilho, dentro de um quadro de
      // tubo azul, pendurado pela mola balanceadora no carrinho do balancim (que anda junto). Não tem motor de avanço:
      // o operador empurra e puxa pela barra cromada de cima enquanto o rebolo, embaixo da capa azul, lixa o boleto. O
      // volante preto regula o rebolo; a caixinha cinza tem os botões e a parada de emergência.
      const yBarraBol = topo - 0.36 * M; // a barra de cima do quadro azul, por onde o operador empurra
      const boleteira = (mx: number, lixa: boolean, lado: 1 | -1) => {
        if (!vis(mx - 1.5 * M, mx + 1.5 * M)) return;
        // carrinho no balancim e a mola balanceadora azul (o tambor com o cabo), pendurada
        ctx.fillStyle = cor(mq([40, 86, 160])); ctx.fillRect(mx - 0.22 * M, yBal + 0.02 * M, 0.44 * M, 0.14 * M);
        ctx.fillStyle = 'rgb(30,32,36)';
        for (const wx of [mx - 0.14 * M, mx + 0.14 * M]) { ctx.beginPath(); ctx.arc(wx, yBal + 0.02 * M, 0.05 * M, 0, 6.283); ctx.fill(); }
        const yMola = yBal + 0.3 * M;
        ctx.fillStyle = cor(mq([52, 96, 150])); ctx.beginPath(); ctx.roundRect(mx - 0.2 * M, yMola, 0.4 * M, 0.42 * M, 0.1 * M); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(mx, yMola + 0.21 * M, 0.13 * M, 0, 6.283); ctx.stroke();
        ctx.fillStyle = 'rgb(36,38,42)'; ctx.fillRect(mx - 0.02 * M, yBal + 0.16 * M, 0.04 * M, 0.14 * M);
        // cabo de aço até a argola e o "V" até os cantos do quadro
        ctx.strokeStyle = 'rgb(70,72,78)'; ctx.lineWidth = Math.max(1, 0.015 * M);
        const yArg = yBarraBol - 0.32 * M;
        ctx.beginPath(); ctx.moveTo(mx, yMola + 0.42 * M); ctx.lineTo(mx, yArg - 0.45 * M);
        for (let k = 0; k < 7; k++) { const y = yArg - 0.45 * M + k * 0.04 * M; ctx.moveTo(mx - 0.03 * M, y); ctx.lineTo(mx + 0.03 * M, y + 0.02 * M); }
        ctx.moveTo(mx, yArg - 0.17 * M); ctx.lineTo(mx, yArg);
        ctx.moveTo(mx, yArg); ctx.lineTo(mx - 0.58 * M, yBarraBol); ctx.moveTo(mx, yArg); ctx.lineTo(mx + 0.58 * M, yBarraBol); ctx.stroke();
        ctx.strokeStyle = amarelo(AM); ctx.lineWidth = Math.max(1, 0.02 * M); ctx.beginPath(); ctx.arc(mx, yArg + 0.03 * M, 0.03 * M, 0, 6.283); ctx.stroke();
        // cabo de força preto fazendo laço
        ctx.strokeStyle = 'rgb(22,22,26)'; ctx.lineWidth = Math.max(1.5, 0.025 * M);
        ctx.beginPath(); ctx.moveTo(mx + 0.15 * M, yBal + 0.1 * M); ctx.bezierCurveTo(mx + 0.9 * M, yBal + 1.2 * M, mx + (lado === 1 ? 1 : -1) * 1.4 * M, topo - 0.9 * M, mx + (lado === 1 ? 1 : -1) * 0.74 * M, topo - 0.44 * M); ctx.stroke();
        // corpo fundido amarelo (MP12): comprido sobre o trilho, com as nervuras em X, as alças curvas nas pontas e as
        // duas rodas grandes embaixo
        const yC0 = topo - 0.3 * M, yC1 = topo - 0.1 * M;
        ctx.fillStyle = 'rgb(30,30,34)';
        for (const wx of [mx - 0.4 * M, mx + 0.4 * M]) {
          ctx.beginPath(); ctx.arc(wx, topo - 0.09 * M, 0.09 * M, 0, 6.283); ctx.fill();
          ctx.fillStyle = 'rgb(130,132,138)'; ctx.beginPath(); ctx.arc(wx, topo - 0.09 * M, 0.03 * M, 0, 6.283); ctx.fill(); ctx.fillStyle = 'rgb(30,30,34)';
        }
        const gB = ctx.createLinearGradient(0, yC0, 0, yC1);
        gB.addColorStop(0, amarelo(AM_L)); gB.addColorStop(1, amarelo(AM_S));
        ctx.fillStyle = gB;
        ctx.beginPath();
        ctx.moveTo(mx - 0.5 * M, yC1); ctx.lineTo(mx - 0.5 * M, yC0 + 0.04 * M); ctx.lineTo(mx - 0.3 * M, yC0);
        ctx.lineTo(mx + 0.3 * M, yC0); ctx.lineTo(mx + 0.5 * M, yC0 + 0.04 * M); ctx.lineTo(mx + 0.5 * M, yC1); ctx.closePath(); ctx.fill();
        // nervuras em X com os vazados
        ctx.fillStyle = 'rgba(48,40,22,.6)';
        for (const cxv of [-0.33, -0.12, 0.12, 0.33]) {
          const ax = mx + cxv * M;
          ctx.beginPath(); ctx.moveTo(ax - 0.07 * M, yC0 + 0.03 * M); ctx.lineTo(ax + 0.07 * M, yC0 + 0.03 * M); ctx.lineTo(ax, (yC0 + yC1) / 2); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(ax - 0.07 * M, yC1 - 0.02 * M); ctx.lineTo(ax + 0.07 * M, yC1 - 0.02 * M); ctx.lineTo(ax, (yC0 + yC1) / 2); ctx.closePath(); ctx.fill();
        }
        // alças curvas nas pontas
        ctx.strokeStyle = amarelo(AM); ctx.lineWidth = Math.max(2, 0.04 * M); ctx.lineCap = 'round';
        for (const d of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(mx + d * 0.48 * M, yC0 + 0.05 * M);
          ctx.quadraticCurveTo(mx + d * 0.66 * M, yC0 - 0.1 * M, mx + d * 0.6 * M, yC1 - 0.02 * M); ctx.stroke();
        }
        ctx.lineCap = 'butt';
        // alavanquinha de trava com a bola preta, ao lado do fuso
        ctx.strokeStyle = cor(mq([120, 124, 130])); ctx.lineWidth = Math.max(1, 0.02 * M);
        ctx.beginPath(); ctx.moveTo(mx - 0.28 * M, yC0); ctx.lineTo(mx - 0.36 * M, yC0 - 0.12 * M); ctx.stroke();
        ctx.fillStyle = 'rgb(26,26,30)'; ctx.beginPath(); ctx.arc(mx - 0.37 * M, yC0 - 0.13 * M, 0.03 * M, 0, 6.283); ctx.fill();
        // capa azul do rebolo, descendo pelo lado do boleto, e o rebolo girando
        ctx.fillStyle = cor(mq([44, 92, 170])); ctx.fillRect(mx - 0.26 * M, topo - 0.1 * M, 0.34 * M, 0.3 * M);
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(mx - 0.26 * M, topo + 0.14 * M, 0.34 * M, 0.06 * M);
        // motor amarelo de pé, com a tampa da ventoinha, e o fuso com o volante preto de regular o rebolo
        const gM = ctx.createLinearGradient(mx + 0.06 * M, 0, mx + 0.32 * M, 0);
        gM.addColorStop(0, amarelo(AM_L)); gM.addColorStop(1, amarelo(AM_S));
        ctx.fillStyle = gM; ctx.beginPath(); ctx.roundRect(mx + 0.06 * M, topo - 0.68 * M, 0.26 * M, 0.38 * M, 0.06 * M); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
        ctx.beginPath(); for (let k = 1; k < 5; k++) { const ax = mx + 0.06 * M + k * 0.052 * M; ctx.moveTo(ax, topo - 0.66 * M); ctx.lineTo(ax, topo - 0.5 * M); } ctx.stroke();
        ctx.fillStyle = amarelo(AM_S); ctx.fillRect(mx + 0.32 * M, topo - 0.5 * M, 0.08 * M, 0.1 * M);
        ctx.fillStyle = cor(mq([120, 124, 130])); ctx.fillRect(mx - 0.16 * M, topo - 0.5 * M, 0.08 * M, 0.2 * M);
        ctx.strokeStyle = 'rgb(26,26,30)'; ctx.lineWidth = Math.max(1.5, 0.03 * M);
        ctx.beginPath(); ctx.ellipse(mx - 0.12 * M, topo - 0.53 * M, 0.15 * M, 0.04 * M, 0, 0, 6.283); ctx.stroke();
        if (lixa) {
          faiscasEm(mx - 0.27 * M, topo + 0.05 * M, 160, -260, -40, 260);
          faiscasEm(mx + 0.09 * M, topo + 0.05 * M, 160, 260, -40, 260);
        }
        // quadro de tubo azul em volta, com a barra cromada em cima
        ctx.strokeStyle = cor(mq([40, 80, 160])); ctx.lineWidth = Math.max(2, 0.045 * M); ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx - 0.6 * M, yBarraBol); ctx.lineTo(mx - 0.6 * M, topo - 0.06 * M); ctx.lineTo(mx + 0.6 * M, topo - 0.06 * M); ctx.lineTo(mx + 0.6 * M, yBarraBol);
        ctx.stroke();
        const gBar = ctx.createLinearGradient(0, yBarraBol - 0.03 * M, 0, yBarraBol + 0.03 * M);
        gBar.addColorStop(0, 'rgb(236,238,242)'); gBar.addColorStop(1, 'rgb(130,134,140)');
        ctx.strokeStyle = gBar; ctx.lineWidth = Math.max(2.5, 0.06 * M);
        ctx.beginPath(); ctx.moveTo(mx - 0.62 * M, yBarraBol); ctx.lineTo(mx + 0.62 * M, yBarraBol); ctx.stroke();
        ctx.lineCap = 'butt';
        // caixinha de comando cinza na ponta do quadro: botões e a parada de emergência vermelha
        // fica para fora do quadro, mais baixa, numa das pontas (a que o operador não tampa); a tomada em cima, de onde
        // desce o cabo
        const ladoCx = lado === 1 ? 1 : -1;
        const cbx = ladoCx === 1 ? mx + 0.63 * M : mx - 0.85 * M, cby = topo - 0.34 * M;
        ctx.fillStyle = cor(mq([150, 154, 160])); ctx.fillRect(cbx + 0.03 * M, cby - 0.1 * M, 0.08 * M, 0.1 * M);
        ctx.fillStyle = cor(mq([184, 188, 194])); ctx.fillRect(cbx, cby, 0.22 * M, 0.38 * M);
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(cbx + 0.2 * M, cby, 0.02 * M, 0.38 * M);
        for (const [by, c] of [[0.07, 'rgb(40,90,200)'], [0.16, 'rgb(40,170,90)'], [0.22, 'rgb(220,50,44)']] as [number, string][]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cbx + 0.11 * M, cby + by * M, 0.024 * M, 0, 6.283); ctx.fill(); }
        ctx.fillStyle = 'rgb(236,196,40)'; ctx.beginPath(); ctx.arc(cbx + 0.11 * M, cby + 0.31 * M, 0.05 * M, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgb(220,40,36)'; ctx.beginPath(); ctx.arc(cbx + 0.11 * M, cby + 0.31 * M, 0.035 * M, 0, 6.283); ctx.fill();
        ctx.strokeStyle = cor(mq([40, 80, 160])); ctx.lineWidth = Math.max(1.5, 0.03 * M);
        ctx.beginPath(); ctx.moveTo(ladoCx === 1 ? cbx : cbx + 0.22 * M, cby + 0.15 * M); ctx.lineTo(mx + ladoCx * 0.6 * M, cby + 0.15 * M); ctx.stroke();
      };
      // boleteira 1: o operador fica na frente da máquina (de costas para quem vê), com as duas mãos na barra de cima,
      // e anda de lado junto com ela enquanto empurra e puxa
      {
        const lixa1 = trabalha(0.8, 7.8);
        boleteira(xBol1, lixa1, 1);
        if (vis(xBol1 - M, xBol1 + M)) {
          desenharOperario(ctx, {
            sx: xBol1 - 0.02 * M, piso, Hs: Hp, t, mq, parado, anda: lixa1 ? 0.6 : 0, passo: (xBol1 - xB1) / (0.12 * M),
            maoE: [xBol1 - 0.3 * M, yBarraBol], alcE: 1, maoD: [xBol1 + 0.3 * M, yBarraBol], alcD: 1, dPeito: 0,
            curva: 0.06, agacha: 0, inclina: 0, capacete: [150, 156, 162], fase: 2.1, quente: true,
          });
        }
      }
      // boleteira 2: a máquina no trilho; o operador está do outro lado (desenhado atrás)
      boleteira(xBol2, trabalha(2.0, 9.0), -1);
      // suportes amarelos feitos para guardar a retífica e a esmerilhadeira, ao lado das boleteiras
      const suporte = (sx0: number) => {
        // cavalete amarelo de tubo (como na foto): pé em T, a forquilha em cima para deitar a máquina e o gancho com o
        // disco de lixa pendurado
        if (!vis(sx0 - M, sx0 + M)) return;
        const yS = piso - 1.15 * M;
        ctx.strokeStyle = amarelo(AM); ctx.lineWidth = Math.max(2, 0.045 * M); ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx0 - 0.3 * M, piso - 0.03 * M); ctx.lineTo(sx0 + 0.3 * M, piso - 0.03 * M);
        ctx.moveTo(sx0, piso - 0.03 * M); ctx.lineTo(sx0 + 0.05 * M, yS);
        ctx.moveTo(sx0 - 0.2 * M, yS - 0.18 * M); ctx.quadraticCurveTo(sx0 + 0.05 * M, yS + 0.12 * M, sx0 + 0.3 * M, yS - 0.18 * M);
        ctx.moveTo(sx0 + 0.04 * M, yS + 0.3 * M); ctx.lineTo(sx0 - 0.16 * M, yS + 0.3 * M); ctx.lineTo(sx0 - 0.16 * M, yS + 0.38 * M);
        ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.fillStyle = 'rgb(60,62,68)'; ctx.beginPath(); ctx.arc(sx0 - 0.16 * M, yS + 0.55 * M, 0.15 * M, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgb(232,232,228)'; ctx.beginPath(); ctx.arc(sx0 - 0.16 * M, yS + 0.55 * M, 0.11 * M, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgb(200,40,36)'; ctx.fillRect(sx0 - 0.25 * M, yS + 0.5 * M, 0.18 * M, 0.04 * M);
        ctx.fillStyle = 'rgb(40,42,46)'; ctx.beginPath(); ctx.arc(sx0 - 0.16 * M, yS + 0.55 * M, 0.025 * M, 0, 6.283); ctx.fill();
      };
      suporte(xB1 + 1.6 * M);
      suporte(xB2 - 1.6 * M);
      // passarela para passar para o outro lado da linha: a escada sobe do lado de cá, o piso atravessa por cima do
      // trilho e a escada do outro lado desce por trás (desenhada atrás do trilho)
      if (vis(pas0 - 3 * M, pas1 + 3 * M)) {
        ctx.fillStyle = amarelo(AM_S);
        for (const px of [pas0, pas1]) ctx.fillRect(px - 0.07 * M, yDeck, 0.14 * M, piso - yDeck);
        ctx.fillStyle = amarelo(AM); ctx.fillRect(pas0 - 0.12 * M, yDeck - 0.12 * M, pas1 - pas0 + 0.24 * M, 0.14 * M);
        ctx.strokeStyle = amarelo(AM); ctx.lineWidth = Math.max(1.5, 0.05 * M);
        ctx.beginPath();
        ctx.moveTo(pas0 - 0.05 * M, yDeck - 1.0 * M); ctx.lineTo(pas1 + 0.05 * M, yDeck - 1.0 * M);
        ctx.moveTo(pas0 - 0.05 * M, yDeck - 0.5 * M); ctx.lineTo(pas1 + 0.05 * M, yDeck - 0.5 * M);
        for (const px of [pas0, xPassarela, pas1]) { ctx.moveTo(px, yDeck - 0.12 * M); ctx.lineTo(px, yDeck - 1.0 * M); }
        // escada do lado de cá, subindo até o piso da passarela
        const e0x = pas1 + 0.1 * M, e1x = pas1 + 2.3 * M;
        ctx.moveTo(e0x, yDeck - 0.05 * M); ctx.lineTo(e1x, piso);
        ctx.moveTo(e0x, yDeck - 0.98 * M); ctx.lineTo(e1x, piso - 0.95 * M);
        ctx.stroke();
        ctx.lineWidth = Math.max(1, 0.03 * M);
        ctx.beginPath();
        for (let k = 1; k < 9; k++) { const f = k / 9; const sx = mix(e0x, e1x, f), sy = mix(yDeck - 0.05 * M, piso, f); ctx.moveTo(sx - 0.12 * M, sy); ctx.lineTo(sx + 0.12 * M, sy); }
        ctx.stroke();
      }
      // rolos opressores do fim: a parte de cima (cilindros)
      rolosFim.forEach((x0) => roloFrente(x0));
      // pórticos de 2 t: estrutura amarela com a placa "CAP 2 TON" no alto, como na foto (a talha, os ganchos e os
      // operadores ficam atrás da linha, desenhados antes do trilho)
      const portico = (gc: number, rotulo: string) => {
        if (!vis(gc - 2.5 * M, gc + 2.5 * M)) return;
        const yViga = yVigaPrep;
        for (const px of [gc - 1.7 * M, gc + 1.7 * M]) {
          const gp = ctx.createLinearGradient(px - 0.12 * M, 0, px + 0.12 * M, 0);
          gp.addColorStop(0, amarelo(AM_L)); gp.addColorStop(1, amarelo(AM_S));
          ctx.fillStyle = gp; ctx.fillRect(px - 0.12 * M, yViga, 0.24 * M, piso - yViga);
          ctx.fillStyle = amarelo(AM_S); ctx.fillRect(px - 0.3 * M, piso - 0.12 * M, 0.6 * M, 0.12 * M); // sapata
        }
        // mão-francesa entre a perna e a viga
        ctx.strokeStyle = amarelo(AM_S); ctx.lineWidth = Math.max(2, 0.1 * M);
        ctx.beginPath();
        ctx.moveTo(gc - 1.6 * M, yViga + 0.9 * M); ctx.lineTo(gc - 0.9 * M, yViga + 0.1 * M);
        ctx.moveTo(gc + 1.6 * M, yViga + 0.9 * M); ctx.lineTo(gc + 0.9 * M, yViga + 0.1 * M);
        ctx.stroke();
        const gv = ctx.createLinearGradient(0, yViga - 0.3 * M, 0, yViga + 0.1 * M);
        gv.addColorStop(0, amarelo(AM_L)); gv.addColorStop(1, amarelo(AM_S));
        ctx.fillStyle = gv; ctx.fillRect(gc - 2.0 * M, yViga - 0.3 * M, 4.0 * M, 0.34 * M);
        // cabo de força da talha, pendurado em laços embaixo da viga
        ctx.strokeStyle = 'rgb(24,24,28)'; ctx.lineWidth = Math.max(1, 0.025 * M);
        ctx.beginPath(); ctx.moveTo(gc - 1.9 * M, yViga + 0.05 * M);
        for (let k = 0; k < 4; k++) { const a = gc - 1.9 * M + k * 0.4 * M; ctx.quadraticCurveTo(a + 0.2 * M, yViga + 0.4 * M, a + 0.4 * M, yViga + 0.05 * M); }
        ctx.stroke();
        // placa branca pendurada na viga
        const pw = 0.9 * M, ph = 0.42 * M, pyT = yViga - 0.3 * M - ph - 0.04 * M;
        ctx.fillStyle = 'rgb(246,246,242)'; ctx.fillRect(gc + 0.5 * M, pyT, pw, ph);
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.strokeRect(gc + 0.5 * M, pyT, pw, ph);
        ctx.fillStyle = 'rgb(20,20,22)';
        ctx.font = `700 ${0.15 * M}px ${fonte('--font-barlow-cond', '"Barlow Condensed", "Arial Narrow", sans-serif')}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('CAP 2 TON', gc + 0.5 * M + pw / 2, pyT + ph * 0.32);
        ctx.fillText(rotulo, gc + 0.5 * M + pw / 2, pyT + ph * 0.74);
        ctx.textAlign = 'left';
      };
      portico(ganchosPrep[0], 'PR 01');
      portico(ganchosPrep[1], 'PR 02');
      portico(xPR3, 'PR 03'); // no setor de acabamento, perto do patim
      // pátio do TLS: viga com seis talhas. As talhas não se engatam sozinhas: os dois operadores vão de talha em talha
      // pelo trilho longo soldado engatando os ganchos, erguem tudo de uma vez pelo controle remoto, põem na pilha e
      // depois soltam os ganchos um a um, voltando pelo mesmo caminho.
      if (vis(X(-113), X(-80))) {
        // cada talha fica no braço de uma coluna amarela (guindaste de coluna), com a caixinha elétrica branca no meio
        // da coluna e o feixe de cabo preto pendurado; entre as colunas, os postes cinza. Os braços ficam parados.
        const yViga = piso - 3.9 * M;
        // carretel amarelo de cabo no chão
        {
          const cx = X(-100.5), cy = piso - 0.36 * M;
          ctx.fillStyle = amarelo(AM); ctx.beginPath(); ctx.arc(cx, cy, 0.36 * M, 0, 6.283); ctx.fill();
          ctx.fillStyle = 'rgb(30,30,34)'; ctx.beginPath(); ctx.arc(cx, cy, 0.26 * M, 0, 6.283); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
          for (let r = 0.12; r < 0.26; r += 0.035) { ctx.beginPath(); ctx.arc(cx, cy, r * M, 0, 6.283); ctx.stroke(); }
          ctx.fillStyle = amarelo(AM_S); ctx.beginPath(); ctx.arc(cx, cy, 0.08 * M, 0, 6.283); ctx.fill();
        }
        const CIC = 24;
        const ciclo = Math.floor(t / CIC), ct = parado ? 0 : t % CIC;
        const jaEmpilhou = tlsCiclo === ciclo;
        const yPilha = piso - 0.2 * M - (tlsCamadas + (jaEmpilhou ? 0 : 1)) * 0.15 * M + 0.03 * M;
        const yAlto = Math.min(topo - 1.9 * M, yPilha - 0.9 * M), yPronto = topo - 0.5 * M, yLinha = topo - R * 0.06;
        const yErguido = Math.min(topo - 1.2 * M, yPilha - 0.45 * M);
        const engT = [2, 5, 8], solT = [21.5, 18.5, 15.5]; // por talha de cada operador (j = 0, 1, 2)
        const gxs = Array.from({ length: 6 }, (_, i) => X(-84) - i * 4.6 * M);
        const yTalha = (i: number) => {
          const j = i % 3;
          let y = mix(yAlto, yPronto, suave(0, 1.5, ct));
          y = mix(y, yLinha, suave(engT[j] + 0.3, engT[j] + 0.6, ct));
          if (ct > 10) y = mix(yLinha, yErguido, suave(10, 12, ct));
          if (ct > 12.5) y = mix(yErguido, yPilha, suave(12.5, 15, ct));
          if (ct > solT[j] + 0.6) y = mix(yPilha, yAlto, suave(solT[j] + 0.6, solT[j] + 1.6, ct));
          return y;
        };
        if (!parado && ct >= 15 && !jaEmpilhou) { tlsCiclo = ciclo; tlsCamadas = Math.min(13, tlsCamadas + 1); }
        gxs.forEach((gx, i) => {
          // poste cinza no meio do caminho entre uma coluna e outra
          const pxp = gx - 2.3 * M;
          if (i < 5 && vis(pxp - M, pxp + M)) {
            ctx.fillStyle = cor(mq([150, 154, 160])); ctx.fillRect(pxp - 0.05 * M, piso - 5.2 * M, 0.1 * M, 5.2 * M);
            ctx.fillRect(pxp - 0.05 * M, piso - 5.2 * M, 0.5 * M, 0.06 * M);
            ctx.fillStyle = cor(mq([200, 204, 208])); ctx.fillRect(pxp + 0.35 * M, piso - 5.18 * M, 0.2 * M, 0.08 * M);
          }
          const cx = gx + 1.5 * M;
          if (!vis(gx - 1.5 * M, cx + M)) return;
          // coluna, braço e o tirante
          const gc = ctx.createLinearGradient(cx - 0.09 * M, 0, cx + 0.09 * M, 0);
          gc.addColorStop(0, amarelo(AM_L)); gc.addColorStop(1, amarelo(AM_S));
          ctx.fillStyle = gc; ctx.fillRect(cx - 0.09 * M, yViga - 0.75 * M, 0.18 * M, piso - yViga + 0.75 * M);
          ctx.fillStyle = amarelo(AM_S); ctx.fillRect(cx - 0.25 * M, piso - 0.08 * M, 0.5 * M, 0.08 * M);
          ctx.fillStyle = amarelo(AM); ctx.fillRect(gx - 0.45 * M, yViga - 0.16 * M, cx - gx + 0.55 * M, 0.18 * M);
          ctx.strokeStyle = amarelo(AM_S); ctx.lineWidth = Math.max(1, 0.03 * M);
          ctx.beginPath(); ctx.moveTo(cx, yViga - 0.72 * M); ctx.lineTo(gx - 0.3 * M, yViga - 0.16 * M); ctx.stroke();
          // caixinha elétrica branca e o feixe de cabo preto pendurado do braço
          ctx.fillStyle = cor(mq([236, 236, 232])); ctx.fillRect(cx - 0.17 * M, piso - 1.75 * M, 0.34 * M, 0.3 * M);
          ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(cx - 0.17 * M, piso - 1.47 * M, 0.34 * M, 0.02 * M);
          ctx.strokeStyle = 'rgb(22,22,26)'; ctx.lineWidth = Math.max(1.5, 0.03 * M);
          ctx.beginPath();
          for (let k = 0; k < 3; k++) { const ax = cx - 0.25 * M - k * 0.1 * M; ctx.moveTo(ax, yViga); ctx.quadraticCurveTo(ax - 0.05 * M, yViga + 0.9 * M, ax - 0.12 * M, yViga + 0.05 * M); }
          ctx.stroke();
          talha(gx, yViga, yTalha(i), 0.9);
        });
        const carga = ct > 10 && ct < 15;
        if (carga) {
          perfilTrilho(X(-109), X(-82), yTalha(0) + R * 0.06, R);
        }
        // onde está cada operador (índice da talha, com fração enquanto anda) e se está com a mão no gancho
        const ondeOp = (): { j: number; mexe: number; anda: boolean } => {
          const acao = (a: number) => (ct > a - 0.1 && ct < a + 0.8 ? suave(a - 0.1, a + 0.15, ct) * (1 - suave(a + 0.55, a + 0.8, ct)) : 0);
          if (ct < engT[0]) return { j: 0, mexe: 0, anda: false };
          for (let j = 0; j < 3; j++) {
            if (ct <= engT[j] + 0.8) return { j, mexe: acao(engT[j]), anda: false };
            if (j < 2 && ct < engT[j + 1]) return { j: j + suave(engT[j] + 0.8, engT[j + 1], ct), mexe: 0, anda: true };
          }
          if (ct <= solT[2] + 0.8) return { j: 2, mexe: acao(solT[2]), anda: false };
          if (ct < solT[1]) return { j: 2 - suave(solT[2] + 0.8, solT[1], ct), mexe: 0, anda: true };
          if (ct <= solT[1] + 0.8) return { j: 1, mexe: acao(solT[1]), anda: false };
          if (ct < solT[0]) return { j: 1 - suave(solT[1] + 0.8, solT[0], ct), mexe: 0, anda: true };
          return { j: 0, mexe: acao(solT[0]), anda: false };
        };
        const op = ondeOp();
        const controla = suave(9.6, 10, ct) * (1 - suave(15, 15.3, ct));
        [0, 1].forEach((k) => {
          const jf = op.j, i0 = k * 3 + Math.floor(jf), i1 = Math.min(k * 3 + 2, i0 + 1);
          const gxA = mix(gxs[i0], gxs[i1], jf - Math.floor(jf));
          const sx = gxA + 0.42 * M;
          if (!vis(sx - M, sx + M)) return;
          const iAqui = k * 3 + Math.round(jf);
          const yG = yTalha(iAqui);
          const baixo = Math.max(0, (yG - (topo - 0.2 * M)) / M); // gancho abaixo da cintura: agacha
          const mao: [number, number] = [gxs[iAqui] + 0.06 * M, yG - 0.06 * M];
          const radio: [number, number] = [sx - 0.18 * M, piso - 1.2 * M];
          desenharOperario(ctx, {
            quem: `talha${k}`, sx, piso, Hs: Hp, t, mq, parado, anda: op.anda ? 1 : 0, passo: sx / (0.22 * M),
            maoE: op.mexe > 0.01 ? mao : controla > 0.01 ? radio : null, alcE: op.mexe > 0.01 ? op.mexe : controla,
            maoD: op.mexe > 0.01 ? [mao[0] + 0.1 * M, mao[1] + 0.03 * M] : null, alcD: op.mexe,
            dPeito: 0, curva: (0.2 + Math.min(0.4, baixo)) * op.mexe, agacha: Math.min(0.5, baixo * 0.9) * op.mexe, inclina: 0,
            capacete: k === 0 ? [196, 44, 38] : [150, 156, 162], fase: 3.1 + k * 1.3,
          });
          if (controla > 0.01) { ctx.fillStyle = amarelo(AM); ctx.fillRect(radio[0] - 0.06 * M, radio[1] - 0.12 * M, 0.12 * M, 0.18 * M); ctx.fillStyle = 'rgb(30,30,34)'; ctx.fillRect(radio[0] - 0.01 * M, radio[1] - 0.22 * M, 0.02 * M, 0.1 * M); }
        });
      }
    }

    // ---------- Schlatter: garras, lâmina e a frente da máquina com a janela ----------
    {
      const aco = (c: number) => `rgb(${c},${c + 4},${c + 10})`;
      // garras de baixo (fixas, sob o patim) e de cima (descem até o boleto), com a ponta de cobre
      for (const [x0, x1] of [[xm - 0.5 * M, xm - 0.1 * M], [xm + 0.1 * M, xm + 0.5 * M]]) {
        ctx.fillStyle = aco(58);
        ctx.fillRect(x0, topo + R, x1 - x0, wB - topo - R);
        const fundoGarra = mix(topo - 0.3 * M, topo - M * 0.06, garra);
        ctx.fillStyle = aco(64);
        ctx.fillRect(x0, fundoGarra - 0.3 * M, x1 - x0, 0.3 * M);
        ctx.fillStyle = 'rgb(196,120,62)';
        ctx.fillRect(x0 + 1, fundoGarra - 0.035 * M, x1 - x0 - 2, 0.035 * M);
      }
      // lâmina da rebarbação passando pela emenda
      if (ciclo && fase > F.recalque && fase < F.rebarba) {
        const y = mix(topo - 0.3 * M, topo + M * 1.05, suave(F.recalque, F.rebarba, fase));
        ctx.fillStyle = aco(150);
        ctx.fillRect(xm - 0.1 * M, y - 0.05 * M, 0.2 * M, 0.05 * M);
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.fillRect(xm - 0.1 * M, y - 1, 0.2 * M, 1);
      }
      // borra raspada no fundo da máquina, embaixo da emenda: aparece quando a porta abre e vai para a pá
      const wB0 = topo + R + 0.2 * M;
      const resta = limpa && lf > 0 ? 1 - suave(2.9, 4.2, lf) : 0;
      if (resta > 0.02) {
        ctx.fillStyle = 'rgb(54,46,40)';
        const n = Math.ceil(16 * resta);
        for (let i = 0; i < n; i++) {
          const f = i / 16;
          const x = xm - 0.45 * M + f * 0.55 * M + Math.sin(i * 7.1) * 0.03 * M;
          ctx.beginPath(); ctx.ellipse(x, wB0 - 0.03 * M - Math.abs(Math.sin(i * 3.3)) * 0.035 * M, 0.035 * M, 0.022 * M, i, 0, 6.283); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,140,60,.5)';
        for (let i = 0; i < n; i += 4) { ctx.beginPath(); ctx.arc(xm - 0.42 * M + (i / 16) * 0.55 * M, wB0 - 0.04 * M, 0.01 * M, 0, 6.283); ctx.fill(); }
      }
      // frente da máquina: desenhada uma vez numa tela à parte (refeita se mudar o tamanho ou o tema)
      const estreito = W < 900;
      const geo: GeoMaquina = { M, mL, mR, mT, wL, wR, wT, wB, piso, estreito, mq };
      const dpr = cv.width / Math.max(1, W);
      const ox = mL - 0.3 * M, oy = mT - 1.75 * M, ow = mR - mL + 1.9 * M, oh = piso - oy + 2;
      const chave = `${Math.round(M * 10)}|${escuro}|${estreito}|${dpr}|${pal.ceuTopo.join(',')}`;
      if (!frente || chave !== chaveFrente) {
        frente = frente ?? document.createElement('canvas');
        frente.width = Math.ceil(ow * dpr);
        frente.height = Math.ceil(oh * dpr);
        const fc = frente.getContext('2d');
        if (fc) {
          fc.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);
          fc.clearRect(ox, oy, ow, oh);
          desenharFrenteSchlatter(fc, geo);
        }
        chaveFrente = chave;
      }
      ctx.drawImage(frente, ox, oy, ow, oh);

      // posições do ciclo: grade da portinhola (0 aberta, 1 fechada). A porta grande fica fechada: o soldador
      // trabalha pela portinhola.
      const gradeDesce = parado ? 0 : t < CHEGA ? 1 : suave(F.gradeFecha0, F.gradeFecha1, fase) - suave(F.gradeAbre0, F.gradeAbre1, fase);
      const portaFecha = limpa ? 1 - (suave(PORTA.abre0, PORTA.abre1, lf) - suave(PORTA.fecha0, PORTA.fecha1, lf)) : 1;
      const soldando = !parado && fase >= F.botao1 && fase < F.sobe;

      // porta laranja: anda da direita (aberta) para a esquerda (fechada, sobre a janela), puxada pelo hidráulico
      const portaW = wR - wL, portaH = wB - mT;
      const chavePorta = `${chave}|porta`;
      if (!portaCache || chavePorta !== chavePortaCache) {
        portaCache = portaCache ?? document.createElement('canvas');
        portaCache.width = Math.ceil(portaW * dpr);
        portaCache.height = Math.ceil(portaH * dpr);
        const pc = portaCache.getContext('2d');
        if (pc) { pc.setTransform(dpr, 0, 0, dpr, 0, 0); pc.clearRect(0, 0, portaW, portaH); desenharPortaSchlatter(pc, M, portaW, portaH, mq); }
        chavePortaCache = chavePorta;
      }
      const portaX = mix(wR, wL, portaFecha);
      // haste cromada do hidráulico, do cilindro até a borda esquerda da porta
      ctx.fillStyle = 'rgb(210,214,220)';
      ctx.fillRect(wL - 0.02 * M, mT - 0.16 * M, portaX - wL + 0.04 * M, 0.04 * M);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fillRect(wL - 0.02 * M, mT - 0.16 * M, portaX - wL + 0.04 * M, 1);
      ctx.fillStyle = 'rgb(70,74,80)';
      ctx.fillRect(portaX - 0.02 * M, mT - 0.18 * M, 0.06 * M, 0.2 * M);
      ctx.drawImage(portaCache, portaX, mT, portaW, portaH);
      // com a porta fechada, a luz do centelhamento vaza pelas frestas
      if (forcaCentelha > 0 && portaFecha > 0.9) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,190,100,${0.85 * forcaCentelha})`;
        ctx.fillRect(portaX - 1.5, mT + 0.1 * M, 2, portaH - 0.15 * M);
        ctx.fillRect(portaX, wB - 1.5, portaW, 2.5);
        ctx.fillRect(portaX + portaW - 1, mT + 0.1 * M, 1.5, portaH - 0.15 * M);
        ctx.restore();
      }
      // a máquina é aberta dos lados (por onde o trilho passa): o clarão da solda sai por ali
      if (forcaCentelha > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const lx of [mL, mR]) {
          const ly = topo + R * 0.5;
          const gl = ctx.createRadialGradient(lx, ly, 0, lx, ly, 0.9 * M);
          gl.addColorStop(0, `rgba(255,200,120,${0.55 * forcaCentelha})`);
          gl.addColorStop(0.4, `rgba(255,140,50,${0.22 * forcaCentelha})`);
          gl.addColorStop(1, 'rgba(255,110,30,0)');
          ctx.fillStyle = gl;
          ctx.fillRect(lx - 0.9 * M, ly - 0.9 * M, 1.8 * M, 1.8 * M);
        }
        ctx.restore();
      }

      // grade de barras da janelinha: presa por dobradiça em cima. Fechada (gradeDesce = 1) fica na vertical e tampa tudo;
      // aberta (0) o soldador gira para cima e ela fica na horizontal, saindo da porta, vista de baixo como uma faixa fina
      const jn = JANELINHA(M);
      const abX = portaX + jn.abX, abY = mT + jn.y;
      // com a grade fechada e a máquina soldando, a luz laranja aparece entre as barras
      if (forcaCentelha > 0 && portaFecha > 0.9) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,170,80,${0.7 * forcaCentelha})`;
        ctx.fillRect(abX, abY, jn.abW, jn.h);
        ctx.restore();
      }
      // Grade da janelinha como persiana: a moldura fica parada e as barras ("facas") giram juntas, cada uma no próprio
      // eixo. Fechada, a parte larga fica de frente e as barras se encostam, tampando a janelinha; aberta, ficam de lado
      // (vistas pelo fio) e dá para olhar a solda entre elas. O soldador vira as barras pela alavanca da lateral direita.
      const giro = (1 - gradeDesce) * Math.PI / 2; // 0 de frente (fechada), 90° de lado (aberta)
      const cg = Math.cos(giro), sg = Math.sin(giro);
      const nBarras = 6, passoB = jn.h / nBarras;
      const fio = Math.max(1.5, 0.014 * M); // espessura da barra, vista quando ela está de lado
      for (let i = 0; i < nBarras; i++) {
        const yc = abY + (i + 0.5) * passoB;
        const meia = (passoB / 2) * 1.04 * cg; // face larga encurtando conforme gira
        const tom = misturar([222, 212, 186], [120, 112, 92], 0.55 * sg);
        if (meia > 0.4) {
          const face = ctx.createLinearGradient(0, yc - meia, 0, yc + meia);
          face.addColorStop(0, cor(mq(misturar(tom, [255, 250, 236], 0.25))));
          face.addColorStop(1, cor(mq(misturar(tom, [90, 84, 70], 0.25))));
          ctx.fillStyle = face;
          ctx.fillRect(abX, yc - meia, jn.abW, meia * 2);
        }
        // o fio da barra (a borda) aparece embaixo quando ela vira
        const borda = Math.max(sg * fio, 0.6);
        ctx.fillStyle = cor(mq([176, 166, 140]));
        ctx.fillRect(abX, yc + meia - borda * 0.5, jn.abW, borda);
      }
      // laterais da moldura com os pinos das barras
      const lateral = Math.max(2, 0.03 * M);
      ctx.fillStyle = cor(mq([214, 204, 176]));
      ctx.fillRect(abX - lateral * 0.6, abY - 0.01 * M, lateral, jn.h + 0.02 * M);
      ctx.fillRect(abX + jn.abW - lateral * 0.4, abY - 0.01 * M, lateral, jn.h + 0.02 * M);
      ctx.fillStyle = 'rgb(60,62,66)';
      for (let i = 0; i < nBarras; i++) {
        const yc = abY + (i + 0.5) * passoB;
        ctx.beginPath(); ctx.arc(abX - lateral * 0.1, yc, Math.max(1, 0.008 * M), 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(abX + jn.abW + lateral * 0.1, yc, Math.max(1, 0.008 * M), 0, 6.283); ctx.fill();
      }
      // alavanca na lateral direita: para baixo com a grade fechada, deitada para a direita com ela aberta
      const piv: [number, number] = [abX + jn.abW + lateral * 0.6, abY + jn.h * 0.5];
      const angAl = (Math.PI / 2) * gradeDesce;
      const compAl = 0.17 * M;
      const ponta: [number, number] = [piv[0] + Math.cos(angAl) * compAl, piv[1] + Math.sin(angAl) * compAl];
      ctx.strokeStyle = 'rgb(28,30,34)'; ctx.lineWidth = Math.max(2, 0.022 * M); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(piv[0], piv[1]); ctx.lineTo(ponta[0], ponta[1]); ctx.stroke();
      ctx.fillStyle = 'rgb(200,50,40)';
      ctx.beginPath(); ctx.arc(ponta[0], ponta[1], Math.max(2, 0.022 * M), 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgb(40,42,46)';
      ctx.beginPath(); ctx.arc(piv[0], piv[1], Math.max(1.5, 0.016 * M), 0, 6.283); ctx.fill();
      const puxador: [number, number] = ponta;

      // painel de comando: lâmpada verde (pronta), laranja piscando enquanto solda, e o joystick que faz a barra andar
      const pn = PAINEL(M, wL, mT);
      for (const [[lx, ly], c, acesa] of [[pn.lampLaranja, [255, 150, 40], soldando && Math.sin(t * 12) > 0], [pn.lampVerde, [90, 230, 120], !soldando]] as [[number, number], RGB, boolean][]) {
        ctx.fillStyle = 'rgb(50,52,58)';
        ctx.fillRect(lx - 0.035 * M, ly + 0.02 * M, 0.07 * M, 0.025 * M);
        if (acesa) {
          const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 0.14 * M);
          g.addColorStop(0, cor(c, 0.55)); g.addColorStop(1, cor(c, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, 0.14 * M, 0, 6.283); ctx.fill();
        }
        ctx.fillStyle = cor(acesa ? c : misturar(c, [0, 0, 0], 0.55));
        ctx.beginPath(); ctx.arc(lx, ly + 0.02 * M, 0.035 * M, Math.PI, 0); ctx.fill();
        ctx.fillRect(lx - 0.035 * M, ly + 0.02 * M, 0.07 * M, 0.004 * M + 1);
      }
      // segura o joystick para a esquerda enquanto a barra anda (na abertura também)
      const tira = (a: number, b: number) => suave(a - 0.15, a + 0.05, fase) * (1 - suave(b, b + 0.2, fase));
      const empurra = parado ? 0 : Math.max(1 - suave(CHEGA - 0.05, CHEGA + 0.1, t),
        suave(F.moveA0 - 0.1, F.moveA0 + 0.04, fase) * (1 - suave(F.moveA1 - 0.08, F.moveA1 + 0.06, fase)),
        suave(F.moveB0 - 0.1, F.moveB0 + 0.04, fase) * (1 - suave(F.moveB1 - 0.08, F.moveB1 + 0.06, fase)));
      const segura = parado ? 0 : Math.max(1 - suave(CHEGA, CHEGA + 0.3, t), tira(F.moveA0 - 0.1, F.moveA1), tira(F.moveB0 - 0.1, F.moveB1), 1 - suave(0, F.solta + 0.1, fase));
      const angJ = -0.55 * empurra, compJ = 0.11 * M;
      const manopla: [number, number] = [pn.jx + Math.sin(angJ) * compJ, pn.jy - Math.cos(angJ) * compJ];
      ctx.strokeStyle = 'rgb(24,24,28)'; ctx.lineWidth = Math.max(2, 0.022 * M); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pn.jx, pn.jy); ctx.lineTo(manopla[0], manopla[1]); ctx.stroke();
      ctx.fillStyle = 'rgb(20,20,24)';
      ctx.beginPath(); ctx.arc(manopla[0], manopla[1], Math.max(2.5, 0.03 * M), 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.arc(manopla[0] - 0.01 * M, manopla[1] - 0.01 * M, Math.max(1, 0.01 * M), 0, 6.283); ctx.fill();
      // a tecla da solda acende quando ele aperta
      const noBotao = parado ? 0 : tira(F.botao0, F.botao1);
      if (noBotao > 0.6) {
        ctx.fillStyle = 'rgba(170,255,120,.9)';
        ctx.fillRect(pn.botao[0] - 0.02 * M, pn.botao[1] - 0.015 * M, 0.04 * M, 0.03 * M);
      }

      // coletor de pó cinza à direita da Schlatter (como nas fotos): caixa alta de chapa rebitada, funil embaixo e
      // pernas; o duto de exaustão entra pelo lado dele
      if (!estreito) {
        const kL = mR + 1.05 * M, kR = mR + 3.0 * M, kT = mT - 2.5 * M, kB = mT - 0.1 * M, kFunil = piso - 1.25 * M;
        const cinzaK = mq([128, 136, 144]);
        ctx.fillStyle = cor(misturar(cinzaK, [0, 0, 0], 0.3));
        for (const x of [kL + 0.12 * M, kR - 0.2 * M]) ctx.fillRect(x, kB, 0.08 * M, piso - kB);
        ctx.strokeStyle = cor(misturar(cinzaK, [0, 0, 0], 0.3)); ctx.lineWidth = Math.max(1.5, 0.04 * M);
        ctx.beginPath(); ctx.moveTo(kL + 0.16 * M, piso - 0.3 * M); ctx.lineTo(kR - 0.16 * M, kB + 0.2 * M); ctx.stroke();
        const gF = ctx.createLinearGradient(kL, 0, kR, 0);
        gF.addColorStop(0, cor(misturar(cinzaK, [0, 0, 0], 0.15))); gF.addColorStop(1, cor(misturar(cinzaK, [0, 0, 0], 0.35)));
        ctx.fillStyle = gF;
        ctx.beginPath(); ctx.moveTo(kL + 0.1 * M, kB); ctx.lineTo(kR - 0.1 * M, kB); ctx.lineTo((kL + kR) / 2 + 0.18 * M, kFunil); ctx.lineTo((kL + kR) / 2 - 0.18 * M, kFunil); ctx.closePath(); ctx.fill();
        ctx.fillStyle = cor(misturar(cinzaK, [0, 0, 0], 0.4)); ctx.fillRect((kL + kR) / 2 - 0.14 * M, kFunil, 0.28 * M, 0.18 * M);
        const gK = ctx.createLinearGradient(kL, 0, kR, 0);
        gK.addColorStop(0, cor(misturar(cinzaK, [255, 255, 255], 0.12))); gK.addColorStop(1, cor(misturar(cinzaK, [0, 0, 0], 0.18)));
        ctx.fillStyle = gK; ctx.fillRect(kL, kT, kR - kL, kB - kT);
        ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let y = kT + 0.55 * M; y < kB; y += 0.55 * M) { ctx.moveTo(kL, y); ctx.lineTo(kR, y); }
        ctx.moveTo((kL + kR) / 2, kT); ctx.lineTo((kL + kR) / 2, kB);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        for (let y = kT + 0.08 * M; y < kB; y += 0.18 * M) for (const x of [kL + 0.06 * M, (kL + kR) / 2 - 0.05 * M, (kL + kR) / 2 + 0.05 * M, kR - 0.06 * M]) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.8, 0.012 * M), 0, 6.283); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(kL, kT, kR - kL, Math.max(1, 0.03 * M));
        // aba de içamento e a portinhola de inspeção
        ctx.fillStyle = cor(misturar(cinzaK, [0, 0, 0], 0.25));
        ctx.beginPath(); ctx.moveTo(kR - 0.5 * M, kT); ctx.lineTo(kR - 0.38 * M, kT - 0.18 * M); ctx.lineTo(kR - 0.26 * M, kT); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(20,20,22,.6)'; ctx.beginPath(); ctx.arc(kR - 0.35 * M, kT + 0.75 * M, 0.06 * M, 0, 6.283); ctx.fill();
      }
      // duto de exaustão cinza-azulado saindo da saia de lona e entrando no coletor
      ctx.lineCap = 'round';
      const tubo = (largura: number, c: string) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = largura;
        ctx.beginPath();
        ctx.moveTo(mL + M * 0.55, mT - M * 0.5);
        if (estreito) {
          // tablet e celular: o tubo faz a curva logo acima da máquina e sai pela direita
          ctx.quadraticCurveTo(mL + M * 0.55, mT - M * 0.68, mL + M * 0.8, mT - M * 0.68);
          ctx.lineTo(W + M, mT - M * 0.68);
        } else {
          // sobe, faz a curva, passa por baixo da viga do pórtico, dá uma volta para cima e desce de lado no coletor
          ctx.lineTo(mL + M * 0.55, mT - M * 1.05);
          ctx.quadraticCurveTo(mL + M * 0.55, mT - M * 1.45, mL + M * 1.0, mT - M * 1.45);
          ctx.lineTo(mR - M * 0.2, mT - M * 1.45);
          ctx.bezierCurveTo(mR + M * 0.5, mT - M * 1.45, mR + M * 0.2, mT - M * 2.25, mR + M * 0.75, mT - M * 2.25);
          ctx.quadraticCurveTo(mR + M * 1.05, mT - M * 2.25, mR + M * 1.25, mT - M * 1.9);
        }
        ctx.stroke();
      };
      tubo(M * 0.3, cor(mq([118, 138, 160])));
      tubo(M * 0.1, cor(mq([160, 176, 194]), 0.55));
      tubo(M * 0.02, 'rgba(255,255,255,.5)');

      // fumaça da solda subindo e sendo puxada pelo tubo de exaustão
      if (!parado && ciclo && fase > F.garra && fase < F.rebarba + 0.6 && Math.random() < dt * 15 && fumaca.length < 34) {
        // a maior parte sobe para o tubo; um pouco escapa pela porta e se espalha por cima da máquina
        const foge = Math.random() < 0.35;
        fumaca.push({ x: xm + (foge ? 0.5 * M : (Math.random() - 0.5) * 0.3 * M), y: wT + 0.15 * M, r: (foge ? 0.09 : 0.06) * M, v: foge ? 1.25 : 1, foge, giro: Math.random() * 6.28 });
      }
      for (const f of fumaca) {
        const alvoX = mL + 0.55 * M;
        if (f.foge) f.x += (0.1 + 0.16 * Math.sin(t * 1.6 + f.giro)) * M * dt;
        else f.x += (alvoX - f.x) * dt * 0.8;
        f.y -= dt * (f.foge ? 0.5 : 0.35) * M;
        f.r += dt * (f.foge ? 0.3 : 0.18) * M;
        f.v -= dt * 0.35;
      }
      for (let i = fumaca.length - 1; i >= 0; i--) if (fumaca[i].v <= 0 || fumaca[i].y < mT - (fumaca[i].foge ? 1.8 : 0.6) * M) fumaca.splice(i, 1);
      for (const f of fumaca) {
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        g.addColorStop(0, `rgba(186,184,178,${Math.min(0.26, 0.24 * f.v)})`); g.addColorStop(1, 'rgba(170,170,165,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }

      // ---------- o soldador: painel, portinhola, espátula ----------
      const Hs = 1.75 * M;
      const posCtrl = wL + 0.12 * M, posJan = wL + 1.38 * M;
      const ombroY = piso - 0.82 * Hs;
      const vai = (a: number, b: number) => suave(a, b, fase);
      const naJanela = parado ? 1 : t < CHEGA ? 0 : vai(F.vaiJan, F.chegaJan) - vai(F.voltaCtrl0, F.voltaCtrl1) + vai(F.vaiJan2, F.chegaJan2) - vai(F.voltaCtrl2, F.chegaCtrl2);
      const andaS = !parado && t >= CHEGA && [[F.vaiJan, F.chegaJan], [F.voltaCtrl0, F.voltaCtrl1], [F.vaiJan2, F.chegaJan2], [F.voltaCtrl2, F.chegaCtrl2]].some(([a, b]) => fase > a && fase < b) ? 1 : 0;
      // espátula: 0 no gancho da porta, 1 nas mãos, enfiada pela janelinha
      const comVara = parado ? 1 : vai(F.pega0, F.pega1) * (1 - vai(F.guarda0, F.guarda1));
      const entra = parado ? 1 : vai(F.pega1 - 0.1, F.raspa0 + 0.15) * (1 - vai(F.raspa1 - 0.05, limpa ? F.raspa1 + 0.3 : F.guarda0 + 0.15));
      const raspando = parado ? 1 : vai(F.raspa0, F.raspa0 + 0.25) * (1 - vai(F.raspa1 - 0.3, F.raspa1));
      const curso = parado ? 0.03 * M : 0.1 * M * Math.sin((fase - F.raspa0) * Math.PI * 2 * 1.4) * raspando;

      // ---------- limpeza (a cada duas soldas): caçamba, guarda-corpo e pá ----------
      const cacX0 = mR + 0.45 * M, cacW = 1.0 * M, cacTopo = piso - 0.78 * M, cacCx = cacX0 + cacW / 2;
      const hookPa: [number, number] = [mR + 0.27 * M, piso - 1.05 * M];
      const posPa = mR + 0.45 * M, posRake = xm + 0.85 * M, posCac = cacX0 - 0.05 * M;
      const hxAberta = wR + JANELINHA(M).abX + JANELINHA(M).abW + 0.3 * M; // gancho da espátula com a porta aberta
      const posGancho = hxAberta - 0.22 * M;
      const emLimpeza = limpa && lf >= 0 && lf < 7.7;
      const lv = (a: number, b: number) => suave(a, b, lf);
      // guarda-corpo amarelo ao lado da Schlatter (atrás da caçamba), com a pá pendurada no primeiro pé
      {
        const g0 = mR + 0.22 * M, g1 = Math.min(W - 0.05 * M, mR + 1.6 * M);
        ctx.fillStyle = amarelo(AM_S);
        ctx.fillRect(g0, piso - 1.1 * M, g1 - g0, 0.05 * M);
        ctx.fillRect(g0, piso - 0.58 * M, g1 - g0, 0.045 * M);
        for (const gx of [g0, (g0 + g1) / 2, g1 - 0.05 * M]) {
          const gp = ctx.createLinearGradient(gx, 0, gx + 0.06 * M, 0);
          gp.addColorStop(0, amarelo(AM_L)); gp.addColorStop(1, amarelo(AM_S));
          ctx.fillStyle = gp; ctx.fillRect(gx, piso - 1.12 * M, 0.06 * M, 1.12 * M);
        }
      }
      // caçamba quadrada amarela cheia de borra; o monte cresce um pouco a cada despejo
      {
        const monte = (0.05 + 0.2 * cacamba) * M;
        ctx.fillStyle = 'rgb(46,40,36)';
        ctx.beginPath(); ctx.moveTo(cacX0 + 0.06 * M, cacTopo + 0.02 * M);
        for (let i = 0; i <= 10; i++) {
          const f = i / 10, x = cacX0 + 0.06 * M + f * (cacW - 0.12 * M);
          ctx.lineTo(x, cacTopo - monte * Math.sin(f * Math.PI) * (0.85 + 0.15 * Math.sin(i * 2.7)));
        }
        ctx.lineTo(cacX0 + cacW - 0.06 * M, cacTopo + 0.02 * M); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.08)';
        for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(cacX0 + (0.2 + i * 0.12) * cacW, cacTopo - monte * 0.5 * Math.sin((0.2 + i * 0.12) * Math.PI), 0.025 * M, 0, 6.283); ctx.fill(); }
        // caixa de borra basculante (como na foto): traseira reta, frente inclinada com o fundo arredondado, reforços
        // laterais, borda grossa em cima, base de chapa com os encaixes da empilhadeira e os olhais de içamento
        const yBase = piso - 0.16 * M; // em cima da base
        const tras = cacX0 + 0.06 * M, frente = cacX0 + cacW, fundoF = cacX0 + cacW * 0.62;
        const gc = ctx.createLinearGradient(cacX0, cacTopo, cacX0 + cacW, piso);
        gc.addColorStop(0, amarelo(AM_L)); gc.addColorStop(0.55, amarelo(AM)); gc.addColorStop(1, amarelo(AM_S));
        ctx.fillStyle = gc;
        ctx.beginPath();
        ctx.moveTo(tras, cacTopo);
        ctx.lineTo(frente, cacTopo);
        ctx.lineTo(fundoF + 0.12 * M, yBase - 0.2 * M);
        ctx.quadraticCurveTo(fundoF, yBase, fundoF - 0.2 * M, yBase);
        ctx.lineTo(tras, yBase);
        ctx.closePath(); ctx.fill();
        // sombra na frente inclinada e o brilho da traseira
        ctx.fillStyle = 'rgba(0,0,0,.14)';
        ctx.beginPath(); ctx.moveTo(frente - 0.12 * M, cacTopo + 0.05 * M); ctx.lineTo(frente, cacTopo); ctx.lineTo(fundoF + 0.12 * M, yBase - 0.2 * M); ctx.lineTo(fundoF + 0.02 * M, yBase - 0.22 * M); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(tras, cacTopo + 0.04 * M, Math.max(1, 0.03 * M), yBase - cacTopo - 0.04 * M);
        // borda reforçada em cima, com a aba que se apoia na frente
        ctx.fillStyle = amarelo(AM_S);
        ctx.fillRect(tras - 0.03 * M, cacTopo - 0.04 * M, frente - tras + 0.06 * M, 0.07 * M);
        // reforços laterais (perfis dobrados)
        for (const f of [0.28, 0.55]) {
          const x = tras + f * (frente - tras);
          ctx.fillRect(x - 0.025 * M, cacTopo + 0.03 * M, 0.05 * M, yBase - cacTopo - 0.06 * M - (f > 0.5 ? 0.02 * M : 0));
          ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(x - 0.025 * M, cacTopo + 0.03 * M, Math.max(1, 0.012 * M), yBase - cacTopo - 0.08 * M);
          ctx.fillStyle = amarelo(AM_S);
        }
        // olhais de içamento nos dois lados, perto da borda
        ctx.strokeStyle = amarelo(AM_S); ctx.lineWidth = Math.max(1.5, 0.03 * M);
        for (const x of [tras + 0.12 * M, frente - 0.2 * M]) { ctx.beginPath(); ctx.arc(x, cacTopo + 0.12 * M, 0.045 * M, 0, 6.283); ctx.stroke(); }
        // trava da báscula na frente (alavanca preta)
        ctx.strokeStyle = 'rgb(36,36,40)'; ctx.lineWidth = Math.max(1.5, 0.03 * M);
        ctx.beginPath(); ctx.moveTo(fundoF + 0.05 * M, yBase - 0.1 * M); ctx.lineTo(fundoF + 0.25 * M, yBase - 0.32 * M); ctx.stroke();
        // base de chapa com os dois encaixes da empilhadeira
        ctx.fillStyle = amarelo(AM_S); ctx.fillRect(cacX0, yBase, cacW * 0.82, piso - yBase);
        ctx.fillStyle = 'rgb(34,34,38)';
        for (const f of [0.14, 0.52]) ctx.fillRect(cacX0 + f * cacW, yBase + 0.035 * M, 0.2 * cacW, piso - yBase - 0.07 * M);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(cacX0, piso - 0.02 * M, cacW * 0.82, 0.02 * M);
      }

      // posição do soldador: no ciclo normal, entre o painel e a portinhola; na limpeza, os passos da pá
      let sxS = mix(posCtrl, posJan, naJanela) + curso * 0.25 * comVara;
      let andaL = 0;
      if (emLimpeza) {
        const trechos: [number, number, number][] = [[1.1, 1.6, posPa], [1.9, 2.4, posRake], [4.6, 5.1, posGancho], [5.4, 5.8, posCac], [6.4, 6.8, posPa], [6.8, 7.6, posCtrl]];
        let x = posJan;
        for (const [a, b, alvo] of trechos) { x = mix(x, alvo, lv(a, b)); if (lf > a && lf < b) andaL = 1; }
        sxS = x;
      }
      const curvaL = emLimpeza ? (0.55 * (lv(2.35, 2.7) - lv(4.3, 4.6)) + 0.12 * (lv(5.8, 6.1) - lv(6.3, 6.5))) : 0;
      const agachaL = emLimpeza ? 0.3 * (lv(2.35, 2.7) - lv(4.3, 4.6)) : 0;
      const ombroYL = ombroY + agachaL * 0.15 * Hs + curvaL * 0.13 * Hs;

      const hx = abX + jn.abW + 0.3 * M, hy0 = abY - 0.12 * M; // gancho na porta, à direita da janelinha
      const rH: [number, number] = [sxS + 0.04 * Hs, ombroY + 0.14 * Hs];
      const pontaJan: [number, number] = [abX + jn.abW * 0.2, abY + jn.h * 0.6];
      let angMao = Math.atan2(pontaJan[1] - rH[1], pontaJan[0] - rH[0]);
      const avanco = curso - 0.25 * M * (1 - entra);
      let pegaMao: [number, number] = [rH[0] + Math.cos(angMao) * avanco, rH[1] + Math.sin(angMao) * avanco];
      let atrasM = 0.08 * M, frenteM = 1.27 * M;
      // na limpeza: a espátula sai da janelinha, vai na mão do lado do corpo e depois puxa a borra para a pá
      const puxando = emLimpeza ? lv(2.4, 2.7) * (1 - lv(4.3, 4.6)) : 0;
      const pontaBorra: [number, number] = [xm - 0.32 * M + 0.42 * M * (0.5 - 0.5 * Math.cos((lf - 2.7) * Math.PI * 2 / 0.53)) * lv(2.7, 2.8), wB - 0.05 * M];
      if (emLimpeza && lf > 0.3) {
        const lado = lv(0.3, 0.7);
        const Gc: [number, number] = [sxS + 0.13 * Hs, piso - 0.48 * Hs];
        const Gr: [number, number] = [sxS + 0.1 * Hs, ombroYL + 0.3 * Hs];
        const angR = Math.atan2(pontaBorra[1] - Gr[1], pontaBorra[0] - Gr[0]);
        const angC = Math.PI / 2 + 0.28;
        pegaMao = [mix(mix(pegaMao[0], Gc[0], lado), Gr[0], puxando), mix(mix(pegaMao[1], Gc[1], lado), Gr[1], puxando)];
        angMao = mix(mix(angMao, angC, lado), angR, puxando);
        atrasM = mix(mix(atrasM, 0.25 * M, lado), 0.12 * M, puxando);
        frenteM = mix(mix(frenteM, 1.0 * M, lado), Math.hypot(pontaBorra[0] - Gr[0], pontaBorra[1] - Gr[1]), puxando);
      }
      const kv = emLimpeza ? 1 - lv(5.1, 5.4) : comVara;
      const ang = mix(Math.PI / 2, angMao, kv);
      const dir: [number, number] = [Math.cos(ang), Math.sin(ang)];
      const pegaGancho: [number, number] = [hx, hy0 + 0.35 * M];
      const G: [number, number] = [mix(pegaGancho[0], pegaMao[0], kv), mix(pegaGancho[1], pegaMao[1], kv)];
      const atras = mix(0.35 * M, atrasM, kv), frenteV = mix(1.0 * M, frenteM, kv);
      const v0: [number, number] = [G[0] - dir[0] * atras, G[1] - dir[1] * atras];
      const v1: [number, number] = [G[0] + dir[0] * frenteV, G[1] + dir[1] * frenteV];
      // a parte que entra pela janelinha aparece só dentro dela (o resto fica atrás da porta); com a porta aberta, tudo
      ctx.save();
      if (portaFecha > 0.98) {
        const vista = new Path2D();
        vista.rect(abX, abY, jn.abW, jn.h);
        vista.rect(abX + jn.abW, -H, W * 20, H * 3);
        ctx.clip(vista);
      }
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgb(20,22,26)'; ctx.lineWidth = Math.max(2.5, 0.042 * M);
      ctx.beginPath(); ctx.moveTo(v0[0], v0[1]); ctx.lineTo(v1[0], v1[1]); ctx.stroke();
      ctx.strokeStyle = 'rgb(150,156,166)'; ctx.lineWidth = Math.max(1, 0.014 * M);
      ctx.beginPath(); ctx.moveTo(v0[0], v0[1] - 0.006 * M); ctx.lineTo(v1[0], v1[1] - 0.006 * M); ctx.stroke();
      ctx.restore();
      if (kv < 0.5) {
        // gancho
        ctx.strokeStyle = 'rgb(40,42,46)'; ctx.lineWidth = Math.max(1.5, 0.018 * M);
        ctx.beginPath(); ctx.arc(hx, hy0 + 0.02 * M, 0.03 * M, Math.PI, Math.PI * 2.2); ctx.stroke();
      }

      // a pá de ferro: no gancho do guarda-corpo, pendurada na mão, deitada junto da borra, carregada e despejando
      type PosePa = { h: [number, number]; b: [number, number]; vira: number };
      const paGancho: PosePa = { h: hookPa, b: [hookPa[0], hookPa[1] + 0.62 * M], vira: 0 };
      const paMao: PosePa = { h: [sxS - 0.125 * Hs, piso - 0.48 * Hs], b: [sxS - 0.125 * Hs - 0.04 * M, piso - 0.48 * Hs + 0.62 * M], vira: 0 };
      const paBorra: PosePa = { h: [xm + 0.72 * M, wB - 0.34 * M], b: [xm + 0.16 * M, wB - 0.07 * M], vira: 0 };
      const paLeva: PosePa = { h: [sxS - 0.1 * Hs, piso - 0.5 * Hs], b: [sxS + 0.5 * M, piso - 0.56 * Hs], vira: 0 };
      const paDespeja: PosePa = { h: [cacCx - 0.62 * M, cacTopo - 0.32 * M], b: [cacCx, cacTopo - 0.42 * M], vira: 1.2 };
      const mixPa = (a: PosePa, b: PosePa, k: number): PosePa => ({
        h: [mix(a.h[0], b.h[0], k), mix(a.h[1], b.h[1], k)], b: [mix(a.b[0], b.b[0], k), mix(a.b[1], b.b[1], k)], vira: mix(a.vira, b.vira, k),
      });
      let pa = paGancho, comPa = 0;
      if (emLimpeza) {
        comPa = lv(1.6, 1.8) * (1 - lv(6.6, 6.8));
        pa = mixPa(paGancho, paMao, lv(1.6, 1.9));
        pa = mixPa(pa, paBorra, lv(2.4, 2.7));
        pa = mixPa(pa, paMao, lv(4.3, 4.6));
        pa = mixPa(pa, paLeva, lv(5.4, 5.8));
        pa = mixPa(pa, paDespeja, lv(5.8, 6.15));
        pa = mixPa(pa, paGancho, lv(6.4, 6.8));
      }
      const cargaPa = emLimpeza ? lv(2.9, 4.2) * (1 - lv(6.1, 6.35)) : 0;
      {
        const dx = pa.b[0] - pa.h[0], dy = pa.b[1] - pa.h[1], comp = Math.hypot(dx, dy) || 1;
        const a = Math.atan2(dy, dx);
        ctx.strokeStyle = 'rgb(70,58,44)'; ctx.lineWidth = Math.max(2, 0.032 * M); ctx.lineCap = 'round'; // cabo
        ctx.beginPath(); ctx.moveTo(pa.h[0], pa.h[1]); ctx.lineTo(pa.h[0] + dx * (1 - 0.18 * M / comp), pa.h[1] + dy * (1 - 0.18 * M / comp)); ctx.stroke();
        ctx.save(); ctx.translate(pa.b[0], pa.b[1]); ctx.rotate(a - Math.PI / 2 + pa.vira);
        // pá quadrada de chapa: o cabo entra no alvado e a lâmina segue reta, com a borda da frente arredondada
        const lb = 0.1 * M, hb = 0.24 * M;
        ctx.fillStyle = 'rgb(70,74,80)';
        ctx.fillRect(-0.025 * M, -hb * 0.62, 0.05 * M, hb * 0.2); // alvado
        const gpa = ctx.createLinearGradient(-lb, 0, lb, 0);
        gpa.addColorStop(0, 'rgb(150,154,160)'); gpa.addColorStop(1, 'rgb(84,88,96)');
        ctx.fillStyle = gpa;
        ctx.beginPath(); ctx.moveTo(-lb, -hb * 0.45); ctx.lineTo(lb, -hb * 0.45); ctx.lineTo(lb, hb * 0.4); ctx.quadraticCurveTo(0, hb * 0.6, -lb, hb * 0.4); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.stroke();
        if (cargaPa > 0.02) { // borra em cima da pá
          ctx.fillStyle = 'rgb(48,42,38)';
          for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(-lb * 0.6 + i * lb * 0.3, hb * (0.05 - 0.08 * Math.sin(i * 2.1)), lb * 0.32 * cargaPa + 0.5, hb * 0.16 * cargaPa + 0.5, i, 0, 6.283); ctx.fill(); }
        }
        ctx.restore();
        if (comPa < 0.5) { // gancho no guarda-corpo
          ctx.strokeStyle = 'rgb(40,42,46)'; ctx.lineWidth = Math.max(1.5, 0.018 * M);
          ctx.beginPath(); ctx.arc(hookPa[0], hookPa[1] - 0.01 * M, 0.03 * M, Math.PI, Math.PI * 2.2); ctx.stroke();
        }
      }
      // despejo: a borra cai da pá dentro da caçamba
      if (emLimpeza && lf > 6.1 && lf < 6.4 && Math.random() < dt * 60) {
        cascas.push({ x: pa.b[0] + (Math.random() - 0.5) * 0.12 * M, y: pa.b[1], vx: (Math.random() - 0.2) * 0.4 * M, vy: -Math.random() * 0.3 * M,
          r: (0.01 + Math.random() * 0.015) * M, v: 1, giro: Math.random() * 6.28, quente: Math.random() < 0.15 ? 0.8 : 0, chao: cacTopo - (0.05 + 0.2 * cacamba) * M * 0.6 });
      }
      // borra raspada: pedaços de casca (alguns ainda em brasa) caindo pela beirada de baixo da janelinha
      if (!parado && raspando > 0.3 && Math.random() < dt * 26 * raspando) {
        cascas.push({
          x: abX + jn.abW * (0.15 + Math.random() * 0.7), y: abY + jn.h, vx: (Math.random() - 0.4) * 0.5 * M, vy: Math.random() * 0.4 * M,
          r: (0.008 + Math.random() * 0.014) * M, v: 1, giro: Math.random() * 6.28, quente: Math.random() < 0.35 ? 1 : 0,
        });
        if (Math.random() < 0.4) faiscas.push({ x: abX + jn.abW * Math.random(), y: abY + jn.h * (0.4 + Math.random() * 0.6), vx: (Math.random() - 0.3) * 120, vy: -(Math.random() * 90), v: 0.2 + Math.random() * 0.25 });
      }
      for (const k of cascas) {
        k.vy += 9.8 * M * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.giro += dt * 6; k.quente = Math.max(0, k.quente - dt * 0.7);
        if (k.chao !== undefined && k.y > k.chao) { k.v = 0; cacamba = Math.min(0.95, cacamba + 0.0025); }
        else if (k.y > piso - k.r) { k.y = piso - k.r; k.vy *= -0.25; k.vx *= 0.5; k.v -= dt * 0.6; }
      }
      for (let i = cascas.length - 1; i >= 0; i--) if (cascas[i].v <= 0) cascas.splice(i, 1);
      for (const k of cascas) {
        ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.giro);
        ctx.globalAlpha = Math.min(1, k.v * 2);
        ctx.fillStyle = k.quente > 0.05 ? cor(misturar([60, 44, 36], [255, 140, 50], k.quente)) : 'rgb(52,44,40)';
        ctx.beginPath(); ctx.moveTo(-k.r, -k.r * 0.4); ctx.lineTo(k.r * 0.3, -k.r * 0.7); ctx.lineTo(k.r, k.r * 0.2); ctx.lineTo(-k.r * 0.2, k.r * 0.6); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      // mãos do soldador: a esquerda no joystick, no botão da solda ou na espátula; a direita na alavanca da
      // portinhola (do lado direito da janelinha) ou segurando a espátula junto do peito
      const naGrade = parado ? 0 : tira(F.gradeFecha0, F.gradeFecha1) + tira(F.gradeAbre0, F.gradeAbre1);
      const naVara = parado ? 1 : suave(F.pega0 - 0.1, F.pega0 + 0.15, fase) * (1 - suave(F.guarda1 - 0.1, F.guarda1 + 0.1, fase));
      const esqVara = kv > 0.85 && (!emLimpeza || lf < 0.35) ? 1 : 0;
      const pontoVara: [number, number] = [G[0] + dir[0] * 0.55 * M, G[1] + dir[1] * 0.55 * M];
      let maoE: [number, number] | null = esqVara ? pontoVara : noBotao > 0.01 ? pn.botao : segura > 0.01 ? manopla : null;
      let alcE = esqVara ? 1 : noBotao > 0.01 ? noBotao : segura;
      let maoD: [number, number] | null = naGrade > 0.01 ? puxador : naVara > 0.01 ? G : null;
      let alcD = naGrade > 0.01 ? naGrade : naVara;
      if (emLimpeza && lf >= 0.35) {
        // esquerda na pá; direita na espátula até pendurá-la, depois ajuda a carregar e despejar a pá
        maoE = pa.h; alcE = lv(1.45, 1.65) * (1 - lv(6.6, 6.85));
        if (lf < 5.35) { maoD = G; alcD = 1; }
        else { maoD = [mix(pa.h[0], pa.b[0], 0.5), mix(pa.h[1], pa.b[1], 0.5)]; alcD = lv(5.4, 5.6) * (1 - lv(6.4, 6.6)); }
      }
      // Na solda voa faísca para todo lado: depois de apertar o botão os dois se afastam da máquina e só voltam
      // quando ela termina de recalcar. O soldador dá uns passos para trás (para perto de quem olha a tela, por isso
      // fica um pouco maior e mais embaixo); o da régua sai de perto da boca da máquina, por onde sai o leque de faíscas.
      const afasta = parado ? 0 : suave(F.botao1, F.garra - 0.05, fase) - suave(F.recalque + 0.15, F.recalque + 0.65, fase);
      const andandoLonge = afasta > 0.02 && afasta < 0.98 ? 1 : 0;
      const escAf = 1 + 0.12 * afasta;
      ctx.save();
      ctx.translate(sxS + 0.3 * M * afasta, piso + (H - piso) * 0.55 * afasta);
      ctx.scale(escAf, escAf);
      ctx.translate(-sxS, -piso);
      desenharOperario(ctx, {
        quem: 'soldador', sx: sxS, piso, Hs, t, mq, parado,
        anda: Math.max(andaS, andandoLonge, andaL), passo: (sxS - posCtrl) / (Hs * 0.13) + afasta * 5,
        maoE, alcE, maoD, alcD, dPeito: kv > 0.6 && !(emLimpeza && lf > 0.4) ? 1 : 0,
        curva: emLimpeza ? curvaL : 0.12 * kv, agacha: agachaL,
        inclina: emLimpeza ? -0.3 * (lv(2.4, 2.7) - lv(4.3, 4.6)) + 0.3 * (lv(5.8, 6.1) - lv(6.3, 6.5)) : -0.35 * Math.max(segura, noBotao) - 0.3 * kv,
        capacete: [150, 156, 162], fase: 0,
      });
      ctx.restore();

      // ---------- o segundo operário: a régua na emenda que acabou de sair da Schlatter ----------
      // só precisa sair de perto quando a estação fica colada na máquina (no celular)
      const recuaR = d1 < 4.5 * M ? 1.6 * M : 0;
      const sxR = xR + 0.04 * M - recuaR * afasta;
      const HsR = 1.55 * M; // o da régua é mais baixo que o soldador
      if (sxR - 0.7 * M > 0) {
        const r = parado ? 1.6 : fase - F.regua0;
        const ergue = suave(0, 0.5, r) * (1 - suave(2.8, 3.3, r)); // 0 em pé do lado dele, 1 deitada sobre o boleto
        const desce = suave(0.45, 0.8, r) * (1 - suave(2.65, 2.95, r));
        const mira = suave(0.9, 1.35, r) * (1 - suave(2.3, 2.7, r)); // inclina um pouco e olha ao longo da régua (sem agachar)
        const yBol = topo - R * 0.06;
        const esp = Math.max(2, 0.035 * M);
        const yDeit = yBol - esp / 2 - 0.25 * M * (1 - desce);
        const ladoX = sxR + 0.17 * HsR;
        const a0: [number, number] = [mix(ladoX, xR - 0.5 * M, ergue), mix(piso - 0.02 * M, yDeit, ergue)];
        const a1: [number, number] = [mix(ladoX, xR + 0.5 * M, ergue), mix(piso - 1.0 * M, yDeit, ergue)];
        ctx.lineCap = 'butt';
        ctx.strokeStyle = 'rgb(46,48,54)'; ctx.lineWidth = esp + 1.5;
        ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke();
        const gR = ctx.createLinearGradient(a0[0], a0[1] - esp, a0[0], a0[1] + esp);
        gR.addColorStop(0, 'rgb(214,218,224)'); gR.addColorStop(1, 'rgb(118,122,130)');
        ctx.strokeStyle = gR; ctx.lineWidth = esp;
        ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke();
        ctx.lineCap = 'round';
        const mRegE: [number, number] = [xR - 0.24 * M, yDeit - esp * 0.3];
        const mRegD: [number, number] = [mix(a1[0], xR + 0.26 * M, ergue), mix(a1[1] + 0.03 * M, yDeit - esp * 0.3, ergue)];
        desenharOperario(ctx, {
          quem: 'regua', sx: sxR, piso, Hs: HsR, t, mq, parado,
          anda: recuaR > 0 ? andandoLonge : 0, passo: afasta * 7,
          maoE: mRegE, alcE: ergue, maoD: mRegD, alcD: 1, dPeito: 0,
          curva: 0.12 * ergue + 0.22 * mira, agacha: 0, inclina: -0.25 * mira,
          capacete: [196, 44, 38], fase: 1.7,
        });
      }

      // a luz da solda vaza pela janela e ilumina o chão, a porta e o soldador
      if (forcaCentelha > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(xm, topo + R, 0, xm, topo + R, 2.4 * M);
        g.addColorStop(0, `rgba(255,170,80,${0.14 * forcaCentelha})`);
        g.addColorStop(0.5, `rgba(255,140,60,${0.05 * forcaCentelha})`);
        g.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = g;
        ctx.fillRect(xm - 2.4 * M, topo - 1.6 * M, 4.8 * M, piso - topo + 2.4 * M);
        ctx.restore();
      }
    }

    // solda do logo (junto com a primeira emenda do trilho)
    if (!parado && !soldouLogo && t >= SOLDA) {
      soldouLogo = true;
      const n0 = faiscas.length;
      soldarLogo(cv, faiscas);
      // as faíscas do logo vêm em coordenadas da tela: com a câmera aproximada, leva para as da cena
      for (let i = n0; i < faiscas.length; i++) {
        const f = faiscas[i];
        if (camera) {
          f.x = camera.fx + (f.x - camera.ax) / camera.Z; f.y = camera.fy + (f.y - camera.ay) / camera.Z;
          f.vx /= camera.Z; f.vy /= camera.Z;
        } else { f.x += camX; f.y += offY; }
      }
    }
    if (faiscas.length) desenharFaiscas(ctx, faiscas, dt, H, piso + 0.02 * M);

    ctx.restore(); // mundo (câmera do passeio)
    ctx.restore(); // câmera da abertura ou rolagem
    H = Htela;
    // galpão escuro no começo da abertura: clareia conforme as luzes acendem
    if (cinema) {
      const breu = 0.78 * (1 - suave(0.15, 1.4, t));
      if (breu > 0) { ctx.fillStyle = `rgba(0,0,0,${breu})`; ctx.fillRect(0, 0, W, H); }
    }

    // vinheta suave e saída do escuro
    const v = ctx.createRadialGradient(xc, H * 0.45, Math.min(W, H) * 0.3, xc, H * 0.5, Math.max(W, H) * 0.8);
    // no pátio do TLS (sol aberto) a vinheta quase some
    const sol = tour ? Math.min(1, Math.max(0, (xm - 80 * M - camX) / Wv)) : 0;
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, escuro ? `rgba(0,0,0,${0.45 * (1 - 0.85 * sol)})` : 'rgba(40,50,70,.12)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    const cortina = parado ? 0 : 1 - suave(0, completa ? 0.7 : 0.3, t);
    if (cortina > 0) { ctx.fillStyle = cor(pal.ceuTopo, cortina); ctx.fillRect(0, 0, W, H); }
  });
  const parar = typeof controle === 'function' ? controle : controle.parar;
  return () => {
    parar();
    if (cinema) {
      window.removeEventListener('pointerdown', pular);
      window.removeEventListener('keydown', pular);
      encerrarIntro();
    }
  };
}
