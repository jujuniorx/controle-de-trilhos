import { describe, expect, it } from 'vitest';
import { montarRelatorioGeracao, mesesDasCargas } from '@/lib/domain/relatorioGeracao';

const EQ = [
  { codigo: 'ALECIO', nome: 'Alécio' },
  { codigo: 'BRUNO', nome: 'Bruno' },
  { codigo: 'JEAN', nome: 'Jean' },
];
const ANO = { ano: 2026, mes: null, inicio: '2026-01-01', fim: '2026-03-15' };

describe('relatório da geração', () => {
  const r = montarRelatorioGeracao(
    [
      { mes: 1, equipe: 'ALECIO', plano: 3500, real: 5000 },
      { mes: 2, equipe: 'ALECIO', plano: 3500, real: 1000 },
      { mes: 1, equipe: 'JEAN', plano: 3500, real: 2000 },
      { mes: 3, equipe: 'JEAN', plano: 1750, real: 0 },
      { mes: 4, equipe: 'JEAN', plano: 3500, real: 9999 },
    ],
    [
      { equipe: 'JEAN', tipo: 'REEMPREGO', perfil: 'TR60', metros: 95 },
      { equipe: 'JEAN', tipo: 'SUCATA', perfil: 'TR60', metros: 283 },
      { equipe: 'ALECIO', tipo: 'SUCATA', perfil: 'TR57', metros: 621 },
    ],
    EQ,
    ANO,
    '2026-12-01',
  );

  it('soma real e plano só dos meses do período', () => {
    expect(r.real).toBe(8000);
    expect(r.plano).toBe(12250);
    expect(r.doPlano).toBeCloseTo(8000 / 12250);
    expect(r.km).toBe(8);
    expect(r.subtitulo).toBe('Período de 01/01/2026 a 15/03/2026 · por data do carregamento');
  });

  it('mês a mês, com média e melhor mês só dos meses com recebimento', () => {
    expect(r.meses.map((m) => [m.rotulo, m.real, m.plano])).toEqual([['Jan', 7000, 7000], ['Fev', 1000, 3500], ['Mar', 0, 1750]]);
    expect(r.mediaMes).toBe(4000);
    expect(r.melhorMes).toEqual({ mes: 'Jan', metros: 7000 });
  });

  it('equipes do maior para o menor, sem as que não têm nada no período', () => {
    expect(r.equipes.map((e) => [e.nome, e.real, e.plano])).toEqual([['Alécio', 6000, 7000], ['Jean', 2000, 5250]]);
    expect(r.equipes[0].melhorMes).toEqual({ mes: 'Jan', metros: 5000 });
    expect(r.equipes[0].fracao).toBe(0.75);
  });

  it('material por perfil, reemprego e sucata', () => {
    expect(r.material).toEqual({
      desde: '2026-12-01',
      total: 999,
      reemprego: 95,
      sucata: 904,
      perfis: [{ perfil: 'TR57', reemprego: 0, sucata: 621 }, { perfil: 'TR60', reemprego: 95, sucata: 283 }],
    });
  });
});

describe('relatório da geração a partir das cargas', () => {
  const cargas = [
    { equipe: 'JEAN', local: 'Evangelista', data: '2026-01-09', campo: 420, usina: 416, barras: 39 },
    { equipe: 'JEAN', local: 'Evangelista', data: '2026-02-10', campo: 400, usina: 402, barras: 42 },
    { equipe: 'ALECIO', local: 'Itu', data: '2026-02-11', campo: 300, usina: 290, barras: 30 },
    { equipe: 'ALECIO', local: 'Matão', data: '2026-05-01', campo: 100, usina: 100, barras: 10 },
  ];
  const meses = mesesDasCargas(cargas, [{ mes: 1, equipe: 'JEAN', plano: 3500 }]);
  const r = montarRelatorioGeracao(meses, [], EQ, ANO, null, null, cargas, 1);

  it('soma pelo medido na usina e junta o plano', () => {
    expect(meses.find((m) => m.mes === 1 && m.equipe === 'JEAN')).toEqual({ mes: 1, equipe: 'JEAN', plano: 3500, real: 416 });
    expect(r.real).toBe(1108);
  });

  it('cargas, barras, campo e locais do período', () => {
    expect([r.cargas, r.barras, r.campo]).toEqual([3, 111, 1120]);
    expect(r.locais).toEqual([{ local: 'Evangelista', metros: 818, cargas: 2 }]);
    expect(r.outrosLocais).toEqual({ quantos: 1, metros: 290, cargas: 1 });
    expect(r.equipes.map((e) => [e.nome, e.cargas])).toEqual([['Jean', 2], ['Alécio', 1]]);
  });
});

import { montarPerdasGeracao } from '@/lib/domain/relatorioGeracao';

describe('perdas da geração', () => {
  it('separa produção, atividades e perdas, com o ranking por equipe', () => {
    const p = montarPerdasGeracao(
      [
        { data: '2026-01-05', equipe: 'A', motivo: 'PRODUTIVO' },
        { data: '2026-01-05', equipe: 'B', motivo: 'CHUVA' },
        { data: '2026-01-06', equipe: 'A', motivo: 'CHUVA' },
        { data: '2026-01-06', equipe: 'B', motivo: 'AVARIA' },
        { data: '2026-01-07', equipe: 'A', motivo: 'DESLOCAMENTO' },
        { data: '2026-01-07', equipe: 'B', motivo: 'SEM_REGISTRO' },
        { data: '2027-01-01', equipe: 'A', motivo: 'CHUVA' },
      ],
      ['A', 'B'],
      '2026-01-01',
      '2026-12-31',
    )!;
    expect([p.diasTotal, p.producao, p.atividades, p.perdas]).toEqual([5, 1, 1, 3]);
    expect(p.linhasPerda.map((l) => [l.rotulo, l.dias, l.porEquipe])).toEqual([['Chuva', 2, [1, 1]], ['Avaria de equipamento', 1, [0, 1]]]);
    expect(p.linhasAtividade[0].rotulo).toBe('Deslocamento da equipe');
  });

  it('fim de semana não é motivo: dia sem registro fica fora e é contado à parte', () => {
    const p = montarPerdasGeracao(
      [
        { data: '2026-03-07', equipe: 'A', motivo: 'PRODUTIVO' },
        { data: '2026-03-08', equipe: 'A', motivo: 'FIM_DE_SEMANA' },
        { data: '2026-03-09', equipe: 'A', motivo: 'CHUVA' },
      ],
      ['A'], '2026-03-01', '2026-03-31',
    )!;
    expect(p.diasTotal).toBe(2);
    expect(p.semRegistro).toBe(1);
    expect(p.linhasAtividade).toEqual([]);
  });

  it('feriado entra como folga da equipe', () => {
    const p = montarPerdasGeracao(
      [
        { data: '2026-04-21', equipe: 'A', motivo: 'FERIADO' },
        { data: '2026-04-22', equipe: 'A', motivo: 'FOLGA' },
      ],
      ['A'], '2026-04-01', '2026-04-30',
    )!;
    expect(p.semRegistro).toBe(0);
    expect(p.linhasAtividade.map((l) => [l.codigo, l.dias])).toEqual([['FOLGA', 2]]);
  });
});
