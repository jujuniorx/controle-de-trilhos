import { describe, expect, it } from 'vitest';
import base from '../fixtures/caminhoes-2026.json';
import { CADASTROS_PADRAO, metasPadrao } from '@/lib/config/padroes';
import { lerMotivoCaminhao } from '@/lib/domain/caminhaoMotivos';
import { montarRelatorioCaminhoes, type DiaCaminhao } from '@/lib/domain/relatorioCaminhoes';

const dias: DiaCaminhao[] = (base as [string, string, number, number, string][]).map(([data, caminhao, soldas, reprovadas, motivo]) => ({ data, caminhao, soldas, reprovadas, motivo }));
const metas = metasPadrao(2026);

describe('relatório dos caminhões: 2026 igual ao aprovado em 17/12', () => {
  const m = { ...metas, caminhao: { ...metas.caminhao, meses: [50, 41, 44, 46, 46, 41, 46, 44, 44, 49, 44, 47] } };
  const r = montarRelatorioCaminhoes(dias, m, CADASTROS_PADRAO.caminhoes, { ano: 2026, mes: null, inicio: '2026-01-01', fim: '2026-12-16' }, { CW03: '2026-11-16' });
  it('totais, meta e caminhões', () => {
    expect(r.totais).toMatchObject({ aprovadas: 500, reprovadas: 27, diasComSolda: 135 });
    expect([Math.round(r.meta.ate), r.meta.total]).toEqual([519, 542]);
    expect(r.caminhoes.map((c) => [c.codigo, c.aprovadas, c.diasComSolda, Math.round(1000 * c.disponibilidade!)])).toEqual([['CW01', 308, 83, 969], ['CW02', 192, 52, 669]]);
    expect(r.fora.map((c) => [c.aprovadas, Math.round(1000 * c.disponibilidade!), c.rodape])).toEqual([[761, 714, 'Em operação desde 16/11']]);
  });
  it('disponibilidade e causas', () => {
    expect(r.disp).toMatchObject({ producao: 135, programadas: 177, perdas: 229, interna: 52, externa: 177, foraDaMeta: 145, semRegistro: 14 });
    expect(r.disp.linhasPerda.map((l) => [l.codigo, l.dias, ...l.porCaminhao])).toEqual([['FAIXA_NEGADA', 150, 119, 31], ['AVARIA', 46, 7, 39], ['CHUVA', 17, 10, 7], ['TERCEIROS', 10, 9, 1], ['MANUTENCAO', 6, 0, 6]]);
  });
  it('síntese escrita sozinha', () => {
    expect(r.resumo).toBe('CW01 e CW02 totalizaram 500 soldas aprovadas no período, o que corresponde a 96% da meta acumulada (519) e a 92% da meta anual (542), com índice de aprovação de 94,9%. A faixa não concedida pelo CCO respondeu por 66% dos dias de indisponibilidade; as causas internas (avaria e manutenção corretiva) representaram 23%, concentradas no CW02. O CW03, que não integra a meta, registrou 761 soldas aprovadas desde o início da operação, em 16/11.');
  });
  it('um mês: colunas por semana e meta proporcional', () => {
    const mes = montarRelatorioCaminhoes(dias, m, CADASTROS_PADRAO.caminhoes, { ano: 2026, mes: 11, inicio: '2026-11-01', fim: '2026-11-30' });
    expect(mes.colunas.map((c) => c.rotulo)).toEqual(['1 a 7', '8 a 14', '15 a 21', '22 a 28', '29 a 30']);
    expect(mes.totais.aprovadas).toBe(28);
    expect(mes.colunas.reduce((a, c) => a + c.meta, 0)).toBeCloseTo(44, 6);
  });
});

describe('motivo do dia do caminhão', () => {
  it.each([
    ['Faixa negada', 'FAIXA_NEGADA'],
    ['Sem liberação de boletim devido à retomada da circulação após ocorrência ZAC.', 'FAIXA_NEGADA'],
    ['Sem produção devido à chuva no local.', 'CHUVA'],
    ['Gerador Cummins avariado', 'AVARIA'],
    ['Manutenção', 'MANUTENCAO'],
    ['Folga', 'FOLGA'],
    ['Deslocamento para folga', 'DESLOCAMENTO'],
    ['Deslocamento para início de escala.', 'DESLOCAMENTO'],
    ['Deslocamento: Sem operação, com deslocamento para ZRX previsto e manutenção programada futuramente.', 'DESLOCAMENTO'],
    ['Sem operação.', 'SEM_OPERACAO'],
    ['Operação Rumo', null],
    ['', null],
  ])('%s', (obs, esperado) => expect(lerMotivoCaminhao(obs)).toBe(esperado));
});
