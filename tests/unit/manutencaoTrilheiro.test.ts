import { describe, expect, it } from 'vitest';
import {
  diaNaUsina,
  avisoPreventivasNaChegada,
  abaDoStatus,
  lerAba,
  tempoSugerido,
  avisoPreventivasVencidas,
  saidaPrevistaUtil,
  estadoDoPrazo,
  fraseDoPrazo,
  formatarMinutos,
  lerMinutos,
  nomeDoDefeito,
  ordenarFila,
  situacaoPreventiva,
} from '@/lib/domain/manutencaoTrilheiro';

describe('prazo do trilheiro na usina', () => {
  it('o dia da chegada é o dia 1', () => {
    expect(diaNaUsina('2026-12-14', '2026-12-14')).toBe(1);
    expect(diaNaUsina('2026-12-14', '2026-12-17')).toBe(4);
    // sexta 11, depois segunda 14 a quinta 17: sábado e domingo não contam
    expect(diaNaUsina('2026-12-11', '2026-12-17')).toBe(5);
  });

  it('sábado, domingo e feriado não contam', () => {
    // E46: chegou segunda 14/12; sexta 18/12 é o dia 5
    expect(diaNaUsina('2026-12-14', '2026-12-18')).toBe(5);
    // no fim de semana o número fica o da sexta
    expect(diaNaUsina('2026-12-14', '2026-12-20')).toBe(5);
    // Natal (sexta 25/12) não conta: segunda 21 a quinta 24 são os dias 6 a 9
    const natal = new Set(['2026-12-25']);
    expect(diaNaUsina('2026-12-14', '2026-12-24', natal)).toBe(9);
    expect(diaNaUsina('2026-12-14', '2026-12-28', natal)).toBe(10);
  });

  it('a saída prevista é o 6º dia útil, pulando fim de semana e feriado', () => {
    expect(saidaPrevistaUtil('2026-12-14', 6)).toBe('2026-12-21');
    expect(saidaPrevistaUtil('2026-12-22', 6, new Set(['2026-12-25']))).toBe('2026-12-30');
    // chegou no sábado: o dia 1 é a segunda
    expect(saidaPrevistaUtil('2026-12-19', 6)).toBe('2026-12-28');
  });

  it('verde, amarelo nos dois últimos dias e vermelho depois do prazo', () => {
    expect(estadoDoPrazo(1, 6)).toBe('OK');
    expect(estadoDoPrazo(4, 6)).toBe('OK');
    expect(estadoDoPrazo(5, 6)).toBe('PERTO');
    expect(estadoDoPrazo(6, 6)).toBe('PERTO');
    expect(estadoDoPrazo(7, 6)).toBe('ESTOUROU');
  });

  it('frase do prazo', () => {
    expect(fraseDoPrazo(4, 6)).toBe('Sai em 2 dias');
    expect(fraseDoPrazo(5, 6)).toBe('Sai em 1 dia');
    expect(fraseDoPrazo(6, 6)).toBe('Último dia na usina');
    expect(fraseDoPrazo(7, 6)).toBe('Estourou o prazo · 1 dia a mais');
    expect(fraseDoPrazo(1, 6)).toBe('Chegou hoje · sai em 5 dias');
  });
});

describe('fila de defeitos', () => {
  const d = (trilheiro: string, gravidade: 'PAROU' | 'RESTRICAO' | 'AVISO', status: 'ABERTO' | 'ASSUMIDO' | 'CONCLUIDO', em: string) => ({
    trilheiro,
    gravidade,
    status,
    lancadoEm: new Date(em),
    id: `${trilheiro}-${gravidade}-${em}`,
  });

  it('parou primeiro, depois quem está há mais tempo na usina, e os concluídos no fim', () => {
    const fila = ordenarFila(
      [
        d('E40', 'AVISO', 'ABERTO', '2026-12-17T08:00:00Z'),
        d('E46', 'RESTRICAO', 'ABERTO', '2026-12-15T08:00:00Z'),
        d('E46', 'RESTRICAO', 'CONCLUIDO', '2026-12-16T08:00:00Z'),
        d('E42', 'RESTRICAO', 'ABERTO', '2026-12-15T09:00:00Z'),
        d('E46', 'PAROU', 'ASSUMIDO', '2026-12-17T07:42:00Z'),
      ],
      { E40: 1, E42: 7, E46: 4 },
    );
    expect(fila.map((x) => `${x.trilheiro}-${x.gravidade}-${x.status}`)).toEqual([
      'E46-PAROU-ASSUMIDO',
      'E42-RESTRICAO-ABERTO',
      'E46-RESTRICAO-ABERTO',
      'E40-AVISO-ABERTO',
      'E46-RESTRICAO-CONCLUIDO',
    ]);
  });
});

