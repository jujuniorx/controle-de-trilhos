/**
 * Ciclo de um trilheiro na usina: chega (encosta na usina), é carregado e a usina emite o B.O.,
 * parte e descarrega as barras na via. Datas em AAAA-MM-DD.
 */
export interface Ciclo {
  chegada: string | null;
  bo: string | null;
  partida: string | null;
}

/** Chegada nova abre um giro novo: B.O. e partida anteriores à chegada são do giro anterior e saem. */
export function ajustarCiclo(c: Ciclo): Ciclo {
  if (!c.chegada) return c;
  return {
    chegada: c.chegada,
    bo: c.bo && c.bo >= c.chegada ? c.bo : null,
    partida: c.partida && c.partida >= c.chegada ? c.partida : null,
  };
}

export type ResultadoAcumulo = { ok: true; acumulados: (number | null)[]; total: number } | { ok: false; dia: number; faltavam: number };

/**
 * Barras de cada dia (null = sem lançamento) viram o acumulado do giro, que é o que fica gravado.
 * `base` é o que já estava descarregado no giro antes do primeiro dia. Não deixa passar do carregado.
 */
export function acumularDescargas(base: number, doDia: (number | null)[], carregado: number): ResultadoAcumulo {
  let total = base;
  const acumulados: (number | null)[] = [];
  for (let i = 0; i < doDia.length; i++) {
    const n = doDia[i];
    if (n === null) {
      acumulados.push(null);
      continue;
    }
    if (total + n > carregado) return { ok: false, dia: i, faltavam: Math.max(0, carregado - total) };
    total += n;
    acumulados.push(total);
  }
  return { ok: true, acumulados, total };
}

/** O contrário: do acumulado gravado para o número de cada dia. */
export function descargasDoDia(base: number, acumulados: (number | null)[]): (number | null)[] {
  let anterior = base;
  return acumulados.map((a) => {
    if (a === null) return null;
    const n = Math.max(0, a - anterior);
    anterior = a;
    return n;
  });
}

export type FaseTrilheiro = 'SEM_GIRO' | 'NA_USINA' | 'LIBERADO' | 'EM_OPERACAO' | 'CONCLUIDO';

export interface Situacao {
  fase: FaseTrilheiro;
  rotulo: string;
  /** Barras que faltam descarregar (null quando ainda não foi carregado). */
  faltam: number | null;
}

const ROTULO_FASE: Record<FaseTrilheiro, string> = {
  SEM_GIRO: 'Sem giro lançado',
  NA_USINA: 'Na usina',
  LIBERADO: 'Liberado, aguardando retirada',
  EM_OPERACAO: 'Em operação',
  CONCLUIDO: 'Giro concluído',
};

export function situacaoTrilheiro(v: Ciclo & { carregado: number; descarregadas: number }): Situacao {
  const faltam = Math.max(0, v.carregado - v.descarregadas);
  const fase: FaseTrilheiro = !v.bo
    ? v.chegada
      ? 'NA_USINA'
      : 'SEM_GIRO'
    : faltam === 0
      ? 'CONCLUIDO'
      : v.partida
        ? 'EM_OPERACAO'
        : 'LIBERADO';
  return { fase, rotulo: ROTULO_FASE[fase], faltam: v.bo ? faltam : null };
}
