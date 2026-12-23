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

const igual = (a: Ciclo, b: Ciclo) => a.chegada === b.chegada && a.bo === b.bo && a.partida === b.partida;

/**
 * O ciclo lançado num dia vale para os dias seguintes que já estavam gravados. Recebe o ciclo novo do dia, o que valia
 * antes nele (`antes`) e os dias seguintes, em ordem; devolve só os que mudam. Para no primeiro dia que já é de outro
 * giro, mais novo, ou que tem barras descarregadas que não combinam com o ciclo novo.
 */
export function levarCicloAdiante<T extends Ciclo & { temBarras: boolean }>(novo: Ciclo, antes: Ciclo, seguintes: T[]): { dia: T; ciclo: Ciclo }[] {
  const mudam: { dia: T; ciclo: Ciclo }[] = [];
  for (const dia of seguintes) {
    // O dia só repetia o que valia antes, ficou com B.O. de antes da chegada nova, ou estava sem ciclo nenhum.
    const copia = igual(dia, antes);
    const vencido = !!novo.chegada && !!dia.bo && dia.bo < novo.chegada && (!dia.chegada || dia.chegada <= novo.chegada);
    const vazio = !dia.chegada && !dia.bo && !dia.partida;
    const mesmoGiro = (!!dia.bo && dia.bo === novo.bo) || (!!dia.chegada && dia.chegada === novo.chegada);
    let ciclo: Ciclo;
    if (copia || vencido || vazio) {
      if (dia.temBarras && !novo.bo) break;
      ciclo = novo;
    } else if (mesmoGiro) {
      // Mesmo giro, com lançamento próprio: só completa o que falta.
      ciclo = { chegada: dia.chegada ?? novo.chegada, bo: dia.bo ?? novo.bo, partida: dia.partida ?? novo.partida };
    } else break;
    if (!igual(ciclo, dia)) mudam.push({ dia, ciclo });
  }
  return mudam;
}

/** Local em branco ou só um traço quer dizer "não informado". */
export const semLocal = (l: string | null | undefined) => !l || /^[-–—\s]*$/.test(l);

/** Texto gravado no local quando o trilheiro está em viagem. Vale até alguém lançar o próximo local. */
export const EM_DESLOCAMENTO = 'Em deslocamento';

/** Só um traço no campo, ou "deslocamento" escrito de qualquer jeito, é o trilheiro em deslocamento. Vazio continua vazio. */
export function localDoTrilheiro(texto: string | null | undefined): string | null {
  const t = (texto ?? '').trim();
  if (!t) return null;
  return /^([-–—\s]+|(em )?deslocamento)$/i.test(t) ? EM_DESLOCAMENTO : t;
}

/**
 * O local lançado num dia continua nos seguintes: preenche os que estão sem local ou só repetiam o de antes, e para no
 * primeiro dia em que alguém lançou outro local.
 */
export function levarLocalAdiante<T extends { local: string | null }>(novo: string | null, antes: string | null, seguintes: T[]): T[] {
  if (semLocal(novo)) return [];
  const mudam: T[] = [];
  for (const dia of seguintes) {
    if (dia.local === novo) continue;
    if (!semLocal(dia.local) && dia.local !== antes) break;
    mudam.push(dia);
  }
  return mudam;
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
