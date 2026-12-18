import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { listarChecklists } from '@/lib/services/manutencaoExtras';
import { ehTrilheiro } from '@/lib/services/manutencaoTrilheiro';

export const dynamic = 'force-dynamic';

const FUSO = 'America/Sao_Paulo';
const quando = (d: Date) => d.toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Checklists da descarga que a equipe do trilheiro mandou pelo sistema. */
export default async function ChecklistsAdmin({ searchParams }: { searchParams: Promise<{ t?: string; p?: string }> }) {
  await requireAdmin();
  const { t, p } = await searchParams;
  const trilheiro = t && ehTrilheiro(t) ? t : undefined;
  const comProblema = p === '1';
  const lista = await listarChecklists({ trilheiro, comProblema });
  const filtros = [
    { rotulo: 'Todos', href: '/admin/manutencao/checklists', ativo: !trilheiro && !comProblema },
    ...(['E40', 'E42', 'E46'] as const).map((c) => ({ rotulo: c, href: `/admin/manutencao/checklists?t=${c}`, ativo: trilheiro === c })),
    { rotulo: 'Com problema', href: '/admin/manutencao/checklists?p=1', ativo: comProblema },
  ];
  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/manutencao" className="text-sm underline">
            ← Manutenção dos trilheiros
          </Link>
          <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">Checklists da descarga</h1>
          <p className="text-sm text-ink-muted">Preenchidos pela equipe do trilheiro no celular. O que tem problema e foi marcado para avisar já está na fila da manutenção.</p>
        </div>
        <Link href="/admin/manutencao/checklists/perguntas" className="btn h-11">
          Editar perguntas
        </Link>
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="Filtrar checklists">
        {filtros.map((f) => (
          <Link key={f.href} href={f.href} className={`chip-filtro rounded-full text-sm ${f.ativo ? '!font-bold underline' : ''}`} aria-current={f.ativo ? 'page' : undefined}>
            {f.rotulo}
          </Link>
        ))}
      </nav>
      <div className="card tbl-cards overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="p-3 text-left">Trilheiro</th>
              <th className="p-3 text-left">Camada</th>
              <th className="p-3 text-left">Quando</th>
              <th className="p-3 text-left">Quem enviou</th>
              <th className="p-3 text-left">Situação</th>
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-ink-muted">
                  Nenhum checklist ainda. A equipe do trilheiro preenche em Manutenção › Checklist da descarga.
                </td>
              </tr>
            )}
            {lista.map((c) => (
              <tr key={c.id}>
                <td data-label="Trilheiro" className="p-3 font-semibold">
                  <Link href={`/admin/manutencao/checklists/${c.id}`} className="underline">
                    {c.trilheiro}
                  </Link>
                </td>
                <td data-label="Camada" className="p-3">{c.camada ?? '—'}</td>
                <td data-label="Quando" className="p-3 font-mono">{quando(c.enviadoEm)}</td>
                <td data-label="Quem enviou" className="p-3">{c.enviadoPorNome}</td>
                <td data-label="Situação" className={`p-3 font-semibold ${c.problemas ? 'text-warn' : 'text-ok'}`}>
                  {c.problemas ? `${c.problemas} ${c.problemas === 1 ? 'problema' : 'problemas'}` : 'Tudo certo'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
