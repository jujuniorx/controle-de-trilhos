import { describe, expect, it } from 'vitest';
import { fraseDoRelatorio } from '@/lib/domain/aprendizado';

describe('frase do relatório', () => {
  it('a correção ensinada vale mais que a regra, mesmo com outra caixa e ponto', () =>
    expect(fraseDoRelatorio('CHUVA.', { chuva: 'Sem atividades devido à chuva.' })).toEqual({ frase: 'Sem atividades devido à chuva.', origem: 'ensinada' }));
  it('ensinada vazia esconde a observação', () => expect(fraseDoRelatorio('lider biro', { 'lider biro': '' }).frase).toBeNull());
  it('sem ensino usa a regra', () => expect(fraseDoRelatorio('chuva').origem).toBe('regra'));
  it('marca o que ficou como foi escrito', () => expect(fraseDoRelatorio('pneu emprestado ao vizinho').origem).toBe('original'));
});
