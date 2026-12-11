import { describe, it, expect } from 'vitest';
import { localDaCarga, textoCarregamento, observacaoComCarregamento } from '@/lib/domain/carregamentoGeracao';

describe('carregamento da geração (sub e km)', () => {
  it('monta "Sub 71, km 243+900/244+600" e tira os espaços em volta da barra', () => {
    expect(localDaCarga({ sub: ' 71 ', km: '243+900 / 244+600' })).toBe('Sub 71, km 243+900/244+600');
    expect(localDaCarga({ sub: '71', km: '' })).toBe('Sub 71');
    expect(localDaCarga({ sub: null, km: null })).toBe(null);
  });

  it('só conta carreta com metragem carregada e não repete o mesmo trecho', () => {
    const t = textoCarregamento([
      { carregamentoM: 120.5, sub: '71', km: '243+900/244+600' },
      { carregamentoM: '80', sub: '71', km: '243+900/244+600' },
      { carregamentoM: null, sub: '72', km: '10+000/10+500' },
      { carregamentoM: 50, sub: '72', km: '10+000/10+500' },
    ]);
    expect(t).toBe('Carregamento: Sub 71, km 243+900/244+600; Sub 72, km 10+000/10+500');
    expect(textoCarregamento([{ carregamentoM: 0, sub: '71', km: '1+000' }])).toBe(null);
  });

  it('junta com a observação do dia', () => {
    expect(observacaoComCarregamento('Corte de 3 barras', 'Carregamento: Sub 71')).toBe('Corte de 3 barras · Carregamento: Sub 71');
    expect(observacaoComCarregamento('', 'Carregamento: Sub 71')).toBe('Carregamento: Sub 71');
    expect(observacaoComCarregamento('Folga', null)).toBe('Folga');
    expect(observacaoComCarregamento(null, null)).toBe(null);
  });
});
