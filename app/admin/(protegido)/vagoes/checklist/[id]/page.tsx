import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { buscarChecklistVagao } from '@/lib/services/movimentacao';

export const dynamic = 'force-dynamic';

const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Barras de um grupo: soma das medições (cada medição é quantidade x 24 m). */
function barrasDoGrupo(g: { medicoes: { quantidade: number | null }[] }): number {
  return g.medicoes.reduce((a, m) => a + (m.quantidade ?? 0), 0);
}

/** A folha do checklist de descarregamento, do jeito que o Pátio lançou: carga, vagão, perfil, marca, lisa e tala. */
export default async function ChecklistVagaoPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const checklist = await buscarChecklistVagao(id);
  if (!checklist) notFound();

  // Linhas da folha: por vagão, junta LISA e TALA do mesmo perfil + marca numa linha só.
  type LinhaFolha = { perfil: string; marca: string; comprimento: number; lisa: number; tala: number; metros: number };
  const vagoes = checklist.movimentacoes.map((m) => {
    const linhas = new Map<string, LinhaFolha>();
    for (const g of m.grupos) {
      const marca = g.fabricante ?? '—';
      const barras = barrasDoGrupo(g);
      const comprimento = barras > 0 ? Math.round((Number(g.metrosTotal) / barras) * 100) / 100 : 0;
      const chave = `${g.perfil}|${marca}|${comprimento}`;
      const l = linhas.get(chave) ?? { perfil: g.perfil, marca, comprimento, lisa: 0, tala: 0, metros: 0 };
      l.metros += Number(g.metrosTotal);
      if (g.formaNovo === 'TALA') l.tala += barrasDoGrupo(g);
      else l.lisa += barrasDoGrupo(g);
      linhas.set(chave, l);
    }
    return { id: m.id, carga: m.cargaNumero ?? 0, placa: m.origem?.replace(/^VAGÃO\s*/, '') ?? '—', status: m.status, linhas: [...linhas.values()] };
  });
  const cargas = [...new Set<number>(vagoes.map((v) => v.carga))].sort((a, b) => a - b);
  const totalLisa = vagoes.reduce((a, v) => a + v.linhas.reduce((b, l) => b + l.lisa, 0), 0);
  const totalTala = vagoes.reduce((a, v) => a + v.linhas.reduce((b, l) => b + l.tala, 0), 0);
  // Cada carga grava os dois códigos juntos ("PER-1 / PER-2").
  const totalVagoes = vagoes.reduce((a, v) => a + v.placa.split(' / ').filter(Boolean).length, 0);
  const totalMetros = vagoes.reduce((a, v) => a + v.linhas.reduce((b, l) => b + l.metros, 0), 0);
  const fmtM = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const data = checklist.data.toISOString().slice(0, 10).split('-').reverse().join('/');

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6">
      <div>
        <Link href="/admin/pendencias" className="back-link">← Voltar à lista</Link>
        <div className="page-header mt-1 !mb-0">
          <div>
            <h1 className="page-title">Checklist de descarregamento</h1>
            <p className="page-sub">
              {data} · Origem {checklist.origem} · {checklist.responsavelPatio}
              {checklist.numeroDocumento ? ` · NF ${checklist.numeroDocumento}` : ''}
            </p>
          </div>
        </div>
      </div>

      <section className="card chk-folha">
        <table>
          <thead>
            <tr>
              <th>Carga</th>
              <th>Vagões</th>
              <th>Perfil</th>
              <th>Marca</th>
              <th className="n">Barra</th>
              <th className="n">Lisa</th>
              <th className="n">Tala</th>
              <th className="n">Metros</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {cargas.map((carga) => {
              const daCarga = vagoes.filter((v) => v.carga === carga);
              const linhasCarga = daCarga.reduce((a, v) => a + Math.max(1, v.linhas.length), 0);
              let primeira = true;
              return daCarga.map((v, vi) => {
                const linhas = v.linhas.length > 0 ? v.linhas : [{ perfil: '—', marca: '—', comprimento: 0, lisa: 0, tala: 0, metros: 0 }];
                return linhas.map((l, li) => {
                  const celulaCarga = primeira ? (
                    <td className="chk-folha-carga" rowSpan={linhasCarga}>{carga ? `${carga}ª carga` : '—'}</td>
                  ) : null;
                  primeira = false;
                  const fimVagao = li === linhas.length - 1;
                  return (
                    <tr key={`${v.id}-${li}`} className={fimVagao && vi === daCarga.length - 1 ? 'fim-carga' : undefined}>
                      {celulaCarga}
                      <td>{li === 0 ? <span className="chk-placas">{v.placa.split(' / ').map((p) => <span key={p} className="chk-placa">{p}</span>)}</span> : null}</td>
                      <td>{l.perfil}</td>
                      <td>{l.marca}</td>
                      <td className="n">{l.comprimento ? `${fmtM(l.comprimento)} m` : '—'}</td>
                      <td className="n">{fmt(l.lisa)}</td>
                      <td className="n">{fmt(l.tala)}</td>
                      <td className="n">{fmtM(l.metros)}</td>
                      <td className="text-right">
                        {li === 0 && (
                          <Link href={`/admin/recebimentos/${v.id}`} className="btn btn-ghost btn-sm">
                            {v.status === 'CONFERIDO' ? 'Conferido' : 'Conferir'}
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                });
              });
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}>Total · {cargas.length} {cargas.length === 1 ? 'carga' : 'cargas'} · {totalVagoes} {totalVagoes === 1 ? 'vagão' : 'vagões'}</td>
              <td className="n">{fmt(totalLisa)}</td>
              <td className="n">{fmt(totalTala)}</td>
              <td className="n">{fmtM(totalMetros)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </section>

      {checklist.observacao && <p className="text-sm text-ink-muted">Observação do Pátio: {checklist.observacao}</p>}
    </main>
  );
}
