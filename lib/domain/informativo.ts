/** Constantes do informativo do trilho (puras, sem banco). */
export const METROS_POR_UNIDADE = 10;
export const METROS_POR_BARRA = 10.5;
export const META_RECOLHIMENTO_M = 47625;

/**
 * Fecha o recolhido de um período. O trilho infra (pedido pela via, fica na serra) conta na meta, mas nunca vem
 * para a usina: por isso entra no recolhido e fica de fora do "ainda não chegou".
 */
export function fecharRecolhido(q: { w61: number; w62: number; infra: number; recebido: number; recolhido: number; naoChegou: number }): void {
  q.recolhido = q.w61 + q.w62 + q.infra;
  q.naoChegou = Math.max(q.w61 + q.w62 - q.recebido, 0);
}
