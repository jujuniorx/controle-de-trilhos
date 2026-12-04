import { describe, it, expect } from 'vitest';
import { afastarRotulos, diaDoPontoNoMes, escalaDoEixo, hojeSaoPaulo } from '@/lib/domain/curvaAno';

describe('diaDoPontoNoMes', () => {
  it('mês passado vai até o último dia, o mês atual até hoje, o futuro não aparece', () => {
    expect(diaDoPontoNoMes(2026, 11, '2026-12-04')).toBe(30);
    expect(diaDoPontoNoMes(2026, 12, '2026-12-04')).toBe(4);
    expect(diaDoPontoNoMes(2026, 12, '2026-11-20')).toBeNull();
    expect(diaDoPontoNoMes(2025, 12, '2026-12-04')).toBe(31);
  });
});

describe('hojeSaoPaulo', () => {
  it('usa o dia de São Paulo, não o de UTC', () => {
    expect(hojeSaoPaulo(new Date('2026-12-05T01:30:00Z'))).toBe('2026-12-04');
  });
});

describe('escalaDoEixo', () => {
  it('cabe o real quando ele passa da meta', () => {
    const { topo } = escalaDoEixo(518, 560);
    expect(topo).toBeGreaterThanOrEqual(560);
  });
});

describe('afastarRotulos', () => {
  it('separa dois rótulos que ficariam um por cima do outro', () => {
    const [meta, real] = afastarRotulos(
      [
        { x: 1100, y: 80, ancora: 'end', texto: 'Meta 518', tamanho: 17 },
        { x: 1085, y: 86, ancora: 'end', texto: '507', tamanho: 18 },
      ],
      { yMin: 40, yMax: 400 },
    );
    expect(meta.y).toBe(80);
    expect(Math.abs(real.y - meta.y)).toBeGreaterThanOrEqual(18);
  });

  it('não mexe em rótulos longe um do outro', () => {
    const [, b] = afastarRotulos(
      [
        { x: 1100, y: 80, ancora: 'end', texto: 'Meta 518', tamanho: 17 },
        { x: 500, y: 300, ancora: 'end', texto: '200', tamanho: 18 },
      ],
      { yMin: 40, yMax: 400 },
    );
    expect(b.y).toBe(300);
  });
});
