import { describe, it, expect } from 'vitest';
import {
  LINHAS_PADRAO,
  linhasDoMes,
  validarGrupo,
  validarItem,
  moverNaOrdem,
  lerSemana,
  gravarSemana,
  lerMudanca,
  contarDia,
  montarMes,
  montarHistorico,
  sugerirMes,
  versaoDaEscala,
  versaoMaisNova,
  type LinhasEscala,
} from '@/lib/usina/escala';

const comNova = (): LinhasEscala => ({
  grupos: [...LINHAS_PADRAO.grupos, { id: 'PORTICOS', nome: 'Pórticos', ordem: 4, ativo: true }],
  itens: [...LINHAS_PADRAO.itens, { id: 'Iabc123', rotulo: 'Pórtico 1', detalhe: '', grupoId: 'PORTICOS', ordem: 1, ativo: true }],
});

describe('linhas editáveis da escala', () => {
  it('começa com os 3 grupos e as 9 linhas de sempre, com os mesmos identificadores', () => {
    expect(LINHAS_PADRAO.grupos.map((g) => g.nome)).toEqual(['Caminhões de solda', 'Trilheiros', 'Geração de trilho']);
    expect(LINHAS_PADRAO.itens.map((i) => i.id)).toEqual(['CW01', 'CW02', 'CW03', 'E40', 'E42', 'E46', 'ALECIO', 'REGINALDO', 'JEAN']);
    expect(LINHAS_PADRAO.itens.find((i) => i.id === 'CW01')?.detalhe).toBe('E17');
  });

  it('mostra no mês os grupos e linhas ativos, na ordem, e uma linha nova no grupo dela', () => {
    const g = linhasDoMes(comNova(), {});
    expect(g.map((x) => x.grupo.nome)).toEqual(['Caminhões de solda', 'Trilheiros', 'Geração de trilho', 'Pórticos']);
    expect(g[3].itens.map((i) => i.rotulo)).toEqual(['Pórtico 1']);
  });

  it('esconde linha desativada, mas mantém quando tem dia marcado no mês', () => {
    const l = comNova();
    l.itens = l.itens.map((i) => (i.id === 'JEAN' ? { ...i, ativo: false } : i));
    expect(linhasDoMes(l, {}).find((x) => x.grupo.id === 'GERACAO')!.itens.map((i) => i.id)).toEqual(['ALECIO', 'REGINALDO']);
    const comDia = linhasDoMes(l, { JEAN: { '2026-12-02': 'F' } });
    expect(comDia.find((x) => x.grupo.id === 'GERACAO')!.itens.map((i) => i.id)).toEqual(['ALECIO', 'REGINALDO', 'JEAN']);
  });

  it('grupo desativado esconde as linhas dele, e grupo sem linha não aparece', () => {
    const l = comNova();
    l.grupos = l.grupos.map((g) => (g.id === 'TRILHEIROS' ? { ...g, ativo: false } : g));
    l.grupos.push({ id: 'VAZIO', nome: 'Vazio', ordem: 9, ativo: true });
    const nomes = linhasDoMes(l, {}).map((x) => x.grupo.id);
    expect(nomes).toEqual(['CAMINHOES', 'GERACAO', 'PORTICOS']);
  });

  it('confere nomes de grupo e linha', () => {
    const l = LINHAS_PADRAO;
    expect(validarGrupo({ nome: '' }, l.grupos)).toMatch(/nome/i);
    expect(validarGrupo({ nome: 'trilheiros' }, l.grupos)).toMatch(/já existe/i);
    expect(validarGrupo({ id: 'TRILHEIROS', nome: 'Trilheiros' }, l.grupos)).toBe(null);
    expect(validarItem({ rotulo: 'CW04', detalhe: '', grupoId: 'CAMINHOES' }, l)).toBe(null);
    expect(validarItem({ rotulo: 'cw01', detalhe: '', grupoId: 'CAMINHOES' }, l)).toMatch(/já existe/i);
    expect(validarItem({ id: 'CW01', rotulo: 'CW01', detalhe: 'E19', grupoId: 'CAMINHOES' }, l)).toBe(null);
    expect(validarItem({ rotulo: 'X', detalhe: '', grupoId: 'NAO_EXISTE' }, l)).toMatch(/grupo/i);
    expect(validarItem({ rotulo: '', detalhe: '', grupoId: 'CAMINHOES' }, l)).toMatch(/nome/i);
  });

  it('sobe e desce na ordem, sem passar das pontas', () => {
    const lista = [
      { id: 'a', ordem: 1 },
      { id: 'b', ordem: 2 },
      { id: 'c', ordem: 3 },
    ];
    expect(moverNaOrdem(lista, 'b', -1)).toEqual([
      { id: 'b', ordem: 1 },
      { id: 'a', ordem: 2 },
      { id: 'c', ordem: 3 },
    ]);
    expect(moverNaOrdem(lista, 'a', -1)).toBe(null);
    expect(moverNaOrdem(lista, 'c', 1)).toBe(null);
  });

  it('linha nova é gravada e lida na semana', () => {
    const s = lerSemana(null, '2026-12-07');
    s.celulas.Iabc123 = { '2026-12-08': 'O' };
    expect(lerSemana(gravarSemana(s), '2026-12-07').celulas.Iabc123).toEqual({ '2026-12-08': 'O' });
  });

  it('salvar aceita só as linhas cadastradas', () => {
    const m = lerMudanca('2026-12', { celulas: { Iabc123: { '2026-12-01': 'O' }, LIXO: { '2026-12-01': 'O' } } }, undefined, new Set(['Iabc123']));
    expect(m.celulas.Iabc123).toEqual({ '2026-12-01': 'O' });
    expect(m.celulas.LIXO).toBeUndefined();
  });

  it('conta em operação só as linhas mostradas', () => {
    const celulas = { CW01: { '2026-12-02': 'O' }, VELHA: { '2026-12-02': 'O' } };
    expect(contarDia(celulas, '2026-12-02', ['CW01']).O).toBe(1);
  });

  it('a escala automática aprende o ritmo da linha nova e não sugere para linha desativada', () => {
    // 2 semanas preenchidas da linha nova e do Jean no fim de novembro.
    const s1 = lerSemana(null, '2026-11-16');
    const s2 = lerSemana(null, '2026-11-23');
    for (const s of [s1, s2]) for (const iso of s.dias) {
      s.celulas.Iabc123 = { ...(s.celulas.Iabc123 ?? {}), [iso]: s === s1 ? 'O' : 'F' };
      s.celulas.JEAN = { ...(s.celulas.JEAN ?? {}), [iso]: 'O' };
    }
    const textos = { '2026-11-16': gravarSemana(s1), '2026-11-23': gravarSemana(s2) };
    const mes = montarMes('2026-12', textos);
    const sug = sugerirMes(mes, montarHistorico(textos), ['Iabc123']);
    expect(sug.celulas.Iabc123['2026-12-01']).toBe('O');
    expect(sug.celulas.Iabc123['2026-12-08']).toBe('F');
    expect(sug.celulas.JEAN).toBeUndefined();
  });
});

describe('versão da escala do mês', () => {
  it('é a semana gravada por último, com quem gravou', () => {
    const v = versaoDaEscala([
      { atualizadoEm: new Date('2026-12-08T17:50:43.523Z'), atualizadoPor: 'Junior' },
      { atualizadoEm: new Date('2026-12-08T17:50:43.570Z'), atualizadoPor: 'Daniel' },
      { atualizadoEm: new Date('2026-12-01T10:00:00.000Z'), atualizadoPor: null },
    ]);
    expect(v).toEqual({ versao: '2026-12-08T17:50:43.570Z', por: 'Daniel' });
    expect(versaoDaEscala([])).toEqual({ versao: '', por: '' });
  });

  it('diz se uma versão é mais nova que a da tela', () => {
    expect(versaoMaisNova('2026-12-08T17:50:43.570Z', '2026-12-08T17:50:43.523Z')).toBe(true);
    expect(versaoMaisNova('2026-12-08T17:50:43.570Z', '2026-12-08T17:50:43.570Z')).toBe(false);
    expect(versaoMaisNova('2026-12-08T17:50:43.570Z', '')).toBe(true);
    expect(versaoMaisNova('', '2026-12-08T17:50:43.570Z')).toBe(false);
  });
});
