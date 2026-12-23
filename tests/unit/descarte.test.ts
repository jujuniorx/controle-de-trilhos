import { describe, it, expect } from 'vitest';
import { prepararRegistro } from '@/lib/domain/descarte';

describe('prepararRegistro', () => {
  it('devolve datas como Date, conforme o modelo do banco', () => {
    const r = prepararRegistro('TrilheiroManutencao', { id: 'a', data: '2026-12-01T00:00:00.000Z' });
    expect(r.data).toBeInstanceOf(Date);
    expect(r.id).toBe('a');
  });

  it('não transforma texto que só parece data', () => {
    const r = prepararRegistro('ManutDefeito', { descricao: '2026-12-01T00:00:00.000Z', lancadoEm: '2026-12-01T10:00:00.000Z' });
    expect(r.descricao).toBe('2026-12-01T00:00:00.000Z');
    expect(r.lancadoEm).toBeInstanceOf(Date);
  });

  it('tira campo Json vazio, que o banco não aceita como null na recriação', () => {
    const r = prepararRegistro('ChecklistEnvio', { id: 'a', respostas: null });
    expect('respostas' in r).toBe(false);
  });
});
