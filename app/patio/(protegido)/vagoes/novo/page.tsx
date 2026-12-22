import { requirePatioAcesso } from '@/lib/services/requirePatioAcesso';
import Link from 'next/link';
import { ChecklistVagaoForm } from './ChecklistVagaoForm';

export default async function NovaChegadaVagaoPage() {
  await requirePatioAcesso(); // a trava do layout não cobre pedidos só do miolo da página
  return (
    <main className="mx-auto max-w-md p-4 md:max-w-3xl lg:max-w-4xl">
      <Link href="/patio" className="back-link">
        ← Voltar
      </Link>
      <h1 className="mt-1 font-condensed text-lg font-bold uppercase tracking-wide text-ink">Chegada de vagão</h1>
      <p className="text-sm text-ink-muted">Checklist de descarregamento de trilho novo. Escolha o comprimento da barra em cada linha. Vai para a conferência do Administrativo.</p>
      <ChecklistVagaoForm />
    </main>
  );
}
