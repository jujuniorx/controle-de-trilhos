import { describe, expect, it } from 'vitest';
import { nivelDoZoom, pedacosVisiveis, tamanhoDoNivel } from '@/lib/domain/mapaRumo';

describe('pedaços do mapa da Rumo', () => {
  it('o nível 0 é o mais nítido; cada nível tem metade do tamanho', () => {
    expect(tamanhoDoNivel(0)).toEqual({ w: 7285, h: 10298 });
    expect(tamanhoDoNivel(1)).toEqual({ w: 3643, h: 5149 });
    expect(tamanhoDoNivel(3)).toEqual({ w: 911, h: 1288 });
  });

  it('escolhe o nível que não precisa esticar a imagem', () => {
    expect(nivelDoZoom(1)).toBe(0);
    expect(nivelDoZoom(2)).toBe(0);
    expect(nivelDoZoom(0.5)).toBe(1);
    expect(nivelDoZoom(0.3)).toBe(1);
    expect(nivelDoZoom(0.2)).toBe(2);
    expect(nivelDoZoom(0.01)).toBe(3);
  });

  it('só pede os pedaços que aparecem na tela', () => {
    // Zoom 1 (nível 0), tela 1000x600 no canto de cima: colunas 0–1, linhas 0–1.
    const p = pedacosVisiveis({ s: 1, tx: 0, ty: 0 }, 1000, 600);
    expect(p.nivel).toBe(0);
    expect(p.pedacos.map((q) => `${q.col}_${q.lin}`).sort()).toEqual(['0_0', '0_1', '1_0', '1_1']);
    expect(p.pedacos[0]).toMatchObject({ x: 0, y: 0, lado: 512 });
  });

  it('não pede pedaço fora do mapa', () => {
    const p = pedacosVisiveis({ s: 1, tx: -7000, ty: -10000 }, 1000, 600);
    expect(p.pedacos.every((q) => q.col <= 14 && q.lin <= 20)).toBe(true);
    expect(pedacosVisiveis({ s: 1, tx: 5000, ty: 0 }, 1000, 600).pedacos).toEqual([]);
  });

  it('no nível 2 cada pedaço cobre 2048 px do nível 0', () => {
    const p = pedacosVisiveis({ s: 0.2, tx: 0, ty: 0 }, 1000, 600);
    expect(p.nivel).toBe(2);
    expect(p.pedacos.find((q) => q.col === 1 && q.lin === 0)).toMatchObject({ x: 2048, y: 0, lado: 2048 });
  });
});
