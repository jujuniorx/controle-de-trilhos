import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { listarChecklists } from '@/lib/services/manutencaoExtras';
import { listarCadastro } from '@/lib/services/checklists';
import { ehTrilheiro } from '@/lib/services/manutencaoTrilheiro';
import { BotaoSegurar } from '@/components/BotaoSegurar';
import { apagarChecklistAction } from '../actions';

export const dynamic = 'force-dynamic';

const FUSO = 'America/Sao_Paulo';
const quando = (d: Date) => d.toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Checklists da equipe do trilheiro: o Administrativo edita as perguntas e vê o que chegou. */
export default async function ChecklistsAdmin({ searchParams }: { searchParams: Promise<{ c?: string; t?: string; p?: string }> }) {
  await requireAdmin();
  const { c, t, p } = await searchParams;
  const cadastro = await listarCadastro();
  const escolhido = cadastro.find((x) => x.id === c);
  const trilheiro = t && ehTrilheiro(t) ? t : undefined;
  const comProblema = p === '1';
  const lista = await listarChecklists({ checklistId: escolhido?.id, trilheiro, comProblema });
  const base = escolhido ? `/admin/manutencao/checklists?c=${escolhido.id}&` : '/admin/manutencao/checklists?';
  const filtros = [
    { rotulo: 'Todos', href: base.slice(0, -1), ativo: !trilheiro && !comProblema },
    ...(['E40', 'E42', 'E46'] as const).map((x) => ({ rotulo: x, href: `${base}t=${x}`, ativo: trilheiro === x })),
    { rotulo: 'Com problema', href: `${base}p=1`, ativo: comProblema },
  ];
  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <div>
        <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">Checklists</h1>
        <p className="text-sm text-ink-muted">Quem preenche é a equipe do trilheiro, no celular. Cada envio pode ser baixado como imagem.</p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cadastro.map((x) => (
          <li key={x.id} className={`card space-y-3 p-4 ${escolhido?.id === x.id ? '!border-ok' : ''}`}>
            <div>
              <b>{x.nome}</b>
              <span className="block text-xs text-ink-muted">
                {x.perguntas} {x.perguntas === 1 ? 'pergunta' : 'perguntas'} · {x.envios} {x.envios === 1 ? 'envio' : 'envios'}
                {x.ativo ? '' : ' · desativado'}
              </span>
              {x.ativo && x.perguntas === 0 && <span className="block text-xs text-warn">Falta escrever as perguntas.</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/manutencao/checklists/perguntas?c=${x.id}`} className="btn h-10">
                Editar perguntas
              </Link>
              <Link href={`/admin/manutencao/checklists?c=${x.id}`} className="btn h-10">
                Ver envios
              </Link>
              {x.id !== 'descarga' && (
                <form action={apagarChecklistAction}>
                  <input type="hidden" name="id" value={x.id} />
                  <BotaoSegurar className="btn h-10 !text-bad" rotuloAcessivel={`Apagar ${x.nome}`}>
                    Segure para apagar
                  </BotaoSegurar>
                </form>
              )}
            </div>
          </li>
        ))}
      </ul>

      <section className="space-y-3" aria-labelledby="envios">
        <h2 id="envios" className="font-condensed text-lg font-bold uppercase tracking-wide">
          {escolhido ? `Envios · ${escolhido.nome}` : 'Últimos envios'}
        </h2>
        <nav className="flex flex-wrap gap-2" aria-label="Filtrar envios">
          {escolhido && (
            <Link href="/admin/manutencao/checklists" className="chip-filtro rounded-full text-sm">
              Ver de todos
            </Link>
          )}
          {filtros.map((f) => (
            <Link key={f.rotulo} href={f.href} className={`chip-filtro rounded-full text-sm ${f.ativo ? '!font-bold underline' : ''}`} aria-current={f.ativo ? 'page' : undefined}>
              {f.rotulo}
            </Link>
          ))}
        </nav>
        <div className="card tbl-cards overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="p-3 text-left">Checklist</th>
                <th className="p-3 text-left">Trilheiro</th>
                <th className="p-3 text-left">Quando</th>
                <th className="p-3 text-left">Quem enviou</th>
                <th className="p-3 text-left">Situação</th>
              </tr>
            </thead>
            <tbody>
              {lista.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-4 text-ink-muted">
                    Nada recebido ainda. A equipe do trilheiro preenche em Manutenção › Checklist.
                  </td>
                </tr>
              )}
              {lista.map((x) => (
                <tr key={x.id}>
                  <td data-label="Checklist" className="p-3 font-semibold">
                    <Link href={`/admin/manutencao/checklists/${x.id}`} className="underline">
                      {x.checklistNome}
                    </Link>
                  </td>
                  <td data-label="Trilheiro" className="p-3">{[x.trilheiro, x.camada].filter(Boolean).join(' · ')}</td>
                  <td data-label="Quando" className="p-3 font-mono">{quando(x.enviadoEm)}</td>
                  <td data-label="Quem enviou" className="p-3">{x.enviadoPorNome}</td>
                  <td data-label="Situação" className={`p-3 font-semibold ${x.problemas ? 'text-warn' : 'text-ok'}`}>
                    {x.problemas ? `${x.problemas} ${x.problemas === 1 ? 'problema' : 'problemas'}` : 'Tudo certo'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
