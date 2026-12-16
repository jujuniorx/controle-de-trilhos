import { describe, it, expect } from 'vitest';
import { montarRelatorioTrilheiros, type GiroRelatorio } from '@/lib/domain/relatorioTrilheiros';

const g = (trilheiro: string, boEm: string, partes: [string, boolean, number][]): GiroRelatorio => {
  const n = partes.reduce((a, p) => a + p[2], 0);
  return { trilheiro, boEm, carregados: n, descarregados: n, cargas: partes.map(([perfil, reemprego, quantidade]) => ({ perfil, reemprego, quantidade })) };
};

// Os 13 giros de 2026 do quadro de programação de carregamento.
const GIROS: GiroRelatorio[] = [
  g('E46', '2026-02-24', [['TR68', false, 33], ['TR60', true, 7]]),
  g('E42', '2026-03-23', [['TR68', false, 38], ['TR60', false, 2]]),
  g('E40', '2026-04-20', [['TR68', false, 40]]),
  g('E42', '2026-05-15', [['TR68', false, 40]]),
  g('E46', '2026-05-15', [['TR68', false, 40]]),
  g('E46', '2026-06-22', [['TR68', false, 32], ['TR60', true, 7], ['TR60', false, 1]]),
  g('E40', '2026-07-20', [['TR68', false, 18], ['TR60', false, 22]]),
  g('E46', '2026-08-24', [['TR68', false, 40]]),
  g('E42', '2026-09-11', [['TR68', false, 40]]),
  g('E46', '2026-10-02', [['TR68', false, 24], ['TR60', false, 16]]),
  g('E40', '2026-10-08', [['TR60', true, 27]]),
  g('E40', '2026-11-05', [['TR68', false, 27], ['TR60', true, 13]]),
  g('E42', '2026-11-25', [['TR68', false, 38], ['TR60', false, 2]]),
];

const ANO = { ano: 2026, mes: null, inicio: '2026-01-01', fim: '2026-12-14' };

describe('relatório dos trilheiros', () => {
  it('soma barras, toneladas, km e giros como no quadro', () => {
    const m = montarRelatorioTrilheiros(GIROS, ANO);
    expect(m.barras).toBe(507);
    expect(m.descarregadas).toBe(507);
    expect(m.giros).toBe(13);
    expect(m.toneladas).toBeCloseTo(10514.4, 1);
    expect(m.km).toBeCloseTo(158.2, 1);
    expect(m.intervaloMedio).toBe(67);
    expect(m.subtitulo).toBe('Período de 01/01/2026 a 14/12/2026 · por data do B.O.');
  });

  it('separa o que foi levado por perfil e novo/reemprego', () => {
    const m = montarRelatorioTrilheiros(GIROS, ANO);
    expect(m.composicao.map((c) => [c.rotulo, c.barras])).toEqual([
      ['TR68 novo', 410],
      ['TR60 novo', 43],
      ['TR60 reemprego', 54],
    ]);
    expect(m.composicao[0].toneladas).toBeCloseTo(8698.56, 2);
  });

  it('resume cada trilheiro com giros, barras e intervalo', () => {
    const m = montarRelatorioTrilheiros(GIROS, ANO);
    expect(m.porTrilheiro.map((t) => [t.trilheiro, t.giros, t.barras, t.intervalo])).toEqual([
      ['E40', 4, 147, 66],
      ['E42', 4, 160, 82],
      ['E46', 5, 200, 55],
    ]);
  });

  it('põe cada giro na linha do tempo e a curva soma giro a giro', () => {
    const m = montarRelatorioTrilheiros(GIROS, ANO);
    const e40 = m.linhas.find((l) => l.trilheiro === 'E40')!;
    expect(e40.itens.map((i) => i.data)).toEqual(['20/04', '20/07', '08/10', '05/11']);
    expect(e40.itens[0].posicao).toBeGreaterThan(0.29);
    expect(e40.itens[0].posicao).toBeLessThan(0.31);
    expect(m.curva.at(-1)!.acumulado).toBe(507);
  });

  it('giro sem carga por perfil entra como "sem perfil" e sem peso', () => {
    const m = montarRelatorioTrilheiros([{ trilheiro: 'E40', boEm: '2026-12-02', carregados: 40, descarregados: 12, cargas: [] }], ANO);
    expect(m.composicao.map((c) => [c.rotulo, c.barras, c.toneladas])).toEqual([['Sem perfil', 40, null]]);
    expect(m.toneladas).toBeNull();
    expect(m.intervaloMedio).toBeNull();
    expect(m.descarregadas).toBe(12);
  });

  it('período sem giros não quebra', () => {
    const m = montarRelatorioTrilheiros([], { ano: 2026, mes: 12, inicio: '2026-12-01', fim: '2026-12-14' });
    expect(m.barras).toBe(0);
    expect(m.subtitulo).toBe('Período de dezembro de 2026 · por data do B.O.');
    expect(m.marcas.length).toBeGreaterThan(0);
  });
});

