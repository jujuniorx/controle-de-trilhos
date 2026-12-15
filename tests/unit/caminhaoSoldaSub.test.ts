import { describe, it, expect } from 'vitest';
import { localComSub } from '@/lib/domain/caminhaoSolda';

describe('local do caminhão de solda com o sub', () => {
  it('junta local e sub', () => {
    expect(localComSub('ZRX', '170')).toBe('ZRX · Sub 170');
  });
  it('não repete a palavra Sub se já vier escrita', () => {
    expect(localComSub('ZRX', 'Sub 170')).toBe('ZRX · Sub 170');
    expect(localComSub('ZRX', 'sub170')).toBe('ZRX · Sub 170');
  });
  it('sem sub, fica só o local; sem local, nada', () => {
    expect(localComSub('ZRX', null)).toBe('ZRX');
    expect(localComSub('ZRX', '  ')).toBe('ZRX');
    expect(localComSub(null, '170')).toBeNull();
    expect(localComSub('  ', '170')).toBeNull();
  });
});
