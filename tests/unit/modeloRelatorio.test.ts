import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ prisma: {} }));

import { calcularLayout, corDaEscala, formatarBarra, quebrarTexto, diaDoAno, type ModeloRelatorio } from '@/lib/domain/modeloRelatorio';
import { modeloPatio, modeloGeracao, modeloSerra } from '@/lib/domain/modelos/setores';
import { subtituloDoPeriodo } from '@/lib/domain/modelos/comum';
import type { RelatorioSetor } from '@/lib/services/relatorioSetor';
import { TURMAS_GERACAO } from '@/lib/domain/geracaoTurmas';

const base: ModeloRelatorio = {
  id: 'x', titulo: 'T', subtitulo: 'S', destaques: [], porMes: true, fonte: 'f', geradoEm: '01/01/2026',
};

function relatorio(slug: RelatorioSetor['slug'], colunas: number, linhas: number[][], ultimo: string | null = '2026-02-10'): RelatorioSetor {
  const totais = Array.from({ length: colunas }, (_, c) => linhas.reduce((t, l) => t + (l[c] ?? 0), 0));
  return {
    slug, titulo: 'Rel', empilhar: [], ultimoLancamento: ultimo,
    periodo: { ano: 2026, mes: null, ate: null, inicio: '2026-01-01', fim: '2026-02-28', parcial: true, rotulo: 'Ano de 2026 (até 28/02/2026)' },
    colunas: Array.from({ length: colunas }, (_, c) => ({ rotulo: `c${c}`, casas: 1, unidade: 'x' })),
    totais,
    linhas: linhas.map((valores, i) => ({ chave: String(i + 1).padStart(2, '0'), rotulo: ['Jan', 'Fev'][i], valores })),
  };
}

describe('modelo compartilhado dos relatórios', () => {
  it('formatarBarra usa "k" de mil para cima', () => {
    expect(formatarBarra(999, 0)).toBe('999');
    expect(formatarBarra(1200, 0)).toBe('1,2k');
  });

  it('quebrarTexto respeita o limite e as quebras de linha', () => {
    expect(quebrarTexto('um dois três quatro', 9)).toEqual(['um dois', 'três', 'quatro']);
    expect(quebrarTexto('a\nb', 50)).toEqual(['a', 'b']);
  });

  it('corDaEscala vai do cartão à cor cheia e trava em 0 e 1', () => {
    expect(corDaEscala('ruim', 0)).toBe('rgb(243,246,251)');
    expect(corDaEscala('ruim', 1)).toBe('rgb(214,69,65)');
    expect(corDaEscala('ruim', 5)).toBe(corDaEscala('ruim', 1));
    expect(corDaEscala('volume', -1)).toBe(corDaEscala('volume', 0));
  });

  it('diaDoAno conta 1º de janeiro como 1', () => {
    expect(diaDoAno(2026, 1, 1)).toBe(1);
    expect(diaDoAno(2026, 12, 31)).toBe(365);
  });

  it('o layout cresce quando entram as partes opcionais e mantém a ordem', () => {
    const vazio = calcularLayout(base);
    const completo = calcularLayout({
      ...base,
      notaDestaques: 'n',
      observacao: 'obs',
      secao: { titulo: 's', legenda: [], notaEscala: 'e', casas: 0, unidades: [{ nome: 'a', resumo: '', barras: [] }] },
      calor: { titulo: 'c', colunas: [], linhas: [{ nome: 'a', celulas: [] }], escala: 'ruim', legenda: { intensidades: [], rotulos: [], texto: '' } },
      curva: { titulo: 'k', ano: 2026, real: [], topo: 10, passo: 5, casas: 0 },
    });
    expect(completo.altura).toBeGreaterThan(vazio.altura);
    expect(completo.secao!.yTitulo).toBeLessThan(completo.calor!.yTitulo);
    expect(completo.calor!.yTitulo).toBeLessThan(completo.curva!.yTitulo);
    expect(completo.obs!.linhas).toEqual(['obs']);
  });

  it('mais de 3 unidades vão para uma segunda linha de cartões', () => {
    const un = (nome: string) => ({ nome, resumo: '', barras: [] });
    const l = calcularLayout({ ...base, secao: { titulo: 's', legenda: [], notaEscala: '', casas: 0, unidades: ['a', 'b', 'c', 'd', 'e'].map(un) } });
    expect(l.secao!.linhas).toBe(2);
    expect(l.secao!.colunas).toBe(3);
  });

  it('o subtítulo usa a data do último lançamento', () => {
    expect(subtituloDoPeriodo(relatorio('serra', 4, [[1, 1, 1, 0]]))).toBe('Ano de 2026 (até 10/02/2026)');
    expect(subtituloDoPeriodo(relatorio('serra', 4, [[1, 1, 1, 0]], null))).toBe('Ano de 2026');
  });
});