import { mesclarGiros } from '@/lib/domain/relatorioTrilheiros';

describe('giros do relatório: lançados + acompanhamento diário', () => {
  it('um giro por trilheiro e B.O., com o total e o maior acumulado do diário', () => {
    const m = mesclarGiros([], [
      { trilheiro: 'E46', boEm: '2026-12-10', total: 40, descarregadas: 12 },
      { trilheiro: 'E46', boEm: '2026-12-10', total: 40, descarregadas: 31 },
      { trilheiro: 'E46', boEm: '2026-12-10', total: null, descarregadas: null },
    ]);
    expect(m).toEqual([{ id: null, trilheiro: 'E46', boEm: '2026-12-10', carregados: 40, descarregados: 31, partidaEm: null, chegadaEm: null }]);
  });

  it('o giro lançado vale sobre o diário do mesmo B.O.', () => {
    const m = mesclarGiros(
      [{ id: 'g1', trilheiro: 'E40', boEm: '2026-10-08', carregados: 27, descarregados: 27 }],
      [
        { trilheiro: 'E40', boEm: '2026-10-08', total: 27, descarregadas: 22 },
        { trilheiro: 'E42', boEm: '2026-12-01', total: 40, descarregadas: 5 },
      ],
    );
    expect(m.map((g) => [g.id, g.trilheiro, g.boEm, g.descarregados])).toEqual([
      ['g1', 'E40', '2026-10-08', 27],
      [null, 'E42', '2026-12-01', 5],
    ]);
  });
});

import { montarJustificativas, ehMotivoTrilheiro, type DiaMotivo } from '@/lib/domain/motivosTrilheiro';

