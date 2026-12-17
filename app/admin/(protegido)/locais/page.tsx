import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { listarCadastroLocais } from '@/lib/services/locais';
import { aprovarLocalAction, juntarLocalAction, renomearLocalAction } from './actions';

export const dynamic = 'force-dynamic';

const registros = (n: number) => `${n} ${n === 1 ? 'lançamento' : 'lançamentos'}`;

export default async function LocaisPage() {
  await requireAdmin();
  const locais = await listarCadastroLocais();
  const revisar = locais.filter((l) => l.revisar);
  const cadastrados = locais.filter((l) => !l.revisar);
  const idDe = new Map(cadastrados.map((l) => [l.nome, l.id]));

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6">
      <header className="page-header">
        <div>
          <h1 className="page-title">Locais</h1>
          <p className="text-sm text-ink-muted">
            Cidades de origem e destino. A Portaria e o Pátio escolhem desta lista. Quando alguém digita uma cidade que não está aqui, ela aparece em
            &quot;Para revisar&quot;.
          </p>
        </div>
        <nav className="locais-abas" aria-label="Locais">
          <span className="btn btn-secondary h-11 inline-flex items-center" aria-current="page">Cidades</span>
          <Link href="/admin/locais/mapa" className="btn btn-ghost h-11 inline-flex items-center">Mapa da Rumo</Link>
        </nav>
      </header>

      <section className="card space-y-4">
        <h2 className="section-title">Para revisar ({revisar.length})</h2>
        {revisar.length === 0 && <p className="text-sm text-ink-muted">Nada para revisar. Todas as cidades digitadas estão no cadastro.</p>}
        {revisar.map((l) => (
          <article key={l.id} className="local-revisar">
            <div>
              <p className="font-bold uppercase">{l.nome}</p>
              <p className="text-sm text-ink-muted">
                {registros(l.registros)}
                {l.criadoPor ? ` · digitado por ${l.criadoPor}` : ''}
                {l.sugestao ? <> · parece <b>{l.sugestao}</b></> : ''}
              </p>
            </div>
            <div className="local-revisar-acoes">
              <form action={juntarLocalAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={l.id} />
                <label className="sr-only" htmlFor={`juntar-${l.id}`}>
                  Cidade certa para {l.nome}
                </label>
                <select id={`juntar-${l.id}`} name="destinoId" defaultValue={(l.sugestao && idDe.get(l.sugestao)) || ''} required className="h-11">
                  <option value="" disabled>
                    É a mesma que...
                  </option>
                  {cadastrados.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn btn-primary h-11">
                  Juntar
                </button>
              </form>
              <form action={aprovarLocalAction}>
                <input type="hidden" name="id" value={l.id} />
                <button type="submit" className="btn btn-ghost h-11">
                  É uma cidade nova
                </button>
              </form>
              <details>
                <summary className="btn btn-ghost h-11 inline-flex items-center">Corrigir o nome</summary>
                <form action={renomearLocalAction} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={l.id} />
                  <input name="nome" defaultValue={l.nome} required maxLength={120} className="h-11 uppercase" aria-label={`Nome certo de ${l.nome}`} />
                  <button type="submit" className="btn btn-secondary h-11">
                    Salvar nome
                  </button>
                </form>
              </details>
            </div>
          </article>
        ))}
      </section>

      <section className="card space-y-3">
        <h2 className="section-title">Cadastradas ({cadastrados.length})</h2>
        <p className="text-sm text-ink-muted">Corrigir o nome muda todos os lançamentos daquela cidade.</p>
        <ul className="local-lista">
          {cadastrados.map((l) => (
            <li key={l.id}>
              <details>
                <summary>
                  <span className="font-semibold uppercase">{l.nome}</span>
                  <span className="text-sm text-ink-muted">{registros(l.registros)}</span>
                </summary>
                <form action={renomearLocalAction} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={l.id} />
                  <input name="nome" defaultValue={l.nome} required maxLength={120} className="h-11 uppercase" aria-label={`Nome de ${l.nome}`} />
                  <button type="submit" className="btn btn-secondary h-11">
                    Salvar nome
                  </button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
