import { describe, it, expect } from 'vitest';
import { localDoTrilheiro, ajustarCiclo, acumularDescargas, descargasDoDia, levarCicloAdiante, levarLocalAdiante, situacaoTrilheiro } from '@/lib/domain/cicloTrilheiro';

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

describe('o ciclo lançado num dia vale para os dias seguintes já gravados', () => {
  const dia = (data: string, chegada: string | null, bo: string | null, partida: string | null, temBarras = false) => ({ data, chegada, bo, partida, temBarras });
  const velho = { chegada: null, bo: '2026-11-05', partida: '2026-11-06' };
  const chegou = { chegada: '2026-12-18', bo: null, partida: null };
  const ver = (r: ReturnType<typeof levarCicloAdiante<ReturnType<typeof dia>>>) => r.map((x) => [x.dia.data, x.ciclo.chegada, x.ciclo.bo, x.ciclo.partida]);

  it('E40 de dezembro: chegou na sexta e o sábado e o domingo ainda tinham a viagem de novembro', () => {
    const r = levarCicloAdiante(chegou, velho, [dia('19', null, '2026-11-05', '2026-11-06'), dia('20', null, '2026-11-05', '2026-11-06')]);
    expect(ver(r)).toEqual([['19', '2026-12-18', null, null], ['20', '2026-12-18', null, null]]);
  });
  it('vale mesmo quando a chegada já estava no dia e ele só é salvo de novo', () => {
    expect(ver(levarCicloAdiante(chegou, chegou, [dia('19', null, '2026-11-05', '2026-11-06')]))).toEqual([['19', '2026-12-18', null, null]]);
  });
  it('dia sem ciclo nenhum recebe a chegada; o dia que já tem B.O. novo fica como está', () => {
    const c = { chegada: '2026-12-14', bo: null, partida: null };
    const r = levarCicloAdiante(c, c, [dia('18', null, null, null), dia('21', '2026-12-14', '2026-12-18', null), dia('22', null, '2026-12-18', null)]);
    expect(ver(r)).toEqual([['18', '2026-12-14', null, null]]);
  });
  it('correção da data de chegada também segue adiante', () => {
    const r = levarCicloAdiante(chegou, { ...chegou, chegada: '2026-12-17' }, [dia('19', '2026-12-17', null, null)]);
    expect(ver(r)).toEqual([['19', '2026-12-18', null, null]]);
  });
  it('B.O. e partida lançados completam os dias do mesmo giro', () => {
    const r = levarCicloAdiante({ chegada: '2026-12-14', bo: '2026-12-18', partida: '2026-12-21' }, { chegada: '2026-12-14', bo: '2026-12-18', partida: null }, [dia('22', '2026-12-14', '2026-12-18', null)]);
    expect(ver(r)).toEqual([['22', '2026-12-14', '2026-12-18', '2026-12-21']]);
  });
  it('não mexe em giro mais novo nem em dia com barras descarregadas', () => {
    expect(levarCicloAdiante(chegou, velho, [dia('19', null, '2026-11-05', '2026-11-06', true)])).toEqual([]);
    expect(levarCicloAdiante({ chegada: null, bo: '2026-10-08', partida: '2026-10-14' }, { chegada: null, bo: '2026-10-08', partida: null }, [dia('a', null, '2026-11-05', '2026-11-06')])).toEqual([]);
    expect(levarCicloAdiante({ chegada: '2026-11-03', bo: null, partida: null }, velho, [dia('b', '2026-12-18', null, null)])).toEqual([]);
  });
});

describe('o local lançado num dia continua nos seguintes', () => {
  const l = (...v: (string | null)[]) => v.map((local, i) => ({ local, i }));
  it('ZTP na sexta: sábado, domingo e segunda estavam só com traço', () => {
    expect(levarLocalAdiante('ZTP', '-', l('-', '-', '-')).map((x) => x.i)).toEqual([0, 1, 2]);
  });
  it('para no dia em que alguém lançou outro local', () => {
    expect(levarLocalAdiante('ZTP', 'ZPT', l('ZPT', null, 'ZEV', '-')).map((x) => x.i)).toEqual([0, 1]);
  });
  it('só um traço é em deslocamento, e vale até o próximo local', () => {
    for (const t of ['-', ' – ', 'EM DESLOCAMENTO', 'deslocamento']) expect(localDoTrilheiro(t)).toBe('Em deslocamento');
    expect(localDoTrilheiro('')).toBeNull();
    expect(localDoTrilheiro('zpt')).toBe('zpt');
    expect(levarLocalAdiante('Em deslocamento', 'ZTP', l('ZTP', 'ZTP', 'ZEV')).map((x) => x.i)).toEqual([0, 1]);
  });
  it('sem local novo não apaga nada', () => {
    expect(levarLocalAdiante('-', 'ZTP', l('ZTP'))).toEqual([]);
    expect(levarLocalAdiante(null, 'ZTP', l('ZTP'))).toEqual([]);
  });
});
