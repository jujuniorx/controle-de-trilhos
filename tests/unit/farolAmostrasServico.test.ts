import { describe, expect, it } from 'vitest';
import { montarFarol } from '@/lib/domain/farolAmostras';

describe('montar farol', () => {
  it('parte de 66.656 com os alvos abertos', () => {
    const f = montarFarol({ contadorInicial: 66656, somaAteOntem: 0, hojeSalvo: 0, alvosAbertos: { S020: 66707, S150: 66907 }, diasRecentes: [{ total: 40 }, { total: 60 }] });
    expect(f.contadorAteOntem).toBe(66656);
    expect(f.series.map((s) => s.faltam)).toEqual([51, 251]);
    expect(f.series[0].diasEstimados).toBe(2);
  });
  it('o salvo de hoje fica separado do contador até ontem', () => {
    const f = montarFarol({ contadorInicial: 66656, somaAteOntem: 30, hojeSalvo: 21, alvosAbertos: { S020: 66707, S150: 66907 }, diasRecentes: [] });
    expect(f.contadorAteOntem).toBe(66686);
    expect(f.hojeSalvo).toBe(21);
    expect(f.series[0].faixa).toBe('agora');
    expect(f.series[0].diasEstimados).toBe(0);
    expect(f.series[1].diasEstimados).toBeNull();
  });
});
