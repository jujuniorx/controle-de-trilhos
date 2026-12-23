import { describe, expect, it } from 'vitest';
import { continuaNoDiaSeguinte } from '@/lib/domain/continuaSituacao';

describe('situação que segue no dia seguinte', () => {
  it.each(['Folga', 'Parada para manutenção programada', 'Aguardando chegada em ZTP', 'Em manutenção'])('%s segue', (t) => expect(continuaNoDiaSeguinte(t)).toBe(true));
  it.each(['Retorno de folga', 'Manutenção finalizada', 'Realizada manutenção preventiva', 'Deslocamento para folga', 'Operação Rumo', '', null])('%s não segue', (t) => expect(continuaNoDiaSeguinte(t)).toBe(false));
});
