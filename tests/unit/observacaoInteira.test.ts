import { writeFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { gerarOnePageUsinaSvg } from '@/lib/pdf/onePageUsina';
import { gerarSetorUsinaSvg } from '@/lib/pdf/setorUsina';
import { gerarFichaPortariaSvg } from '@/lib/pdf/fichaPortariaSvg';
import { gerarFichaPortariaPdf, type FichaPortaria } from '@/lib/pdf/fichaPortaria';
import type { DadosRelatorio, TrilheirosRelatorio } from '@/lib/services/onePageUsina';

/** Observação de `n` palavras, cada uma única, para achar todas no relatório. */
const longa = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`).join(' ');
const palavras = (svg: string) => new Set([...svg.matchAll(/<text[^>]*>([^<]*)</g)].flatMap((m) => m[1]!.split(/\s+/)));
const faltando = (svg: string, p: string, n: number) => {
  const tem = palavras(svg);
  return Array.from({ length: n }, (_, i) => `${p}${i}`).filter((x) => !tem.has(x));
};
/** Menor distância até o pé da folha em que há texto acima do rodapé. */
const textoFora = (svg: string, altura: number) => [...svg.matchAll(/<text[^>]* y="([\d.]+)"/g)].filter((m) => Number(m[1]) > altura).length;

const v = { dia: 1, semana: 5, mes: 90 };
const linha = (rotulo: string) => ({ rotulo, dia: '10', semana: '50', mes: '900' });
const grafico = { titulo: 'Solda', series: [{ nome: 'Solda', cor: '#2563eb', valores: [10, 20, 30, 25, 18, 0, 0] }], etiquetas: [null, null, null, null, null, 'Folga', 'Folga'] };
const setor = (titulo: string, cor: string, observacao: string) => ({ titulo, cor, linhas: [linha('Soldas'), linha('TLS'), linha('Cortes')], grafico, observacao });
const dados = (obsSetor: string, obsCaminhao: string): DadosRelatorio => ({
  data: '2026-12-20', desde: '2026-12-18', rotuloValorDia: 'No período', diasDestaque: [4, 5, 6], rotulosDias: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], rotuloDia: 'No período',
  resumo: ['Soldas (und)', 'Geração (m)', 'Serra (m)', 'Caminhão (und)', 'Trilheiros'].map((rotulo) => ({ rotulo, cor: '#2563eb', dia: '10', semana: '50', mes: '900', grupo: rotulo })),
  setores: [
    setor('Estaleiro de solda', '#2563eb', obsSetor), setor('Geração de trilho', '#059669', 'Sex 18/12 · Equipes 1 (ZDC), 2 (ZEV) e 3 (ZMA): Atividade impactada por chuva\nSáb 19/12 · Equipe 1 (ZPT): Corte e remonte: Auxílio à PRUMO em atendimento emergencial no local – W62.\nSáb 19/12 · Equipe 2 (ZEV): Atividade impactada por chuva\nSáb 19/12 · Equipe 3 (ZMA): Carregamento'), setor('Recolhimento serra', '#be123c', ''),
    { titulo: 'Caminhão de solda', cor: '#ea580c', linhas: [], grafico: null, caminhoes: ['E17 / CW01', 'E18 / CW02', 'CW03'].map((nome, i) => ({ nome, local: 'ZTP', observacao: i === 1 ? obsCaminhao : 'Em circulação.', horario: null, solda: v, corte: v })) },
  ],
  equipesGeracao: [],
  observacoes: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`2026-12-${14 + (i % 7)}|${i < 7 ? 'estaleiro' : 'geracao'}`, longa(`d${i}x`, 30)])),
});
const trilheiros = (obs: (string | null)[]): TrilheirosRelatorio => ({
  ativos: 3, totalBarras: 300, descarregadas: 100, progresso: 33, descarregadasMes: 200,
  equipes: ['E40', 'E42', 'E46'].map((trilheiro, i) => ({ trilheiro, bo: '2026-12-10', giroDias: 8, partida: '2026-12-15', diasDesdePartida: 3, local: 'ZTP', descarregadas: 30, total: 100, observacao: obs[i] ?? null })) as unknown as TrilheirosRelatorio['equipes'],
});

describe('observação nunca é cortada', () => {
  const da_foto = ['Sex 18/12 · Em manutenção e carregamento\nSáb 19 a Dom 20/12 · Folga', 'Sex 18/12 · Sem equipagem, previsão para S+1 com equipagem da escala\nSáb 19 a Dom 20/12 · Folga', 'Sex 18/12 · Concluiu carregamento - Previsão de circulação em S+1\nSáb 19 a Dom 20/12 · Folga'];

  it('o caso que apareceu no relatório sai inteiro', () => {
    const svg = gerarOnePageUsinaSvg(dados('Sexta parada para manutenção.', 'Curta.'), trilheiros(da_foto), 'diario', ['dia', 'semana', 'mes'], [], 'tudo');
    if (process.env.SAIDA) writeFileSync(`${process.env.SAIDA}/foto.svg`, svg);
    expect(svg).not.toContain('…');
    expect([...svg.matchAll(/>[^<]*Folga[^<]*</g)].length).toBeGreaterThanOrEqual(3);
  });

  it.each([20, 60, 120])('trilheiros, caminhão e setor com %i palavras saem inteiros e dentro da folha', (n) => {
    const d = dados(longa('set', n), longa('cam', n));
    const t = trilheiros([longa('tri', n), 'Curta.', longa('tre', Math.round(n / 2))]);
    const cam = gerarOnePageUsinaSvg(d, t, 'diario', ['dia', 'semana', 'mes'], [], 'caminhao');
    const set = gerarOnePageUsinaSvg(d, t, 'diario', ['dia', 'semana', 'mes'], [], 'dados');
    if (process.env.SAIDA) { writeFileSync(`${process.env.SAIDA}/cam${n}.svg`, cam); writeFileSync(`${process.env.SAIDA}/set${n}.svg`, set); }
    expect(faltando(cam, 'cam', n)).toEqual([]);
    expect(faltando(cam, 'tri', n)).toEqual([]);
    expect(faltando(cam, 'tre', Math.round(n / 2))).toEqual([]);
    expect(faltando(set, 'set', n)).toEqual([]);
    expect(textoFora(cam, 595)).toBe(0);
    expect(textoFora(set, 595)).toBe(0);
  });

  it('folha por setor: trilheiros e a caixa de observações da semana', () => {
    const svg = gerarSetorUsinaSvg(dados('', ''), trilheiros([longa('tri', 100), null, null]), 'trilheiros');
    expect(faltando(svg, 'tri', 100)).toEqual([]);
    const est = gerarSetorUsinaSvg(dados('', ''), trilheiros([]), 'estaleiro', 'diario');
    if (process.env.SAIDA) writeFileSync(`${process.env.SAIDA}/est.svg`, est);
    for (let i = 0; i < 7; i++) expect(faltando(est, `d${i}x`, 30)).toEqual([]);
  });

  it('ficha da Portaria: observação e material compridos', () => {
    const f: FichaPortaria = { modulo: 'REMETIDO', situacao: { rotulo: 'Liberada', ok: true }, destino: 'Bauru', origem: 'Usina', reservaPedido: null, numeroDocumento: null, tipoRemetido: 'VENDA', materialPrevisto: longa('mat', 14), transportadora: 'X', motoristaNome: 'Y', motoristaTelefone: null, placaCarreta: 'FVB2B28', placaCavalo: null, capacidadeCarga: 30, carretaLiberadaEm: null, carretaLiberadaPor: null, observacao: longa('obs', 220) };
    const svg = gerarFichaPortariaSvg(f);
    expect(faltando(svg, 'obs', 220)).toEqual([]);
    expect(faltando(svg, 'mat', 14)).toEqual([]);
    const pdf = gerarFichaPortariaPdf(f).toString('latin1');
    expect(pdf).toContain('obs219');
  });
});
