/**
 * Família de fonte para o canvas. O canvas não entende var(--...), então lê o valor da variável do tema
 * (a fonte carregada pelo Next) e cai para as genéricas se não houver.
 */
const fontesCache: Record<string, string> = {};
export function fonte(variavel: '--font-barlow' | '--font-barlow-cond', reserva: string): string {
  if (fontesCache[variavel]) return fontesCache[variavel];
  let v = '';
  try { v = getComputedStyle(document.body).getPropertyValue(variavel).trim(); } catch { /* fora do navegador */ }
  fontesCache[variavel] = v ? `${v}, ${reserva}` : reserva;
  return fontesCache[variavel];
}
