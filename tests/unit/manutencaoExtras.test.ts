import { describe, expect, it } from 'vitest';
import {
  chaveDePeca,
  contarProblemas,
  cruzouOMinimo,
  estadoReserva,
  formatarDuracao,
  janelaDoMes,
  resumoDoMes,
  tempoParado,
} from '@/lib/domain/manutencaoExtras';

const t = (s: string) => new Date(s);
const H = 3600000;

describe('tempo parado (horas corridas)', () => {
  const de = t('2026-12-01T03:00:00Z');
  const ate = t('2027-01-01T03:00:00Z');
  const agora = t('2026-12-18T12:00:00Z');

  it('soma defeitos separados', () => {
    expect(tempoParado([{ inicio: t('2026-12-02T10:00:00Z'), fim: t('2026-12-02T14:00:00Z') }, { inicio: t('2026-12-05T10:00:00Z'), fim: t('2026-12-05T11:00:00Z') }], de, ate, agora)).toBe(5 * H);
  });

  it('dois defeitos parados ao mesmo tempo contam uma vez', () => {
    expect(tempoParado([{ inicio: t('2026-12-02T10:00:00Z'), fim: t('2026-12-02T14:00:00Z') }, { inicio: t('2026-12-02T12:00:00Z'), fim: t('2026-12-02T16:00:00Z') }], de, ate, agora)).toBe(6 * H);
  });

  it('defeito ainda aberto conta até agora, e o que começou no mês anterior só a partir do dia 1', () => {
    expect(tempoParado([{ inicio: t('2026-12-18T10:00:00Z'), fim: null }], de, ate, agora)).toBe(2 * H);
    expect(tempoParado([{ inicio: t('2026-11-30T03:00:00Z'), fim: t('2026-12-01T05:00:00Z') }], de, ate, agora)).toBe(2 * H);
  });

  it('formata a duração', () => {
    expect(formatarDuracao(0)).toBe('—');
    expect(formatarDuracao(35 * 60000)).toBe('35 min');
    expect(formatarDuracao(5 * H + 20 * 60000)).toBe('5h 20min');
    expect(formatarDuracao(28 * H)).toBe('1d 4h');
    expect(formatarDuracao(48 * H)).toBe('2d');
  });

  it('janela do mês em São Paulo', () => {
    const j = janelaDoMes('2026-12-18');
    expect(j.de.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(j.ate.toISOString()).toBe('2027-01-01T03:00:00.000Z');
    expect(j.nome).toBe('dezembro');
  });
});

describe('peças reserva', () => {
  it('situação pelo saldo e pelo mínimo', () => {
    expect(estadoReserva(0, 2)).toBe('ZERADA');
    expect(estadoReserva(1, 2)).toBe('ABAIXO');
    expect(estadoReserva(2, 2)).toBe('NO_MINIMO');
    expect(estadoReserva(5, 2)).toBe('OK');
    expect(estadoReserva(0, 0)).toBe('OK');
  });

  it('compara nomes sem acento nem maiúscula', () => {
    expect(chaveDePeca('  Óleo  Hidráulico ')).toBe(chaveDePeca('oleo hidraulico'));
  });

  it('avisa só quando cruza o mínimo', () => {
    expect(cruzouOMinimo(3, 1, 2)).toBe(true);
    expect(cruzouOMinimo(2, 1, 2)).toBe(true);
    expect(cruzouOMinimo(1, 0, 2)).toBe(false);
    expect(cruzouOMinimo(5, 3, 2)).toBe(false);
  });
});

describe('checklist', () => {
  it('conta só as respostas "Tem problema"', () => {
    expect(
      contarProblemas([
        { tipo: 'OK_PROBLEMA', valor: 'PROBLEMA' },
        { tipo: 'OK_PROBLEMA', valor: 'OK' },
        { tipo: 'TEXTO', valor: 'PROBLEMA' },
      ]),
    ).toBe(1);
  });
});

describe('resumo do mês para o administrativo', () => {
  const de = new Date('2026-12-01T03:00:00Z');
  const ate = new Date('2027-01-01T03:00:00Z');
  const h = (s: string) => new Date(s);
  const defeitos = [
    { gravidade: 'PAROU', parte: 'GERADOR', item: null, status: 'CONCLUIDO', lancadoEm: h('2026-12-10T10:00:00Z'), assumidoEm: h('2026-12-10T11:00:00Z'), concluidoEm: h('2026-12-10T14:00:00Z') },
    { gravidade: 'RESTRICAO', parte: 'GERADOR', item: null, status: 'ASSUMIDO', lancadoEm: h('2026-12-12T10:00:00Z'), assumidoEm: h('2026-12-12T13:00:00Z'), concluidoEm: null },
    { gravidade: 'AVISO', parte: 'LOBSTER', item: 'GARRA', status: 'ABERTO', lancadoEm: h('2026-12-15T10:00:00Z'), assumidoEm: null, concluidoEm: null },
    // relatado no mês passado, arrumado neste
    { gravidade: 'RESTRICAO', parte: 'ELETRICA', item: null, status: 'CONCLUIDO', lancadoEm: h('2026-11-28T10:00:00Z'), assumidoEm: h('2026-11-28T12:00:00Z'), concluidoEm: h('2026-12-02T10:00:00Z') },
  ];
  const pecas = [
    { nome: 'Filtro de diesel', quantidade: 2, unidade: 'un' },
    { nome: 'filtro de diesel ', quantidade: 1, unidade: 'un' },
    { nome: 'Óleo hidráulico', quantidade: 1.5, unidade: 'L' },
  ];
  it('conta relatados, arrumados e abertos', () => {
    const r = resumoDoMes(defeitos, pecas, de, ate);
    expect(r.relatados).toBe(3);
    expect(r.relatadosParou).toBe(1);
    expect(r.arrumados).toBe(2);
    expect(r.abertos).toBe(2);
  });
  it('calcula as médias para pegar e para arrumar', () => {
    const r = resumoDoMes(defeitos, pecas, de, ate);
    // pegos no mês: 1h e 3h; o de novembro foi pego em novembro
    expect(r.mediaPegarMs).toBe(2 * 3_600_000);
    // arrumados no mês: 4h e 4 dias
    expect(r.mediaArrumarMs).toBe((4 * 3_600_000 + 4 * 86_400_000) / 2);
  });
  it('lista as partes que mais deram defeito e soma as peças pelo nome', () => {
    const r = resumoDoMes(defeitos, pecas, de, ate);
    expect(r.partes[0]).toEqual({ nome: 'Gerador', n: 2 });
    expect(r.partes[1].nome).toContain('Lobster');
    expect(r.pecas[0]).toEqual({ nome: 'Filtro de diesel', unidade: 'un', quantidade: 3 });
    expect(r.pecas).toHaveLength(2);
  });
  it('sem nada no mês, médias vazias', () => {
    const r = resumoDoMes([], [], de, ate);
    expect(r.mediaPegarMs).toBeNull();
    expect(r.mediaArrumarMs).toBeNull();
    expect(r.partes).toEqual([]);
  });
});
