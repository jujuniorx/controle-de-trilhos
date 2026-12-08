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
    expect(m.subtitulo).toBe('Como estava em 03/12/2026');
    expect(modeloEstoque(saldos, 'novo', { hoje: '2026-12-03', posicao: '2026-12-03' }).subtitulo).toBe('Atualizado em 03/12/2026');
    expect(m.destaques.map((d) => d.valor)).toEqual(['4.224', '10', '1.104']);
    expect(m.destaques[2].detalhe).toBe('Dá para formar mais 2 TLS');
    // Perfil com mais trilho primeiro na barra; a legenda só tem as partes que existem.
    expect(m.composicao!.itens.map((i) => i.nome)).toEqual(['TR68', 'TR60 diversos']);
    expect(m.composicao!.legenda.map((l) => l.rotulo)).toEqual(['TLS', 'Barras lisas', 'Com furos']);
  });

  it('trilho novo: visão detalhada com um bloco por perfil, total só com mais de uma linha, e zero vira "—"', () => {
    const t = modeloEstoque(saldos, 'novo', ctx).tabela!;
    expect(t.titulo).toBe('Visão detalhada');
    expect(t.linhas.filter((l) => l.subtitulo).map((l) => l.celulas[0])).toEqual(['TR60 diversos', 'TR68']);
    expect(t.linhas.filter((l) => l.destaque).map((l) => l.celulas[0])).toEqual(['Total TR68']);
    const de21 = t.linhas.find((l) => l.celulas[0] === 'Novo 21 metros')!;
    expect(de21.celulas).toEqual(['Novo 21 metros', 'Nippon', '—', '—', '432', '—', '—', '—', '432', '—']);
    // Pangang: 22 lisas e 4 com furos formam 2 TLS; Evraz (2 lisas, sem furos) não forma.
    const pangang = t.linhas.find((l) => l.celulas[1] === 'Pangang')!;
    expect(pangang.celulas.at(-1)).toBe('2');
  });

  it('sem caixa de pontos de atenção', () => {
    expect(modeloEstoque(saldos, 'novo', ctx).avisos).toBeUndefined();
    expect(modeloEstoque(saldos, 'geral', ctx).avisos).toBeUndefined();
  });

  it('geral: novo, reemprego e sucata somados por perfil, em metros e toneladas', () => {
    const m = modeloEstoque(saldos, 'geral', ctx);
    expect(m.titulo).toBe('Estoque de trilhos');
    expect(m.notaDestaques).toBeUndefined();
    expect(m.destaques.map((d) => d.rotulo)).toEqual(['Total no pátio', 'Trilho novo', 'Reemprego', 'Sucata']);
    expect(m.destaques[1].valor).toBe('4.224');
    expect(m.destaques[2].valor).toBe('500');
    expect(m.destaques[3].valor).toBe('54');
    const total = m.tabela!.linhas.at(-1)!.celulas;
    // novo 4.224 + reemprego 500 + sucata 1.000 = 5.724 m
    expect(total[0]).toBe('Total');
    expect(total.at(-2)).toBe('5.724');
    expect(m.tabelas!.map((t) => t.titulo)).toEqual(['Trilho novo · visão detalhada', 'Reemprego · por classificação', 'Sucata · por classe']);
    expect(m.composicao!.legenda.map((l) => l.rotulo)).toEqual(['Trilho novo', 'Reemprego', 'Sucata']);
  });

  it('geral: o layout põe cada tabela abaixo da anterior', () => {
    const l = calcularLayout(modeloEstoque(saldos, 'geral', ctx));
    expect(l.tabelas).toHaveLength(3);
    expect(l.tabela!.yTitulo).toBeLessThan(l.tabelas[0]!.yTitulo);
    expect(l.tabelas[0]!.yTitulo).toBeLessThan(l.tabelas[1]!.yTitulo);
    expect(l.altura).toBeGreaterThan(l.tabelas[2]!.yLinhas);
  });

  it('reemprego: G1, G2 e G3 com a parte de cada um, sem coluna de TLS quando não há', () => {
    const m = modeloEstoque(saldos, 'reemprego', ctx);
    expect(m.destaques.map((d) => [d.valor, d.detalhe])).toEqual([
      ['100', '20% do reemprego'],
      ['300', '60% do reemprego'],
      ['100', '20% do reemprego'],
    ]);
    // Como na planilha: uma linha por perfil e classificação, e a classificação do procedimento embaixo.
    expect(m.tabela!.linhas.map((l) => l.celulas.slice(0, 2))).toEqual([
      ['TR60 diversos', 'G1 · Reemprego'],
      ['TR60 diversos', 'G2 · Reemprego'],
      ['TR68', 'G3 · Reemprego'],
      ['Total', ''],
    ]);
    expect(m.tabela!.linhas.at(-1)!.celulas).toEqual(['Total', '', '—', '—', '500', '500', '30,8']);
    expect(m.tabela!.rodape!.itens.map((i) => i.slice(0, 9))).toEqual(['Trilho G1', 'Trilho G2', 'Trilho G3']);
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

describe('estoque geral com TLS de reemprego', () => {
  it('o TLS de reemprego conta nos metros do reemprego e no total do pátio', () => {
    const comTls: Saldo[] = [...saldos, s({ secao: 'REEMPREGO', perfil: 'TR60', tipo: 'TLS', classe: 'TLS', metros: 624, unidades: 2 })];
    const m = modeloEstoque(comTls, 'geral', ctx);
    expect(m.destaques[2].valor).toBe('1.124');
    expect(m.tabela!.linhas.at(-1)!.celulas.at(-2)).toBe('6.348');
  });
});

describe('estoque geral com SAP', () => {
  it('mostra o quadro do SAP por malha e a conferência com o pátio, só quando há SAP', () => {
    const semSap = modeloEstoque(saldos, 'geral', ctx);
    expect(semSap.tabelas!.map((t) => t.titulo)).not.toContain('Estoque contábil (SAP)');
    const m = modeloEstoque(saldos, 'geral', { ...ctx, sap: { TLS_TR68_MP: 212.16, BARRAS_TR68_MN: 1 } });
    const sap = m.tabelas!.find((t) => t.titulo === 'Estoque contábil (SAP)')!;
    expect(sap.linhas.map((l) => l.celulas[0])).toEqual(['TR60', 'TR68', 'TR60 REE']);
    expect(sap.linhas[1].celulas.slice(1, 5)).toEqual(['212,160', '—', '—', '212,160']);
    const conf = m.tabelas!.find((t) => t.titulo === 'SAP x pátio')!;
    // 212,16 t de TR68 = 10 TLS, os mesmos do pátio.
    expect(conf.linhas.find((l) => l.celulas[0] === 'TLS TR68')!.celulas.at(-1)).toBe('Bate');
  });
});
