import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { validarSessao } from '@/lib/services/auth';
import { areaInicial, papelNaManutencao, podeEntrar } from '@/lib/domain/acessos';

export type PapelManutencao = 'TRILHEIRO' | 'MANUTENCAO' | 'ADMIN' | 'DONO';

export interface SessaoManutencao {
  userId: string;
  nome: string;
  role: PapelManutencao;
  /** Também entra no Administrativo (botão no topo). */
  entraNoAdmin: boolean;
}

/** Manutenção dos trilheiros: equipe do trilheiro, manutenção, escritório e quem recebeu um desses acessos extras. */
export async function requireManutencao(): Promise<SessaoManutencao> {
  const token = (await cookies()).get('sessao_admin')?.value;
  const sessao = token ? await validarSessao(token) : null;
  if (!sessao) redirect('/manutencao/login');
  if (!podeEntrar(sessao.role, sessao.extras, 'MANUTENCAO')) redirect(areaInicial(sessao.role, sessao.extras));
  return {
    userId: sessao.userId,
    nome: sessao.nome,
    role: papelNaManutencao(sessao.role, sessao.extras),
    entraNoAdmin: podeEntrar(sessao.role, sessao.extras, 'ADMIN'),
  };
}

/** Atende defeitos e cuida das preventivas: manutenção e escritório. A equipe do trilheiro só relata e acompanha. */
export const podeAtender = (role: PapelManutencao) => role !== 'TRILHEIRO';
/** Pode apagar defeito lançado por outra pessoa (enquanto ninguém assumiu). */
export const podeTudo = (role: PapelManutencao) => role === 'ADMIN' || role === 'DONO';
