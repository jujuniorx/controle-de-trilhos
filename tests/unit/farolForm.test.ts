import { describe, expect, it } from 'vitest';
import { somaDosCampos } from '@/lib/farolForm';

describe('soma do formulário da produção', () => {
  it('soma soldas e cortes de todas as horas, vazio e texto valem 0', () => {
    expect(somaDosCampos([
      ['soldas_07:00', '9'], ['cortes_07:00', '1'],
      ['soldas_08:00', ''], ['cortes_08:00', 'x'],
      ['soldas_09:00', ' 6 '], ['soldador', '12'], ['troca_perfil_09:00', '68'],
    ])).toBe(16);
  });
  it('ignora negativos e decimais quebrados', () => {
    expect(somaDosCampos([['soldas_10:00', '-3'], ['cortes_10:00', '2.7']])).toBe(2);
  });
});
