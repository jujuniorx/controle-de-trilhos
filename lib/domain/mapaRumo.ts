// Mapa da Rumo em pedaços (dados/mapa-rumo/<nível>/<coluna>_<linha>.webp): o nível 0 é o mais nítido e cada nível
// seguinte tem metade do tamanho. A tela mostra o nível certo para o zoom e só pede os pedaços que aparecem.
// As contas ficam em pixels do nível 0.

import { MAPA_RUMO } from '@/lib/dados/posicoesMapa';

/** Zoom e deslocamento da tela: s = pixels de tela por pixel do nível 0. */
export type VistaMapa = { s: number; tx: number; ty: number };
export type Pedaco = { col: number; lin: number; x: number; y: number; lado: number };

const PT_PARA_PX0 = MAPA_RUMO.dpiMaximo / 72;

/** Tamanho em pixels de cada nível, igual ao que o pdftoppm gerou. */
export function tamanhoDoNivel(nivel: number): { w: number; h: number } {
  const k = PT_PARA_PX0 / 2 ** nivel;
  return { w: Math.ceil(MAPA_RUMO.largura * k), h: Math.ceil(MAPA_RUMO.altura * k) };
}

/** Ponto do PDF (posição da estação) em pixels do nível 0. */
export function pontoNoMapa([x, y]: readonly [number, number]): { x: number; y: number } {
  return { x: x * PT_PARA_PX0, y: y * PT_PARA_PX0 };
}

/** O nível menos nítido que ainda não precisa esticar a imagem no zoom atual. */
export function nivelDoZoom(s: number): number {
  return Math.min(MAPA_RUMO.niveis - 1, Math.max(0, Math.floor(Math.log2(1 / s))));
}

export function pedacosVisiveis(v: VistaMapa, largura: number, altura: number): { nivel: number; pedacos: Pedaco[] } {
  const nivel = nivelDoZoom(v.s);
  const f = 2 ** nivel;
  const lado = MAPA_RUMO.pedaco * f;
  const { w, h } = tamanhoDoNivel(nivel);
  const ultimaCol = Math.ceil(w / MAPA_RUMO.pedaco) - 1;
  const ultimaLin = Math.ceil(h / MAPA_RUMO.pedaco) - 1;
  const c0 = Math.max(0, Math.floor(-v.tx / v.s / lado));
  const c1 = Math.min(ultimaCol, Math.floor((largura - v.tx) / v.s / lado));
  const l0 = Math.max(0, Math.floor(-v.ty / v.s / lado));
  const l1 = Math.min(ultimaLin, Math.floor((altura - v.ty) / v.s / lado));
  const pedacos: Pedaco[] = [];
  for (let lin = l0; lin <= l1; lin++) for (let col = c0; col <= c1; col++) pedacos.push({ col, lin, x: col * lado, y: lin * lado, lado });
  return { nivel, pedacos };
}
