import { redirect } from 'next/navigation';

/** A escala saiu da Usina e virou seção própria. Links antigos continuam funcionando. */
export default async function EscalaAntiga({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  redirect(mes ? `/admin/escala?mes=${encodeURIComponent(mes)}` : '/admin/escala');
}
