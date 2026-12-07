import { describe, expect, it } from 'vitest';
import { calcularLayout } from '@/lib/domain/modeloRelatorio';
import { modeloEstoque } from '@/lib/domain/modelos/estoque';
import type { Saldo } from '@/lib/estoque/trilhos';

const ctx = { hoje: '2026-12-04', posicao: '2026-12-03' };
const s = (p: Partial<Saldo> & Pick<Saldo, 'secao' | 'perfil' | 'tipo' | 'classe' | 'metros'>): Saldo => ({ fabricante: null, unidades: null, ...p });

const saldos: Saldo[] = [
  s({ secao: 'NOVO', perfil: 'TR68', tipo: 'TLS', fabricante: 'PANGANG', classe: 'NORMAL', metros: 3120, unidades: 10 }),
  s({ secao: 'NOVO', perfil: 'TR68', tipo: 'LISA', fabricante: 'PANGANG', classe: 'NORMAL', metros: 24 * 22 }),
  s({ secao: 'NOVO', perfil: 'TR68', tipo: 'TALA', fabricante: 'PANGANG', classe: 'NORMAL', metros: 24 * 4 }),
  s({ secao: 'NOVO', perfil: 'TR68', tipo: 'LISA', fabricante: 'EVRAZ', classe: 'NORMAL', metros: 48 }),
  s({ secao: 'NOVO', perfil: 'TR60', tipo: 'LISA', fabricante: 'NIPPON', classe: '21M', metros: 432 }),
  s({ secao: 'REEMPREGO', perfil: 'TR60', tipo: 'BARRA', classe: 'G1', metros: 100 }),
  s({ secao: 'REEMPREGO', perfil: 'TR60', tipo: 'BARRA', classe: 'G2', metros: 300 }),
  s({ secao: 'REEMPREGO', perfil: 'TR68', tipo: 'BARRA', classe: 'G3', metros: 100 }),
  s({ secao: 'SUCATA', perfil: 'TR57', tipo: 'BARRA', classe: 'SC1', metros: 1000 }),
  s({ secao: 'SUCATA', perfil: 'TR57', tipo: 'BARRA', classe: 'SC3', metros: 0.2 }),
];

describe('relatório do estoque de trilhos', () => {
  it('trilho novo: total, TLS prontos e quantos TLS dá para formar com as barras soltas', () => {
    const m = modeloEstoque(saldos, 'novo', ctx);
    expect(m.subtitulo).toBe('Posição em 03/12/2026');
    expect(m.destaques.map((d) => d.valor)).toEqual(['4.224', '10', '1.104']);
    expect(m.destaques[2].detalhe).toBe('Dá para formar mais 2 TLS');
    // Perfil com mais trilho primeiro na barra; a legenda só tem as partes que existem.
    expect(m.composicao!.itens.map((i) => i.nome)).toEqual(['TR68', 'TR60 diversos']);
    expect(m.composicao!.legenda.map((l) => l.rotulo)).toEqual(['TLS', 'Barras lisas', 'Com furos']);
  });

  it('trilho novo: total do perfil só quando ele tem mais de uma linha, e zero vira "—"', () => {
    const t = modeloEstoque(saldos, 'novo', ctx).tabela!;
    expect(t.linhas.filter((l) => l.destaque).map((l) => l.celulas[0])).toEqual(['Total TR68']);
    const tr60 = t.linhas.find((l) => l.celulas[0] === 'TR60 diversos')!;
    expect(tr60.celulas).toEqual(['TR60 diversos', 'Novo 21 metros', 'Nippon', '—', '—', '432', '—', '—', '—', '432']);
  });

  it('reemprego: G1, G2 e G3 com a parte de cada um, sem coluna de TLS quando não há', () => {
    const m = modeloEstoque(saldos, 'reemprego', ctx);
    expect(m.destaques.map((d) => [d.valor, d.detalhe])).toEqual([
      ['100', '20% do reemprego'],
      ['300', '60% do reemprego'],
      ['100', '20% do reemprego'],
    ]);
    expect(m.tabela!.colunas.map((c) => c.titulo)).not.toContain('TLS de\nreemprego');
    expect(m.tabela!.linhas.at(-1)!.celulas).toEqual(['Total', '100', '300', '100', '500', '30,8']);
  });

  it('sucata: barra em toneladas com 5% de desgaste, menos de meio metro conta como "—"', () => {
    const m = modeloEstoque(saldos, 'sucata', ctx);
    expect(m.composicao!.itens[0].partes[0].valor).toBeCloseTo(1000 * 0.057 * 0.95, 6);
    expect(m.tabela!.linhas[0].celulas).toEqual(['TR57', '1.000', '—', '—', '1.000', '54,2']);
  });

  it('o layout põe a composição, depois a tabela, e cresce com as linhas da tabela', () => {
    const m = modeloEstoque(saldos, 'novo', ctx);
    const l = calcularLayout(m);
    expect(l.composicao!.yTitulo).toBeLessThan(l.tabela!.yTitulo);
    const maisLinhas = calcularLayout({ ...m, tabela: { ...m.tabela!, linhas: [...m.tabela!.linhas, ...m.tabela!.linhas] } });
    expect(maisLinhas.altura).toBeGreaterThan(l.altura);
  });
});
