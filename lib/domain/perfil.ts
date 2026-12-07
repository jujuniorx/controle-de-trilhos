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
