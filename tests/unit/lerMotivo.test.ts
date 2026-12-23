import { describe, expect, it } from 'vitest';
import { lerMotivo, ehFeriadoNacional } from '@/lib/domain/lerMotivo';

// Dia útil comum (terça) e um sábado.
const UTIL = '2026-09-08';
const SABADO = '2026-09-12';
const ler = (texto: string, data = UTIL, barras: number | null = null) => lerMotivo(texto, { data, barrasDoDia: barras });

describe('lerMotivo: o que a equipe escreve vira motivo', () => {
  it('descarga com barras no texto ou no campo do dia', () => {
    expect(ler('Descarga de 8 TLS com segurança em D')).toMatchObject({ motivo: 'DESCARGA_REALIZADA', barras: 8 });
    expect(ler('descarregou 5 barras e deslocamento para o hotel')).toMatchObject({ motivo: 'DESCARGA_REALIZADA', barras: 5 });
    expect(ler('', UTIL, 3)).toMatchObject({ motivo: 'DESCARGA_REALIZADA', barras: 3 });
  });

  it('descarga atrasada pela chuva guarda a chuva como fator', () => {
    expect(ler('Descarga de 8 TLS, chuva apertando bastante, início às 18h')).toEqual({ motivo: 'DESCARGA_REALIZADA', fatores: ['CHUVA'], barras: 8 });
  });

  it('"descarga programada para D+1" não é descarga do dia', () => {
    expect(ler('Programado descarga de 12 TLSs em D+1').motivo).toBe('SEM_PROGRAMACAO');
  });

  it('sem faixa sozinho é CCO', () => {
    expect(ler('Equipe E40 Weslley, Alan e Augusto 07:00 as 17:00 sem faixa').motivo).toBe('FAIXA_NEGADA_CCO');
    expect(ler('Faixa cancelada pelo CCO em D, devido ao fluxo de trens no local').motivo).toBe('FAIXA_NEGADA_CCO');
  });

  it('faixa cancelada com causa de fundo: vale a causa, o resto vira fator', () => {
    expect(ler('Faixa cancelada devido à falta de equipagem; chuva intensa na região de ZGA')).toEqual({ motivo: 'SEM_MAQUINISTA', fatores: ['CHUVA'], barras: null });
    expect(ler('Faixa cancelada devido chuvas fortes').motivo).toBe('CHUVA');
    expect(ler('sem faixa devido araia locomotiva').motivo).toBe('AVARIA_LOCOMOTIVA');
    expect(ler('Faixa cancelada devido a vandalismo na locomotiva 7638 (cabos furtados)').motivo).toBe('VANDALISMO');
    expect(ler('CCO não liberou faixa devido à descarrilamento na região de descarga').motivo).toBe('MANUTENCAO_VIA');
    expect(ler('Faixa cancelada em D devido à manutenção na via').motivo).toBe('MANUTENCAO_VIA');
    expect(ler('Intervalo cancelado devido a composição não estar formada').motivo).toBe('COMPOSICAO_NAO_FORMADA');
  });

  it('a opção escolhida na lista também é reconhecida', () => {
    expect(ler('Falta de maquinista').motivo).toBe('SEM_MAQUINISTA');
    expect(ler('Faixa não concedida pelo CCO: maquinista não chegou').motivo).toBe('SEM_MAQUINISTA');
    expect(ler('Faixa não concedida pelo CCO: maquinista não chegou, chuva forte em ZGA')).toEqual({ motivo: 'SEM_MAQUINISTA', fatores: ['CHUVA'], barras: null });
    expect(ler('Sem EOT (equipamento de cauda)').motivo).toBe('EOT_INDISPONIVEL');
    expect(ler('Aguardando retirada').motivo).toBe('AGUARDANDO_PARTIDA');
    expect(ler('Carregamento na usina').motivo).toBe('CARREGAMENTO_USINA');
    expect(ler('Equipe em treinamento').motivo).toBe('EQUIPE_TREINAMENTO');
  });

  it('rotina do giro', () => {
    expect(ler('deslocamento de Bauru para Praia Grande').motivo).toBe('DESLOCAMENTO_EQUIPE');
    expect(ler('Trilheiro em circulação para ZGA').motivo).toBe('DESLOCAMENTO_TRILHEIRO');
    expect(ler('Equipe de folga, previsão de retorno 07/09').motivo).toBe('FOLGA_EQUIPE');
    expect(ler('Curso NR20 e deslocamento para Hotel').motivo).toBe('EQUIPE_TREINAMENTO');
    expect(ler('Quarta camada torqueada trilheiro E42').motivo).toBe('CARREGAMENTO_USINA');
    expect(ler('manutenção na comporta').motivo).toBe('MANUTENCAO_TRILHEIRO');
  });

  it('curso de uma pessoa só não para a equipe: não é treinamento', () => {
    expect(ler('Equipe E40 Alan e Wilian substituição corrente / deslocamento p hotel / Weslley treinamento NR35').motivo).toBe('DESLOCAMENTO_EQUIPE');
    expect(ler('alysson treinamento NR35 e deslocamento p Hotel').motivo).toBe('DESLOCAMENTO_EQUIPE');
    expect(ler('DDS na usina, integração do Cristian com TST Rumo').motivo).toBeNull();
    expect(ler('Curso NR20 e deslocamento para Hotel').motivo).toBe('EQUIPE_TREINAMENTO');
    expect(ler('treinamento de emissão de PT, deslocamento para Embu das Artes').motivo).toBe('EQUIPE_TREINAMENTO');
    expect(ler('Sem equipe (em treinamento no E42)').motivo).toBe('EQUIPE_TREINAMENTO');
  });

  it('sem programação: dia útil é o PCM; fim de semana e feriado não', () => {
    expect(ler('E42 sem programação apenas checklist').motivo).toBe('SEM_PROGRAMACAO');
    expect(ler('sem programação', SABADO).motivo).toBe('SEM_INTERVALO_FIM_SEMANA');
    expect(ler('sem programação', '2026-09-07').motivo).toBe('SEM_INTERVALO_FIM_SEMANA');
    expect(ler('Sem intervalo do PCM').motivo).toBe('SEM_PROGRAMACAO');
  });

  it('o jeito que se escreve hoje no lançamento', () => {
    const casos: [string, string][] = [
      ['Em deslocamento', 'DESLOCAMENTO_TRILHEIRO'],
      ['Em deslocamento: para ZTP', 'DESLOCAMENTO_TRILHEIRO'],
      ['Deslocamento para ZTP', 'DESLOCAMENTO_TRILHEIRO'],
      ['Aguardando chegada em ZTP', 'DESLOCAMENTO_TRILHEIRO'],
      ['Equipe em deslocamento.', 'DESLOCAMENTO_EQUIPE'],
      ['Deslocamento para folga', 'DESLOCAMENTO_EQUIPE'],
      ['Sem boletim devido à ocorrência ZAC.', 'MANUTENCAO_VIA'],
      ['Sem boletim', 'FAIXA_NEGADA_CCO'],
      ['Sem equipe disponível. Previsão de execução para D+1.', 'SEM_MAQUINISTA'],
      ['Equipe de via indisponível', 'SEM_EQUIPE_VIA'],
      ['Sem equipe de via', 'SEM_EQUIPE_VIA'],
      ['Equipe alocada em outro trilheiro', 'EQUIPE_OUTRO_TRILHEIRO'],
      ['Permanece em ZXP', 'SEM_PROGRAMACAO'],
      ['Descarga programada para D+1', 'SEM_PROGRAMACAO'],
      ['Descarga realizada', 'DESCARGA_REALIZADA'],
    ];
    for (const [t, m] of casos) expect([t, ler(t).motivo]).toEqual([t, m]);
  });

  it('quando o texto não diz, vale o local', () => {
    const em = (t: string, local: string, liberado = false) => lerMotivo(t, { data: UTIL, barrasDoDia: null, local, liberado }).motivo;
    expect(em('Posicionado em ZTP.', 'ZTP')).toBe('MANUTENCAO_TRILHEIRO');
    expect(em('Posicionado em ZTP.', 'ZTP', true)).toBe('AGUARDANDO_PARTIDA');
    expect(em('', 'Em deslocamento')).toBe('DESLOCAMENTO_TRILHEIRO');
    expect(em('Folga', 'Em deslocamento')).toBe('FOLGA_EQUIPE');
    expect(em('', 'ZTP')).toBeNull();
  });

  it('texto vazio ou sem nada reconhecível não inventa motivo', () => {
    expect(ler('')).toEqual({ motivo: null, fatores: [], barras: null });
    expect(ler('Check-list - OK').motivo).toBeNull();
  });
});

describe('feriados nacionais', () => {
  it('fixos e móveis (Páscoa) de 2026', () => {
    for (const d of ['2026-01-01', '2026-04-21', '2026-05-01', '2026-09-07', '2026-10-12', '2026-11-02', '2026-11-15', '2026-11-20', '2026-12-25', '2026-02-16', '2026-02-17', '2026-04-03', '2026-06-04'])
      expect(ehFeriadoNacional(d)).toBe(true);
    expect(ehFeriadoNacional('2026-09-08')).toBe(false);
  });
});
