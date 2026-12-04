import { describe, it, expect } from 'vitest';
import { semanasDoMes, lerSemana, gravarSemana, montarMes, lerMudanca, aplicarNaSemana, outroMes, contarDia, validarSituacao, sugerirLetra, limparLetra, SITUACOES_PADRAO } from '@/lib/usina/escala';

describe('escala do mês', () => {
  it('lista as segundas das semanas que tocam o mês', () => {
    expect(semanasDoMes('2026-12')).toEqual(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
    expect(outroMes('2026-12', 1)).toBe('2027-01');
    expect(outroMes('2026-01', -1)).toBe('2025-12');
  });

  it('grava e lê uma semana no formato novo', () => {
    const s = lerSemana(null, '2026-12-07');
    s.celulas.CW01 = { '2026-12-07': 'D', '2026-12-09': 'C' };
    s.responsavel = 'Higor';
    const lida = lerSemana(gravarSemana(s), '2026-12-07');
    expect(lida.celulas.CW01).toEqual({ '2026-12-07': 'D', '2026-12-09': 'C' });
    expect(lida.responsavel).toBe('Higor');
  });

  it('converte a semana salva no formato antigo', () => {
    const antigo = JSON.stringify({
      v: 1,
      plantao: ['', '', '', '', '', 'MARCELO', 'MARCELO'],
      linhas: { E17: [{ status: 'PRUMO' }, { status: 'FOLGA' }, { status: 'DESL.' }, { status: '-' }], BRUNO: [{ status: 'OK' }] },
    });
    const s = lerSemana(antigo, '2026-10-19');
    expect(s.celulas.CW01).toEqual({ '2026-10-19': 'O', '2026-10-20': 'F', '2026-10-21': 'D' });
    expect(s.celulas.BRUNO).toBeUndefined();
    expect(s.responsavel).toBe('MARCELO');
  });

  it('salvar um mês não apaga os dias do outro mês na mesma semana', () => {
    const semana = lerSemana(null, '2026-11-30');
    semana.celulas.E40 = { '2026-11-30': 'F', '2026-12-01': 'F' };
    const texto = gravarSemana(semana);
    const m = lerMudanca('2026-12', { celulas: { E40: { '2026-12-01': 'O', '2026-11-30': 'D', '2026-12-02': 'X' } }, responsaveis: { '2026-12-05': ' Marcelo ' } }, new Set(SITUACOES_PADRAO.map((x) => x.codigo)));
    const novo = lerSemana(aplicarNaSemana('2026-12', '2026-11-30', texto, m), '2026-11-30');
    expect(novo.celulas.E40).toEqual({ '2026-11-30': 'F', '2026-12-01': 'O' });
    expect(novo.responsavel).toBe('Marcelo');
  });

  it('monta o mês a partir das semanas e conta o dia', () => {
    const s = lerSemana(null, '2026-12-07');
    s.celulas.CW01 = { '2026-12-09': 'C' };
    s.celulas.CW02 = { '2026-12-09': 'C' };
    s.responsavel = 'Higor';
    const mes = montarMes('2026-12', { '2026-12-07': gravarSemana(s) });
    expect(mes.dias).toHaveLength(31);
    expect(mes.celulas.CW01['2026-12-09']).toBe('C');
    expect(mes.responsaveis).toEqual({ '2026-12-12': 'Higor' });
    expect(contarDia(mes.celulas, '2026-12-09').C).toBe(2);
  });
});

describe('situações da escala', () => {
  const todas = SITUACOES_PADRAO;

  it('aceita uma situação nova com nome, letra e cor livres', () => {
    expect(validarSituacao({ nome: 'Treinamento', letra: 'T', cor: 'roxo' }, todas)).toBe(null);
  });

  it('não deixa repetir nome, cor ou letra de uma situação ativa', () => {
    expect(validarSituacao({ nome: 'folga', letra: 'X', cor: 'roxo' }, todas)).toBe('Já existe uma situação chamada folga.');
    expect(validarSituacao({ nome: 'Treinamento', letra: 'T', cor: 'azul' }, todas)).toBe('A cor azul já é da situação Deslocamento. Escolha outra.');
    expect(validarSituacao({ nome: 'Treinamento', letra: 'D', cor: 'roxo' }, todas)).toBe('A letra D já é da situação Deslocamento. Escolha outra.');
    expect(validarSituacao({ nome: 'Treinamento', letra: '', cor: 'roxo' }, todas)).toBe('Escolha a letra que aparece no quadradinho (1 ou 2 letras).');
  });

  it('cor de uma situação desativada pode ser usada por outra', () => {
    const semConfra = todas.map((s) => (s.codigo === 'C' ? { ...s, ativa: false } : s));
    expect(validarSituacao({ nome: 'Chuva', letra: 'CH', cor: 'vermelho' }, semConfra)).toBe(null);
    // e reativar a Confraternização com a cor tomada é barrado
    const comChuva = [...semConfra, { codigo: 'S1', nome: 'Chuva', letra: 'CH', cor: 'vermelho', ativa: true, fixa: false, ordem: 6 }];
    const confra = comChuva.find((s) => s.codigo === 'C')!;
    expect(validarSituacao({ ...confra, ativa: true }, comChuva)).toBe('A cor vermelho já é da situação Chuva. Escolha outra.');
  });

  it('sugere a letra pelo nome e limpa o que foi digitado', () => {
    expect(sugerirLetra('Treinamento', todas)).toBe('T');
    expect(sugerirLetra('Folga extra', todas)).toBe('FO');
    expect(sugerirLetra('Óleo', todas)).toBe('O');
    expect(limparLetra(' a-b c')).toBe('AB');
  });

  it('ao salvar o mês, ignora códigos que não são de nenhuma situação', () => {
    const m = lerMudanca('2026-12', { celulas: { CW01: { '2026-12-01': 'S1', '2026-12-02': 'ZZ' } } }, new Set(['O', 'S1']));
    expect(m.celulas.CW01).toEqual({ '2026-12-01': 'S1' });
  });
});
