import { requireAdmin } from '@/lib/services/requireAdmin';
import { AdminShell } from '@/components/admin/AdminShell';
import { podeEntrar } from '@/lib/domain/acessos';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { nome, role, extras } = await requireAdmin();
  // Atalhos para as outras áreas em que a pessoa também entra (ex.: líder da manutenção que é do Administrativo).
  const areas = [
    { href: '/manutencao', rotulo: 'Ir para a Manutenção', ok: podeEntrar(role, extras, 'MANUTENCAO') },
    { href: '/portaria', rotulo: 'Ir para a Portaria', ok: podeEntrar(role, extras, 'PORTARIA') },
  ].filter((a) => a.ok);
  return (
    <AdminShell nome={nome} ehDono={role === 'DONO'} areas={areas}>
      {children}
    </AdminShell>
  );
}
