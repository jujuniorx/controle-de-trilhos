import { requirePatioAcesso } from '@/lib/services/requirePatioAcesso';
import { redirect } from 'next/navigation';
import { listarLocais } from '@/lib/services/locais';
import { listarFatoresCadastrados } from '@/lib/services/calculo';
import { buscarChegadaLiberada } from '@/lib/services/chegada';
import { paresSubEstacao } from '@/lib/services/estacoes';
import { RecebimentoWizard } from './RecebimentoWizard';

export default async function NovoRecebimentoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePatioAcesso(); // a trava do layout não cobre pedidos só do miolo da página
  const parametro = (await searchParams).chegada;
  const chegadaId = typeof parametro === 'string' ? parametro : null;
  // Sem uma carreta registrada pela Portaria, não há descarga para lançar.
  if (!chegadaId) redirect('/patio');
  const [fatores, chegada, locais, pares] = await Promise.all([
    listarFatoresCadastrados(),
    // Só pré-preenche se a Portaria já liberou e o caminhão ainda não foi descarregado.
    buscarChegadaLiberada(chegadaId).catch(() => null),
    listarLocais(),
    // Sem as sugestões o Pátio ainda lança: digita a estação.
    paresSubEstacao().catch(() => ({})),
  ]);
  if (!chegada) redirect('/patio');
  return (
    <>
      {chegada?.observacao && (
        <aside role="note" className="card mx-auto mt-4 max-w-md border-2 border-warn bg-warn/10 p-4 lg:max-w-xl">
          <p className="text-sm font-semibold text-warn">Observação da Portaria</p>
          <p className="whitespace-pre-wrap text-sm text-ink">{chegada.observacao}</p>
        </aside>
      )}
      <RecebimentoWizard fatoresCadastrados={fatores} chegada={chegada} locais={locais} paresSubEstacao={pares} />
    </>
  );
}
