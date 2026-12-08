/**
 * Estoque contábil (SAP), como o quadro "ESTOQUE CONTÁBIL (SAP)" da planilha: toneladas de TLS e de barras curtas
 * do TR60, do TR68 e do TR60 de reemprego (TR60 REE), separadas pelas malhas MP, MN e FIPS. Funções puras.
 *
 * Cada valor fica em EstoqueSapValor com a chave TIPO_PERFIL_MALHA (ex.: TLS_TR60_MP). Antes só se guardava o
 * total (TLS_TR60): ele continua valendo enquanto as malhas daquele item não forem lançadas.
 */

export const TIPOS_SAP = ['TLS', 'BARRAS'] as const;
export type TipoSap = (typeof TIPOS_SAP)[number];

export const PERFIS_SAP = [
  { id: 'TR60', rotulo: 'TR60' },
  { id: 'TR68', rotulo: 'TR68' },
  { id: 'TR60REE', rotulo: 'TR60 REE' },
] as const;
export type PerfilSap = (typeof PERFIS_SAP)[number]['id'];

export const MALHAS_SAP = ['MP', 'MN', 'FIPS'] as const;
export type MalhaSap = (typeof MALHAS_SAP)[number];

/** Valores do SAP gravados, em toneladas, pela chave. */
export type ValoresSap = Record<string, number>;

export const chaveSap = (tipo: TipoSap, perfil: PerfilSap, malha?: MalhaSap) => [tipo, perfil, malha].filter(Boolean).join('_');

/** Todas as chaves que a tela do SAP grava (uma por tipo, perfil e malha). */
export const CHAVES_SAP: string[] = TIPOS_SAP.flatMap((t) => PERFIS_SAP.flatMap((p) => MALHAS_SAP.map((m) => chaveSap(t, p.id, m))));

export const chaveSapValida = (k: string) => CHAVES_SAP.includes(k);

/** Algum valor do SAP lançado (malha ou total antigo)? */
export const temSap = (v: ValoresSap) => Object.values(v).some((x) => Number.isFinite(x));

/** Valor de uma malha, ou null quando não foi lançada. */
export function malhaSap(v: ValoresSap, tipo: TipoSap, perfil: PerfilSap, malha: MalhaSap): number | null {
  const x = v[chaveSap(tipo, perfil, malha)];
  return Number.isFinite(x) ? x! : null;
}

/** Total do item: a soma das malhas lançadas; sem nenhuma malha, o total antigo (TLS_TR60...); senão null. */
export function totalSap(v: ValoresSap, tipo: TipoSap, perfil: PerfilSap): number | null {
  const malhas = MALHAS_SAP.map((m) => malhaSap(v, tipo, perfil, m)).filter((x): x is number => x != null);
  if (malhas.length) return Math.round(malhas.reduce((t, x) => t + x, 0) * 1000) / 1000;
  const antigo = v[chaveSap(tipo, perfil)];
  return Number.isFinite(antigo) ? antigo! : null;
}
