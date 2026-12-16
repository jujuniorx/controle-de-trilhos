import { describe, expect, it } from 'vitest';
import { estadoSerie, faixaDoFarol, mediaDiaria, proximoAlvo, validarRetirada } from '@/lib/domain/farolAmostras';

describe('farol de amostras', () => {
  it('faixas', () => {
    expect(faixaDoFarol(201)).toBe('verde');
    expect(faixaDoFarol(200)).toBe('amarelo');
    expect(faixaDoFarol(51)).toBe('amarelo');
    expect(faixaDoFarol(50)).toBe('vermelho');
    expect(faixaDoFarol(1)).toBe('vermelho');
    expect(faixaDoFarol(0)).toBe('agora');
    expect(faixaDoFarol(-12)).toBe('atrasada');
  });
  it('próximo alvo', () => expect(proximoAlvo(66707)).toBe(67707));
  it('estado da série', () => {
    const e = estadoSerie({ serie: 'S020', alvo: 66707, contador: 66656, mediaDia: 51 });
    expect(e.faltam).toBe(51);
    expect(e.faixa).toBe('amarelo');
    expect(e.progresso).toBeCloseTo(0.949, 3);
    expect(e.diasEstimados).toBe(1);
    expect(estadoSerie({ serie: 'S150', alvo: 66907, contador: 66656, mediaDia: null }).diasEstimados).toBeNull();
    const passou = estadoSerie({ serie: 'S020', alvo: 66707, contador: 66800, mediaDia: 50 });
    expect(passou.progresso).toBe(1);
    expect(passou.diasEstimados).toBe(0);
    expect(estadoSerie({ serie: 'S020', alvo: 66707, contador: 65000, mediaDia: 50 }).progresso).toBe(0);
  });
  it('média diária ignora dias sem solda', () => {
    expect(mediaDiaria([{ total: 0 }, { total: 40 }, { total: 60 }])).toBe(50);
    expect(mediaDiaria([{ total: 0 }])).toBeNull();
    expect(mediaDiaria([])).toBeNull();
  });
  it('valida a retirada', () => {
    expect(validarRetirada({ soldaRetirada: 65000, soldaAnterior: 65825 })).toMatch(/menor/);
    expect(validarRetirada({ soldaRetirada: 66710, soldaAnterior: 65825 })).toBeNull();
    expect(validarRetirada({ soldaRetirada: 0, soldaAnterior: null })).toMatch(/número/);
  });
});