describe('preventivas por dias', () => {
  const base = { hoje: '2026-12-17', chegada: '2026-12-14', saidaPrevista: '2026-12-19' };

  it('vencida quando já passou do intervalo', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: 30, ultima: '2026-11-12' })).toMatchObject({ estado: 'VENCIDA', texto: 'Vencida há 5 dias' });
  });

  it('nesta passagem quando vence antes do trilheiro sair', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: 45, ultima: '2026-11-03' })).toMatchObject({ estado: 'NESTA_PASSAGEM', venceEm: '2026-12-18' });
  });

  it('em dia quando vence depois da saída', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: 15, ultima: '2026-12-06' })).toMatchObject({ estado: 'EM_DIA', texto: 'Em 4 dias' });
  });

  it('fora da usina, o que vence logo fica em dia (não é nesta passagem)', () => {
    expect(situacaoPreventiva({ hoje: '2026-12-17', chegada: null, saidaPrevista: null, intervaloDias: 45, ultima: '2026-11-03' })).toMatchObject({ estado: 'EM_DIA' });
  });

  it('a cada passagem: pendente na usina até ser feita depois da chegada', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: null, ultima: '2026-12-01' }).estado).toBe('NESTA_PASSAGEM');
    expect(situacaoPreventiva({ ...base, intervaloDias: null, ultima: '2026-12-15' })).toMatchObject({ estado: 'EM_DIA', texto: 'Feita nesta passagem' });
    expect(situacaoPreventiva({ hoje: '2026-12-17', chegada: null, saidaPrevista: null, intervaloDias: null, ultima: null }).estado).toBe('EM_DIA');
  });

  it('nunca registrada vence hoje', () => {
    expect(situacaoPreventiva({ ...base, intervaloDias: 30, ultima: null })).toMatchObject({ estado: 'NESTA_PASSAGEM', texto: 'Nunca registrada' });
  });
});

describe('tempo do serviço', () => {
  it('lê os jeitos comuns de escrever', () => {
    expect(lerMinutos('2h30')).toBe(150);
    expect(lerMinutos('2:30')).toBe(150);
    expect(lerMinutos('1h')).toBe(60);
    expect(lerMinutos('1,5h')).toBe(90);
    expect(lerMinutos('45')).toBe(45);
    expect(lerMinutos('45 min')).toBe(45);
    expect(lerMinutos('')).toBeNull();
    expect(Number.isNaN(lerMinutos('muito'))).toBe(true);
  });

  it('mostra em horas e minutos', () => {
    expect(formatarMinutos(150)).toBe('2h 30');
    expect(formatarMinutos(60)).toBe('1h');
    expect(formatarMinutos(50)).toBe('50 min');
    expect(formatarMinutos(null)).toBe('—');
  });
});

describe('Lobster', () => {
  it('mostra o item da Lobster junto da parte', () => {
    expect(nomeDoDefeito('LOBSTER', 'GARRA')).toBe('Lobster · Garra');
    expect(nomeDoDefeito('LOBSTER', null)).toBe('Lobster');
    expect(nomeDoDefeito('GERADOR', 'GARRA')).toBe('Gerador');
  });
});

