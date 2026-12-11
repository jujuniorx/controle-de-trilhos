/**
 * De onde os trilhos da geração foram carregados (papel "Dados do carregamento": SUB e KM dos trilhos carregados),
 * em texto curto para o relatório: "Sub 71, km 243+900/244+600". Funções puras.
 */

export interface CarretaComCarga {
  carregamentoM: number | string | { toString(): string } | null;
  sub: string | null;
  km: string | null;
}

/** "Sub 71, km 243+900/244+600" de uma carreta (só o que foi preenchido), ou null. */
export function localDaCarga(c: Pick<CarretaComCarga, 'sub' | 'km'>): string | null {
  const sub = c.sub?.trim();
  const km = c.km?.trim().replace(/\s*\/\s*/g, '/');
  const partes = [sub ? `Sub ${sub}` : '', km ? `km ${km}` : ''].filter(Boolean);
  return partes.length ? partes.join(', ') : null;
}

/**
 * Texto do carregamento do dia de uma equipe: as carretas com metragem carregada e sub/km preenchidos, sem repetir
 * o mesmo trecho. Null quando não há nada para mostrar.
 */
export function textoCarregamento(carretas: CarretaComCarga[]): string | null {
  const trechos: string[] = [];
  for (const c of carretas) {
    if (!(Number(c.carregamentoM ?? 0) > 0)) continue;
    const t = localDaCarga(c);
    if (t && !trechos.includes(t)) trechos.push(t);
  }
  return trechos.length ? `Carregamento: ${trechos.join('; ')}` : null;
}

/** Observação da equipe com o carregamento no fim: "obs · Carregamento: Sub 71, km ...". */
export function observacaoComCarregamento(observacao: string | null | undefined, carga: string | null): string | null {
  const obs = observacao?.trim() || '';
  if (obs && carga) return `${obs} · ${carga}`;
  return obs || carga || null;
}
