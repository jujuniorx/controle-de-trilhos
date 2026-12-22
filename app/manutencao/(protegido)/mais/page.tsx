import Link from 'next/link';
import { AlternarTema } from '@/components/ui/AlternarTema';
import { redirect } from 'next/navigation';
import { AtivarAvisos } from '@/components/patio/AtivarAvisos';
import { MenuManutencao } from '@/components/manutencao/MenuManutencao';
import { IconeChecklist, IconeMais, IconeReserva } from '@/components/icones/Icones';
import { reservasAbaixoDoMinimo } from '@/lib/services/manutencaoExtras';
import { requireManutencao, podeAtender } from '@/lib/services/requireManutencao';
import { chavePublicaPush } from '@/lib/services/push';

export const dynamic = 'force-dynamic';

/** O que não é o trabalho do dia: peças reserva, checklist, relatar um defeito e os avisos no celular. */
export default async function MaisManutencao() {
  const sessao = await requireManutencao();
  if (!podeAtender(sessao.role)) redirect('/manutencao');
  const abaixoMinimo = await reservasAbaixoDoMinimo();
  const chave = chavePublicaPush();

  return (
    <main className="mt-corpo mt-corpo--estreito mt-com-menu">
      <h1 className="mt-titulo">Mais</h1>
      <nav className="mt-mais" aria-label="Outras telas da manutenção">
        <Link href="/manutencao/reservas" className={`mt-atalho ${abaixoMinimo ? 'mt-atalho--alerta' : ''}`}>
          <IconeReserva size={22} />
          <span>
            <b>Peças reserva</b>
            <span>{abaixoMinimo ? `${abaixoMinimo} ${abaixoMinimo === 1 ? 'peça' : 'peças'} para repor` : 'Tudo em dia'}</span>
          </span>
        </Link>
        <Link href="/manutencao/checklist" className="mt-atalho">
          <IconeChecklist size={22} />
          <span>
            <b>Checklist da descarga</b>
            <span>O que a equipe do trilheiro conferiu</span>
          </span>
        </Link>
        <Link href="/manutencao/relatar" className="mt-atalho">
          <IconeMais size={22} />
          <span>
            <b>Relatar um defeito</b>
            <span>Quando o problema é encontrado pela manutenção</span>
          </span>
        </Link>
        <Link href="/manutencao/relatar?p=LOBSTER" className="mt-atalho">
          <IconeMais size={22} />
          <span>
            <b>Relatar problema da Lobster</b>
            <span>Garra, motor, hidráulica, cabine</span>
          </span>
        </Link>
      </nav>
      <AtivarAvisos
        chavePublica={chave}
        aparencia="manutencao"
        area="manutencao"
        titulo="Avisos no celular"
        descricao="Receba um aviso quando a equipe do trilheiro relatar um defeito, e das preventivas e peças."
      />
      <section className="mt-card mt-tema">
        <b>Tema do sistema</b>
        <AlternarTema />
      </section>
      <MenuManutencao ativo="mais" alerta={{ mais: abaixoMinimo }} />
    </main>
  );
}
