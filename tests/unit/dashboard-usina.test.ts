import { describe, it, expect } from 'vitest';
import { montarDashboard, desenharDashboard, motivoDeCorte, motivoNaObservacao, diaDeReferencia, referenciaDashboard, type DiaDoDashboard } from '@/lib/domain/dashboardUsina';

const dia = (data: string, soldas: number, cortes: number, trabalho = true, meta = 25, desafio = 30): DiaDoDashboard => ({ data, soldas, cortes, trabalho, meta, desafio });
const dias = [dia('2026-11-30', 40, 2), dia('2026-12-01', 50, 1), dia('2026-12-02', 0, 0, false, 0, 0), dia('2026-12-03', 30, 3), dia('2026-12-04', 10, 0)];
const base = { dias, ref: '2026-12-03', metaDoMes: [500, 400, 600, 600, 600, 512, 500, 500, 500, 500, 500, 500] };

describe('dashboard da usina', () => {
  const d = montarDashboard({ ...base, horas: [{ hora: '07:00', soldas: 2, cortes: 0 }, { hora: '12:00', soldas: 0, cortes: 0 }], motivos: [{ texto: 'multiplos erros', cortes: 3 }, { texto: 'Amostra', cortes: 1 }, { texto: null, cortes: 2 }] });

  it('mostra na produção diária apenas os dias de escala até a referência', () => {
    expect(d.diaria.map((x) => [x.data, x.soldas])).toEqual([['2026-12-01', 50], ['2026-12-03', 30]]);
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
    expect(d.motivos.itens[0]).toEqual({ nome: 'Multiplos erros', n: 3, percentualAcumulado: 0.75 });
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
  it('usa o dia civil anterior em Brasília inclusive domingo e virada de ano', () => {
    expect(diaDeReferencia(new Date('2026-12-21T14:00:00Z'))).toBe('2026-12-20');
    expect(diaDeReferencia(new Date('2027-01-01T02:59:59Z'))).toBe('2026-12-30');
    expect(diaDeReferencia(new Date('2027-01-01T03:00:00Z'))).toBe('2026-12-31');
    expect(diaDeReferencia(new Date('2027-03-01T12:00:00Z'))).toBe('2027-02-28');
  });
  it('limita consultas a dias fechados e rejeita datas inválidas', () => {
    expect(referenciaDashboard(undefined, '2026-12-29')).toBe('2026-12-29');
    expect(referenciaDashboard('2026-12-30', '2026-12-29')).toBe('2026-12-29');
    expect(referenciaDashboard('2026-02-30', '2026-12-29')).toBe('2026-12-29');
    expect(referenciaDashboard('2026-12-01', '2026-12-29')).toBe('2026-12-01');
  });
  it('desenha a curva acumulada de motivos no mesmo SVG exportado, ordenando por ocorrências e preservando zeros', () => {
    const r = montarDashboard({ ...base, horas: [], motivos: [{ texto: 'Multiplos erros', cortes: 1 }, { texto: 'Corrente', cortes: 13 }] });
    expect(r.motivos.itens.slice(0, 3).map(m => [m.nome, m.n])).toEqual([['Corrente', 13], ['Multiplos erros', 1], ['Alinhamento', 0]]);
    expect(r.motivos.itens[0].percentualAcumulado).toBeCloseTo(13/14);
    expect(r.motivos.itens[1].percentualAcumulado).toBe(1);
    expect(r.motivos.itens[2].percentualAcumulado).toBe(1);
    expect(r.motivos.itens.every((m, i, itens) => i === 0 || itens[i-1].n >= m.n)).toBe(true);
    expect(r.motivos.itens.at(-1)?.percentualAcumulado).toBe(1);
    expect(desenharDashboard(r)).toContain('id="motivos-retrabalho-percentual"');
    expect(desenharDashboard(r)).toContain('Referência: 03/12/2026');
    const vazio = montarDashboard({ ...base, horas: [], motivos: [] });
    expect(vazio.motivos.itens.every(m => m.percentualAcumulado === 0)).toBe(true);
    expect(desenharDashboard(vazio)).not.toMatch(/NaN|Infinity|undefined/);
    expect(d.nDias).toBe(3);
    expect(d.retrabalho.diario).toHaveLength(3);
  });
});
