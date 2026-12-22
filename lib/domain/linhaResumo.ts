/** Frase de resumo: "2 podem sair e 1 aguardando o Pátio." (ou a frase de tela vazia). */
export function linhaResumo(partes: { n: number; singular: string; plural: string }[], vazia: string): string {
  const ativas = partes.filter((p) => p.n > 0).map((p) => `${p.n} ${p.n === 1 ? p.singular : p.plural}`);
  if (ativas.length === 0) return vazia;
  return ativas.join(' e ') + '.';
}
