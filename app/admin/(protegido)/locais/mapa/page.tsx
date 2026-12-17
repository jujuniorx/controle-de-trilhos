import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { equipesNoMapa, usoDasSiglas } from '@/lib/services/mapaRumo';
import { MapaRumo } from '@/components/locais/MapaRumo';

export const dynamic = 'force-dynamic';

export default async function MapaRumoPage() {
  await requireAdmin();
  const [equipes, uso] = await Promise.all([equipesNoMapa(), usoDasSiglas()]);
  return (
    <main className="mx-auto w-full max-w-7xl space-y-4">
      <header className="page-header">
        <div>
          <h1 className="page-title">Mapa da Rumo</h1>
          <p className="text-sm text-ink-muted">Todas as estações, siglas e km da malha. Busque uma estação ou veja onde está cada equipe pelo último local lançado.</p>
        </div>
        <nav className="locais-abas" aria-label="Locais">
          <Link href="/admin/locais" className="btn btn-ghost h-11 inline-flex items-center">Cidades</Link>
          <span className="btn btn-secondary h-11 inline-flex items-center" aria-current="page">Mapa da Rumo</span>
        </nav>
      </header>
      <MapaRumo equipes={equipes} uso={uso} />
    </main>
  );
}
