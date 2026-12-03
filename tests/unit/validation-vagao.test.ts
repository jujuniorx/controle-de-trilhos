import { describe, it, expect } from 'vitest';
import { chegadaVagaoSchema, checklistVagaoSchema } from '@/lib/validation/vagao';
import { cargasDosGrupos, formatarCodigoVagao } from '@/lib/domain/checklistVagao';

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
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-100001-1'], linhas: [linha()] }])).success).toBe(false);
  });

  it('aceita linha só com talas', () => {
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-100001-1', 'PER-100002-2'], linhas: [linha({ perfil: 'TR60', marca: 'EVRAZ', lisa: 0, tala: 4 })] }])).success).toBe(true);
  });

  it('rejeita linha sem lisa e sem tala', () => {
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-100001-1', 'PER-100002-2'], linhas: [linha({ lisa: 0 })] }])).success).toBe(false);
  });

  it('rejeita origem fora de ZSO e LSE', () => {
    expect(checklistVagaoSchema.safeParse({ ...folha(), origem: 'ZEV' }).success).toBe(false);
  });

  it('rejeita o mesmo vagão em duas cargas', () => {
    const r = checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-100001-1', 'PER-100002-2'], linhas: [linha()] }, { vagoes: ['per1000011', 'PER-100003-3'], linhas: [linha()] }]));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain('O vagão PER-100001-1 aparece duas vezes.');
  });

  it('usa 24 m quando o comprimento não vem e aceita 22 m', () => {
    const r = checklistVagaoSchema.safeParse(folha());
    expect(r.success && r.data.cargas[0].linhas[0].comprimento).toBe(24);
    const r22 = checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-100001-1', 'PER-100002-2'], linhas: [linha({ comprimento: 22 })] }]));
    expect(r22.success && r22.data.cargas[0].linhas[0].comprimento).toBe(22);
  });

  it('rejeita comprimento fora de 1 a 30 m', () => {
    expect(checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-100001-1', 'PER-100002-2'], linhas: [linha({ comprimento: 0 })] }])).success).toBe(false);
  });

  it('coloca os hífens no código digitado sem eles', () => {
    const r = checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-355073-7', 'per3553582'], linhas: [linha()] }]));
    expect(r.success && r.data.cargas[0].vagoes[1]).toBe('PER-355358-2');
  });

  it('rejeita código fora do formato de 3 letras, 6 números e 1 dígito', () => {
    const r = checklistVagaoSchema.safeParse(folha([{ vagoes: ['PER-35507', 'PER-355358-2'], linhas: [linha()] }]));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain('O código do vagão tem 3 letras, 6 números e 1 dígito (ex.: PER-355358-2).');
  });
});

describe('formatarCodigoVagao', () => {
  it('formata enquanto digita', () => {
    expect(formatarCodigoVagao('p')).toBe('P');
    expect(formatarCodigoVagao('per')).toBe('PER');
    expect(formatarCodigoVagao('per3')).toBe('PER-3');
    expect(formatarCodigoVagao('PER-355358')).toBe('PER-355358');
    expect(formatarCodigoVagao('PER355358-2')).toBe('PER-355358-2');
    expect(formatarCodigoVagao('PER 355358 29')).toBe('PER-355358-2');
  });
});

describe('cargasDosGrupos', () => {
  it('junta os grupos pela carga, em ordem', () => {
    const g = (n: number | null, v: string | null) => ({ cargaNumero: n, cargaVagoes: v });
    const c = cargasDosGrupos([g(2, 'A / B'), g(1, 'C / D'), g(2, 'A / B'), g(null, null)]);
    expect(c.map((x) => x.numero)).toEqual([1, 2]);
    expect(c[1].vagoes).toEqual(['A', 'B']);
    expect(c[1].grupos).toHaveLength(2);
  });
});
