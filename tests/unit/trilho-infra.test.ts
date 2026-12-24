import { describe, it, expect } from 'vitest';
import { montarRelatorioSerra, type LinhaComposicao } from '@/lib/domain/relatorioSerra';
import { fecharRecolhido } from '@/lib/domain/informativo';
import { cartoesDoFiltro, montarGrafico, parseSeries, rotuloFiltro } from '@/lib/services/informativoGrafico';

// Trilho infra: trilho da serra que a via pediu para deixar lá. Conta na meta, mas não vem para a usina.
const composicoes: LinhaComposicao[] = [
  { data: '2026-12-10', ativo: 'W61', barras: 100 },
  { data: '2026-12-11', ativo: 'W62', barras: 50 },
];

describe('trilho infra no relatório da serra', () => {
  it('soma no recolhido, abate do pendente e aparece separado por mês', () => {
    const r = montarRelatorioSerra(composicoes, '2026-12-24', [], { metaM: 10000, infra: [{ data: '2026-12-23', barras: 30 }, { data: '2026-12-23', barras: 10 }] });
    expect(r.meses.at(-1)).toMatchObject({ rotulo: 'Dez', w61: 100, w62: 50, infra: 40 });
    expect(r.totalBarras.infra).toBe(40);
    expect(r.metros.infra).toBe(420);
    expect(r.metros.total).toBe(1995);
    expect(r.pendenteM).toBe(8005);
    expect(r.periodo.infra).toBe('DEZ');
  });

  it('um mês só com trilho infra já abre o gráfico, e o que passa da data de corte fica de fora', () => {
    const r = montarRelatorioSerra([], '2026-12-24', [], { infra: [{ data: '2026-12-20', barras: 5 }, { data: '2026-12-30', barras: 9 }] });
    expect(r.meses.map((m) => [m.rotulo, m.infra])).toEqual([['Dez', 5]]);
    expect(r.totalBarras.infra).toBe(5);
  });
});

describe('trilho infra no informativo', () => {
  it('conta no recolhido, mas não aparece como "ainda não chegou"', () => {
    const q = { geracao: 0, w61: 1000, w62: 500, infra: 200, recebido: 900, recolhido: 0, naoChegou: 0 };
    fecharRecolhido(q);
    expect(q.recolhido).toBe(1700);
    expect(q.naoChegou).toBe(600);
  });

  it('é uma série própria, azul, e vem marcada por padrão', () => {
    expect(parseSeries(undefined)).toEqual(['w61', 'w62', 'infra']);
    expect(rotuloFiltro(['w61', 'w62', 'infra'])).toBe('Total');
    const vazio = { geracao: 0, w61: 0, w62: 0, infra: 0, infraBarras: 0, recebido: 0, recolhido: 0, naoChegou: 0 };
    const meses = Array.from({ length: 12 }, (_, i) => (i === 11 ? { ...vazio, infra: 105, infraBarras: 10 } : { ...vazio }));
    const g = montarGrafico(meses, ['infra'], 'barras');
    expect(g.indices).toEqual([11]);
    expect(g.series[0]).toMatchObject({ rotulo: 'Trilho infra', cor: '#2563eb', valores: [10] });
    expect(cartoesDoFiltro(['infra'])).toMatchObject({ meta: true, infra: true, w61: false, pendente: false });
    expect(cartoesDoFiltro(['w61', 'w62', 'infra']).pendente).toBe(true);
  });
});