describe('registro do serviço', () => {
  it('resume as peças com quantidade e unidade', async () => {
    const { resumoPecas } = await import('@/lib/domain/manutencaoTrilheiro');
    expect(resumoPecas([])).toBeNull();
    expect(
      resumoPecas([
        { nome: 'Filtro de diesel', quantidade: 2, unidade: 'un' },
        { nome: 'Óleo hidráulico', quantidade: 1.5, unidade: 'L' },
      ]),
    ).toBe('Filtro de diesel (2 un), Óleo hidráulico (1,5 L)');
  });

  it('junta pessoas sem repetir, ignorando maiúsculas e espaços', async () => {
    const { juntarPessoas } = await import('@/lib/domain/manutencaoTrilheiro');
    expect(juntarPessoas(['Junior', 'Emerson'], ['  junior ', 'MMD', ''])).toEqual(['Junior', 'Emerson', 'MMD']);
  });

  it('conta os minutos entre começo e fim, inclusive virando a meia-noite', async () => {
    const { minutosEntre } = await import('@/lib/domain/manutencaoTrilheiro');
    expect(minutosEntre('08:15', '10:45')).toBe(150);
    expect(minutosEntre('23:30', '00:15')).toBe(45);
    expect(minutosEntre('08:15', '')).toBeNull();
    expect(minutosEntre('25:00', '26:00')).toBeNull();
  });

  it('só "Resolvido" fecha o defeito', async () => {
    const { statusDepoisDoServico } = await import('@/lib/domain/manutencaoTrilheiro');
    expect(statusDepoisDoServico('RESOLVIDO')).toBe('CONCLUIDO');
    expect(statusDepoisDoServico('PARCIAL')).toBe('ASSUMIDO');
    expect(statusDepoisDoServico('AGUARDANDO_PECA')).toBe('AGUARDANDO_PECA');
  });

  it('botões prontos seguem a parte e, na Lobster, o item', async () => {
    const { servicosRapidos } = await import('@/lib/domain/manutencaoTrilheiro');
    expect(servicosRapidos('LOBSTER', 'GARRA')).toContain('Troca do pino');
    expect(servicosRapidos('GERADOR')).toContain('Troca de bateria');
    expect(servicosRapidos('OUTRO')).toContain('Reaperto');
  });
});

describe('avisos de preventiva', () => {
  it('lista as preventivas da passagem na chegada', () => {
    expect(avisoPreventivasNaChegada('E42', ['Troca de óleo do motor', 'Lubrificação da lança'])).toEqual({
      titulo: 'E42 chegou na usina',
      corpo: '2 preventivas para fazer nesta passagem: Troca de óleo do motor, Lubrificação da lança.',
      url: '/manutencao',
    });
    expect(avisoPreventivasNaChegada('E40', ['Filtros'])?.corpo).toBe('1 preventiva para fazer nesta passagem: Filtros.');
    expect(avisoPreventivasNaChegada('E40', [])).toBeNull();
  });
  it('junta as vencidas por trilheiro no aviso do dia', () => {
    expect(
      avisoPreventivasVencidas([
        { trilheiro: 'E42', nome: 'Troca de óleo do motor', texto: 'Vencida há 5 dias' },
        { trilheiro: 'E46', nome: 'Filtros', texto: 'Vencida há 1 dia' },
        { trilheiro: 'E42', nome: 'Mangueiras', texto: 'Nunca registrada' },
      ]),
    ).toEqual({
      titulo: '3 preventivas vencidas',
      corpo: 'E42: Troca de óleo do motor (vencida há 5 dias), Mangueiras (nunca registrada). E46: Filtros (vencida há 1 dia).',
      url: '/manutencao',
    });
    expect(avisoPreventivasVencidas([{ trilheiro: 'E40', nome: 'X', texto: 'Vencida há 2 dias' }])?.titulo).toBe('1 preventiva vencida');
    expect(avisoPreventivasVencidas([])).toBeNull();
  });
});

describe('fila da manutenção em abas', () => {
  it('cada status cai numa aba', () => {
    expect(abaDoStatus('ABERTO')).toBe('FAZER');
    expect(abaDoStatus('ASSUMIDO')).toBe('SERVICO');
    expect(abaDoStatus('AGUARDANDO_PECA')).toBe('PECA');
    expect(abaDoStatus('CONCLUIDO')).toBe('FEITOS');
  });
  it('aba desconhecida volta para Para fazer', () => {
    expect(lerAba('PECA')).toBe('PECA');
    expect(lerAba('qualquer')).toBe('FAZER');
    expect(lerAba(undefined)).toBe('FAZER');
  });
  it('sugere o tempo desde que pegou, só até 8 horas', () => {
    const agora = new Date('2026-12-18T12:00:00Z');
    expect(tempoSugerido(new Date('2026-12-18T11:15:00Z'), agora)).toBe('45 min');
    expect(tempoSugerido(new Date('2026-12-18T10:00:00Z'), agora)).toBe('2h');
    expect(tempoSugerido(new Date('2026-12-18T09:55:00Z'), agora)).toBe('2h05');
    expect(tempoSugerido(new Date('2026-12-18T02:00:00Z'), agora)).toBe('');
    expect(tempoSugerido(null, agora)).toBe('');
    expect(lerMinutos(tempoSugerido(new Date('2026-12-18T09:55:00Z'), agora))).toBe(125);
    expect(lerMinutos('45 min')).toBe(45);
  });
});
