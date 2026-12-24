import { describe, it, expect } from 'vitest';
import { contaNaGeracao, erroInfra, montarFolhaInfra, lancamentosDaGeracao, metrosManual } from '@/lib/domain/trilhoInfra';
import { montarRelatorioSerra } from '@/lib/domain/relatorioSerra';
import { montarGrafico } from '@/lib/services/informativoGrafico';

// Romaneios de 16, 17 e 23/12/2026, um por carreta: [dia, km, barras, metros].
const ROMANEIOS: [string, string, number, number][] = [
  ['2026-12-16', '102+450 L2', 5, 55], ['2026-12-16', '102+800', 21, 306.6], ['2026-12-16', '103+600 L1', 25, 302.8], ['2026-12-16', '103+600 L2', 9, 110],
  ['2026-12-17', '105+100', 9, 121],
  ['2026-12-23', '97+500 a 98+900', 72, 792], ['2026-12-23', '99+000/100+400', 47, 536], ['2026-12-23', '102+600', 40, 480],
];
const lancamentos = ROMANEIOS.map(([data, km, barras, metros]) => ({ data, km, barras, metros, sub: '54', ativo: null, equipe: 'ALECIO', observacao: null }));

describe('trilho infra marcado na geração', () => {
  it('sai do deixado na via e das barras da geração; o resto continua', () => {
    expect(contaNaGeracao({ quantidade: 60, carregamentoM: null, deixadaViaM: 774.4, infra: true })).toEqual({ carregamentoM: 0, deixadaViaM: 0, quantidade: 0 });
    expect(contaNaGeracao({ quantidade: 2, carregamentoM: null, deixadaViaM: 100, infra: false })).toEqual({ carregamentoM: 0, deixadaViaM: 100, quantidade: 2 });
  });

  it('exige barras e metros deixados, numa linha sem carregamento', () => {
    expect(erroInfra({ infra: true, quantidade: 9, carregamentoM: null, deixadaViaM: 121 })).toBeNull();
    expect(erroInfra({ infra: true, quantidade: null, carregamentoM: null, deixadaViaM: 121 })).toMatch(/barras/);
    expect(erroInfra({ infra: true, quantidade: 9, carregamentoM: null, deixadaViaM: null })).toMatch(/metros/);
    expect(erroInfra({ infra: true, quantidade: 9, carregamentoM: 50, deixadaViaM: 121 })).toMatch(/linha separada/);
    expect(erroInfra({ infra: false, quantidade: null, carregamentoM: 50, deixadaViaM: null })).toBeNull();
  });

  it('vira lançamento infra com os metros medidos, só das linhas marcadas', () => {
    const l = lancamentosDaGeracao([{ data: '2026-12-17', lider: 'ALECIO', observacao: 'x', carretas: [
      { quantidade: 9, deixadaViaM: 121, infra: true, sub: '54', km: '105+100' },
      { quantidade: 2, deixadaViaM: 100, infra: false, sub: null, km: null },
    ] }]);
    expect(l).toEqual([{ data: '2026-12-17', barras: 9, metros: 121, sub: '54', km: '105+100', ativo: null, equipe: 'ALECIO', observacao: null }]);
  });

  it('lançamento manual sem metragem usa o tamanho padrão da barra', () => {
    expect(metrosManual(10, null, 10.5)).toBe(105);
    expect(metrosManual(10, 121, 10.5)).toBe(121);
  });

  it('a folha fecha igual aos romaneios: 228 barras e 2.703,40 m', () => {
    const f = montarFolhaInfra([...lancamentos].reverse());
    expect(f.total).toEqual({ barras: 228, metros: 2703.4 });
    expect(f.dias.map((d) => [d.data, d.barras, d.metros])).toEqual([['2026-12-16', 60, 774.4], ['2026-12-17', 9, 121], ['2026-12-23', 159, 1808]]);
    expect(f.dias[0].linhas.map((x) => x.km)).toEqual(['102+450 L2', '102+800', '103+600 L1', '103+600 L2']);
    expect(f.dias[2].linhas[0].km).toBe('97+500 a 98+900');
  });

  it('o relatório da serra usa os metros medidos, e não barras vezes 10,5', () => {
    const r = montarRelatorioSerra([], '2026-12-24', [], { metaM: 10000, infra: lancamentos });
    expect(r.totalBarras.infra).toBe(228);
    expect(r.metros.infra).toBe(2703.4);
    expect(r.metros.total).toBe(2703.4);
    expect(r.pendenteM).toBeCloseTo(7296.6, 2);
    expect(r.meses.at(-1)).toMatchObject({ infra: 228, infraM: 2703.4 });
  });

  it('no informativo, o gráfico em barras mostra as barras contadas', () => {
    const vazio = { geracao: 0, w61: 0, w62: 0, infra: 0, infraBarras: 0, recebido: 0, recolhido: 0, naoChegou: 0 };
    const meses = Array.from({ length: 12 }, (_, i) => (i === 11 ? { ...vazio, infra: 2703.4, infraBarras: 228 } : { ...vazio }));
    expect(montarGrafico(meses, ['infra'], 'barras').series[0].valores).toEqual([228]);
    expect(montarGrafico(meses, ['infra'], 'metros').series[0].valores).toEqual([2703.4]);
  });
});