describe('justificativas dos dias sem descarga', () => {
  const dias: DiaMotivo[] = [
    { data: '2026-03-01', trilheiro: 'E40', motivo: 'FAIXA_NEGADA_CCO' },
    { data: '2026-03-02', trilheiro: 'E40', motivo: 'FAIXA_NEGADA_CCO' },
    { data: '2026-03-02', trilheiro: 'E42', motivo: 'FAIXA_NEGADA_CCO' },
    { data: '2026-03-03', trilheiro: 'E46', motivo: 'CHUVA' },
    { data: '2026-03-04', trilheiro: 'E46', motivo: 'DESCARGA_REALIZADA' },
    { data: '2027-01-01', trilheiro: 'E46', motivo: 'CHUVA' },
  ];

  it('conta só dias do período, ordena do maior motivo e divide por trilheiro', () => {
    const j = montarJustificativas(dias, ['E40', 'E42', 'E46'], '2026-01-01', '2026-12-31');
    expect(j.diasComDescarga).toBe(1);
    expect(j.diasSemDescarga).toBe(4);
    expect(j.linhas.map((l) => [l.rotulo, l.dias])).toEqual([['Faixa não concedida pelo CCO', 3], ['Chuva', 1]]);
    expect(j.linhas[0].fracao).toBe(0.75);
    expect(j.linhas[0].porTrilheiro).toEqual([{ trilheiro: 'E40', dias: 2 }, { trilheiro: 'E42', dias: 1 }, { trilheiro: 'E46', dias: 0 }]);
    expect(j.grupos.map((g) => [g.rotulo, g.dias])).toEqual([['Liberação da via', 3], ['Condições climáticas', 1]]);
  });

  it('conta à parte os dias em que um fator pesou sem ser o motivo principal', () => {
    const comFator: DiaMotivo[] = [
      ...dias,
      { data: '2026-03-05', trilheiro: 'E46', motivo: 'DESCARGA_REALIZADA', fatores: ['CHUVA'] },
      { data: '2026-03-06', trilheiro: 'E46', motivo: 'SEM_MAQUINISTA', fatores: ['CHUVA'] },
      { data: '2026-03-07', trilheiro: 'E46', motivo: 'CHUVA', fatores: ['CHUVA'] },
      { data: '2027-01-02', trilheiro: 'E46', motivo: 'SEM_MAQUINISTA', fatores: ['CHUVA'] },
    ];
    const j = montarJustificativas(comFator, ['E40', 'E42', 'E46'], '2026-01-01', '2026-12-31');
    expect(j.linhas.find((l) => l.codigo === 'CHUVA')?.dias).toBe(2);
    expect(j.agravantes).toEqual([{ codigo: 'CHUVA', rotulo: 'Chuva', dias: 2 }]);
  });

  it('disponibilidade da equipe: só as perdas por causa própria, fora folga e fim de semana', () => {
    const j = montarJustificativas(
      [
        ...dias,
        { data: '2026-03-07', trilheiro: 'E40', motivo: 'FOLGA_EQUIPE' },
        { data: '2026-03-08', trilheiro: 'E40', motivo: 'AVARIA_TRILHEIRO' },
      ],
      ['E40', 'E42', 'E46'],
      '2026-01-01',
      '2026-12-31',
    );
    expect(j.disponibilidade).toMatchObject({ diasOperacao: 6, propria: 1, externa: 4, fracao: 1 - 1 / 6 });
    expect(j.disponibilidade.porTrilheiro[0]).toEqual({ trilheiro: 'E40', diasOperacao: 3, propria: 1, fracao: 1 - 1 / 3 });
  });

  it('reconhece só os códigos da lista', () => {
    expect(ehMotivoTrilheiro('CHUVA')).toBe(true);
    expect(ehMotivoTrilheiro('chuva')).toBe(false);
    expect(ehMotivoTrilheiro(null)).toBe(false);
  });
});

describe('barras descarregadas sempre atualizadas', () => {
  // Dados reais do E42 (B.O. 25/11): os dias antes da descarga repetem 40 (total do giro anterior); a descarga real foi 0, 5, 19, 32 e 37.
  const diario = [
    { data: '2026-11-23', descarregadas: 40 },
    { data: '2026-11-25', descarregadas: 40 },
    { data: '2026-12-01', descarregadas: 0 },
    { data: '2026-12-04', descarregadas: 5 },
    { data: '2026-12-08', descarregadas: 32 },
    { data: '2026-12-14', descarregadas: 37 },
    { data: '2026-12-15', descarregadas: null },
  ].map((d) => ({ ...d, trilheiro: 'E42', boEm: '2026-11-25', total: 40 }));

  it('vale o lançamento mais recente, não o maior: 37 de 40, faltando 3 barras', () => {
    const m = mesclarGiros([{ id: 'g1', trilheiro: 'E42', boEm: '2026-11-25', carregados: 40, descarregados: 37 }], diario);
    expect(m[0].descarregados).toBe(37);
    expect(mesclarGiros([], diario)[0].descarregados).toBe(37);
  });

  it('o giro lançado com mais barras que o diário continua valendo, e nunca passa do carregado', () => {
    const m = mesclarGiros([{ id: 'g1', trilheiro: 'E42', boEm: '2026-11-25', carregados: 40, descarregados: 38 }], diario);
    expect(m[0].descarregados).toBe(38);
    const n = mesclarGiros([{ id: 'g1', trilheiro: 'E42', boEm: '2026-11-25', carregados: 36, descarregados: 30 }], diario);
    expect(n[0].descarregados).toBe(36);
  });
});

