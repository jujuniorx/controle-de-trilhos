import Link from 'next/link';
import { redirect } from 'next/navigation';
import { IconeVoltar } from '@/components/icones/Icones';
import { CartaoReserva, NovaReserva, type ReservaTela } from '@/components/manutencao/Reservas';
import { quandoFoi } from '@/components/manutencao/formato';
import { requireManutencao, podeAtender } from '@/lib/services/requireManutencao';
import { listarReservas } from '@/lib/services/manutencaoExtras';
import { estadoReserva } from '@/lib/domain/manutencaoExtras';
import { formatarQuantidade } from '@/lib/domain/manutencaoTrilheiro';

export const dynamic = 'force-dynamic';

const MOTIVO: Record<string, string> = { ENTRADA: 'deu entrada em', USO: 'usou', AJUSTE: 'ajustou' };
const PESO: Record<string, number> = { ZERADA: 0, ABAIXO: 1, NO_MINIMO: 2, OK: 3 };

/** Peças reserva da usina: a manutenção diz o que precisa ter e quanto tem. Serviço com peça "do estoque" dá baixa sozinho. */
export default async function PaginaReservas() {
  const sessao = await requireManutencao();
  if (!podeAtender(sessao.role)) redirect('/manutencao');
  const reservas = await listarReservas();
  const lista: ReservaTela[] = reservas
    .map((r) => {
      const m = r.movs[0];
      return {
        id: r.id,
        nome: r.nome,
        unidade: r.unidade,
        minimo: r.minimo,
        saldo: r.saldo,
        ultima: m ? `Última: ${m.porNome} ${MOTIVO[m.motivo] ?? m.motivo} ${formatarQuantidade(Math.abs(m.delta))} ${r.unidade}, ${quandoFoi(m.em)}` : null,
      };
    })
    .sort((a, b) => PESO[estadoReserva(a.saldo, a.minimo)] - PESO[estadoReserva(b.saldo, b.minimo)] || a.nome.localeCompare(b.nome, 'pt-BR'));
  const abaixo = lista.filter((r) => r.saldo < r.minimo).length;
  return (
    <main className="mt-corpo mt-corpo--estreito">
      <div className="mt-cabeca">
        <div className="mt-cabeca-esq">
          <Link href="/manutencao" className="mt-voltar" aria-label="Voltar">
            <IconeVoltar size={20} strokeWidth={2.4} />
          </Link>
          <div>
            <span className="mt-kicker mt-kicker--roxo">Manutenção</span>
            <h1 className="mt-titulo">Peças reserva</h1>
          </div>
        </div>
        {lista.length > 0 && <span className={`mt-pill mt-pill--${abaixo ? 'PAROU' : 'OK'}`}>{abaixo ? `${abaixo} para repor` : 'Tudo em dia'}</span>}
      </div>
      <p className="mt-sub" style={{ margin: 0 }}>
        Peças que a usina precisa manter em estoque. A baixa é automática quando um serviço usa uma peça da lista, e a manutenção é avisada quando o saldo fica abaixo do mínimo.
      </p>
      <NovaReserva />
      {lista.length === 0 ? (
        <p className="mt-vazio">Nenhuma peça na lista. Comece pelas mais usadas: pino da garra, mangueiras, filtros.</p>
      ) : (
        lista.map((r) => <CartaoReserva key={r.id} r={r} />)
      )}
    </main>
  );
}
