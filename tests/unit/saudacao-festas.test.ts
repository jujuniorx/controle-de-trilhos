import { describe, it, expect } from 'vitest';
import { festaDe, noiteDoVapor } from '@/components/ui/cenaSaudacao';

describe('enfeites da saudação', () => {
  it('duram a semana em volta da data, não só o feriado', () => {
    const casos: [string, string | null][] = [
      ['2026-12-14', null], ['2026-12-15', 'natal'], ['2026-12-26', 'natal'], ['2026-12-27', 'ano-novo'], ['2026-12-31', 'ano-novo'],
      ['2027-01-01', 'ano-novo'], ['2027-01-05', 'ano-novo'], ['2027-01-06', null],
      ['2027-04-22', null], ['2027-04-23', 'ferroviario'], ['2027-04-30', 'ferroviario'], ['2027-05-01', null], ['', null],
    ];
    for (const [dia, festa] of casos) expect(festaDe(dia), dia).toBe(festa);
  });
  it('a maria-fumaça só escurece a cena no Natal, enquanto passa', () => {
    expect(noiteDoVapor(3, '2026-12-22')).toBe(true);
    expect(noiteDoVapor(15, '2026-12-22')).toBe(false);
    expect(noiteDoVapor(3, '2026-12-28')).toBe(false);
  });
});
