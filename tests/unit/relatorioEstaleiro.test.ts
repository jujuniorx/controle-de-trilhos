import { describe, expect, it } from 'vitest';
import base from '../fixtures/estaleiro-2026.json';
import { metasPadrao } from '@/lib/config/padroes';
import { lerCausa, lerManutencao, type CausaEstaleiro, type Manutencao } from '@/lib/domain/estaleiroCausas';
import { apurarDias, montarRelatorioEstaleiro, type DiaLancado } from '@/lib/domain/relatorioEstaleiro';
import { conjuntoFeriados, ehDiaUtil } from '@/lib/usina/diasUteis';

const feriados = conjuntoFeriados();
const util = (d: string) => ehDiaUtil(d, feriados);
const m = metasPadrao(2026).estaleiro;
const metas = { meses: m.meses, desafio: m.desafioMeses };
const vazio = (data: string): DiaLancado => ({ data, soldas: null, cortes: null, observacao: null, paradas: [], gravado: null });

function dias2026(): DiaLancado[] {
  const mapa = new Map<string, DiaLancado>();
  const pegar = (d: string) => mapa.get(d) ?? mapa.set(d, vazio(d)).get(d)!;
  for (const [d, s, c] of base.dias as [string, number, number][]) Object.assign(pegar(d), { soldas: s, cortes: c });
  for (const [d, motivo, manutencao] of base.gravado as [string, CausaEstaleiro | null, Manutencao | null][]) pegar(d).gravado = { motivo, manutencao };
  return [...mapa.values()];
}

describe('relatório do estaleiro: 2026 igual ao aprovado em 22/12', () => {
  const r = montarRelatorioEstaleiro(apurarDias(2026, dias2026(), metas, util), { ano: 2026, mes: null, inicio: '2026-01-01', fim: '2026-12-21' });
  it('totais e metas', () => {
    expect([r.soldas, r.cortes, Math.round(r.metaAte), r.metaTotal]).toEqual([7375, 228, 6053, expect.closeTo(6212, 6)]);
  });
  it('dias', () => {
    expect(r.dias).toMatchObject({ escala: 242, naMeta: 135, regular: 142, programadas: 28, perdas: 72 });
    expect(r.linha).toMatchObject({ previstos: 214, parados: 24, schlatter: 21 });
    expect(r.linha.disponibilidade).toBeCloseTo(0.888, 3);
  });
  it('perdas e manutenção', () => {
    expect(Math.round(r.falta)).toBe(1474);
    expect(Object.fromEntries(r.grupos.map((g) => [g.grupo, Math.round((100 * g.falta) / r.falta)]))).toEqual({ LOGISTICA: 70, EQUIPAMENTO: 27, EXTERNO: 1, PROCESSO: 1 });
    expect(r.manutencao).toEqual({ semanal: 31, parada: 5, corretiva: 58, corretivaNaMeta: 34 });
    expect(r.pendentes).toBe(0);
  });
  it('síntese escrita sozinha', () => {
    expect(r.resumo).toContain('7.375 soldas');
    expect(r.resumo).toContain('para a saturação do estoque de TLS em junho e julho');
    expect(r.resumo).toContain('desde 15/12');
  });
});

describe('leitura da causa pelos textos que o pessoal escreve', () => {
  it.each<[string, CausaEstaleiro | null]>([
    ['Manutenção na schlatter', 'AVARIA'],
    ['Priorização do carregamento', 'TRILHEIRO'],
    ['Não houve soldas no dia. Carregamento finalizado, aguardando a conclusão dos serviços de manutenção.', 'TRILHEIRO'],
    ['Sem soldas no dia devido ao remanejamento de estoque para melhoria da segurança.', 'ESTOQUE'],
    ['Sem produção - problemas elétricos nos rolos', 'LINHA'],
    ['Sem produção no dia, devido à priorização do carregamento do E42.', 'TRILHEIRO'],
    ['Parada para manutenção programada', 'PROGRAMADA'],
    ['Remontagem do E-46 (Manutenção)', 'TRILHEIRO'],
    ['Estoque saturado TLS', 'ESTOQUE'],
    ['Soldagem de trilho reemprego', 'REEMPREGO'],
    ['Falta de energia na usina', 'ENERGIA'],
    ['Folga', 'FOLGA'],
    ['Produção Ok', null],
    ['', null],
  ])('%s', (texto, esperado) => {
    expect(lerCausa(texto)?.motivo ?? null).toBe(esperado);
  });
  it('sem causa na observação, vale a parada que somou mais tempo, sem contar a rotina', () => {
    const paradas = [{ minutos: 60, descricao: 'Reunião - DDS - Prontidão' }, { minutos: 25, descricao: 'Aguardando trilho' }, { minutos: 200, descricao: 'Aguardando a retirada do tls, sem energia nos pórtico' }];
    expect(lerCausa('Produção Ok', paradas)).toEqual({ motivo: 'LINHA', origem: 'paradas' });
    expect(lerCausa('Produção Ok', [{ minutos: 5, descricao: 'Aguardando trilho' }])).toBeNull();
  });
  it('manutenção no dia mesmo com a meta batida', () => {
    expect(lerManutencao('Produção Ok', [{ minutos: 97, descricao: 'Manutenção do patim' }], null)).toBe('CORRETIVA');
    expect(lerManutencao('Produção Ok', [{ minutos: 40, descricao: 'Manutenção preventiva na Schlatter' }], null)).toBe('PROGRAMADA');
    expect(lerManutencao('Produção Ok', [{ minutos: 5, descricao: 'Troca da escova' }], null)).toBeNull();
  });
});

describe('2027 anda sozinho', () => {
  const metas27 = { meses: Array(12).fill(400), desafio: Array(12).fill(500) };
  const lanc = (data: string, soldas: number | null, observacao: string | null): DiaLancado => ({ ...vazio(data), soldas, cortes: 0, observacao });
  const dias = apurarDias(2027, [lanc('2027-01-04', 60, 'Produção normal'), lanc('2027-01-05', 0, 'Manutenção na Schlatter'), lanc('2027-01-06', 3, 'Produção Ok'), lanc('2027-01-07', null, 'Folga')], metas27, util);
  it('reparte a meta do mês pelos dias de escala: folga lançada sai da conta', () => {
    expect(dias.find((d) => d.data === '2027-01-04')!.meta).toBeCloseTo(400 / 19, 6);
    expect(dias.find((d) => d.data === '2027-01-07')!.trabalho).toBe(false);
  });
  it('dia baixo sem causa vira pendência e aparece no relatório, não some', () => {
    const r = montarRelatorioEstaleiro(dias, { ano: 2027, mes: 1, inicio: '2027-01-01', fim: '2027-01-07' });
    expect(r.pendentes).toBe(1);
    expect(r.causas.map((c) => c.codigo).sort()).toEqual(['AVARIA', 'SEM_CAUSA']);
    expect(r.dias.regular + r.dias.programadas + r.dias.perdas).toBe(r.dias.escala);
  });
});
