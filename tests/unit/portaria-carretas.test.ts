import { describe, expect, it } from 'vitest';
import { novoEnvioPortariaSchema } from '@/lib/validation/portaria';
import { nfOpcional } from '@/lib/validation/recebimento';
import { motivoNaoPodeRegistrarChegada } from '@/lib/domain/portaria';

describe('NF sempre opcional', () => {
  it('aceita campo vazio e NF válida, recusa NF com letra', () => {
    expect(nfOpcional.parse('')).toBeUndefined();
    expect(nfOpcional.parse('   ')).toBeUndefined();
    expect(nfOpcional.parse('087781-1')).toBe('087781-1');
    expect(() => nfOpcional.parse('12A')).toThrow();
  });
});

describe('Portaria: segunda carreta conta como placa', () => {
  it('registra a chegada só com a 2ª carreta', () => {
    const dados = { destino: 'Gaspar', placaCarreta2: 'ABC1D23' };
    const parsed = novoEnvioPortariaSchema.safeParse({ ...dados, placaCavalo: '', placaCarreta: '' });
    expect(parsed.success).toBe(true);
    expect(motivoNaoPodeRegistrarChegada({} as never, '', '', 'ABC1D23')).toBeNull();
  });
  it('limite e comprimento aceitam vírgula', () => {
    const r = novoEnvioPortariaSchema.parse({ destino: 'X', placaCavalo: 'ABC1D23', capacidadeCarga: '48', comprimentoCarreta: '15,5' });
    expect(r.capacidadeCarga).toBe(48);
    expect(r.comprimentoCarreta).toBe(15.5);
  });
});
