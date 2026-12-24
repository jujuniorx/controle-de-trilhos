import Link from 'next/link';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { lancamentosInfra } from '@/lib/services/trilhoInfra';
import { montarFolhaInfra } from '@/lib/domain/trilhoInfra';
import { FolhaTrilhoInfra } from '@/components/relatorios/FolhaTrilhoInfra';
import { BaixarImagemSerra } from '@/components/relatorios/BaixarImagemSerra';

export const dynamic = 'force-dynamic';

/** Folha do trilho infra para a coordenação: o que ficou no trecho entre duas datas. */
export default async function FolhaTrilhoInfraPage({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string }> }) {
  await requireAdmin();
  const p = await searchParams;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const valida = (d?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d ?? '') && !Number.isNaN(Date.parse(d!)) && d! <= hoje ? d! : null);
  const ate = valida(p.ate) ?? hoje;
  const pedido = valida(p.de);
  const de = pedido && pedido <= ate ? pedido : `${ate.slice(0, 7)}-01`;
  const folha = montarFolhaInfra(await lancamentosInfra(new Date(`${de}T00:00:00Z`), new Date(`${ate}T00:00:00Z`)));

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Trilho infra</h1>
          <p className="page-sub">Trilhos deixados no trecho a pedido da via. Baixe a imagem para enviar à coordenação.</p>
        </div>
        <Link href="/admin/relatorios" className="btn btn-secondary">Voltar aos relatórios</Link>
      </div>

      <div className="card flex flex-wrap items-end justify-between gap-4">
        <form method="get" className="flex flex-wrap items-end gap-3" aria-label="Período">
          <label className="flex flex-col gap-1">
            <span className="field-label">De</span>
            <input type="date" name="de" defaultValue={de} max={hoje} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="field-label">Até</span>
            <input type="date" name="ate" defaultValue={ate} max={hoje} />
          </label>
          <button type="submit" className="btn btn-secondary">Gerar</button>
        </form>
        {folha.dias.length > 0 && <BaixarImagemSerra svgId="folha-trilho-infra" nomeArquivo={`trilho-infra-${de}-a-${ate}.png`} />}
      </div>

      {folha.dias.length === 0 ? (
        <div className="card">Não há trilho infra neste período.</div>
      ) : (
        <div className="card overflow-hidden p-0" style={{ background: '#ffffff' }}>
          <FolhaTrilhoInfra folha={folha} id="folha-trilho-infra" />
        </div>
      )}
    </main>
  );
}
