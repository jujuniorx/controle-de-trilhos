import { describe, expect, it } from 'vitest';
import { copiarMetas, distribuir, lerCadastros, lerMetas, lerParametros, metaCaminhaoAte, metaDoAno, metasPadrao, PARAMETROS_PADRAO } from '@/lib/config/padroes';

describe('configurações', () => {
  it('distribui o total pelos pesos sem sobrar nem faltar', () => {
    const m = distribuir(542, [48, 40, 42, 44, 44, 40, 44, 42, 42, 47, 42, 45]);
    expect(m.reduce((t, v) => t + v, 0)).toBe(542);
    expect(m[0]).toBe(50);
    expect(distribuir(10, [0, 0, 0]).reduce((t, v) => t + v, 0)).toBe(10);
  });

  it('meta padrão de 2026 é 542 nos caminhões, com o CW02 em FMT', () => {
    const m = metasPadrao(2026);
    expect(metaDoAno(m)).toBe(542);
    expect(m.caminhao.contam).toEqual(['CW01', 'CW02']);
    expect(m.caminhao.foraDaMeta[0]).toMatchObject({ caminhao: 'CW02', rotulo: 'FMT' });
  });

  it('lê o banco com segurança: campo errado volta para o padrão', () => {
    const m = lerMetas(2026, { caminhao: { meses: [1, 2], contam: ['CW01', 'XX'], foraDaMeta: [{ caminhao: 'CW02', inicio: '2026-05-01', fim: '2026-04-01' }] }, serra: { metaAnoM: '50000' } });
    expect(metaDoAno(m)).toBe(542);
    expect(m.caminhao.contam).toEqual(['CW01']);
    expect(m.caminhao.foraDaMeta).toEqual([]);
    expect(m.serra.metaAnoM).toBe(50000);
    const est = lerMetas(2026, null).estaleiro;
    expect(est).toMatchObject({ soldasDia: 0, desafioDia: 0 });
    expect([est.meses, est.desafioMeses].map((v) => v.reduce((a, b) => a + b, 0))).toEqual([6212, 7457]);
    expect(lerMetas(2027, null).estaleiro.meses).toEqual(Array(12).fill(0));
  });

  it('meta acumulada: meses fechados + fração do mês corrente', () => {
    const m = lerMetas(2026, { caminhao: { meses: Array(12).fill(30) } });
    expect(metaCaminhaoAte(m, 1, 31)).toBe(30);
    expect(metaCaminhaoAte(m, 3, 0)).toBe(60);
    expect(metaCaminhaoAte(m, 12, 31)).toBe(360);
  });

  it('fatores fora do limite voltam ao padrão e o farol fica coerente', () => {
    expect(lerParametros({ barrasPorTrilheiro: 0, metrosPorBarra: '11,5' })).toMatchObject({ barrasPorTrilheiro: 40, metrosPorBarra: 11.5 });
    const f = lerParametros({ farolCiclo: 100, farolAmarelo: 300, farolVermelho: 90 });
    expect(f.farolAmarelo).toBeLessThan(100);
    expect(f.farolVermelho).toBeLessThan(f.farolAmarelo);
    expect(lerParametros(undefined)).toEqual(PARAMETROS_PADRAO);
  });

  it('cadastros: só os códigos que existem, e Reemprego nunca sai', () => {
    const c = lerCadastros({ caminhoes: [{ codigo: 'CW02', apelido: ' E18 ', cor: '#ABCDEF', ativo: false }, { codigo: 'CW09' }], fabricantes: ['Nippon', 'nippon', ' ', 'Jindal'] });
    expect(c.caminhoes.map((x) => x.codigo)).toEqual(['CW01', 'CW02', 'CW03']);
    expect(c.caminhoes[1]).toEqual({ codigo: 'CW02', apelido: 'E18', cor: '#abcdef', ativo: false });
    expect(c.fabricantes).toEqual(['Nippon', 'Jindal', 'Reemprego']);
  });

  it('copiar para o ano seguinte não leva o FMT', () => {
    const c = copiarMetas(metasPadrao(2026), 2027);
    expect(c.ano).toBe(2027);
    expect(c.caminhao.foraDaMeta).toEqual([]);
    expect(metaDoAno(c)).toBe(542);
  });
});

describe('meta da geração', () => {
  it('padrão é 3.500 m por equipe por mês (plano do RDG)', () => {
    expect(metasPadrao(2027).geracao.meses).toEqual(Array(12).fill(3500));
  });
});
