import { describe, it, expect } from 'vitest';
import { ajustarCiclo, acumularDescargas, descargasDoDia, situacaoTrilheiro } from '@/lib/domain/cicloTrilheiro';

describe('ciclo do trilheiro: chegada, B.O. e partida', () => {
  it('chegada nova abre giro novo: B.O. e partida de antes da chegada saem', () => {
    expect(ajustarCiclo({ chegada: '2026-12-14', bo: '2026-10-02', partida: '2026-10-06' })).toEqual({ chegada: '2026-12-14', bo: null, partida: null });
  });
  it('B.O. e partida depois da chegada ficam', () => {
    expect(ajustarCiclo({ chegada: '2026-12-10', bo: '2026-12-14', partida: '2026-12-16' })).toEqual({ chegada: '2026-12-10', bo: '2026-12-14', partida: '2026-12-16' });
    expect(ajustarCiclo({ chegada: '2026-12-10', bo: '2026-12-10', partida: null })).toEqual({ chegada: '2026-12-10', bo: '2026-12-10', partida: null });
  });
  it('sem chegada, nada muda', () => {
    expect(ajustarCiclo({ chegada: null, bo: '2026-11-25', partida: '2026-12-01' })).toEqual({ chegada: null, bo: '2026-11-25', partida: '2026-12-01' });
  });
});

describe('barras descarregadas por dia', () => {
  it('soma as barras de cada dia em cima do que já tinha no giro', () => {
    expect(acumularDescargas(11, [null, 5, null, 21, null, null, null], 40)).toEqual({ ok: true, acumulados: [null, 16, null, 37, null, null, null], total: 37 });
  });
  it('não deixa passar do carregado e diz quantas faltavam', () => {
    expect(acumularDescargas(37, [5], 40)).toEqual({ ok: false, dia: 0, faltavam: 3 });
  });
  it('zero conta como lançamento do dia (nada descarregado)', () => {
    expect(acumularDescargas(10, [0], 40)).toEqual({ ok: true, acumulados: [10], total: 10 });
  });
  it('volta do acumulado para o número de cada dia', () => {
    expect(descargasDoDia(11, [null, 16, null, 37])).toEqual([null, 5, null, 21]);
    expect(descargasDoDia(0, [22, 40])).toEqual([22, 18]);
  });
});

describe('situação do trilheiro', () => {
  it('só chegada: na usina', () => {
    expect(situacaoTrilheiro({ chegada: '2026-12-14', bo: null, partida: null, carregado: 40, descarregadas: 0 })).toMatchObject({ fase: 'NA_USINA', faltam: null });
  });
  it('B.O. sem partida: liberado, aguardando retirada', () => {
    expect(situacaoTrilheiro({ chegada: '2026-12-10', bo: '2026-12-14', partida: null, carregado: 40, descarregadas: 0 })).toMatchObject({ fase: 'LIBERADO', faltam: 40 });
  });
  it('com partida: em operação, com o que falta', () => {
    expect(situacaoTrilheiro({ chegada: null, bo: '2026-11-25', partida: '2026-12-01', carregado: 40, descarregadas: 37 })).toMatchObject({ fase: 'EM_OPERACAO', faltam: 3 });
  });
  it('tudo descarregado: concluído', () => {
    expect(situacaoTrilheiro({ chegada: null, bo: '2026-11-05', partida: '2026-11-06', carregado: 40, descarregadas: 40 })).toMatchObject({ fase: 'CONCLUIDO', faltam: 0 });
  });
  it('nada lançado: sem giro', () => {
    expect(situacaoTrilheiro({ chegada: null, bo: null, partida: null, carregado: 40, descarregadas: 0 })).toMatchObject({ fase: 'SEM_GIRO' });
  });
});
