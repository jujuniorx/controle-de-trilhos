import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { validarSessao } from '@/lib/services/auth';
import { areaInicial, podeEntrar } from '@/lib/domain/acessos';

/**
 * Portaria, Dono e quem recebeu o acesso extra à Portaria. O escritório (ADMIN) sem esse acesso volta ao Administrativo.
 * Sem sessão válida volta para o login da Portaria.
 */
export async function requirePortaria(): Promise<{ userId: string; nome: string; role: 'DONO' | 'PORTARIA' }> {
  const token = (await cookies()).get('sessao_admin')?.value;
  const sessao = token ? await validarSessao(token) : null;
  if (!sessao) redirect('/portaria/login');
  if (!podeEntrar(sessao.role, sessao.extras, 'PORTARIA')) redirect(areaInicial(sessao.role, sessao.extras));
  return { userId: sessao.userId, nome: sessao.nome, role: sessao.role === 'DONO' ? 'DONO' : 'PORTARIA' };
}
