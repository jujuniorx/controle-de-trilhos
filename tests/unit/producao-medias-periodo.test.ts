import { describe, expect, it } from 'vitest';
import { agrupamentoDoPeriodo, agruparMotivo, calcularMediasPeriodo, type DiaMedia } from '@/lib/producao/mediasPeriodo';

const linha = (hora: string, soldas: number, paradas: [number, string | null][] = []) => ({ hora, soldas, paradas: paradas.map(([minutos, descricao]) => ({ minutos, descricao })) });

const dias: DiaMedia[] = [
  { data: '2026-11-10', soldas: 20, tlsFormados: 2, paradaMin: 30, linhas: [linha('07:00', 2, [[25, 'Reunião - DDS - Prontidão']]), linha('08:00', 9, [[5, 'Tala e acabamento']]), linha('09:00', 9)] },
  { data: '2026-11-11', soldas: 10, tlsFormados: 1, paradaMin: 210, linhas: [linha('07:00', 4), linha('13:00', 6, [[210, 'Carregamento do trilheiro']])] },
  { data: '2026-11-12', soldas: 5, tlsFormados: 0, paradaMin: 0, linhas: [linha('07:00', 5)] },
];

describe('médias do período da Produção', () => {
  it('deixa o dia de hoje fora das médias, mas mostra no gráfico como parcial', () => {
    const m = calcularMediasPeriodo(dias, '2026-11-12');
    expect(m.diasConsiderados).toBe(2);
    expect(m.parcial).toBe('2026-11-12');
    expect(m.soldasDia).toBe(15);
    expect(m.tlsDia).toBe(1.5);
    expect(m.paradoDiaMin).toBe(120);
    expect(m.porDia.map((d) => d.parcial)).toEqual([false, false, true]);
  });

  it('soldas por hora rodando: cada hora tem no máximo 60 min de parada', () => {
    const m = calcularMediasPeriodo(dias, '2026-11-30');
    // 35 soldas; rodando: 35 + 55 + 60 + 60 + 0 + 60 = 270 min
    expect(m.soldasHoraRodando).toBe(7.8);
  });

  it('média de cada hora e motivos agrupados', () => {
    const m = calcularMediasPeriodo(dias, '2026-11-30');
    expect(m.porHora.find((h) => h.hora === '07:00')).toEqual({ hora: '07:00', media: 3.7, dias: 3 });
    expect(m.motivos[0]).toEqual({ motivo: 'Carregamento do trilheiro', minutos: 210 });
    expect(m.motivos.map((x) => x.motivo)).toContain('Reunião (DDS)');
  });

  it('dias só do estaleiro antigo entram na média de soldas, não na de TLS', () => {
    const m = calcularMediasPeriodo([{ data: '2026-01-05', soldas: 40, tlsFormados: null, paradaMin: null }, dias[0]!], '2026-11-30');
    expect(m.soldasDia).toBe(30);
    expect(m.tlsDia).toBe(2);
  });

  it('junta motivos escritos de jeitos diferentes', () => {
    expect(agruparMotivo('Troca da escova')).toBe('Manutenção');
    expect(agruparMotivo('Manutenção corretiva na Schlatter')).toBe('Manutenção');
    expect(agruparMotivo('Aguardando trilho, manutenção na escovadora')).toBe('Aguardando trilho');
    expect(agruparMotivo('Troca de perfil  e alinhamento das facas')).toBe('Troca de perfil');
    expect(agruparMotivo(null)).toBe('Sem motivo');
    expect(agruparMotivo('Aguardando acabamento; Aguardando trilho')).toBe('Aguardando acabamento');
  });
});

describe('gráfico de soldas em períodos longos', () => {
  const dia = (data: string, soldas: number): DiaMedia => ({ data, soldas, tlsFormados: null, paradaMin: null });

  it('até 35 dias mostra dia a dia', () => {
    expect(agrupamentoDoPeriodo('2026-11-01', '2026-12-05')).toBe('dia');
    expect(agrupamentoDoPeriodo('2026-11-01', '2026-12-06')).toBe('semana');
    expect(agrupamentoDoPeriodo('2026-01-05', '2026-11-30')).toBe('mes');
  });

  it('por semana: média de soldas por dia de cada semana (segunda a domingo)', () => {
    const m = calcularMediasPeriodo([dia('2026-09-01', 40), dia('2026-09-02', 60), dia('2026-09-08', 50), dia('2026-11-30', 20)], '2026-11-30');
    expect(m.agrupamento).toBe('semana');
    expect(m.serie).toEqual([
      { rotulo: '31/08', valor: 50, parcial: false },
      { rotulo: '07/09', valor: 50, parcial: false },
      { rotulo: '30/11', valor: 20, parcial: true },
    ]);
  });

  it('por mês, com o ano no rótulo quando o período passa de um ano', () => {
    const m = calcularMediasPeriodo([dia('2025-12-10', 30), dia('2026-01-05', 50), dia('2026-01-06', 70)], '2026-11-30');
    expect(m.agrupamento).toBe('dia');
    const ano = calcularMediasPeriodo([dia('2025-12-10', 30), dia('2026-01-05', 50), dia('2026-01-06', 70)], '2026-11-30', { de: '2025-12-01', ate: '2026-11-30' });
    expect(ano.agrupamento).toBe('mes');
    expect(ano.serie.map((s) => [s.rotulo, s.valor])).toEqual([['dez/25', 30], ['jan/26', 60]]);
  });
});
