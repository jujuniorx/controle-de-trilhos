import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { montarRde } from '@/lib/services/rde';
import { DIAS_SAP_ATUAL, PRIMEIRO_RDE, saldosNegativos } from '@/lib/domain/rde';
import { RelatorioRdeSvg } from '@/components/relatorios/RelatorioRde';
import { AcoesRde } from '@/components/relatorios/AcoesRde';
import { hojeSP } from '@/lib/services/relatorioSetor';
import { somarDias } from '@/lib/usina/diasUteis';

export const dynamic = 'force-dynamic';

const dataBR = (iso: string) => iso.split('-').reverse().join('/');

/** RDE pronto para o e-mail: produção até D-1 e estoque no fechamento do dia. Só os valores do SAP são digitados. */
export default async function RdePage({ searchParams }: { searchParams: Promise<{ ate?: string }> }) {
  await requireAdmin();
  const { ate: pedido } = await searchParams;
  const ontem = somarDias(hojeSP(), -1);
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(pedido ?? '') && pedido! >= PRIMEIRO_RDE && pedido! <= ontem ? pedido! : ontem;
  const { rde, aConferir, temSaldoInicial } = await montarRde(ate);
  const diasSap = rde.contabilEm ? Math.round((Date.parse(ate) - Date.parse(rde.contabilEm)) / 86400000) : null;
  const negativos = saldosNegativos(rde.novo, rde.reemprego.linhas);
  const geradoEm = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  const avisoSap = diasSap === null ? 'O estoque contábil ainda não foi lançado.' : diasSap > DIAS_SAP_ATUAL ? `O estoque contábil é de ${dataBR(rde.contabilEm!)}, há ${diasSap} dias.` : null;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">RDE</h1>
          <p className="page-sub">Relatório diário de estoque, pronto para colar no e-mail. Só os valores do SAP precisam ser digitados.</p>
        </div>
        <Link href="/admin/relatorios" className="btn btn-secondary">Voltar aos relatórios</Link>
      </div>

      <div className="card flex flex-wrap items-end justify-between gap-4">
        <form method="get" className="flex flex-wrap items-end gap-3" aria-label="Data do RDE">
          <label className="flex flex-col gap-1">
            <span className="field-label">Posição em</span>
            <input type="date" name="ate" defaultValue={ate} min={PRIMEIRO_RDE} max={ontem} />
          </label>
          <button type="submit" className="btn btn-secondary">Gerar</button>
          {ate !== ontem && <Link href="/admin/relatorios/rde" className="btn btn-ghost">Ontem</Link>}
        </form>
        <AcoesRde svgId="relatorio-rde" nome={`rde-${ate}`} />
      </div>

      {(avisoSap || negativos.length > 0 || aConferir > 0 || !temSaldoInicial) && (
        <section className="card space-y-3" aria-label="Conferir antes de enviar">
          <h2 className="card-title">Conferir antes de enviar</h2>
          {avisoSap && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>{avisoSap}</p>
              <Link href="/admin/estoque?area=area-trilhos&vista=detalhado&aba=sap" className="btn btn-secondary">Atualizar SAP</Link>
            </div>
          )}
          {negativos.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>Estoque negativo em {negativos.join(', ')}. Falta lançar uma entrada ou fazer um ajuste.</p>
              <Link href="/admin/estoque?area=area-trilhos&vista=detalhado" className="btn btn-secondary">Ver estoque</Link>
            </div>
          )}
          {aConferir > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>{aConferir === 1 ? '1 movimentação aguarda conferência e está fora do estoque.' : `${aConferir} movimentações aguardam conferência e estão fora do estoque.`}</p>
              <Link href="/admin/movimentacoes?status=PENDENTE_CONFERENCIA" className="btn btn-secondary">Conferir</Link>
            </div>
          )}
          {!temSaldoInicial && <p>O estoque de trilhos ainda não tem o saldo inicial carregado.</p>}
        </section>
      )}

      <div className="card overflow-x-auto p-0" style={{ background: '#ffffff' }}>
        <div style={{ minWidth: 720 }}>
          <RelatorioRdeSvg r={rde} id="relatorio-rde" geradoEm={geradoEm} />
        </div>
      </div>
    </main>
  );
}
