import { describe, expect, it } from 'vitest';
import {
  diaNaUsina,
  estadoDoPrazo,
  fraseDoPrazo,
  formatarMinutos,
  lerMinutos,
  ordenarFila,
  situacaoPreventiva,
} from '@/lib/domain/manutencaoTrilheiro';

describe('prazo do trilheiro na usina', () => {
  it('o dia da chegada é o dia 1', () => {
    expect(diaNaUsina('2026-12-14', '2026-12-14')).toBe(1);
    expect(diaNaUsina('2026-12-14', '2026-12-17')).toBe(4);
    expect(diaNaUsina('2026-12-11', '2026-12-17')).toBe(7);
  });

  it('verde, amarelo nos dois últimos dias e vermelho depois do prazo', () => {
    expect(estadoDoPrazo(1, 6)).toBe('OK');
    expect(estadoDoPrazo(4, 6)).toBe('OK');
    expect(estadoDoPrazo(5, 6)).toBe('PERTO');
    expect(estadoDoPrazo(6, 6)).toBe('PERTO');
    expect(estadoDoPrazo(7, 6)).toBe('ESTOUROU');
  });

  it('frase do prazo', () => {
    expect(fraseDoPrazo(4, 6)).toBe('Sai em 2 dias');
    expect(fraseDoPrazo(5, 6)).toBe('Sai em 1 dia');
    expect(fraseDoPrazo(6, 6)).toBe('Último dia na usina');
    expect(fraseDoPrazo(7, 6)).toBe('Estourou o prazo · 1 dia a mais');
    expect(fraseDoPrazo(1, 6)).toBe('Chegou hoje · sai em 5 dias');
  });
});

describe('fila de defeitos', () => {
  const d = (trilheiro: string, gravidade: 'PAROU' | 'RESTRICAO' | 'AVISO', status: 'ABERTO' | 'ASSUMIDO' | 'CONCLUIDO', em: string) => ({
    trilheiro,
    gravidade,
    status,
    lancadoEm: new Date(em),
    id: `${trilheiro}-${gravidade}-${em}`,
  });

  it('parou primeiro, depois quem está há mais tempo na usina, e os concluídos no fim', () => {
    const fila = ordenarFila(
      [
        d('E40', 'AVISO', 'ABERTO', '2026-12-17T08:00:00Z'),
        d('E46', 'RESTRICAO', 'ABERTO', '2026-12-15T08:00:00Z'),
        d('E46', 'RESTRICAO', 'CONCLUIDO', '2026-12-16T08:00:00Z'),
        d('E42', 'RESTRICAO', 'ABERTO', '2026-12-15T09:00:00Z'),
        d('E46', 'PAROU', 'ASSUMIDO', '2026-12-17T07:42:00Z'),
      ],
      { E40: 1, E42: 7, E46: 4 },
    );
    expect(fila.map((x) => `${x.trilheiro}-${x.gravidade}-${x.status}`)).toEqual([
      'E46-PAROU-ASSUMIDO',
      'E42-RESTRICAO-ABERTO',
      'E46-RESTRICAO-ABERTO',
      'E40-AVISO-ABERTO',
      'E46-RESTRICAO-CONCLUIDO',
    ]);
  });
});

describe('preventivas por dias', () => {
  const base = { hoje: '2026-12-17', chegada: '2026-12-14', saidaPrevista: '2026-12-19' };

  it('vencida quando já passou do intervalo', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: 30, ultima: '2026-11-12' })).toMatchObject({ estado: 'VENCIDA', texto: 'Vencida há 5 dias' });
  });

  it('nesta passagem quando vence antes do trilheiro sair', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: 45, ultima: '2026-11-03' })).toMatchObject({ estado: 'NESTA_PASSAGEM', venceEm: '2026-12-18' });
  });

  it('em dia quando vence depois da saída', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: 15, ultima: '2026-12-06' })).toMatchObject({ estado: 'EM_DIA', texto: 'Em 4 dias' });
  });

  it('fora da usina, o que vence logo fica em dia (não é nesta passagem)', () => {
    expect(situacaoPreventiva({ hoje: '2026-12-17', chegada: null, saidaPrevista: null, intervaloDias: 45, ultima: '2026-11-03' })).toMatchObject({ estado: 'EM_DIA' });
  });

  it('a cada passagem: pendente na usina até ser feita depois da chegada', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: null, ultima: '2026-12-01' }).estado).toBe('NESTA_PASSAGEM');
    expect(situacaoPreventiva({ ...base, intervaloDias: null, ultima: '2026-12-15' })).toMatchObject({ estado: 'EM_DIA', texto: 'Feita nesta passagem' });
    expect(situacaoPreventiva({ hoje: '2026-12-17', chegada: null, saidaPrevista: null, intervaloDias: null, ultima: null }).estado).toBe('EM_DIA');
  });

  it('nunca registrada vence hoje', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: 30, ultima: null })).toMatchObject({ estado: 'NESTA_PASSAGEM', texto: 'Nunca registrada' });
  });
});

describe('tempo do serviço', () => {
  it('lê os jeitos comuns de escrever', () => {
    expect(lerMinutos('2h30')).toBe(150);
    expect(lerMinutos('2:30')).toBe(150);
    expect(lerMinutos('1h')).toBe(60);
    expect(lerMinutos('1,5h')).toBe(90);
    expect(lerMinutos('45')).toBe(45);
    expect(lerMinutos('45 min')).toBe(45);
    expect(lerMinutos('')).toBeNull();
    expect(Number.isNaN(lerMinutos('muito'))).toBe(true);
  });

  it('mostra em horas e minutos', () => {
    expect(formatarMinutos(150)).toBe('2h 30');
    expect(formatarMinutos(60)).toBe('1h');
    expect(formatarMinutos(50)).toBe('50 min');
    expect(formatarMinutos(null)).toBe('—');
  });
});
