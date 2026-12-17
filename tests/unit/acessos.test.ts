import { describe, expect, it } from 'vitest';
import { areaInicial, limparExtras, papelNaManutencao, podeEntrar } from '@/lib/domain/acessos';

describe('acessos por setor', () => {
  it('cada conta entra só no próprio setor', () => {
    expect(podeEntrar('ADMIN', [], 'ADMIN')).toBe(true);
    expect(podeEntrar('ADMIN', [], 'MANUTENCAO')).toBe(false);
    expect(podeEntrar('ADMIN', [], 'PORTARIA')).toBe(false);
    expect(podeEntrar('PORTARIA', [], 'PORTARIA')).toBe(true);
    expect(podeEntrar('PORTARIA', [], 'ADMIN')).toBe(false);
    expect(podeEntrar('MANUTENCAO', [], 'MANUTENCAO')).toBe(true);
    expect(podeEntrar('MANUTENCAO', [], 'ADMIN')).toBe(false);
    expect(podeEntrar('MANUTENCAO', [], 'PORTARIA')).toBe(false);
    expect(podeEntrar('TRILHEIRO', [], 'MANUTENCAO')).toBe(true);
    expect(podeEntrar('TRILHEIRO', [], 'ADMIN')).toBe(false);
  });

  it('administrativo com acesso extra à manutenção atende os defeitos', () => {
    expect(podeEntrar('ADMIN', ['MANUTENCAO'], 'MANUTENCAO')).toBe(true);
    expect(papelNaManutencao('ADMIN', ['MANUTENCAO'])).toBe('ADMIN');
  });

  it('manutenção com acesso extra ao Administrativo entra nos dois', () => {
    expect(podeEntrar('MANUTENCAO', ['ADMIN'], 'ADMIN')).toBe(true);
    expect(podeEntrar('MANUTENCAO', [], 'ADMIN')).toBe(false);
    expect(papelNaManutencao('MANUTENCAO', ['ADMIN'])).toBe('MANUTENCAO');
    expect(podeEntrar('TRILHEIRO', ['ADMIN'], 'MANUTENCAO')).toBe(true);
  });

  it('equipe do trilheiro com acesso de manutenção também atende', () => {
    expect(papelNaManutencao('TRILHEIRO', ['MANUTENCAO'])).toBe('MANUTENCAO');
    expect(papelNaManutencao('TRILHEIRO', [])).toBe('TRILHEIRO');
  });

  it('a Portaria só entra em outra área com acesso extra', () => {
    expect(podeEntrar('PORTARIA', [], 'MANUTENCAO')).toBe(false);
    expect(podeEntrar('PORTARIA', [], 'ADMIN')).toBe(false);
    expect(podeEntrar('PORTARIA', ['MANUTENCAO'], 'MANUTENCAO')).toBe(true);
    expect(podeEntrar('ADMIN', [], 'PORTARIA')).toBe(false);
    expect(podeEntrar('ADMIN', ['PORTARIA'], 'PORTARIA')).toBe(true);
  });

  it('o dono entra em tudo', () => {
    expect(podeEntrar('DONO', [], 'PORTARIA')).toBe(true);
    expect(podeEntrar('DONO', [], 'MANUTENCAO')).toBe(true);
  });

  it('não guarda extra repetido nem o que o papel já dá', () => {
    expect(limparExtras('ADMIN', ['ADMIN', 'MANUTENCAO', 'MANUTENCAO', 'XYZ'])).toEqual(['MANUTENCAO']);
    expect(limparExtras('DONO', ['PORTARIA'])).toEqual([]);
  });

  it('manda cada um para a área certa', () => {
    expect(areaInicial('TRILHEIRO', [])).toBe('/manutencao');
    expect(areaInicial('TRILHEIRO', ['ADMIN'])).toBe('/admin');
    expect(areaInicial('PORTARIA', ['MANUTENCAO'])).toBe('/portaria');
  });
});
