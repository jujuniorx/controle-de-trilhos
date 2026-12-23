import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { checklistPorId } from '@/lib/services/manutencaoExtras';
import { ImprimirBotao } from '@/components/usina/ImprimirBotao';
import { BaixarImagemChecklist } from '@/components/admin/BaixarImagemChecklist';
import { BotaoSegurar } from '@/components/BotaoSegurar';
import { apagarEnvioAction } from '../../actions';
import { FolhaChecklist } from '@/components/admin/FolhaChecklist';

export const dynamic = 'force-dynamic';

/** Um checklist da descarga, como a equipe respondeu (as perguntas ficam como eram naquele dia). */
export default async function ChecklistAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const c = await checklistPorId(id);
  if (!c) notFound();
  const quando = c.enviadoEm.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  const dados = {
    titulo: c.checklistNome,
    trilheiro: c.trilheiro,
    camada: c.camada,
    quando,
    enviadoPor: c.enviadoPorNome,
    operadorLobster: c.operadorLobster,
    operadorRumo: c.operadorRumo,
    observacoes: c.observacoes,
    respostas: c.respostas.map(({ texto, grupo, tipo, valor, detalhe }) => ({ texto, grupo, tipo, valor, detalhe })),
  };
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <Link href="/admin/manutencao/checklists" className="text-sm underline">
          ← Checklists
        </Link>
        <div className="flex flex-wrap gap-2">
          <BaixarImagemChecklist
            nomeArquivo={`checklist-${c.trilheiro}-${c.enviadoEm.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })}.png`}
            dados={dados}
          />
          <ImprimirBotao />
          <form action={apagarEnvioAction}>
            <input type="hidden" name="id" value={c.id} />
            <BotaoSegurar alvo="[data-envio]" className="btn h-11 !text-bad" />
          </form>
        </div>
      </div>
      <FolhaChecklist dados={dados} />
    </main>
  );
}
