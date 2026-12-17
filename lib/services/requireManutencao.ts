import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { validarSessao } from '@/lib/services/auth';

export type PapelManutencao = 'TRILHEIRO' | 'MANUTENCAO' | 'ADMIN' | 'DONO';

export interface SessaoManutencao {
  userId: string;
  nome: string;
  role: PapelManutencao;
}

/** Manutenção dos trilheiros: entram a equipe do trilheiro, a manutenção e o escritório (que vê tudo). A Portaria não. */
export async function requireManutencao(): Promise<SessaoManutencao> {
  const token = (await cookies()).get('sessao_admin')?.value;
  const sessao = token ? await validarSessao(token) : null;
  if (!sessao) redirect('/manutencao/login');
  if (sessao.role === 'PORTARIA') redirect('/portaria');
  return { ...sessao, role: sessao.role };
}

/** Atende defeitos e cuida das preventivas: manutenção e escritório. A equipe do trilheiro só relata e acompanha. */
export const podeAtender = (role: PapelManutencao) => role !== 'TRILHEIRO';
/** Pode apagar defeito lançado por outra pessoa (enquanto ninguém assumiu). */
export const podeTudo = (role: PapelManutencao) => role === 'ADMIN' || role === 'DONO';
