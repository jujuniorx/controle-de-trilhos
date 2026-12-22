import { describe, it, expect } from 'vitest';
import { festaDe, noiteDeFesta } from '@/components/ui/cenaSaudacao';

describe('enfeites da saudação', () => {
  it('duram a semana em volta da data, não só o feriado', () => {
    const casos: [string, string | null][] = [
      ['2026-12-14', null], ['2026-12-15', 'natal'], ['2026-12-26', 'natal'], ['2026-12-27', 'ano-novo'], ['2026-12-31', 'ano-novo'],
      ['2027-01-01', 'ano-novo'], ['2027-01-05', 'ano-novo'], ['2027-01-06', null],
      ['2027-04-22', null], ['2027-04-23', 'ferroviario'], ['2027-04-30', 'ferroviario'], ['2027-05-01', null], ['', null],
    ];
    for (const [dia, festa] of casos) expect(festaDe(dia), dia).toBe(festa);
  });
  it('a cena só anoitece na abertura: na maria-fumaça do Natal e nos fogos do Ano-Novo', () => {
    expect(noiteDeFesta(3, '2026-12-22')).toBe(true);
    expect(noiteDeFesta(15, '2026-12-22')).toBe(false);
    expect(noiteDeFesta(3, '2026-12-28')).toBe(true);
    expect(noiteDeFesta(11, '2026-12-28')).toBe(false);
    expect(noiteDeFesta(3, '2027-01-20')).toBe(false);
  });
});
