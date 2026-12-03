/**
 * Regras do checklist de vagões do Pátio: código do vagão e as cargas de um recebimento.
 * A folha inteira vira um recebimento só; cada grupo guarda em qual carga veio.
 */

/** Código de vagão: série (3 letras), número (6 dígitos) e dígito verificador. Ex.: PER-355358-2. */
export const CODIGO_VAGAO_RE = /^[A-Z]{3}-\d{6}-\d$/;

/**
 * Coloca os hífens no código enquanto a pessoa digita: "per3553582" → "PER-355358-2".
 * Aceita só letras na série e só números no resto; o que sobra é ignorado.
 */
export function formatarCodigoVagao(texto: string): string {
  const limpo = texto.toLocaleUpperCase('pt-BR').replace(/[^A-Z0-9]/g, '');
  const serie = (limpo.match(/^[A-Z]{0,3}/)?.[0] ?? '');
  const digitos = limpo.slice(serie.length).replace(/\D/g, '').slice(0, 7);
  if (serie.length < 3) return serie;
  if (!digitos) return limpo.length > serie.length ? `${serie}-` : serie;
  const numero = digitos.slice(0, 6);
  const dv = digitos.slice(6, 7);
  return dv ? `${serie}-${numero}-${dv}` : `${serie}-${numero}`;
}

/** Texto da origem do recebimento do checklist: "ZSO · 6 cargas · 12 vagões". */
export function origemDoChecklist(origem: string, cargas: number): string {
  const vagoes = cargas * 2;
  return `${origem} · ${cargas} ${cargas === 1 ? 'carga' : 'cargas'} · ${vagoes} vagões`;
}

export interface CargaDoRecebimento<G> {
  numero: number;
  vagoes: string[];
  grupos: G[];
}

/** Agrupa os grupos de um recebimento do checklist pela carga, na ordem da folha. */
export function cargasDosGrupos<G extends { cargaNumero: number | null; cargaVagoes: string | null }>(grupos: G[]): CargaDoRecebimento<G>[] {
  const mapa = new Map<number, CargaDoRecebimento<G>>();
  for (const g of grupos) {
    if (g.cargaNumero == null) continue;
    const c = mapa.get(g.cargaNumero) ?? { numero: g.cargaNumero, vagoes: (g.cargaVagoes ?? '').split(' / ').filter(Boolean), grupos: [] };
    c.grupos.push(g);
    mapa.set(g.cargaNumero, c);
  }
  return [...mapa.values()].sort((a, b) => a.numero - b.numero);
}
