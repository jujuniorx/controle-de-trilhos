import { describe, expect, it } from 'vitest';
import { buscarEstacoesOuKm, buscarEstacoes, estacaoPorSigla, estacoesPertoDoKm, lerKm, nomesDoLocal, siglasDoTexto } from '@/lib/domain/estacoes';

describe('estações da Rumo', () => {
  it('acha a estação pela sigla', () => {
    expect(estacaoPorSigla('ZPT')?.nome).toBe('PARATINGA');
    expect(estacaoPorSigla('zma')?.nome).toBe('MATÃO');
    expect(estacaoPorSigla('EFH')).toBeNull();
  });

  it('busca pelo nome sem acento e pela sigla', () => {
    const rio = buscarEstacoes('rio claro').map((e) => e.sigla);
    expect(rio).toContain('ZRX');
    expect(rio).toContain('ZRO');
    expect(buscarEstacoes('matao').map((e) => e.sigla)).toContain('ZMA');
    expect(buscarEstacoes('zma')[0]?.sigla).toBe('ZMA');
    expect(buscarEstacoes('')).toEqual([]);
    // Empate: as de São Paulo (Z) vêm antes ('mata' combina com Mata/RS e Matão/SP).
    expect(buscarEstacoes('mata')[0]?.sigla).toBe('ZMA');
  });

  it('lê o km nos formatos do papel', () => {
    expect(lerKm('243+900')).toBe(243.9);
    expect(lerKm('243,9')).toBe(243.9);
    expect(lerKm('243.900')).toBe(243.9);
    expect(lerKm('243900')).toBe(243.9);
    expect(lerKm(' 91 + 400 ')).toBe(91.4);
    expect(lerKm('')).toBeNull();
    expect(lerKm('abc')).toBeNull();
  });

  it('sugere a estação do trecho do km', () => {
    expect(estacoesPertoDoKm(243.9, 244.6, { sp: true })[0]?.estacao.sigla).toBe('ZOI');
    expect(estacoesPertoDoKm(91.4, 92.4, { sp: true, preferidas: ['ZDC'] })[0]?.estacao.sigla).toBe('ZDC');
  });

  it('acha a estação de junção por qualquer ramal', () => {
    expect(estacoesPertoDoKm(158.9, null, { sp: true }).map((x) => x.estacao.sigla)).toContain('ZEV');
    expect(estacoesPertoDoKm(64.9, null, { sp: true }).map((x) => x.estacao.sigla)).toContain('ZEV');
  });

  it('separa várias siglas e mostra os nomes', () => {
    expect(siglasDoTexto('ZEV, ZEM')).toEqual(['ZEV', 'ZEM']);
    expect(siglasDoTexto('zev / zem')).toEqual(['ZEV', 'ZEM']);
    expect(nomesDoLocal('ZEV, ZEM')).toBe('Ev. de Souza · Embu-Guaçu');
    expect(nomesDoLocal('EFH')).toBe('');
    expect(nomesDoLocal('')).toBe('');
  });
});

describe('busca pelo km', () => {
  it('km digitado traz as estações perto, a mais perto primeiro', () => {
    const r = buscarEstacoesOuKm('243+617');
    expect(r[0]?.estacao.sigla).toBe('ZOI');
    expect(r[0]?.distancia).toBe(0);
    expect(buscarEstacoesOuKm('km 243,6')[0]?.estacao.sigla).toBe('ZOI');
  });

  it('nome e sigla continuam funcionando', () => {
    expect(buscarEstacoesOuKm('zoi')[0]?.estacao.sigla).toBe('ZOI');
    expect(buscarEstacoesOuKm('zoi')[0]?.distancia).toBeUndefined();
    expect(buscarEstacoesOuKm('')).toEqual([]);
  });
});

describe('lista aberta antes de digitar', () => {
  it('põe as usadas no topo, sem repetir embaixo, e mantém a que não está no mapa', async () => {
    const { ESTACOES_EM_ORDEM, listaAberta, siglasDoNome } = await import('@/lib/domain/estacoes');
    const l = listaAberta(['ZRX', 'LSE']);
    expect(l.usadas.map((u) => [u.sigla, !!u.estacao])).toEqual([['ZRX', true], ['LSE', false]]);
    expect(l.demais.some((e) => e.sigla === 'ZRX')).toBe(false);
    expect(l.demais).toHaveLength(ESTACOES_EM_ORDEM.length - 1);
    expect(l.demais[0]!.sigla.startsWith('Z')).toBe(true);
    expect(siglasDoNome('Paratinga - SP')).toEqual(['ZPT']);
  });
});
