import { describe, it, expect } from 'vitest';
import { semanasDoMes, lerSemana, gravarSemana, montarMes, lerMudanca, aplicarNaSemana, outroMes, contarDia } from '@/lib/usina/escala';

describe('escala do mês', () => {
  it('lista as segundas das semanas que tocam o mês', () => {
    expect(semanasDoMes('2026-12')).toEqual(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
    expect(outroMes('2026-12', 1)).toBe('2027-01');
    expect(outroMes('2026-01', -1)).toBe('2025-12');
  });

  it('grava e lê uma semana no formato novo', () => {
    const s = lerSemana(null, '2026-12-07');
    s.celulas.CW01 = { '2026-12-07': 'D', '2026-12-09': 'C' };
    s.responsavel = 'Higor';
    const lida = lerSemana(gravarSemana(s), '2026-12-07');
    expect(lida.celulas.CW01).toEqual({ '2026-12-07': 'D', '2026-12-09': 'C' });
    expect(lida.responsavel).toBe('Higor');
  });

  it('converte a semana salva no formato antigo', () => {
    const antigo = JSON.stringify({
      v: 1,
      plantao: ['', '', '', '', '', 'MARCELO', 'MARCELO'],
      linhas: { E17: [{ status: 'PRUMO' }, { status: 'FOLGA' }, { status: 'DESL.' }, { status: '-' }], BRUNO: [{ status: 'OK' }] },
    });
    const s = lerSemana(antigo, '2026-10-19');
    expect(s.celulas.CW01).toEqual({ '2026-10-19': 'O', '2026-10-20': 'F', '2026-10-21': 'D' });
    expect(s.celulas.BRUNO).toBeUndefined();
    expect(s.responsavel).toBe('MARCELO');
  });

  it('salvar um mês não apaga os dias do outro mês na mesma semana', () => {
    const semana = lerSemana(null, '2026-11-30');
    semana.celulas.E40 = { '2026-11-30': 'F', '2026-12-01': 'F' };
    const texto = gravarSemana(semana);
    const m = lerMudanca('2026-12', { celulas: { E40: { '2026-12-01': 'O', '2026-11-30': 'D', '2026-12-02': 'X' } }, responsaveis: { '2026-12-05': ' Marcelo ' } });
    const novo = lerSemana(aplicarNaSemana('2026-12', '2026-11-30', texto, m), '2026-11-30');
    expect(novo.celulas.E40).toEqual({ '2026-11-30': 'F', '2026-12-01': 'O' });
    expect(novo.responsavel).toBe('Marcelo');
  });

  it('monta o mês a partir das semanas e conta o dia', () => {
    const s = lerSemana(null, '2026-12-07');
    s.celulas.CW01 = { '2026-12-09': 'C' };
    s.celulas.CW02 = { '2026-12-09': 'C' };
    s.responsavel = 'Higor';
    const mes = montarMes('2026-12', { '2026-12-07': gravarSemana(s) });
    expect(mes.dias).toHaveLength(31);
    expect(mes.celulas.CW01['2026-12-09']).toBe('C');
    expect(mes.responsaveis).toEqual({ '2026-12-12': 'Higor' });
    expect(contarDia(mes.celulas, '2026-12-09').C).toBe(2);
  });
});
