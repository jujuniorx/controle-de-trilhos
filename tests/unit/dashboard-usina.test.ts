import { describe, it, expect } from 'vitest';
import { montarDashboard, desenharDashboard, motivoDeCorte, motivoNaObservacao, diaDeReferencia, type DiaDoDashboard } from '@/lib/domain/dashboardUsina';

const dia = (data: string, soldas: number, cortes: number, trabalho = true, meta = 25, desafio = 30): DiaDoDashboard => ({ data, soldas, cortes, trabalho, meta, desafio });
const dias = [dia('2026-11-30', 40, 2), dia('2026-12-01', 50, 1), dia('2026-12-02', 0, 0, false, 0, 0), dia('2026-12-03', 30, 3), dia('2026-12-04', 10, 0)];
const base = { dias, ref: '2026-12-03', metaDoMes: [500, 400, 600, 600, 600, 512, 500, 500, 500, 500, 500, 500] };

describe('dashboard da usina', () => {
  const d = montarDashboard({ ...base, horas: [{ hora: '07:00', soldas: 2, cortes: 0 }, { hora: '12:00', soldas: 0, cortes: 0 }], motivos: [{ texto: 'multiplos erros', cortes: 3 }, { texto: 'Amostra', cortes: 1 }, { texto: null, cortes: 2 }] });

  it('mostra na produção diária os dias de escala do mês inteiro, sem passar do dia de referência', () => {
    expect(d.diaria.map((x) => [x.data, x.soldas])).toEqual([['2026-12-01', 50], ['2026-12-03', 30], ['2026-12-04', null]]);
  });
  it('soma o mês atual e o acumulado dia a dia', () => {
    expect(d.mensal.real.at(-1)).toBe(80);
    expect(d.mensal.real.at(-2)).toBe(40);
    expect(d.mensal.acumulado).toEqual([50, 50, 80]);
  });
  it('calcula o retrabalho como cortes sobre soldas', () => {
    expect(d.retrabalho.diario[0]).toBeCloseTo(0.02);
    expect(d.retrabalho.diario[2]).toBeCloseTo(0.1);
    expect(d.retrabalho.mensal.at(-1)).toBeCloseTo(4 / 80);
    expect(d.retrabalho.acumulado.at(-1)).toBeCloseTo(4 / 80);
  });
  it('usa a meta fixa por hora, com o almoço zerado', () => {
    expect(d.porHora).toHaveLength(10);
    expect(d.porHora[0]).toMatchObject({ hora: 7, soldas: 2, meta: 5, desafio: 6 });
    expect(d.porHora[5]).toMatchObject({ hora: 12, meta: 0, desafio: 0 });
  });
  it('conta os motivos do retrabalho e separa os sem motivo', () => {
    expect(d.motivos.itens[0]).toEqual({ nome: 'Multiplos erros', n: 3 });
    expect(d.motivos.itens.find((m) => m.nome === 'Amostra')?.n).toBe(1);
    expect(d.motivos.semMotivo).toBe(2);
    expect(motivoDeCorte('  CORRENTE ')).toBe('Corrente');
    expect(motivoDeCorte('qualquer coisa')).toBeNull();
  });
  it('desenha a imagem com o título e os seis gráficos', () => {
    const svg = desenharDashboard(d);
    for (const t of ['DASHBOARD USINA DE TRILHOS - TRIAGEM PAULISTA', 'Produção diária', 'Produção Mensal', 'Produtividade - D-1 por hora', 'Retrabalho diário - Dezembro', 'Motivo do Retrabalho - Dezembro', 'Retrabalho - Evolução'])
      expect(svg).toContain(t);
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
  });
  it('lê o motivo na frase do dia que fala dos cortes, sem adivinhar quando há dois', () => {
    expect(motivoNaObservacao('Produção Ok, com 2 cortes por múltiplos erros.')).toBe('Multiplos erros');
    expect(motivoNaObservacao('Produção Ok, com 1 corte devido à baixa corrente.')).toBe('Corrente');
    expect(motivoNaObservacao('Falha na máquina pela manhã. Produção normal.')).toBeNull();
    expect(motivoNaObservacao('2 cortes: 1 por alinhamento e 1 por amostra.')).toBeNull();
    expect(motivoNaObservacao(null)).toBeNull();
  });
  it('vai até o último dia de trabalho antes de hoje, mesmo parado', () => {
    const trabalha = (d: string) => !['2026-12-19', '2026-12-20'].includes(d);
    expect(diaDeReferencia('2026-12-24', '2026-12-14', trabalha)).toBe('2026-12-23');
    expect(diaDeReferencia('2026-12-21', '2026-12-14', trabalha)).toBe('2026-12-18');
    // Sábado com solda conta, mesmo fora da escala.
    expect(diaDeReferencia('2026-12-21', '2026-12-19', trabalha)).toBe('2026-12-19');
    expect(diaDeReferencia('2026-12-24', null, trabalha)).toBe('2026-12-23');
  });
});
