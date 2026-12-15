import { describe, it, expect } from 'vitest';
import { OPCOES_OBSERVACAO, comporObservacao, decomporObservacao, opcoesDoSetor } from '@/lib/domain/observacoesPadrao';

describe('observações padrão da usina', () => {
  it('cada setor tem a lista combinada e termina em Outro', () => {
    for (const setor of ['caminhao', 'geracao', 'recolhimento', 'estaleiro', 'trilheiro'] as const) {
      const ops = opcoesDoSetor(setor);
      expect(ops[ops.length - 1]).toBe('Outro');
      expect(new Set(ops).size).toBe(ops.length);
    }
    expect(opcoesDoSetor('caminhao')).toContain('Operação Rumo');
    expect(opcoesDoSetor('trilheiro')).toContain('Locomotiva avariada');
    expect(opcoesDoSetor('trilheiro')).toContain('Posicionado na linha de carregamento');
    expect(OPCOES_OBSERVACAO.trilheiro.length).toBeGreaterThan(1);
  });

  it('monta o texto: opção, opção com complemento, e Outro só com o texto livre', () => {
    expect(comporObservacao('Deslocamento para folga', '')).toBe('Deslocamento para folga');
    expect(comporObservacao('Descarga realizada', ' 5 TLS em ZXP ')).toBe('Descarga realizada: 5 TLS em ZXP');
    expect(comporObservacao('Outro', 'Troca de facas da soldadora')).toBe('Troca de facas da soldadora');
    expect(comporObservacao('', '')).toBe('');
    expect(comporObservacao('', 'texto solto')).toBe('texto solto');
  });

  it('reconhece o texto salvo (inclusive os antigos) e devolve opção e complemento', () => {
    expect(decomporObservacao('caminhao', 'Operação rumo')).toEqual({ opcao: 'Operação Rumo', complemento: '' });
    expect(decomporObservacao('caminhao', 'Faixa negada')).toEqual({ opcao: 'Faixa negada', complemento: '' });
    expect(decomporObservacao('trilheiro', 'Descarga realizada: 5 TLS em ZXP')).toEqual({ opcao: 'Descarga realizada', complemento: '5 TLS em ZXP' });
    expect(decomporObservacao('estaleiro', 'Folga')).toEqual({ opcao: 'Folga', complemento: '' });
    expect(decomporObservacao('estaleiro', 'Produção Ok, com 2 cortes por múltiplos erros')).toEqual({ opcao: 'Outro', complemento: 'Produção Ok, com 2 cortes por múltiplos erros' });
    expect(decomporObservacao('geracao', '')).toEqual({ opcao: '', complemento: '' });
    expect(decomporObservacao('geracao', null)).toEqual({ opcao: '', complemento: '' });
  });

  it('ida e volta não muda o texto', () => {
    for (const t of ['Faixa negada', 'Sem recolhimento: km 92', 'Qualquer coisa escrita à mão']) {
      const setor = t.startsWith('Sem recolhimento') ? 'recolhimento' : 'caminhao';
      const d = decomporObservacao(setor, t);
      expect(comporObservacao(d.opcao, d.complemento)).toBe(t);
    }
  });
});
