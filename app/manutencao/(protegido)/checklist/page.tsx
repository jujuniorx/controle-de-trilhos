import Link from 'next/link';
import { IconeVoltar } from '@/components/icones/Icones';
import { FormChecklist } from '@/components/manutencao/FormChecklist';
import { requireManutencao } from '@/lib/services/requireManutencao';
import { situacaoDosTrilheiros } from '@/lib/services/manutencaoTrilheiro';
import { checklistsParaPreencher } from '@/lib/services/checklists';
import { perguntasDoChecklist } from '@/lib/services/manutencaoExtras';

export const dynamic = 'force-dynamic';

/** Checklist da descarga, preenchido pela equipe do trilheiro no celular. */
export default async function PaginaChecklist({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  await requireManutencao();
  const { c } = await searchParams;
  const disponiveis = await checklistsParaPreencher();
  const atual = disponiveis.find((x) => x.id === c) ?? disponiveis[0];
  const [situacoes, perguntas] = await Promise.all([situacaoDosTrilheiros(), atual ? perguntasDoChecklist(true, atual.id) : []]);
  return (
    <main className="mt-corpo mt-corpo--estreito">
      <div className="mt-cabeca-esq">
        <Link href="/manutencao" className="mt-voltar" aria-label="Voltar">
          <IconeVoltar size={20} strokeWidth={2.4} />
        </Link>
        <div>
          <span className="mt-kicker">{atual?.nome ?? 'Checklist'}</span>
          <h1 className="mt-titulo">Como está o trilheiro?</h1>
        </div>
      </div>
      {disponiveis.length > 1 && (
        <nav className="mt-opcoes" aria-label="Qual checklist">
          {disponiveis.map((x) => (
            <Link key={x.id} href={`/manutencao/checklist?c=${x.id}`} className="mt-opcao" aria-current={x.id === atual?.id ? 'page' : undefined}>
              <b>{x.nome}</b>
            </Link>
          ))}
        </nav>
      )}
      {perguntas.length === 0 ? (
        <p className="mt-vazio">O Administrativo ainda não cadastrou as perguntas do checklist.</p>
      ) : (
        <FormChecklist
          key={atual.id}
          checklistId={atual.id}
          perguntas={perguntas.map((p) => ({ id: p.id, texto: p.texto, grupo: p.grupo, tipo: p.tipo, dica: p.dica, avisaManutencao: p.avisaManutencao, obrigatoria: p.obrigatoria }))}
          trilheiros={situacoes.map((s) => ({ cod: s.trilheiro, sub: s.naUsina ? `Dia ${s.dia} na usina` : (s.local ?? s.frase) }))}
          inicial={null}
        />
      )}
    </main>
  );
}
