import { describe, expect, it } from 'vitest';
import { HORAS_TURNO, soldasPorHora, type DiaSoldas } from '@/lib/domain/soldasPorHora';

const dias: DiaSoldas[] = [
  { data: '2026-01-05', soldas: 45, horas: { 7: 1, 8: 8 } }, // segunda
  { data: '2026-01-09', soldas: 16, horas: null }, // sexta, sem hora a hora
  { data: '2026-01-10', soldas: 20, horas: { 7: 20 } }, // sábado
  { data: '2026-02-02', soldas: 0, horas: null },
  { data: '2026-02-06', soldas: 8, horas: { 8: 8 } }, // sexta
];
const todas = { mes: 0, por: 'mes' as const, horas: HORAS_TURNO };

describe('soldas por hora', () => {
  it('usa o total do dia com todas as horas, só em dia útil com solda', () => {
    const r = soldasPorHora(dias, todas);
    expect(r.soldas).toBe(69);
    expect(r.dias).toBe(3);
    expect(r.porHora).toBeCloseTo(69 / 25);
    expect(r.barras.map((b) => b.rotulo)).toEqual(['Jan', 'Fev']);
  });

  it('agrupa por semana e por dia dentro do mês', () => {
    expect(soldasPorHora(dias, { ...todas, mes: 1, por: 'semana' }).barras.map((b) => b.rotulo)).toEqual(['05/01']);
    expect(soldasPorHora(dias, { ...todas, mes: 1, por: 'dia' }).barras.map((b) => b.rotulo)).toEqual(['05/01', '09/01']);
  });

  it('escolhendo horas, deixa de fora o dia sem hora a hora', () => {
    const r = soldasPorHora(dias, { ...todas, horas: [8] });
    expect(r.usaHoraAHora).toBe(true);
    expect(r.dias).toBe(2);
    expect(r.porHora).toBe(8);
  });

  it('não conta a hora das 16h na sexta sem solda', () => {
    const r = soldasPorHora(dias, { ...todas, por: 'hora', horas: [16] });
    expect(r.barras[0]?.dias).toBe(1);
  });
});
