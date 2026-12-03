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


function folha(cargas: unknown[] = [{ vagoes: ['per-355073-7', 'PER-355358-2'], linhas: [{ perfil: 'TR68', marca: 'NIPPON', lisa: 20, tala: 0 }] }]) {
  return { data: '2026-11-30', origem: 'ZSO', responsavelPatio: 'Rafael R. M.', cargas };
}
const linha = (extra: Record<string, unknown> = {}) => ({ perfil: 'TR68', marca: 'NIPPON', lisa: 10, tala: 0, ...extra });

describe('checklistVagaoSchema', () => {
  it('aceita uma carga com os dois vagões e uma linha de barras', () => {
    const r = checklistVagaoSchema.safeParse(folha());
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.cargas[0].vagoes).toEqual(['PER-355073-7', 'PER-355358-2']);
  });

  it('rejeita carga com um vagão só', () => {
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-1'], linhas: [linha()] }])).success).toBe(false);
  });

  it('aceita linha só com talas', () => {
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-1', 'PER-2'], linhas: [linha({ perfil: 'TR60', marca: 'EVRAZ', lisa: 0, tala: 4 })] }])).success).toBe(true);
  });

  it('rejeita linha sem lisa e sem tala', () => {
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-1', 'PER-2'], linhas: [linha({ lisa: 0 })] }])).success).toBe(false);
  });

  it('rejeita origem fora de ZSO e LSE', () => {
    expect(checklistVagaoSchema.safeParse({ ...folha(), origem: 'ZEV' }).success).toBe(false);
  });

  it('rejeita o mesmo vagão em duas cargas', () => {
    const r = checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-1', 'PER-2'], linhas: [linha()] }, { vagoes: ['per-1', 'PER-3'], linhas: [linha()] }]));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain('O vagão PER-1 aparece duas vezes.');
  });

  it('usa 24 m quando o comprimento não vem e aceita 22 m', () => {
    const r = checklistVagaoSchema.safeParse(folha());
    expect(r.success && r.data.cargas[0].linhas[0].comprimento).toBe(24);
    const r22 = checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-1', 'PER-2'], linhas: [linha({ comprimento: 22 })] }]));
    expect(r22.success && r22.data.cargas[0].linhas[0].comprimento).toBe(22);
  });

  it('rejeita comprimento fora de 1 a 30 m', () => {
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-1', 'PER-2'], linhas: [linha({ comprimento: 0 })] }])).success).toBe(false);
  });
});
