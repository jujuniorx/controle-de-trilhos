import { describe, expect, it } from 'vitest';
import { identificarEquipes, lerMotivoGeracao } from '@/lib/domain/geracaoMotivos';

const dia = (observacao: string | null, n: { corteM?: number; carregadoM?: number; viaM?: number } = {}) => lerMotivoGeracao({ corteM: 0, carregadoM: 0, viaM: 0, ...n, observacao });

describe('motivo do dia da geração', () => {
  it('os números valem mais que o texto', () => {
    expect(dia('Atividades impactadas por chuvas', { carregadoM: 409.9 })).toBe('PRODUTIVO');
    expect(dia('Atividade impactada por chuva', { corteM: 225 })).toBe('PUXADOS');
    expect(dia('Corte, remonte e carregamento do W62.', { corteM: 500 })).toBe('PRODUTIVO');
    expect(dia('Barras deixadas na via.', { viaM: 121 })).toBe('PUXADOS');
  });
  it.each([
    ['Folga', 'FOLGA'],
    ['Feriado', 'FOLGA'],
    ['Deslocamento para folga', 'DESLOCAMENTO'],
    ['Inicia deslocamento retorno da folga', 'DESLOCAMENTO'],
    ['Sem produção devido à chuva na região.', 'CHUVA'],
    ['Atividades impactadas devido a trem da MRS parado no local.', 'PRIORIZACAO'],
    ['Boletim excluído devido à prioridade na circulação de trens.', 'PRIORIZACAO'],
    ['Carreta não compareceu conforme solicitado', 'TRANSPORTE'],
    ['Treinamento concluído, carreta ZPT programada para D+1', 'CURSO'],
    [null, null],
    ['', null],
  ])('%s', (obs, esperado) => expect(dia(obs)).toBe(esperado));
});

describe('equipe do recebimento ainda não conferido', () => {
  const lancadas = [
    { equipe: 'ALECIO', data: '2026-12-02', metros: 430.61 },
    { equipe: 'JEAN', data: '2026-12-02', metros: 431.45 },
    { equipe: 'REGINALDO', data: '2026-12-02', metros: 458.69 },
    { equipe: 'JEAN', data: '2026-12-15', metros: 403.43 },
  ];
  it('acha pela carreta que sobrou, depois de tirar as que já têm equipe', () => {
    const r = identificarEquipes(
      [
        { id: 'a', data: '2026-12-02', metros: 465.05, equipe: 'REGINALDO' },
        { id: 'b', data: '2026-12-03', metros: 406.85, equipe: null },
        { id: 'c', data: '2026-12-03', metros: 418.54, equipe: 'JEAN' },
        { id: 'd', data: '2026-12-15', metros: 390.55, equipe: null },
      ],
      lancadas,
    );
    expect(Object.fromEntries(r)).toEqual({ b: 'ALECIO', d: 'JEAN' });
  });
  it('duas equipes com metragem quase igual: não arrisca', () => {
    expect(identificarEquipes([{ id: 'x', data: '2026-12-02', metros: 431, equipe: null }], lancadas).size).toBe(0);
    expect(identificarEquipes([{ id: 'y', data: '2026-12-09', metros: 431, equipe: null }], lancadas).size).toBe(0);
  });
});
