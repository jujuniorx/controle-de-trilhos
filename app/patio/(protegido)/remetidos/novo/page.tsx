import { requirePatioAcesso } from '@/lib/services/requirePatioAcesso';
import Link from 'next/link';
import { listarLocais } from '@/lib/services/locais';
import { NovoRemetido } from './NovoRemetido';

export default async function NovoRemetidoPage() {
  await requirePatioAcesso(); // a trava do layout não cobre pedidos só do miolo da página
  const locais = await listarLocais();
  return (
    <main className="mx-auto max-w-md lg:max-w-none p-4">
      <Link href="/patio/remetidos" className="back-link">
        ← Voltar
      </Link>
      <h1 className="mt-1 font-condensed text-lg font-bold uppercase tracking-wide text-ink">Nova carga</h1>

      <NovoRemetido locais={locais} />
    </main>
  );
}