describe('partida depois do B.O.', () => {
  it('mescla a partida: vale a do giro lançado; sem ela, a mais recente do acompanhamento', () => {
    const m = mesclarGiros(
      [
        { id: 'g1', trilheiro: 'E40', boEm: '2026-10-08', carregados: 27, descarregados: 27, partidaEm: null },
        { id: 'g2', trilheiro: 'E46', boEm: '2026-02-24', carregados: 40, descarregados: 40, partidaEm: '2026-02-27' },
      ],
      [
        { trilheiro: 'E40', boEm: '2026-10-08', total: 27, descarregadas: 20, partidaEm: '2026-10-14' },
        { trilheiro: 'E42', boEm: '2026-11-25', total: 40, descarregadas: 0, partidaEm: '2026-12-01' },
        { trilheiro: 'E42', boEm: '2026-11-25', total: 40, descarregadas: 5, partidaEm: '2026-12-02' },
        { trilheiro: 'E46', boEm: '2026-02-24', total: 40, descarregadas: 40, partidaEm: '2026-03-01' },
      ],
    );
    expect(m.map((g) => [g.trilheiro, g.partidaEm])).toEqual([
      ['E46', '2026-02-27'],
      ['E40', '2026-10-14'],
      ['E42', '2026-12-02'],
    ]);
  });

  it('calcula a espera de cada giro e a média, só com os giros que têm partida', () => {
    const giros: GiroRelatorio[] = [
      { trilheiro: 'E42', boEm: '2026-05-15', carregados: 40, descarregados: 40, cargas: [], partidaEm: '2026-06-05' },
      { trilheiro: 'E46', boEm: '2026-06-22', carregados: 40, descarregados: 40, cargas: [], partidaEm: '2026-06-26' },
      { trilheiro: 'E40', boEm: '2026-07-20', carregados: 40, descarregados: 40, cargas: [], partidaEm: null },
    ];
    const r = montarRelatorioTrilheiros(giros, { ano: 2026, mes: null, inicio: '2026-01-01', fim: '2026-12-31' });
    expect(r.linhas.find((l) => l.trilheiro === 'E42')!.itens[0]).toMatchObject({ partida: '05/06', espera: 21 });
    expect(r.linhas.find((l) => l.trilheiro === 'E40')!.itens[0]).toMatchObject({ partida: null, espera: null });
    expect(r.esperaMedia).toBe(13);
    expect(r.girosComPartida).toBe(2);
    expect(r.maiorEspera).toEqual({ trilheiro: 'E42', dias: 21, bo: '15/05' });
  });

  it('sem nenhuma partida, a média fica vazia', () => {
    const r = montarRelatorioTrilheiros(
      [{ trilheiro: 'E40', boEm: '2026-07-20', carregados: 40, descarregados: 40, cargas: [] }],
      { ano: 2026, mes: null, inicio: '2026-01-01', fim: '2026-12-31' },
    );
    expect(r.esperaMedia).toBeNull();
    expect(r.maiorEspera).toBeNull();
  });
});

describe('chegada na usina e tempo de carregamento', () => {
  it('média da chegada até o B.O., só dos giros com chegada lançada', () => {
    const giros: GiroRelatorio[] = [
      { trilheiro: 'E46', boEm: '2026-12-14', carregados: 40, descarregados: 0, cargas: [], chegadaEm: '2026-12-10' },
      { trilheiro: 'E42', boEm: '2026-11-25', carregados: 40, descarregados: 40, cargas: [], chegadaEm: '2026-11-23' },
      { trilheiro: 'E40', boEm: '2026-11-05', carregados: 40, descarregados: 40, cargas: [] },
    ];
    const r = montarRelatorioTrilheiros(giros, { ano: 2026, mes: null, inicio: '2026-01-01', fim: '2026-12-31' });
    expect(r.carregamentoMedio).toBe(3);
    expect(r.girosComChegada).toBe(2);
  });
  it('a chegada lançada no acompanhamento vai para o giro do mesmo B.O.', () => {
    const m = mesclarGiros([], [{ trilheiro: 'E46', boEm: '2026-12-14', total: 40, descarregadas: null, chegadaEm: '2026-12-10' }]);
    expect(m[0].chegadaEm).toBe('2026-12-10');
  });
});
