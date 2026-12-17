import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { validarSessao } from '@/lib/services/auth';

export async function requireAdmin(): Promise<{ userId: string; nome: string; role: 'ADMIN' | 'DONO' }> {
  const token = (await cookies()).get('sessao_admin')?.value;
  const sessao = token ? await validarSessao(token) : null;
  if (!sessao) redirect('/admin/login');
  // Portaria e Manutenção usam a mesma conta/login, mas nunca entram no Administrativo.
  if (sessao.role === 'PORTARIA') redirect('/portaria');
  if (sessao.role === 'TRILHEIRO' || sessao.role === 'MANUTENCAO') redirect('/manutencao');
  // `role` (não o objeto) é o que o TypeScript estreitou acima: devolve só ADMIN ou DONO.
  return { ...sessao, role: sessao.role };
}

/** Só o DONO passa; um ADMIN comum volta para a tela inicial do Administrativo. */
export async function requireDono(): Promise<{ userId: string; nome: string; role: 'DONO' }> {
  const sessao = await requireAdmin();
  if (sessao.role !== 'DONO') redirect('/admin');
  return { ...sessao, role: 'DONO' };
}
