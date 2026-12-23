import { describe, expect, it } from 'vitest';
import { chaveObservacao, fraseGerencial } from '@/lib/domain/fraseGerencial';

const f = (t: string) => fraseGerencial(t).frase;

describe('frase gerencial: os exemplos aprovados', () => {
  it.each([
    ['Chuva constante na região - puxados 180 mts de barra', 'Atividades impactadas por chuva constante na região. Puxados 180 m de barra.'],
    ['Parada de 1h. Proteção do eixo central quebrada.', 'Produção paralisada por 1 hora devido à quebra da proteção do eixo central.'],
    ['1h para arrumar compressor.', 'Atividades impactadas por 1 hora para reparo no compressor.'],
    ['Tivemos q tirar o CW02 da via para passagem do Trem, caminhão apresentou vazamento de ar novamente no KIT. chicote do controle da máquina com avaria.', 'CW02 retirado da via para passagem de trem. Novo vazamento de ar no kit ferroviário e avaria no chicote de controle da máquina.'],
    ['Atendimento da mecânica, CCO não liberou faixa devido ao fluxo de trens', 'Faixa não liberada pelo CCO devido ao fluxo de trens. Houve atendimento da mecânica.'],
    ['Carregado AMV Carregado pelo Biro em Itu; Alto fluxo e vandalismo na região da serra', 'AMV carregado em Itu. Atividades impactadas por alto fluxo de trens e vandalismo na região da serra.'],
    ['2h30min realizando cortes na linha, soldas anteriores não passaram no gabarito do boleto.', 'Atividades impactadas por 2h30 de cortes na linha, devido a soldas anteriores reprovadas no gabarito do boleto.'],
    ['não conseguimos gerar trilho em Evangelista devido a muita chuva o dia todo.', 'Sem geração de trilhos em Evangelista devido a chuva intensa durante todo o dia.'],
    ['Descarregou 5 TLS com segurança em D;', '5 TLS descarregados.'],
  ])('%s', (entrada, saida) => expect(f(entrada)).toBe(saida));
});

describe('frase gerencial: cuidados', () => {
  it('chuva sozinha vira frase completa', () => expect(f('chuva')).toBe('Atividades impactadas por chuva.'));
  it('mantém o trem parado e o tempo', () => expect(f('30 min de trem parado no local')).toBe('Atividades impactadas por 30 minutos de trem parado no local.'));
  it('tira conversa de rotina', () => expect(f('Máquina ok. Ambos abastecidos.')).toBeNull());
  it('o que não reconhece fica como foi escrito e marcado', () => {
    const r = fraseGerencial('Pneu reserva emprestado ao vizinho');
    expect(r.reconhecido).toBe(false);
    expect(r.frase).toBe('Pneu reserva emprestado ao vizinho.');
  });
  it('não inventa causa', () => expect(f('Folga')).toBe('Equipe de folga.'));
  it('a chave ignora acento, caixa e pontuação final', () => expect(chaveObservacao(' Chuva na REGIÃO. ')).toBe('chuva na regiao'));
  it('não perde o que vem depois da vírgula', () => {
    const r = fraseGerencial('Sem faixa pelo CCO, programado descarga de 4 TLSs em D+1');
    expect(r.frase).toBe('Faixa não liberada pelo CCO. Descarga de 4 TLS programada para o dia seguinte.');
  });
  it('plano não vira fato realizado', () => expect(fraseGerencial('Amanhã uma máquina vai fazer manutenção preventiva').reconhecido).toBe(false));
  it('não inventa quem pediu', () => expect(f('Barras cortadas e deixadas na via a pedido do Líder Guimer')).toBe('Barras cortadas e deixadas na via a pedido do líder.'));
  it.each([
    ['Composição estacionada em ZTP.', 'Composição estacionada em ZTP.'],
    ['Parada de 15 minutos para abastecimento de combustível da máquina.', 'Parada de 15 minutos para abastecimento de combustível da máquina.'],
    ['Carregado pelo Biro', 'Carregamento realizado.'],
    ['Programado 2 carretas para D+1', 'Programado 2 carretas para o dia seguinte.'],
    ['Iniciar o carregamento no D+1', 'Iniciar o carregamento no dia seguinte.'],
  ])('situação e programação: %s', (entrada, saida) => expect(f(entrada)).toBe(saida));
  it('vazio não gera nada', () => expect(f('  ')).toBeNull());
});
