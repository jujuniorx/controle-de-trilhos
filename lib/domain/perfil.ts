// Perfis de trilho: a lista aceita, a de escolha num lançamento novo e o nome para mostrar. Sem dependências.

/**
 * Todos os perfis que o sistema aceita. O 60 é sempre UIC 60 ou GB 60 (orientação de 07/12/2026: a engenharia não
 * deixa soldar um com o outro). TR60 fica só para o que já estava lançado antes e para o estoque ainda não separado.
 */
export const PERFIS = [
  'TR22', 'TR32', 'TR37', 'TR40', 'TR45', 'TR50', 'TR54', 'TR55', 'TR57', 'TR60', 'UIC60', 'GB60', 'TR68',
] as const;

/** Perfis que aparecem para escolher num lançamento novo: o 60 é UIC 60 ou GB 60, nunca TR60. */
export const PERFIS_ESCOLHA = PERFIS.filter((p) => p !== 'TR60');

/**
 * Perfis para escolher no Pátio (11/12/2026): só o reemprego G1 do 60 é separado em UIC 60 ou GB 60. O novo, o G2, o G3
 * e a sucata do 60 são TR60. Por isso o Pátio escolhe "TR60" e, se o grupo for reemprego G1, escolhe UIC ou GB depois.
 */
export const PERFIS_ESCOLHA_PATIO = PERFIS.filter((p) => p !== 'UIC60' && p !== 'GB60');

const PERFIS_60 = ['TR60', 'UIC60', 'GB60'];

/** O grupo precisa dizer se é UIC 60 ou GB 60: só o 60 de reemprego G1. */
export function pedeUicGb(perfil: string, tipoMaterial: string, classificacao?: string | null): boolean {
  return PERFIS_60.includes(perfil) && tipoMaterial === 'REEMPREGO' && classificacao === 'G1';
}

/** Perfil a gravar: fora do reemprego G1, todo 60 é TR60; no G1 fica o que foi escolhido (UIC 60 ou GB 60). */
export function perfilDoGrupo(perfil: string, tipoMaterial: string, classificacao?: string | null): string {
  if (!PERFIS_60.includes(perfil)) return perfil;
  return pedeUicGb(perfil, tipoMaterial, classificacao) ? perfil : 'TR60';
}

/** Nome do perfil para mostrar: "UIC 60", "GB 60"; os outros ficam como estão ("TR68"). */
export function rotuloPerfil(p: string | null | undefined): string {
  if (p === 'UIC60') return 'UIC 60';
  if (p === 'GB60') return 'GB 60';
  return p ?? '';
}

/** Opções de perfil para um lançamento: as de escolha, e o valor atual quando ele é antigo (TR60 já gravado). */
export function opcoesPerfil(atual?: string | null): readonly string[] {
  return atual && !(PERFIS_ESCOLHA as readonly string[]).includes(atual) && (PERFIS as readonly string[]).includes(atual)
    ? [...PERFIS_ESCOLHA, atual]
    : PERFIS_ESCOLHA;
}
