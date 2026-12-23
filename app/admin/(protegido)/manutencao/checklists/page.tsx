import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { listarChecklists } from '@/lib/services/manutencaoExtras';
import { listarCadastro } from '@/lib/services/checklists';
import { ehTrilheiro } from '@/lib/services/manutencaoTrilheiro';
import { BotaoSegurar } from '@/components/BotaoSegurar';
import { apagarChecklistAction, apagarEnvioAction } from '../actions';
import { IconeAlerta, IconeCheck } from '@/components/icones/Icones';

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">Checklists</h1>
          <p className="text-sm text-ink-muted">Quem preenche é a equipe do trilheiro, no celular. Cada envio pode ser baixado como imagem.</p>
        </div>
        {cadastro.length === 1 && (
          <Link href={`/admin/manutencao/checklists/perguntas?c=${cadastro[0].id}`} className="btn h-10">
            Editar perguntas
          </Link>
        )}
      </div>

      {cadastro.length > 1 && (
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
                  <BotaoSegurar className="btn h-10 !text-bad" rotuloAcessivel={`Apagar ${x.nome}`} />
                </form>
              )}
            </div>
          </li>
        ))}
      </ul>
      )}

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
        {lista.length === 0 ? (
          <p className="card p-4 text-ink-muted">Nada recebido ainda. A equipe do trilheiro preenche em Manutenção › Checklist.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {lista.map((x) => (
              <li key={x.id} className="card cartao-lista flex flex-col gap-3 p-4" data-tom={x.problemas ? 'warn' : 'ok'}>
                <div className="flex items-center gap-3">
                  <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-surface-2 font-condensed text-2xl font-bold text-ink">{x.trilheiro}</span>
                  <div className="min-w-0">
                    <h3 className="font-bold leading-tight text-ink">
                      {x.checklistNome}
                      {x.camada ? ` · ${x.camada}` : ''}
                    </h3>
                    <p className="text-sm text-ink-muted">{quando(x.enviadoEm)}</p>
                    <p className="text-sm text-ink-muted">{x.enviadoPorNome}</p>
                  </div>
                </div>
                <div className={`flex items-start gap-2 text-sm ${x.problemas ? 'text-warn' : 'text-ok'}`}>
                  {x.problemas ? <IconeAlerta size={18} className="mt-0.5 shrink-0" /> : <IconeCheck size={18} className="mt-0.5 shrink-0" />}
                  <div>
                    <p className="font-bold">{x.problemas ? `${x.problemas} ${x.problemas === 1 ? 'problema' : 'problemas'}` : 'Tudo certo'}</p>
                    {x.comProblema.length > 0 && <p className="text-ink">{x.comProblema.join(', ')}</p>}
                  </div>
                </div>
                <div className="mt-auto flex items-center gap-2">
                  <Link href={`/admin/manutencao/checklists/${x.id}`} className="btn btn-primary h-11 flex-1">
                    Abrir
                  </Link>
                  <form action={apagarEnvioAction}>
                    <input type="hidden" name="id" value={x.id} />
                    <BotaoSegurar className="btn h-11 !text-bad" rotuloAcessivel={`Excluir checklist ${x.trilheiro} de ${quando(x.enviadoEm)}`} />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
