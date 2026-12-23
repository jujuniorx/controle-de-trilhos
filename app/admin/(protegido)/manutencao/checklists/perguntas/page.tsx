import { BotaoSegurar } from '@/components/BotaoSegurar';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { checklistCadastrado } from '@/lib/services/checklists';
import { FormNomeChecklist } from '@/components/admin/FormChecklistCadastro';
import { apagarChecklistAction, ligarChecklistAction } from '../../actions';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { ID_DESCARGA, perguntasDoChecklist } from '@/lib/services/manutencaoExtras';
import { FormPergunta, LinhaPergunta } from '@/components/admin/EditorPerguntas';
import { TIPOS_PERGUNTA } from '@/lib/domain/manutencaoExtras';
import { nomeDoDefeito } from '@/lib/domain/manutencaoTrilheiro';
import { IconeSeta } from '@/components/icones/Icones';
import { ativarPerguntaAction, moverPerguntaAction } from '../../actions';

export const dynamic = 'force-dynamic';

function resumo(p: { tipo: string; avisaManutencao: boolean; parte: string | null; item: string | null; obrigatoria: boolean }): string {
  const tipo = TIPOS_PERGUNTA.find((t) => t.id === p.tipo)?.nome ?? p.tipo;
  return [tipo, p.avisaManutencao && p.parte ? `avisa a manutenção em ${nomeDoDefeito(p.parte, p.item)}` : null, p.obrigatoria ? 'obrigatória' : 'opcional'].filter(Boolean).join(' · ');
}

/** Perguntas do checklist da descarga: o Administrativo edita, ordena, tira e põe de volta. */
export default async function PerguntasChecklist({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  await requireAdmin();
  const { c } = await searchParams;
  const cadastro = await checklistCadastrado(c ?? ID_DESCARGA);
  if (!cadastro) notFound();
  const todas = await perguntasDoChecklist(false, cadastro.id);
  const ativas = todas.filter((p) => p.ativa);
  const fora = todas.filter((p) => !p.ativa);
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6">
      <div>
        <Link href={`/admin/manutencao/checklists?c=${cadastro.id}`} className="text-sm underline">
          ← {cadastro.nome}
        </Link>
        <h1 className="font-condensed text-2xl font-bold uppercase tracking-wide text-ink">Perguntas · {cadastro.nome}</h1>
        <p className="text-sm text-ink-muted">Preenchido pela equipe do trilheiro. Mudanças valem para os próximos; os já enviados ficam como foram respondidos.</p>
      </div>

      <section className="card overflow-hidden" aria-labelledby="ativas">
        <h2 id="ativas" className="p-3 font-condensed text-sm font-bold uppercase tracking-wide text-ink-muted">
          No checklist · {ativas.length}
        </h2>
        <ol className="divide-y divide-line">
          {ativas.map((p, i) => (
            <LinhaPergunta key={p.id} checklistId={cadastro.id} pergunta={p} resumo={`${i + 1}. ${resumo(p)}`}>
              <form action={moverPerguntaAction}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="dir" value="SUBIR" />
                <button type="submit" className="btn h-10" disabled={i === 0} aria-label={`Subir ${p.texto}`}>
                  <IconeSeta size={16} style={{ transform: 'rotate(180deg)' }} />
                </button>
              </form>
              <form action={moverPerguntaAction}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="dir" value="DESCER" />
                <button type="submit" className="btn h-10" disabled={i === ativas.length - 1} aria-label={`Descer ${p.texto}`}>
                  <IconeSeta size={16} />
                </button>
              </form>
              <form action={ativarPerguntaAction}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="ativa" value="0" />
                <button type="submit" className="btn h-10">
                  Tirar
                </button>
              </form>
            </LinhaPergunta>
          ))}
        </ol>
      </section>

      <section className="card space-y-3 p-4" aria-labelledby="nova">
        <h2 id="nova" className="font-condensed text-lg font-bold uppercase tracking-wide">
          Adicionar pergunta
        </h2>
        <FormPergunta checklistId={cadastro.id} />
      </section>

      {fora.length > 0 && (
        <section className="card overflow-hidden" aria-labelledby="fora">
          <h2 id="fora" className="p-3 font-condensed text-sm font-bold uppercase tracking-wide text-ink-muted">
            Fora do checklist · {fora.length}
          </h2>
          <ul className="divide-y divide-line">
            {fora.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span>
                  <b>{p.texto}</b>
                  <span className="block text-xs text-ink-muted">{resumo(p)}</span>
                </span>
                <form action={ativarPerguntaAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="ativa" value="1" />
                  <button type="submit" className="btn h-10">
                    Incluir de novo
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
      {cadastro.id !== ID_DESCARGA && (
        <section className="card space-y-3 p-4" aria-labelledby="dados">
          <h2 id="dados" className="font-condensed text-lg font-bold uppercase tracking-wide">
            Nome
          </h2>
          <FormNomeChecklist checklist={cadastro} />
          <form action={ligarChecklistAction}>
            <input type="hidden" name="id" value={cadastro.id} />
            <input type="hidden" name="ativo" value={cadastro.ativo ? '0' : '1'} />
            <button type="submit" className="btn h-11">
              {cadastro.ativo ? 'Desativar este checklist' : 'Ativar de novo'}
            </button>
          </form>
          <form action={apagarChecklistAction}>
            <input type="hidden" name="id" value={cadastro.id} />
            <BotaoSegurar>Segure para apagar este checklist</BotaoSegurar>
            <p className="mt-2 text-xs text-ink-muted">Apaga o nome e as perguntas. O que já foi enviado continua guardado.</p>
          </form>
        </section>
      )}
    </main>
  );
}
