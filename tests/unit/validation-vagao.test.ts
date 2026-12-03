import { describe, it, expect } from 'vitest';
import { chegadaVagaoSchema, checklistVagaoSchema } from '@/lib/validation/vagao';

function valido(linhas: unknown[] = [{ perfil: 'TR68', marca: 'PANGANG', formaNovo: 'LISA', barras: 36 }]) {
  return { data: '2026-11-26', vagao: 'GDT 123456-7', responsavelPatio: 'Rafael Bley', linhas };
}

describe('chegadaVagaoSchema', () => {
  it('aceita um vagão com uma linha válida', () => {
    expect(chegadaVagaoSchema.safeParse(valido()).success).toBe(true);
  });

  it('rejeita linha sem dizer se é lisa ou tala', () => {
    const r = chegadaVagaoSchema.safeParse(valido([{ perfil: 'TR68', marca: 'PANGANG', barras: 36 }]));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain('Escolha se é barra lisa ou tala.');
  });

  it('rejeita zero barras', () => {
    expect(chegadaVagaoSchema.safeParse(valido([{ perfil: 'TR68', marca: 'PANGANG', formaNovo: 'TALA', barras: 0 }])).success).toBe(false);
  });

  it('rejeita vagão sem nenhuma linha', () => {
    expect(chegadaVagaoSchema.safeParse(valido([])).success).toBe(false);
  });

  it('exige a identificação do vagão', () => {
    expect(chegadaVagaoSchema.safeParse({ ...valido(), vagao: '  ' }).success).toBe(false);
  });

  it('marca Outros exige o nome do fabricante', () => {
    expect(chegadaVagaoSchema.safeParse(valido([{ perfil: 'TR60', marca: 'OUTROS', formaNovo: 'LISA', barras: 2 }])).success).toBe(false);
  });
});


function folha(cargas: unknown[] = [{ vagoes: [{ vagao: 'per-355073-7', linhas: [{ perfil: 'TR68', marca: 'NIPPON', lisa: 20, tala: 0 }] }] }]) {
  return { data: '2026-11-30', origem: 'ZSO', responsavelPatio: 'Rafael R. M.', cargas };
}

describe('checklistVagaoSchema', () => {
  it('aceita uma folha com uma carga, um vagão e uma linha', () => {
    const r = checklistVagaoSchema.safeParse(folha());
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.cargas[0].vagoes[0].vagao).toBe('PER-355073-7');
  });

  it('aceita linha só com talas', () => {
    const r = checklistVagaoSchema.safeParse(folha([{ vagoes: [{ vagao: 'PER-1', linhas: [{ perfil: 'TR60', marca: 'EVRAZ', lisa: 0, tala: 4 }] }] }]));
    expect(r.success).toBe(true);
  });

  it('rejeita linha sem lisa e sem tala', () => {
    const r = checklistVagaoSchema.safeParse(folha([{ vagoes: [{ vagao: 'PER-1', linhas: [{ perfil: 'TR60', marca: 'EVRAZ', lisa: 0, tala: 0 }] }] }]));
    expect(r.success).toBe(false);
  });

  it('rejeita origem fora de ZSO e LSE', () => {
    expect(checklistVagaoSchema.safeParse({ ...folha(), origem: 'ZEV' }).success).toBe(false);
  });

  it('rejeita a mesma placa em duas cargas', () => {
    const linha = { perfil: 'TR68', marca: 'NIPPON', lisa: 10, tala: 0 };
    const r = checklistVagaoSchema.safeParse(folha([{ vagoes: [{ vagao: 'PER-1', linhas: [linha] }] }, { vagoes: [{ vagao: 'per-1', linhas: [linha] }] }]));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain('O vagão PER-1 aparece duas vezes.');
  });

  it('rejeita carga sem vagão', () => {
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: [] }])).success).toBe(false);
  });

  it('usa 24 m quando o comprimento não vem e aceita 22 m', () => {
    const r = checklistVagaoSchema.safeParse(folha());
    expect(r.success && r.data.cargas[0].vagoes[0].linhas[0].comprimento).toBe(24);
    const r22 = checklistVagaoSchema.safeParse(folha([{ vagoes: [{ vagao: 'PER-2', linhas: [{ perfil: 'TR68', marca: 'NIPPON', lisa: 10, tala: 0, comprimento: 22 }] }] }]));
    expect(r22.success && r22.data.cargas[0].vagoes[0].linhas[0].comprimento).toBe(22);
  });

  it('rejeita comprimento fora de 1 a 30 m', () => {
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: [{ vagao: 'PER-3', linhas: [{ perfil: 'TR68', marca: 'NIPPON', lisa: 10, tala: 0, comprimento: 0 }] }] }])).success).toBe(false);
  });
});
