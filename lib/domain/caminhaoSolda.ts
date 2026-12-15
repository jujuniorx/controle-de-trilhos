/** Local do caminhão de solda com o sub, como a equipe escreve: "ZRX · Sub 170". */
export function localComSub(local: string | null | undefined, sub: string | null | undefined): string | null {
  const l = local?.trim();
  if (!l) return null;
  const s = sub?.trim().replace(/^sub\s*/i, '');
  return s ? `${l} · Sub ${s}` : l;
}
