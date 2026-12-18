import { describe, expect, it } from 'vitest';
import {
  chaveDePeca,
  contarProblemas,
  cruzouOMinimo,
  estadoReserva,
  formatarDuracao,
  janelaDoMes,
  tempoParado,
} from '@/lib/domain/manutencaoExtras';

const t = (s: string) => new Date(s);
const H = 3600000;

describe('tempo parado (horas corridas)', () => {
  const de = t('2026-12-01T03:00:00Z');
  const ate = t('2027-01-01T03:00:00Z');
  const agora = t('2026-12-18T12:00:00Z');

  it('soma defeitos separados', () => {
    expect(tempoParado([{ inicio: t('2026-12-02T10:00:00Z'), fim: t('2026-12-02T14:00:00Z') }, { inicio: t('2026-12-05T10:00:00Z'), fim: t('2026-12-05T11:00:00Z') }], de, ate, agora)).toBe(5 * H);
  });

  it('dois defeitos parados ao mesmo tempo contam uma vez', () => {
    expect(tempoParado([{ inicio: t('2026-12-02T10:00:00Z'), fim: t('2026-12-02T14:00:00Z') }, { inicio: t('2026-12-02T12:00:00Z'), fim: t('2026-12-02T16:00:00Z') }], de, ate, agora)).toBe(6 * H);
  });

  it('defeito ainda aberto conta até agora, e o que começou no mês anterior só a partir do dia 1', () => {
    expect(tempoParado([{ inicio: t('2026-12-18T10:00:00Z'), fim: null }], de, ate, agora)).toBe(2 * H);
    expect(tempoParado([{ inicio: t('2026-11-30T03:00:00Z'), fim: t('2026-12-01T05:00:00Z') }], de, ate, agora)).toBe(2 * H);
  });

  it('formata a duração', () => {
    expect(formatarDuracao(0)).toBe('—');
    expect(formatarDuracao(35 * 60000)).toBe('35 min');
    expect(formatarDuracao(5 * H + 20 * 60000)).toBe('5h 20min');
    expect(formatarDuracao(28 * H)).toBe('1d 4h');
    expect(formatarDuracao(48 * H)).toBe('2d');
  });

  it('janela do mês em São Paulo', () => {
    const j = janelaDoMes('2026-12-18');
    expect(j.de.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(j.ate.toISOString()).toBe('2027-01-01T03:00:00.000Z');
    expect(j.nome).toBe('dezembro');
  });
});

describe('peças reserva', () => {
  it('situação pelo saldo e pelo mínimo', () => {
    expect(estadoReserva(0, 2)).toBe('ZERADA');
    expect(estadoReserva(1, 2)).toBe('ABAIXO');
    expect(estadoReserva(2, 2)).toBe('NO_MINIMO');
    expect(estadoReserva(5, 2)).toBe('OK');
    expect(estadoReserva(0, 0)).toBe('OK');
  });

  it('compara nomes sem acento nem maiúscula', () => {
    expect(chaveDePeca('  Óleo  Hidráulico ')).toBe(chaveDePeca('oleo hidraulico'));
  });

  it('avisa só quando cruza o mínimo', () => {
    expect(cruzouOMinimo(3, 1, 2)).toBe(true);
    expect(cruzouOMinimo(2, 1, 2)).toBe(true);
    expect(cruzouOMinimo(1, 0, 2)).toBe(false);
    expect(cruzouOMinimo(5, 3, 2)).toBe(false);
  });
});

describe('checklist', () => {
  it('conta só as respostas "Tem problema"', () => {
    expect(
      contarProblemas([
        { tipo: 'OK_PROBLEMA', valor: 'PROBLEMA' },
        { tipo: 'OK_PROBLEMA', valor: 'OK' },
        { tipo: 'TEXTO', valor: 'PROBLEMA' },
      ]),
    ).toBe(1);
  });
});