describe('adaptadores dos setores', () => {
  it('pátio: recebido e enviado somam as colunas por material e o saldo é a diferença', () => {
    // colunas 4-6 recebido (Novo, Reemprego, Sucata); 7-9 enviado
    const r = relatorio('patio', 10, [[1, 0, 0, 0, 0, 10, 5, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 3, 4, 2]]);
    const m = modeloPatio(r, 'id', { hoje: '2026-03-01' });
    expect(m.destaques.map((d) => d.valor)).toEqual(['15,0', '9,0', '6,0']);
    expect(m.secao!.unidades.map((u) => u.nome)).toEqual(['Novo', 'Reemprego', 'Sucata']);
    expect(m.curva!.real.at(-1)!.valor).toBe(15);
    expect(m.curva!.meta!.at(-1)!.valor).toBe(9);
  });

  it('geração: % do plano e cor de falta de plano; sem plano a célula fica vazia', () => {
    const n = TURMAS_GERACAO.length;
    const linha = (plano: number, real: number) => [plano, ...Array(n - 1).fill(0), real, ...Array(n - 1).fill(0)];
    const r = relatorio('geracao', n * 2, [linha(100, 50), linha(0, 20)]);
    const m = modeloGeracao(r, 'id', { hoje: '2026-03-01' });
    const [jan, fev] = m.calor!.linhas[0].celulas;
    expect(jan!.texto).toBe('50%');
    expect(jan!.intensidade).toBe(1);
    expect(fev).toBeNull();
    expect(m.destaques[0].tom).toBe('ruim');
  });

  it('serra: sem meta mensal, a linha da meta é reta e o cartão mostra o que falta', () => {
    const r = relatorio('serra', 4, [[10, 105, 10, 0], [20, 210, 0, 20]]);
    const m = modeloSerra(r, 'id', { hoje: '2026-03-01' });
    expect(m.curva!.meta!.map((p) => p.valor)).toEqual([47625, 47625]);
    expect(m.destaques[1].rotulo).toBe('Falta chegar');
  });
});

describe('peso por material do pátio', () => {
  it('a soma por material é igual ao pesoMovimentacao (inclusive sucata com peso real)', async () => {
    const { pesoPorMaterial } = await import('@/lib/services/relatorioSetor');
    const { pesoMovimentacao } = await import('@/lib/services/relatorio');
    const grupo = (tipoMaterial: string, peso: number, metros: number) => ({ tipoMaterial, pesoInformado: null, pesoCalculado: peso, metrosTotal: metros, perfil: 'TR57', medicoes: [] });
    const movs: any[] = [
      { tipo: 'RECEBIMENTO', pesoSucataReal: 9, grupos: [grupo('SUCATA', 5, 50), grupo('SUCATA', 4, 50), grupo('REEMPREGO', 3, 10)] },
      { tipo: 'RECEBIMENTO', pesoSucataReal: null, grupos: [grupo('SUCATA', 5, 50), grupo('NOVO', 2, 10)] },
      { tipo: 'RECEBIMENTO', pesoSucataReal: 7, grupos: [grupo('REEMPREGO', 3, 10)] },
      { tipo: 'REMETIDO', pesoSucataReal: null, grupos: [grupo('NOVO', 8, 10), grupo('SUCATA', 1, 5)] },
    ];
    for (const mov of movs) {
      const soma = pesoPorMaterial(mov).reduce((t, v) => t + v, 0);
      expect(soma).toBeCloseTo(pesoMovimentacao(mov), 6);
    }
    expect(pesoPorMaterial(movs[3]).slice(0, 3)).toEqual([0, 0, 0]);
  });
});
