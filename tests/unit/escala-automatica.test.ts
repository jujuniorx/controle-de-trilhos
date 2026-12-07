import { describe, expect, it } from 'vitest';
import { montarHistorico, montarMes, rodizioResponsaveis, somarAoHistorico, sugerirMes } from '@/lib/usina/escala';

// Escala de dezembro/2026 como está gravada (uma linha por semana, de segunda a domingo).
const sem = (dias: Record<string, string>, responsavel: string) =>
  JSON.stringify({ v: 2, dias: Object.fromEntries(Object.entries(dias).map(([k, v]) => [k, v.split('').map((c) => (c === '.' ? '' : c))])), responsavel });
const DEZEMBRO: Record<string, string> = {
  '2026-11-30': sem({ CW01: '.OOOFFF', CW02: '.OOOFFF', CW03: '.OOOOFF', E40: '.OOODFF', E42: '.OOODFF', E46: '.OOODFF', ALECIO: '.OOOOOO', REGINALDO: '.OODFFF', JEAN: '.OODFFF' }, 'Marcelo'),
  '2026-12-07': sem({ CW01: 'FDCOOOO', CW02: 'FDCOOFF', CW03: 'OOCOOFF', E40: 'DOCODFF', E42: 'DOCODFF', E46: 'DOCODFF', ALECIO: 'OOCODFF', REGINALDO: 'DOCODFF', JEAN: 'DOCODFF' }, 'Higor'),
  '2026-12-14': sem({ CW01: 'OOODFFF', CW02: 'FDOOOOO', CW03: 'OOOOOFF', E40: 'DOOODFF', E42: 'DOOODFF', E46: 'DOOODFF', ALECIO: 'FDOOOOO', REGINALDO: 'FDOOOOO', JEAN: 'FDOOOOO' }, 'Daniel'),
  '2026-12-21': sem({ CW01: 'FDOOOOO', CW02: 'OOODFFF', CW03: 'OOOOOFF', E40: 'DOOODFF', E42: 'DOOODFF', E46: 'DOOODFF', ALECIO: 'OOOODFF', REGINALDO: 'OOOODFF', JEAN: 'OOOODFF' }, 'Marcelo'),
  '2026-12-28': sem({ CW01: 'OOOD...', CW02: 'FDOO...', CW03: 'OOOF...', E40: 'DOOO...', E42: 'DOOO...', E46: 'DOOO...', ALECIO: 'FDOO...', REGINALDO: 'FDOO...', JEAN: 'FDOO...' }, ''),
};

const linha = (c: Record<string, string> | undefined, dias: string[]) => dias.map((d) => c?.[d] || '.').join('');
const janeiro = () => {
  const escala = montarMes('2027-01', DEZEMBRO);
  return { escala, s: sugerirMes(escala, montarHistorico(DEZEMBRO)) };
};

describe('escala automática', () => {
  it('janeiro continua o ritmo de dezembro: cada dia repete o de 2 semanas antes', () => {
    const { escala, s } = janeiro();
    const sem1 = escala.dias.slice(0, 3); // sex 1, sáb 2, dom 3
    const sem2 = escala.dias.slice(3, 10); // seg 4 a dom 10
    // CW01 está na semana de folga (como 18 a 20/12) e CW02 na de trabalho.
    expect(linha(s.celulas.CW01, sem1)).toBe('FFF');
    expect(linha(s.celulas.CW02, sem1)).toBe('OOO');
    expect(linha(s.celulas.E40, sem2)).toBe('DOOODFF');
    expect(linha(s.celulas.CW03, sem2)).toBe('OOOOOFF');
    // Geração: 4 a 10/1 repete 21 a 27/12.
    expect(linha(s.celulas.ALECIO, sem2)).toBe('OOOODFF');
    expect(linha(s.celulas.CW01, sem2)).toBe('FDOOOOO');
    expect(linha(s.celulas.CW02, sem2)).toBe('OOODFFF');
  });

  it('o mês inteiro fica preenchido', () => {
    const { escala, s } = janeiro();
    expect(s.dias).toBe(escala.dias.length * 9);
  });

  it('confraternização não se repete: no lugar dela vale o dia de 4 semanas antes', () => {
    // Dezembro salvo só até o dia 13: o dia 23 cai sobre 9/12 (Confraternização) e pula para 25/11 (Operação).
    const ate13 = { '2026-11-23': sem({ E40: 'DOOODFF' }, ''), '2026-11-30': DEZEMBRO['2026-11-30'], '2026-12-07': DEZEMBRO['2026-12-07'] };
    const escala = montarMes('2026-12', ate13);
    const s = sugerirMes(escala, montarHistorico(ate13));
    expect(s.celulas.E40?.['2026-12-23']).toBe('O');
    expect(s.celulas.E40?.['2026-12-09']).toBeUndefined(); // dia já marcado não muda
  });

  it('não mexe no que já está marcado', () => {
    const comFeriado = { ...DEZEMBRO, '2027-01-04': sem({ CW01: 'M......' }, '') };
    const escala = montarMes('2027-01', comFeriado);
    const s = sugerirMes(escala, montarHistorico(comFeriado));
    expect(s.celulas.CW01?.['2027-01-04']).toBeUndefined();
    expect(s.celulas.CW01?.['2027-01-05']).toBe('D');
  });

  it('responsáveis seguem o rodízio de 3: Marcelo, Higor, Daniel', () => {
    expect(rodizioResponsaveis({ '2026-12-05': 'Marcelo', '2026-12-12': 'Higor', '2026-12-19': 'Daniel', '2026-12-26': 'Marcelo' })).toBe(3);
    const { s } = janeiro();
    expect(s.responsaveis).toEqual({ '2027-01-02': 'Higor', '2027-01-09': 'Daniel', '2027-01-16': 'Marcelo', '2027-01-23': 'Higor', '2027-01-30': 'Daniel' });
  });

  it('sem nada para conferir não inventa rodízio', () => {
    expect(rodizioResponsaveis({ '2026-12-05': 'Marcelo' })).toBeNull();
  });

  it('fevereiro continua de janeiro sugerido', () => {
    const j = janeiro();
    const h = somarAoHistorico(montarHistorico(DEZEMBRO), j.s);
    const fev = montarMes('2027-02', DEZEMBRO);
    const s = sugerirMes(fev, h);
    expect(s.dias).toBe(fev.dias.length * 9);
    expect(s.celulas.E40?.['2027-02-01']).toBe('D'); // segunda
  });
});
