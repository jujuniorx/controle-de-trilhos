import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { buscarChecklistVagao } from '@/lib/services/movimentacao';

export const dynamic = 'force-dynamic';

const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Barras de um grupo: soma das quantidades das medições. */
function barrasDoGrupo(g: { medicoes: { quantidade: number | null }[] }): number {
  return g.medicoes.reduce((a, m) => a + (m.quantidade ?? 0), 0);
}

/** A folha do checklist de descarregamento, do jeito que o Pátio lançou: carga, vagão, perfil, marca, lisa e tala. */
export default async function ChecklistVagaoPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const checklist = await buscarChecklistVagao(id);
  if (!checklist) notFound();

  // Linhas da folha: por carga, junta LISA e TALA do mesmo perfil + marca + comprimento numa linha só.
  // A carga vem do grupo; os primeiros lançamentos (um recebimento por carga) guardavam no recebimento.
  type LinhaFolha = { perfil: string; marca: string; comprimento: number; lisa: number; tala: number; metros: number };
  type CargaFolha = { numero: number; placas: string[]; linhas: Map<string, LinhaFolha> };
  const mapaCargas = new Map<number, CargaFolha>();
  for (const m of checklist.movimentacoes) {
    for (const g of m.grupos) {
      const numero = g.cargaNumero ?? m.cargaNumero ?? 0;
      const placas = (g.cargaVagoes ?? m.origem?.replace(/^VAGÃO\s*/, '') ?? '').split(' / ').filter(Boolean);
      const carga = mapaCargas.get(numero) ?? { numero, placas, linhas: new Map<string, LinhaFolha>() };
      const marca = g.fabricante ?? '—';
      const barras = barrasDoGrupo(g);
      const comprimento = barras > 0 ? Math.round((Number(g.metrosTotal) / barras) * 100) / 100 : 0;
      const chave = `${g.perfil}|${marca}|${comprimento}`;
      const l = carga.linhas.get(chave) ?? { perfil: g.perfil, marca, comprimento, lisa: 0, tala: 0, metros: 0 };
      l.metros += Number(g.metrosTotal);
      if (g.formaNovo === 'TALA') l.tala += barras;
      else l.lisa += barras;
      carga.linhas.set(chave, l);
      mapaCargas.set(numero, carga);
    }
  }
  const cargas = [...mapaCargas.values()].sort((a, b) => a.numero - b.numero).map((c) => ({ ...c, linhas: [...c.linhas.values()] }));
  const todasLinhas = cargas.flatMap((c) => c.linhas);
  const totalLisa = todasLinhas.reduce((a, l) => a + l.lisa, 0);
  const totalTala = todasLinhas.reduce((a, l) => a + l.tala, 0);
  const totalVagoes = cargas.reduce((a, c) => a + c.placas.length, 0);
  const totalMetros = todasLinhas.reduce((a, l) => a + l.metros, 0);
  const fmtM = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const data = checklist.data.toISOString().slice(0, 10).split('-').reverse().join('/');
  // A folha é um recebimento só (os lançamentos antigos tinham um por carga).
  const recebimentos = checklist.movimentacoes;
  const conferido = recebimentos.length > 0 && recebimentos.every((m) => m.status === 'CONFERIDO');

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
              {' · '}{conferido ? 'Conferido' : 'A conferir'}
            </p>
          </div>
          {recebimentos.length === 1 && (
            <Link href={`/admin/recebimentos/${recebimentos[0].id}`} className={`btn btn-sm ${conferido ? 'btn-ghost' : 'btn-primary'}`}>
              {conferido ? 'Ver conferência' : 'Conferir'}
            </Link>
          )}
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
            </tr>
          </thead>
          <tbody>
            {cargas.map((c) => {
              const linhas = c.linhas.length > 0 ? c.linhas : [{ perfil: '—', marca: '—', comprimento: 0, lisa: 0, tala: 0, metros: 0 }];
              return linhas.map((l, li) => (
                <tr key={`${c.numero}-${li}`} className={li === linhas.length - 1 ? 'fim-carga' : undefined}>
                  {li === 0 && <td className="chk-folha-carga" rowSpan={linhas.length}>{c.numero ? `${c.numero}ª carga` : '—'}</td>}
                  {li === 0 && (
                    <td rowSpan={linhas.length}>
                      <span className="chk-placas">{c.placas.map((p) => <span key={p} className="chk-placa">{p}</span>)}</span>
                    </td>
                  )}
                  <td>{l.perfil}</td>
                  <td>{l.marca}</td>
                  <td className="n">{l.comprimento ? `${fmtM(l.comprimento)} m` : '—'}</td>
                  <td className="n">{fmt(l.lisa)}</td>
                  <td className="n">{fmt(l.tala)}</td>
                  <td className="n">{fmtM(l.metros)}</td>
                </tr>
              ));
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}>Total · {cargas.length} {cargas.length === 1 ? 'carga' : 'cargas'} · {totalVagoes} {totalVagoes === 1 ? 'vagão' : 'vagões'}</td>
              <td className="n">{fmt(totalLisa)}</td>
              <td className="n">{fmt(totalTala)}</td>
              <td className="n">{fmtM(totalMetros)}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      {checklist.observacao && <p className="text-sm text-ink-muted">Observação do Pátio: {checklist.observacao}</p>}
    </main>
  );
}
