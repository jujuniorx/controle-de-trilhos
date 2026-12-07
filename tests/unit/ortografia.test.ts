import { describe, expect, it } from 'vitest';
import { corrigirTexto } from '@/lib/domain/ortografia';

describe('correção de palavras nas observações', () => {
  it('corrige palavras sem acento mantendo maiúsculas e minúsculas', () => {
    expect(corrigirTexto('CW02 OK MAQUINA OK.')).toBe('CW02 OK MÁQUINA OK.');
    expect(corrigirTexto('Maquina ok, ambos abastecidos.')).toBe('Máquina ok, ambos abastecidos.');
    expect(corrigirTexto('Nao realizamos as atividades')).toBe('Não realizamos as atividades');
    expect(corrigirTexto('O mesmo ja abriu')).toBe('O mesmo já abriu');
    expect(corrigirTexto('avariou o kit ferroviario')).toBe('avariou o kit ferroviário');
    expect(corrigirTexto('CAMINHAO e VAGAO')).toBe('CAMINHÃO e VAGÃO');
  });

  it('CWO1 com letra O vira CW01', () => {
    expect(corrigirTexto('CWO1 E MAQUINA OK.')).toBe('CW01 E MÁQUINA OK.');
    expect(corrigirTexto('cwo2 ok')).toBe('CW02 ok');
  });

  it('não mexe no que já está certo nem em palavra fora da lista', () => {
    expect(corrigirTexto('Máquina ok, não houve parada.')).toBe('Máquina ok, não houve parada.');
    expect(corrigirTexto('Faixa negada, SO aguardando, Puller ok.')).toBe('Faixa negada, SO aguardando, Puller ok.');
    expect(corrigirTexto('')).toBe('');
    expect(corrigirTexto('CW01 e CW03')).toBe('CW01 e CW03');
  });

  it('palavra dentro de outra não muda', () => {
    expect(corrigirTexto('janela, atenda, maquinario')).toBe('janela, atenda, maquinario');
  });
});
