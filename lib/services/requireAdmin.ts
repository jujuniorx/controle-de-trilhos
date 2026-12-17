import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { validarSessao } from '@/lib/services/auth';
import { areaInicial, podeEntrar } from '@/lib/domain/acessos';

/**
 * Administrativo: ADMIN, DONO ou quem recebeu o acesso extra ao Administrativo. Quem não pode vai para a própria área.
 * Quem entra pelo acesso extra age como ADMIN (só o DONO mexe em contas).
 */
export async function requireAdmin(): Promise<{ userId: string; nome: string; role: 'ADMIN' | 'DONO'; extras: string[] }> {
  const token = (await cookies()).get('sessao_admin')?.value;
  const sessao = token ? await validarSessao(token) : null;
  if (!sessao) redirect('/admin/login');
  if (!podeEntrar(sessao.role, sessao.extras, 'ADMIN')) redirect(areaInicial(sessao.role, sessao.extras));
  return { ...sessao, role: sessao.role === 'DONO' ? 'DONO' : 'ADMIN' };
}

/** Só o DONO passa; um ADMIN comum volta para a tela inicial do Administrativo. */
export async function requireDono(): Promise<{ userId: string; nome: string; role: 'DONO' }> {
  const sessao = await requireAdmin();
  if (sessao.role !== 'DONO') redirect('/admin');
  return { ...sessao, role: 'DONO' };
}
