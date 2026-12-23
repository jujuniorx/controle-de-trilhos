import Link from 'next/link';
import { diasSemCausa } from '@/lib/services/relatorioEstaleiro';
import { diasGeracaoSemMotivo } from '@/lib/services/relatorioGeracao';
import { diasCaminhaoSemMotivo } from '@/lib/services/relatorioCaminhoes';

/** Dias que ainda deixam o relatório incompleto: uma linha por setor, com o caminho para resolver. */
export async function PendenciasUsina({ hoje }: { hoje: string }) {
  const [est, ger, cw] = await Promise.all([diasSemCausa(hoje).catch(() => null), diasGeracaoSemMotivo(hoje).catch(() => null), diasCaminhaoSemMotivo(hoje).catch(() => null)]);
  const itens = [
    est?.quantos ? { setor: 'Estaleiro', quantos: est.quantos, falta: 'sem causa', href: `/admin/relatorios/setor/estaleiro?ano=${est.mes!.slice(0, 4)}` } : null,
    ger?.quantos ? { setor: 'Geração', quantos: ger.quantos, falta: 'sem motivo', href: `/admin/relatorios/setor/geracao?ano=${ger.ano}` } : null,
    cw?.quantos ? { setor: 'Caminhões', quantos: cw.quantos, falta: 'sem motivo', href: `/admin/relatorios/setor/caminhoes?ano=${cw.ano}` } : null,
  ].filter((x) => x !== null);
  if (itens.length === 0) return null;
  return (
    <section className="pend-usina" aria-label="Pendências do relatório">
      <h2>Falta para fechar o relatório</h2>
      <ul>
        {itens.map((i) => (
          <li key={i.setor}>
            <Link href={i.href}>
              <b>{i.quantos}</b>
              <span>
                <strong>{i.setor}</strong>
                {i.quantos === 1 ? 'dia' : 'dias'} {i.falta}
              </span>
              <i aria-hidden="true">→</i>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
