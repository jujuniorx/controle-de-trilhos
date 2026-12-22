import { describe, expect, it } from 'vitest';
import { curva, estoqueContabil, estoqueNovo, estoqueReemprego, indicador, saldosNegativos, toneladasDeEnvio, type DiaSerie } from '@/lib/domain/rde';
import type { Saldo } from '@/lib/estoque/trilhos';

const dias: DiaSerie[] = [
  { data: '2026-01-30', real: 10, meta: 20 },
  { data: '2026-02-01', real: 30, meta: 20 },
  { data: '2026-02-02', real: 5, meta: 20 },
  { data: '2026-02-03', real: 99, meta: 20 },
];
const s = (p: Partial<Saldo>): Saldo => ({ secao: 'NOVO', perfil: 'TR60', tipo: 'LISA', fabricante: 'NIPPON', classe: 'NORMAL', metros: 0, unidades: null, ...p });

describe('RDE', () => {
  it('acumula até o dia do relatório, projeta pela média e separa D-1 e M-1', () => {
    const i = indicador('Soldas', 'und', dias, '2026-02-02', { ate: 3, ano: 4 });
    expect(i).toMatchObject({ realAc: 45, planAc: 60, gapAc: -15, media: 15, metaAno: 80, ritmo: 60, gapAno: -35, d1: 5, m1: 10 });
  });
  it('sem meta, não inventa plano nem diferença; em janeiro não há mês anterior', () => {
    const i = indicador('Envio', 't', dias.map((d) => ({ ...d, meta: 0 })), '2026-01-30', { ate: 1, ano: 4 });
    expect(i).toMatchObject({ planAc: null, gapAc: null, metaAno: null, gapAno: null, m1: null });
  });
  it('a curva do real para no dia do relatório', () => {
    const c = curva('Soldas', 'und', dias, '2026-02-01');
    expect(c.real).toEqual([10, 40]);
    expect(c.meta.at(-1)).toBe(80);
  });
  it('envio conta vagão e reemprego, sem sucata e sem novo de caminhão', () => {
    const g = [{ tipoMaterial: 'NOVO', metros: 0, toneladas: 10 }, { tipoMaterial: 'REEMPREGO', metros: 0, toneladas: 5 }, { tipoMaterial: 'SUCATA', metros: 0, toneladas: 3 }];
    expect(toneladasDeEnvio('CAMINHAO', g)).toBe(5);
    expect(toneladasDeEnvio('VAGAO', g)).toBe(15);
  });
  it('UIC 60 novo soma no total do TR60', () => {
    const l = estoqueNovo([s({ metros: 100 }), s({ tipo: 'TLS', metros: 312, unidades: 1 }), s({ perfil: 'UIC60', tipo: 'MENOR12', fabricante: 'DIVERSOS', metros: 50 }), s({ fabricante: 'EVRAZ', metros: 0 })]);
    expect(l.map((x) => x.perfil)).toEqual(['TR60', 'UIC 60', 'TR60']);
    expect(l.at(-1)).toMatchObject({ total: true, tls: 1, tlsM: 312, curtos: 150 });
  });
  it('TLS de reemprego fica na linha do G1', () => {
    const r = estoqueReemprego([s({ secao: 'REEMPREGO', tipo: 'BARRA', classe: 'G1', fabricante: null, metros: 20 }), s({ secao: 'REEMPREGO', tipo: 'TLS', classe: 'TLS', fabricante: null, metros: 624, unidades: 2 }), s({ secao: 'REEMPREGO', tipo: 'BARRA', classe: 'G3', fabricante: null, metros: 7 })]);
    expect(r.linhas).toHaveLength(2);
    expect(r.linhas[0]).toMatchObject({ tls: 2, tlsM: 624, barras: 20 });
    expect(r.total).toEqual({ tls: 2, tlsM: 624, barras: 27 });
  });
  it('aponta o saldo negativo', () => {
    const r = estoqueReemprego([s({ secao: 'REEMPREGO', perfil: 'TR68', tipo: 'BARRA', classe: 'G1', fabricante: null, metros: -192 })]);
    expect(saldosNegativos([], r.linhas)).toEqual(['TR68 G1']);
  });
  it('SAP sem malha lançada mostra só o total antigo', () => {
    expect(estoqueContabil({ TLS_TR60: 973.44 })[0].tls).toEqual([null, null, null, 973.44]);
    expect(estoqueContabil({ TLS_TR60: 973.44, TLS_TR60_MP: 992.16 })[0].tls).toEqual([992.16, null, null, 992.16]);
  });
});

describe('PDF do RDE', () => {
  it('aponta cada objeto na posição certa do arquivo', async () => {
    const { pdfDeJpeg } = await import('@/lib/pdfDeImagem');
    const txt = new TextDecoder('latin1').decode(pdfDeJpeg(new Uint8Array([255, 216, 200, 217]), { w: 2, h: 2 }, { w: 595, h: 800 }));
    const posicoes = [...txt.matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
    posicoes.forEach((p, i) => expect(txt.slice(p, p + 7)).toBe(`${i + 1} 0 obj`));
    expect(txt.slice(Number(txt.match(/startxref\n(\d+)/)![1])).startsWith('xref')).toBe(true);
  });
});
