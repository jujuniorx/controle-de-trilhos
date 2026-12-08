import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { montarEstoqueTrilhos } from '@/lib/services/estoqueTrilhos';
import { saldosAte } from '@/lib/estoque/trilhos';
import { modeloEstoque, VISOES_ESTOQUE, type VisaoEstoque } from '@/lib/domain/modelos/estoque';
import { ModeloRelatorioSvg } from '@/components/relatorios/modelo/ModeloRelatorio';
import { BaixarImagemSerra } from '@/components/relatorios/BaixarImagemSerra';
import { hojeSP } from '@/lib/services/relatorioSetor';

export const dynamic = 'force-dynamic';

const ehVisao = (v: string | undefined): v is VisaoEstoque => VISOES_ESTOQUE.some((x) => x.visao === v);

/**
 * Relatório do estoque de trilhos em imagem: o geral (tudo junto) e trilho novo, reemprego e sucata, cada um num PNG,
 * na posição do dia escolhido. Os números são os mesmos da tela de Estoque.
 */
export default async function RelatorioEstoquePage({ searchParams }: { searchParams: Promise<{ ate?: string; tipo?: string }> }) {
  await requireAdmin();
  const { ate: pedido, tipo } = await searchParams;
  const hoje = hojeSP();
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(pedido ?? '') && pedido! <= hoje ? pedido! : hoje;
  const visao: VisaoEstoque = ehVisao(tipo) ? tipo : 'geral';
  const estoque = await montarEstoqueTrilhos();
  const saldos = saldosAte(estoque.lancamentos, ate);
  const modelo = modeloEstoque(saldos, visao, { hoje, posicao: ate, sap: estoque.sap, sapAtualizadoEm: estoque.sapAtualizadoEm });
  const qs = (v: VisaoEstoque) => `/admin/relatorios/estoque?tipo=${v}${ate !== hoje ? `&ate=${ate}` : ''}`;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Estoque de trilhos</h1>
          <p className="page-sub">O estoque inteiro (Geral) ou só o trilho novo, o reemprego ou a sucata, na data escolhida. Baixe a imagem para mandar.</p>
        </div>
        <Link href="/admin/relatorios" className="btn btn-secondary">Voltar aos relatórios</Link>
      </div>

      <div className="card flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <nav className="flex flex-wrap gap-2" aria-label="Parte do estoque">
            {VISOES_ESTOQUE.map((v) => (
              <Link key={v.visao} href={qs(v.visao)} className={`btn ${v.visao === visao ? 'btn-primary' : 'btn-secondary'}`} aria-current={v.visao === visao ? 'page' : undefined}>
                {v.titulo}
              </Link>
            ))}
          </nav>
          <form method="get" className="flex flex-wrap items-end gap-3" aria-label="Data da posição">
            <input type="hidden" name="tipo" value={visao} />
            <label className="flex flex-col gap-1">
              <span className="field-label">Posição em</span>
              <input type="date" name="ate" defaultValue={ate} max={hoje} />
            </label>
            <button type="submit" className="btn btn-secondary">Gerar</button>
            {ate !== hoje && <Link href={`/admin/relatorios/estoque?tipo=${visao}`} className="btn btn-ghost">Hoje</Link>}
          </form>
        </div>
        <BaixarImagemSerra svgId={modelo.id} nomeArquivo={`estoque-${visao}-${ate}.png`} />
      </div>

      {!estoque.temSaldoInicial ? (
        <div className="card">O estoque de trilhos ainda não tem o saldo inicial carregado. Carregue na tela de Estoque.</div>
      ) : (
        <div className="card overflow-x-auto p-0" style={{ background: '#ffffff' }}>
          <div style={{ minWidth: 720 }}>
            <ModeloRelatorioSvg m={modelo} />
          </div>
        </div>
      )}
    </main>
  );
}
