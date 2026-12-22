import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { listarCadastroLocais } from '@/lib/services/locais';
import { reconhecerCidade } from '@/lib/domain/cidades';
import { renomearLocalAction } from './actions';

export const dynamic = 'force-dynamic';

const registros = (n: number) => (n === 0 ? 'Sem lançamentos' : `${n} ${n === 1 ? 'lançamento' : 'lançamentos'}`);

export default async function LocaisPage() {
  await requireAdmin();
  // As mais usadas primeiro; as que o sistema não reconheceu vêm antes, só para quem quiser corrigir.
  const locais = (await listarCadastroLocais())
    .map((l) => ({ ...l, revisar: l.revisar && !reconhecerCidade(l.nome, []).reconhecida }))
    .sort((a, b) => Number(b.revisar) - Number(a.revisar) || b.registros - a.registros || a.nome.localeCompare(b.nome, 'pt-BR'));

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <header className="page-header">
        <div>
          <h1 className="page-title">Locais</h1>
          <p className="text-sm text-ink-muted">
            O sistema conhece todas as cidades do Brasil e as estações da Rumo. Quem lança digita do jeito que quiser e o nome certo entra sozinho.
          </p>
        </div>
        <nav className="locais-abas" aria-label="Locais">
          <span className="btn btn-secondary h-11 inline-flex items-center" aria-current="page">Cidades</span>
          <Link href="/admin/locais/mapa" className="btn btn-ghost h-11 inline-flex items-center">Mapa da Rumo</Link>
        </nav>
      </header>

      <section className="space-y-3">
        <h2 className="rotulo-secao">Cidades já usadas · {locais.length}</h2>
        <ul className="cidades-usadas">
          {locais.map((l) => (
            <li key={l.id}>
              <details className="card cidade-usada">
                <summary>
                  <b>{l.nome}</b>
                  <span>{registros(l.registros)}</span>
                  {l.revisar && <span className="badge badge-muted">Não reconhecida</span>}
                </summary>
                <form action={renomearLocalAction} className="cidade-usada-form">
                  <input type="hidden" name="id" value={l.id} />
                  <input name="nome" defaultValue={l.nome} required maxLength={120} className="h-11 uppercase" aria-label={`Nome certo de ${l.nome}`} />
                  <button type="submit" className="btn btn-secondary h-11">
                    Salvar nome
                  </button>
                </form>
              </details>
            </li>
          ))}
        </ul>
        <p className="text-sm text-ink-muted">Toque numa cidade para corrigir o nome. A mudança vale para todos os lançamentos dela.</p>
      </section>
    </main>
  );
}
