/** Folga, manutenção e "aguardando" costumam seguir no dia seguinte: o lançamento já vem preenchido para conferir. */
export function continuaNoDiaSeguinte(observacao: string | null | undefined): boolean {
  const t = (observacao ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  if (!t || t.length > 120 || /retorno|retorna|finaliz|concluid|realizad/.test(t)) return false;
  return /^folga\b|manutencao|\baguardando\b/.test(t) && !/desloc\w+ (?:para|pra) a? ?folga/.test(t);
}
