import { describe, it, expect } from 'vitest';
import { PERFIS_ESCOLHA_PATIO, pedeUicGb, perfilDoGrupo } from '@/lib/domain/perfil';

describe('perfil 60 no Pátio', () => {
  it('lista do Pátio mostra TR60 e não UIC 60 nem GB 60', () => {
    expect(PERFIS_ESCOLHA_PATIO).toContain('TR60');
    expect(PERFIS_ESCOLHA_PATIO).not.toContain('UIC60');
    expect(PERFIS_ESCOLHA_PATIO).not.toContain('GB60');
  });

  it('pede UIC ou GB só no reemprego G1 do 60', () => {
    expect(pedeUicGb('TR60', 'REEMPREGO', 'G1')).toBe(true);
    expect(pedeUicGb('UIC60', 'REEMPREGO', 'G1')).toBe(true);
    expect(pedeUicGb('TR60', 'REEMPREGO', 'G2')).toBe(false);
    expect(pedeUicGb('TR60', 'REEMPREGO', 'G3')).toBe(false);
    expect(pedeUicGb('TR60', 'SUCATA', undefined)).toBe(false);
    expect(pedeUicGb('TR60', 'NOVO', undefined)).toBe(false);
    expect(pedeUicGb('TR68', 'REEMPREGO', 'G1')).toBe(false);
  });

  it('fora do G1 o 60 vira TR60; no G1 mantém a escolha', () => {
    expect(perfilDoGrupo('UIC60', 'REEMPREGO', 'G2')).toBe('TR60');
    expect(perfilDoGrupo('GB60', 'SUCATA', undefined)).toBe('TR60');
    expect(perfilDoGrupo('UIC60', 'NOVO', undefined)).toBe('TR60');
    expect(perfilDoGrupo('GB60', 'REEMPREGO', 'G1')).toBe('GB60');
    expect(perfilDoGrupo('TR60', 'REEMPREGO', 'G1')).toBe('TR60');
    expect(perfilDoGrupo('TR68', 'REEMPREGO', 'G2')).toBe('TR68');
  });
});
