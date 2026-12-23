import { Importar } from '@/components/usina/Importar';
import { requireAdmin } from '@/lib/services/requireAdmin';

export const metadata = { title: 'Importar lançamentos' };

export default async function ImportarPage() {
  await requireAdmin();
  return (
    <main className="mx-auto w-full max-w-4xl space-y-4">
      <header className="page-header">
        <div>
          <h1 className="page-title">Importar lançamentos</h1>
          <p className="text-sm text-ink-muted">Cole o que veio no grupo ou envie a planilha. O sistema separa, compara com o que já tem e você só confere.</p>
        </div>
        <a className="btn btn-ghost h-11" href="/admin/usina">Voltar à Usina</a>
      </header>
      <Importar />
    </main>
  );
}
