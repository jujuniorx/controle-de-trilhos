import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { checklistPorId } from '@/lib/services/manutencaoExtras';
import { ImprimirBotao } from '@/components/usina/ImprimirBotao';
import { BaixarImagemChecklist } from '@/components/admin/BaixarImagemChecklist';
import { BotaoSegurar } from '@/components/BotaoSegurar';
import { apagarEnvioAction } from '../../actions';

export const dynamic = 'force-dynamic';

/** Um checklist da descarga, como a equipe respondeu (as perguntas ficam como eram naquele dia). */
export default async function ChecklistAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const c = await checklistPorId(id);
  if (!c) notFound();
  const ok = c.respostas.filter((r) => r.tipo === 'OK_PROBLEMA' && r.valor === 'OK').length;
  const naFila = c.respostas.filter((r) => r.defeitoId).length;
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
            <BotaoSegurar alvo={() => document.querySelector<HTMLElement>('[data-envio]')} />
          </form>
        </div>
      </div>
      <div data-envio className="card space-y-4 p-5">
        <div>
          <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">
            {c.checklistId === 'descarga' ? `Checklist ${c.trilheiro}` : `${c.checklistNome} · ${c.trilheiro}`}
            {c.camada ? ` · ${c.camada}` : ''}
          </h1>
          <p className="text-sm text-ink-muted">
            {quando} · enviado por {c.enviadoPorNome}
            {c.operadorLobster ? ` · Lobster: ${c.operadorLobster}` : ''}
            {c.operadorRumo ? ` · Rumo: ${c.operadorRumo}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          <span className={`badge ${c.problemas ? 'badge-warn' : 'badge-ok'}`}>{c.problemas ? `${c.problemas} com problema` : 'Tudo certo'}</span>
          {ok > 0 && <span className="badge badge-ok">{ok} tudo certo</span>}
          {naFila > 0 && <span className="badge">{naFila} na fila da manutenção</span>}
        </div>
        <ul className="divide-y divide-line">
          {c.respostas.map((r) => {
            const prob = r.tipo === 'OK_PROBLEMA' && r.valor === 'PROBLEMA';
            return (
              <li key={r.perguntaId} className="flex flex-wrap items-start justify-between gap-2 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    <span className="mr-2 text-xs uppercase tracking-wide text-ink-muted">{r.grupo === 'LOBSTER' ? 'Lobster' : 'Trilheiro'}</span>
                    {r.texto}
                  </p>
                  {r.tipo !== 'OK_PROBLEMA' && <p className="text-sm">{r.valor}</p>}
                  {r.detalhe && <p className="text-sm text-ink-muted">{r.detalhe}</p>}
                  {r.defeitoId && <p className="text-xs text-ink-muted">Foi para a fila da manutenção.</p>}
                </div>
                {r.tipo === 'OK_PROBLEMA' && <span className={`badge ${prob ? 'badge-warn' : 'badge-ok'}`}>{prob ? 'Com problema' : 'Tudo certo'}</span>}
              </li>
            );
          })}
        </ul>
        {c.observacoes && (
          <div className="rounded-lg bg-surface-2 p-3 text-sm">
            <b>Observações:</b> {c.observacoes}
          </div>
        )}
      </div>
    </main>
  );
}
