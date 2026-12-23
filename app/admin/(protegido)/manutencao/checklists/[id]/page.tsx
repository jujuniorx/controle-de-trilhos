import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { checklistPorId } from '@/lib/services/manutencaoExtras';
import { ImprimirBotao } from '@/components/usina/ImprimirBotao';
import { BaixarImagemChecklist } from '@/components/admin/BaixarImagemChecklist';
import { BotaoSegurar } from '@/components/BotaoSegurar';
import { apagarEnvioAction } from '../../actions';
import { IconeAlerta, IconeCheck } from '@/components/icones/Icones';
import { separarRespostas } from '@/lib/domain/respostasChecklist';

export const dynamic = 'force-dynamic';

/** Um checklist da descarga, como a equipe respondeu (as perguntas ficam como eram naquele dia). */
export default async function ChecklistAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const c = await checklistPorId(id);
  if (!c) notFound();
  const { problemas, certas, anotadas } = separarRespostas(c.respostas);
  const quando = c.enviadoEm.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <Link href="/admin/manutencao/checklists" className="text-sm underline">
          ← Checklists
        </Link>
        <div className="flex flex-wrap gap-2">
          <BaixarImagemChecklist
            nomeArquivo={`checklist-${c.trilheiro}-${c.enviadoEm.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })}.png`}
            dados={{
              titulo: c.checklistNome,
              trilheiro: c.trilheiro,
              camada: c.camada,
              quando,
              enviadoPor: c.enviadoPorNome,
              operadorLobster: c.operadorLobster,
              operadorRumo: c.operadorRumo,
              observacoes: c.observacoes,
              respostas: c.respostas.map(({ texto, grupo, tipo, valor, detalhe }) => ({ texto, grupo, tipo, valor, detalhe })),
            }}
          />
          <ImprimirBotao />
          <form action={apagarEnvioAction}>
            <input type="hidden" name="id" value={c.id} />
            <BotaoSegurar alvo="[data-envio]" className="btn h-11 !text-bad" />
          </form>
        </div>
      </div>
      <div data-envio className="space-y-4">
        <header className="card cartao-lista flex items-center gap-4 p-5" data-tom={c.problemas ? 'warn' : 'ok'}>
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-surface-2 font-condensed text-2xl sm:h-20 sm:w-20 sm:text-3xl font-bold text-ink">{c.trilheiro}</span>
          <div className="min-w-0">
            <h1 className="!text-xl font-condensed font-bold uppercase leading-tight tracking-wide text-ink sm:!text-2xl">
              {c.checklistNome}
              {c.camada ? ` · ${c.camada}` : ''}
            </h1>
            <p className="text-sm text-ink-muted">
              {quando} · enviado por {c.enviadoPorNome}
            </p>
            {(c.operadorLobster || c.operadorRumo) && (
              <p className="text-sm text-ink-muted">{[c.operadorLobster && `Lobster: ${c.operadorLobster}`, c.operadorRumo && `Rumo: ${c.operadorRumo}`].filter(Boolean).join(' · ')}</p>
            )}
            <p className={`mt-1 flex items-center gap-1.5 font-bold ${c.problemas ? 'text-warn' : 'text-ok'}`}>
              {c.problemas ? <IconeAlerta size={18} /> : <IconeCheck size={18} />}
              {c.problemas ? `${c.problemas} ${c.problemas === 1 ? 'problema' : 'problemas'} em ${problemas.length + certas.length} itens` : `${certas.length} itens conferidos, sem problema`}
            </p>
          </div>
        </header>

        {problemas.length > 0 && (
          <section className="space-y-2" aria-labelledby="com-problema">
            <h2 id="com-problema" className="font-condensed text-base font-bold uppercase tracking-wide text-warn">
              Com problema · {problemas.length}
            </h2>
            {problemas.map((r) => (
              <article key={r.perguntaId} className="card space-y-1 border-l-4 !border-l-warn p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{r.grupo === 'LOBSTER' ? 'Lobster' : 'Trilheiro'}</p>
                <p className="text-lg font-bold leading-snug text-ink">{r.texto}</p>
                {r.detalhe && <p className="text-ink">{r.detalhe}</p>}
                {r.defeitoId && <p className="text-sm text-ink-muted">Foi para a fila da manutenção.</p>}
              </article>
            ))}
          </section>
        )}

        {certas.length > 0 && (
          <section className="card space-y-3 p-4" aria-labelledby="tudo-certo">
            <h2 id="tudo-certo" className="font-condensed text-base font-bold uppercase tracking-wide text-ok">
              Tudo certo · {certas.length}
            </h2>
            <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {certas.map((r) => (
                <li key={r.perguntaId} className="flex items-start gap-2 text-ink">
                  <IconeCheck size={18} className="mt-0.5 shrink-0 text-ok" />
                  <span>{r.texto}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {anotadas.length > 0 && (
          <dl className="card grid gap-3 p-4 sm:grid-cols-2">
            {anotadas.map((r) => (
              <div key={r.perguntaId}>
                <dt className="text-sm text-ink-muted">{r.texto}</dt>
                <dd className="text-lg font-bold text-ink">{r.valor}</dd>
                {r.detalhe && <dd className="text-sm text-ink-muted">{r.detalhe}</dd>}
              </div>
            ))}
          </dl>
        )}

        {c.observacoes && (
          <div className="card p-4">
            <p className="text-sm text-ink-muted">Observações</p>
            <p className="text-ink">{c.observacoes}</p>
          </div>
        )}
      </div>
    </main>
  );
}
