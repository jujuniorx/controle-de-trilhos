import { describe, expect, it } from 'vitest';
import { localValido, motivoDoDia, separarObservacoes } from '@/lib/usina/periodo';

const DIAS = ['2026-11-20', '2026-11-21', '2026-11-22'];
const nada = () => true;

describe('motivo do dia sem produção', () => {
  it('reconhece só a palavra sozinha, sem ligar para maiúscula, acento ou ponto', () => {
    expect(motivoDoDia('Feriado')).toBe('Feriado');
    expect(motivoDoDia(' feriado. ')).toBe('Feriado');
    expect(motivoDoDia('SÁBADO')).toBe('Folga');
    expect(motivoDoDia('Domingo')).toBe('Folga');
    expect(motivoDoDia('Fim de semana')).toBe('Folga');
    expect(motivoDoDia('feriado, mas cortamos 10 barras')).toBeNull();
    expect(motivoDoDia('Barras cortadas 36 metros')).toBeNull();
  });
});

describe('observações de sexta a domingo', () => {
  it('geração da imagem: os motivos vão para o gráfico e sobra só a observação de verdade', () => {
    const r = separarObservacoes(
      [
        { data: '2026-11-20', rotulo: 'Equipe 1', texto: 'Barras cortadas 36 metros' },
        { data: '2026-11-20', rotulo: 'Equipe 2', texto: 'Feriado' },
        { data: '2026-11-20', rotulo: 'Equipe 3', texto: 'Feriado' },
        { data: '2026-11-21', rotulo: 'Equipe 1', texto: 'Sábado' },
        { data: '2026-11-21', rotulo: 'Equipe 2', texto: 'Sábado' },
        { data: '2026-11-21', rotulo: 'Equipe 3', texto: 'Sábado' },
        { data: '2026-11-22', rotulo: 'Equipe 1', texto: 'Domingo' },
        { data: '2026-11-22', rotulo: 'Equipe 2', texto: 'Domingo' },
        { data: '2026-11-22', rotulo: 'Equipe 3', texto: 'Domingo' },
      ],
      DIAS,
      nada,
    );
    // Sexta: a Equipe 1 trabalhou, então o dia não vira "Feriado" no gráfico e o feriado das outras fica na lista.
    expect(r.motivos).toEqual({ '2026-11-21': 'Folga', '2026-11-22': 'Folga' });
    expect(r.linhas).toEqual(['Sex 20/11 · Equipe 1: Barras cortadas 36 metros', 'Sex 20/11 · Equipes 2 e 3: Feriado']);
  });

  it('duas equipes de folga e uma trabalhando: o dia não vira "Folga" e a caixa mostra as duas coisas', () => {
    const r = separarObservacoes(
      [
        { data: '2026-11-20', rotulo: 'Equipe 1 (ZPT)', texto: 'Cortes e remontes realizados.' },
        { data: '2026-11-20', rotulo: 'Equipe 2', texto: 'Folga' },
        { data: '2026-11-20', rotulo: 'Equipe 3', texto: 'Folga' },
        { data: '2026-11-22', rotulo: 'Equipe 1 (ZPT)', texto: 'Folga' },
        { data: '2026-11-22', rotulo: 'Equipe 2', texto: 'Folga' },
        { data: '2026-11-22', rotulo: 'Equipe 3', texto: 'Folga' },
      ],
      DIAS,
      nada,
    );
    expect(r.motivos).toEqual({ '2026-11-20': 'Folga parcial', '2026-11-22': 'Folga' });
    expect(r.linhas).toEqual(['Sex 20/11 · Equipe 1 (ZPT): Cortes e remontes realizados.', 'Sex 20/11 · Equipes 2 e 3: Folga']);
  });

  it('serra da imagem: W61 e W62 sem nada a mais, a caixa fica vazia', () => {
    const entradas = DIAS.flatMap((d, i) => ['W61', 'W62'].map((a) => ({ data: d, rotulo: a, texto: ['Feriado', 'Sábado', 'Domingo'][i]! })));
    const r = separarObservacoes(entradas, DIAS, nada);
    expect(r.linhas).toEqual([]);
    expect(Object.values(r.motivos)).toEqual(['Feriado', 'Folga', 'Folga']);
  });

  it('dia com produção não ganha etiqueta: o motivo continua na lista', () => {
    const r = separarObservacoes([{ data: '2026-11-20', rotulo: 'Equipe 2', texto: 'Feriado' }], DIAS, (d) => d !== '2026-11-20');
    expect(r.motivos).toEqual({});
    expect(r.linhas).toEqual(['Sex 20/11 · Equipe 2: Feriado']);
  });

  it('motivo diferente da maioria no mesmo dia continua na lista', () => {
    const r = separarObservacoes(
      [
        { data: '2026-11-20', rotulo: 'Equipe 1', texto: 'Feriado' },
        { data: '2026-11-20', rotulo: 'Equipe 2', texto: 'Feriado' },
        { data: '2026-11-20', rotulo: 'Equipe 3', texto: 'Folga' },
      ],
      DIAS,
      nada,
    );
    expect(r.motivos).toEqual({ '2026-11-20': 'Feriado' });
    expect(r.linhas).toEqual(['Sex 20/11 · Equipe 3: Folga']);
  });

  it('mesmo texto de várias equipes no mesmo dia vira uma linha; dias diferentes não se misturam', () => {
    const r = separarObservacoes(
      [
        { data: '2026-11-21', rotulo: 'Equipe 2', texto: 'Chuva' },
        { data: '2026-11-21', rotulo: 'Equipe 3', texto: 'Chuva' },
        { data: '2026-11-22', rotulo: 'Equipe 2', texto: 'Chuva' },
        { data: '2026-11-22', rotulo: 'Equipe 3', texto: 'Chuva' },
        { data: '2026-11-21', rotulo: 'W61', texto: 'Serra quebrada' },
        { data: '2026-11-21', rotulo: 'W62', texto: 'Serra quebrada' },
      ],
      DIAS,
      () => false,
    );
    expect(r.linhas).toEqual(['Sáb 21/11 · Equipes 2 e 3: Chuva', 'Sáb 21/11 · W61 e W62: Serra quebrada', 'Dom 22/11 · Equipes 2 e 3: Chuva']);
  });

  it('dias seguidos iguais por inteiro viram uma faixa só', () => {
    const r = separarObservacoes(['2026-11-21', '2026-11-22'].map((data) => ({ data, rotulo: 'Equipe 2', texto: 'Chuva' })), DIAS, () => false);
    expect(r.linhas).toEqual(['Sáb 21 a Dom 22/11 · Equipe 2: Chuva']);
  });

  it('geração de 18 e 19/12: sexta com as três equipes na chuva, sábado uma linha por equipe', () => {
    const e = (data: string, rotulo: string, texto: string) => ({ data, rotulo, texto });
    const r = separarObservacoes(
      [e('2026-12-18', 'Equipe 1 (ZDC)', 'Chuva'), e('2026-12-18', 'Equipe 2 (ZEV)', 'Chuva'), e('2026-12-18', 'Equipe 3 (ZMA)', 'Chuva'), e('2026-12-19', 'Equipe 1 (ZPT)', 'Corte e remonte'), e('2026-12-19', 'Equipe 2 (ZEV)', 'Chuva'), e('2026-12-19', 'Equipe 3 (ZMA)', 'Carregamento')],
      ['2026-12-18', '2026-12-19', '2026-12-20'],
      () => false,
    );
    expect(r.linhas).toEqual(['Sex 18/12 · Equipes 1 (ZDC), 2 (ZEV) e 3 (ZMA): Chuva', 'Sáb 19/12 · Equipe 1 (ZPT): Corte e remonte', 'Sáb 19/12 · Equipe 2 (ZEV): Chuva', 'Sáb 19/12 · Equipe 3 (ZMA): Carregamento']);
  });

  it('observação do setor (sem rótulo) sai sem dois-pontos', () => {
    const r = separarObservacoes([{ data: '2026-11-20', texto: 'Falta de energia' }], DIAS, () => false);
    expect(r.linhas).toEqual(['Sex 20/11 · Falta de energia']);
  });
});

describe('folga parcial em dia com produção', () => {
  it('serra: W61 produziu e W62 folgou, o dia ganha "Folga parcial" e a folga continua na lista', () => {
    const r = separarObservacoes(
      [
        { data: '2026-11-21', rotulo: 'W61', texto: 'Recolhimento de 10 barras concluído.' },
        { data: '2026-11-21', rotulo: 'W62', texto: 'Folga' },
      ],
      DIAS,
      (d) => d !== '2026-11-21',
    );
    expect(r.motivos).toEqual({ '2026-11-21': 'Folga parcial' });
    expect(r.linhas).toEqual(['Sáb 21/11 · W61: Recolhimento de 10 barras concluído.', 'Sáb 21/11 · W62: Folga']);
  });
});

describe('local da equipe', () => {
  it('marcador de "sem local" não vira local', () => {
    expect(localValido('N/A')).toBeNull();
    expect(localValido(' n/a ')).toBeNull();
    expect(localValido('-')).toBeNull();
    expect(localValido('Nenhum')).toBeNull();
    expect(localValido('')).toBeNull();
    expect(localValido(null)).toBeNull();
    expect(localValido('ZPT')).toBe('ZPT');
  });
});
