import { describe, expect, it } from 'vitest';
import { dataQueVale, filtroDataQueVale } from '@/lib/domain/dataQueVale';

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('data que vale para relatório e recebidos', () => {
  it('recebimento vale pela data de carregamento, não pela chegada na usina', () => {
    expect(dataQueVale({ tipo: 'RECEBIMENTO', dataMovimentacao: d('2026-12-01'), dataCarregamento: d('2026-11-30') })).toEqual(d('2026-11-30'));
  });

  it('recebimento antigo sem carregamento usa a chegada', () => {
    expect(dataQueVale({ tipo: 'RECEBIMENTO', dataMovimentacao: d('2026-12-01'), dataCarregamento: null })).toEqual(d('2026-12-01'));
  });

  it('remetido vale pela data do envio, mesmo com outra data preenchida', () => {
    expect(dataQueVale({ tipo: 'REMETIDO', dataMovimentacao: d('2026-12-02'), dataCarregamento: d('2026-11-30') })).toEqual(d('2026-12-02'));
  });

  it('filtro de período: remetido pelo envio, recebimento pelo carregamento (ou chegada, se não tiver)', () => {
    const intervalo = { gte: d('2026-11-30'), lte: d('2026-11-30') };
    expect(filtroDataQueVale(intervalo)).toEqual({
      OR: [
        { tipo: 'REMETIDO', dataMovimentacao: intervalo },
        { tipo: 'RECEBIMENTO', dataCarregamento: intervalo },
        { tipo: 'RECEBIMENTO', dataCarregamento: null, dataMovimentacao: intervalo },
      ],
    });
  });
});
