/** Separa as respostas de um checklist para a tela: o que deu problema vem na frente. */
export function separarRespostas<T extends { tipo: string; valor: string }>(respostas: T[]): { problemas: T[]; certas: T[]; anotadas: T[] } {
  const marcadas = respostas.filter((r) => r.tipo === 'OK_PROBLEMA');
  return {
    problemas: marcadas.filter((r) => r.valor === 'PROBLEMA'),
    certas: marcadas.filter((r) => r.valor === 'OK'),
    anotadas: respostas.filter((r) => r.tipo !== 'OK_PROBLEMA' && r.valor),
  };
}
