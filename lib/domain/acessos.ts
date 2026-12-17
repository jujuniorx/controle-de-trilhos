// Setores que uma conta pode acessar: o tipo da conta (papel) mais os acessos extras que o dono libera
// (ex.: o líder da manutenção é Administrativo e também entra na Manutenção).

export const SETORES_EXTRAS = [
  { id: 'ADMIN', nome: 'Administrativo' },
  { id: 'PORTARIA', nome: 'Portaria' },
  { id: 'MANUTENCAO', nome: 'Manutenção' },
  { id: 'TRILHEIRO', nome: 'Equipe do trilheiro' },
] as const;
export type SetorExtra = (typeof SETORES_EXTRAS)[number]['id'];
export type Papel = 'ADMIN' | 'DONO' | 'PORTARIA' | 'TRILHEIRO' | 'MANUTENCAO';
export type Area = 'ADMIN' | 'PORTARIA' | 'MANUTENCAO';

export function ehSetorExtra(s: string): s is SetorExtra {
  return SETORES_EXTRAS.some((x) => x.id === s);
}

/** Lê os extras gravados, sem repetir e sem o que o próprio papel já dá. */
export function limparExtras(papel: Papel, extras: readonly string[]): SetorExtra[] {
  const ja: Record<Papel, SetorExtra[]> = {
    DONO: ['ADMIN', 'PORTARIA', 'MANUTENCAO', 'TRILHEIRO'],
    ADMIN: ['ADMIN'],
    PORTARIA: ['PORTARIA'],
    MANUTENCAO: ['MANUTENCAO'],
    TRILHEIRO: ['TRILHEIRO'],
  };
  return SETORES_EXTRAS.map((s) => s.id).filter((id) => extras.includes(id) && !ja[papel].includes(id));
}

/** Pode entrar na área? O escritório (ADMIN) entra na Manutenção para acompanhar; a Portaria só com acesso extra. */
export function podeEntrar(papel: Papel, extras: readonly string[], area: Area): boolean {
  if (papel === 'DONO') return true;
  if (area === 'ADMIN') return papel === 'ADMIN' || extras.includes('ADMIN');
  if (area === 'PORTARIA') return papel === 'PORTARIA' || extras.includes('PORTARIA');
  return papel === 'ADMIN' || papel === 'MANUTENCAO' || papel === 'TRILHEIRO' || extras.includes('MANUTENCAO') || extras.includes('TRILHEIRO') || extras.includes('ADMIN');
}

/** Como a pessoa age na Manutenção: escritório vê tudo; quem é (ou também é) da manutenção atende; os demais só relatam. */
export function papelNaManutencao(papel: Papel, extras: readonly string[]): 'ADMIN' | 'DONO' | 'MANUTENCAO' | 'TRILHEIRO' {
  if (papel === 'DONO' || papel === 'ADMIN') return papel;
  if (papel === 'MANUTENCAO' || extras.includes('MANUTENCAO')) return 'MANUTENCAO';
  if (extras.includes('ADMIN')) return 'ADMIN';
  return 'TRILHEIRO';
}

/** Para onde mandar quem caiu numa área que não é dela. */
export function areaInicial(papel: Papel, extras: readonly string[]): string {
  if (podeEntrar(papel, extras, 'ADMIN')) return '/admin';
  if (papel === 'PORTARIA') return '/portaria';
  if (podeEntrar(papel, extras, 'MANUTENCAO')) return '/manutencao';
  if (podeEntrar(papel, extras, 'PORTARIA')) return '/portaria';
  return '/';
}
