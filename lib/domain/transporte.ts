/** Nome do tipo de transporte para mostrar (o banco guarda CAMINHAO, VAGAO e OUTRO, sem acento). */
export const ROTULO_TRANSPORTE: Record<string, string> = { CAMINHAO: 'Caminhão', VAGAO: 'Vagão', OUTRO: 'Outro' };

export function rotuloTransporte(v: string | null | undefined): string {
  if (!v) return '';
  return ROTULO_TRANSPORTE[v] ?? v;
}
