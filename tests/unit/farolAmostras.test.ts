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

import { validarEtapa } from '@/lib/domain/farolAmostras';
describe('etapas do laboratório', () => {
  const retirada = { retiradaEm: '2026-11-13', enviadaEm: null, laudoEm: null, validadaEm: null, armazenadaEm: null, laboratorio: null, numeroLaudo: null };
  it('segue a ordem', () => {
    expect(validarEtapa({ ...retirada, retiradaEm: null }, 'enviada', { laboratorio: 'MIB' })).toMatch(/retirada/);
    expect(validarEtapa(retirada, 'laudo', { numeroLaudo: '1200-26' })).toMatch(/enviada/);
    expect(validarEtapa(retirada, 'enviada', {})).toMatch(/laboratório/);
    expect(validarEtapa(retirada, 'enviada', { laboratorio: 'MIB' })).toBeNull();
    const enviada = { ...retirada, enviadaEm: '2026-11-20', laboratorio: 'MIB' };
    expect(validarEtapa(enviada, 'laudo', {})).toMatch(/laudo/);
    expect(validarEtapa(enviada, 'laudo', { numeroLaudo: '1200-26' })).toBeNull();
    expect(validarEtapa(enviada, 'validada', {})).toMatch(/laudo/);
    expect(validarEtapa({ ...enviada, laudoEm: '2026-12-01', numeroLaudo: 'x' }, 'armazenada', {})).toMatch(/validação/);
  });
});

import { codigoAmostra, desvioRetirada, estadoEtapas } from '@/lib/domain/farolAmostras';
describe('painel de amostras', () => {
  it('código = solda do dia + mês + ano (como na planilha)', () => {
    expect(codigoAmostra(28, '2026-02-02')).toBe('280226');
    expect(codigoAmostra(7, '2026-04-14')).toBe('70426');
    expect(codigoAmostra(null, '2026-04-14')).toBeNull();
  });
  it('desvio da retirada em relação ao ponto', () => {
    expect(desvioRetirada(66707, 66710)).toEqual({ soldas: 3, quando: 'depois' });
    expect(desvioRetirada(66907, 66889)).toEqual({ soldas: 18, quando: 'antes' });
    expect(desvioRetirada(66707, 66707)).toEqual({ soldas: 0, quando: 'no ponto' });
    expect(desvioRetirada(66707, null)).toBeNull();
  });
  it('status das etapas: feita, em andamento (a próxima) e pendente', () => {
    const base = { retiradaEm: '2026-11-13', enviadaEm: '2026-11-19', laudoEm: null, validadaEm: null, armazenadaEm: null, laboratorio: 'MIB', numeroLaudo: null };
    expect(estadoEtapas(base).map((e) => e.estado)).toEqual(['feita', 'feita', 'andamento', 'pendente', 'pendente']);
    expect(estadoEtapas({ ...base, retiradaEm: null, enviadaEm: null }).map((e) => e.estado)).toEqual(['andamento', 'pendente', 'pendente', 'pendente', 'pendente']);
  });
});
