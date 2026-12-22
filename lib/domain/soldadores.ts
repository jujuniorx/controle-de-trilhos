/** Primeiro nome de cada soldador lançado: "Roberval/Antônio", "Roberval e Antônio" ou "Roberval, Antônio". */
export function primeirosNomes(texto?: string | null): string[] {
  return (texto ?? '')
    .split(/\s*(?:\/|,|;|\be\b)\s*/i)
    .map((parte) => parte.trim().split(/\s+/)[0])
    .filter(Boolean);
}

/** "Roberval", "Roberval e Antônio", "Roberval, Antônio e Juca". */
function listar(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? '';
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

/** O texto do campo Soldador vira a saudação: só os primeiros nomes. */
export function nomesDosSoldadores(texto?: string | null): string {
  return listar(primeirosNomes(texto));
}
