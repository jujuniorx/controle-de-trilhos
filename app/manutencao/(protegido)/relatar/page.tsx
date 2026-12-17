import Link from 'next/link';
import { IconeVoltar } from '@/components/icones/Icones';
import { FormDefeito } from '@/components/manutencao/FormDefeito';
import { requireManutencao } from '@/lib/services/requireManutencao';
import { ehTrilheiro, situacaoDosTrilheiros } from '@/lib/services/manutencaoTrilheiro';
import { PARTES_TRILHEIRO } from '@/lib/domain/manutencaoTrilheiro';

export const dynamic = 'force-dynamic';

export default async function RelatarDefeito({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const sessao = await requireManutencao();
  const { t } = await searchParams;
  const situacoes = await situacaoDosTrilheiros();
  const inicial = t && ehTrilheiro(t) ? t : (situacoes.find((s) => s.naUsina)?.trilheiro ?? null);
  return (
    <main className="mt-corpo mt-corpo--estreito">
      <div className="mt-cabeca-esq">
        <Link href={inicial && t ? `/manutencao/trilheiro/${inicial}` : '/manutencao'} className="mt-voltar" aria-label="Voltar">
          <IconeVoltar size={20} strokeWidth={2.4} />
        </Link>
        <div>
          <span className="mt-kicker">Relatar defeito</span>
          <h1 className="mt-titulo">O que aconteceu?</h1>
        </div>
      </div>
      <FormDefeito
        trilheiros={situacoes.map((s) => ({ cod: s.trilheiro, sub: s.naUsina ? `Dia ${s.dia} na usina` : s.frase }))}
        partes={PARTES_TRILHEIRO.map((p) => ({ id: p.id, nome: p.nome, sub: p.sub }))}
        inicial={inicial}
        nome={sessao.nome}
      />
    </main>
  );
}
