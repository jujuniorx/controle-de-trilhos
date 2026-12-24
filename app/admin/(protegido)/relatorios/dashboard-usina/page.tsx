import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { dashboardUsina, ultimoDiaComProducao, type CorteDoMes } from '@/lib/services/dashboardUsina';
import { desenharDashboard, motivoDeCorte, MOTIVOS_CORTE } from '@/lib/domain/dashboardUsina';
import { BaixarImagemSerra } from '@/components/relatorios/BaixarImagemSerra';
import { salvarMotivosAction } from './actions';

export const dynamic = 'force-dynamic';

const curta = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;

function ListaDeCortes({ cortes }: { cortes: CorteDoMes[] }) {
  return (
    <ul className="space-y-2">
      {cortes.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center gap-3">
          <span className="min-w-48">
            {curta(c.data)} às {c.hora} · {c.cortes} {c.cortes === 1 ? 'corte' : 'cortes'}
          </span>
          <select name={`motivo_${c.id}`} defaultValue={motivoDeCorte(c.motivo) ?? ''} className="h-11 sm:max-w-xs" aria-label={`Motivo do corte de ${curta(c.data)} às ${c.hora}`}>
            <option value="">{c.motivo && !motivoDeCorte(c.motivo) ? c.motivo : 'Escolha o motivo'}</option>
            {MOTIVOS_CORTE.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </li>
      ))}
    </ul>
  );
}

/** A imagem "Dashboard Usina de Trilhos" que vai no e-mail diário, montada com o que já está lançado. */
export default async function DashboardUsinaPage({ searchParams }: { searchParams: Promise<{ ate?: string }> }) {
  await requireAdmin();
  const { ate: pedido } = await searchParams;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const ultimo = (await ultimoDiaComProducao(hoje)) ?? hoje;
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(pedido ?? '') && pedido! <= hoje ? pedido! : ultimo;
  const { dados, cortes } = await dashboardUsina(ate);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard da usina</h1>
          <p className="page-sub">A imagem do e-mail diário, preenchida com a Produção. Confira e baixe.</p>
        </div>
        <Link href="/admin/relatorios" className="btn btn-secondary">Voltar aos relatórios</Link>
      </div>

      <div className="card flex flex-wrap items-end justify-between gap-4">
        <form method="get" className="flex flex-wrap items-end gap-3" aria-label="Dia do dashboard">
          <label className="flex flex-col gap-1">
            <span className="field-label">Dia</span>
            <input type="date" name="ate" defaultValue={ate} max={hoje} className="h-11" />
          </label>
          <button type="submit" className="btn btn-secondary h-11">Ver</button>
        </form>
        <BaixarImagemSerra svgId="dashboard-usina" nomeArquivo={`dashboard-usina-${ate}.png`} />
      </div>

      <div className="card">
        <div className="flex justify-center" dangerouslySetInnerHTML={{ __html: desenharDashboard(dados) }} />
      </div>

      {cortes.length > 0 && (
        <form action={salvarMotivosAction} className="card space-y-3">
          <h2 className="font-semibold">Motivo dos cortes de {dados.nomeMes.toLowerCase()}</h2>
          {dados.motivos.semMotivo > 0 && <p className="page-sub">{dados.motivos.semMotivo} cortes ainda sem motivo não entram no gráfico.</p>}
          {/* Primeiro só o que falta; o que já tem motivo fica guardado, para corrigir se precisar. */}
          <ListaDeCortes cortes={cortes.filter((c) => !motivoDeCorte(c.motivo))} />
          {cortes.some((c) => motivoDeCorte(c.motivo)) && (
            <details>
              <summary className="cursor-pointer py-2">Ver os que já têm motivo</summary>
              <ListaDeCortes cortes={cortes.filter((c) => motivoDeCorte(c.motivo))} />
            </details>
          )}
          <button type="submit" className="btn btn-primary">Salvar motivos</button>
        </form>
      )}
    </main>
  );
}
