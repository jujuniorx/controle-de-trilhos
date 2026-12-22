import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { TURMAS_GERACAO_LANCAMENTO } from '@/lib/domain/geracaoTurmas';
import { hojeSP } from '@/lib/services/relatorioSetor';
import { FormularioVendaDireta } from './FormularioVendaDireta';

export const dynamic = 'force-dynamic';

export default async function VendaDiretaPage() {
  await requireAdmin();
  const hoje = hojeSP();
  const inicioMes = `${hoje.slice(0, 7)}-01`;
  const lancamentos = await prisma.vendaDiretaGeracao.findMany({
    where: { data: { gte: new Date(`${inicioMes}T00:00:00Z`) } },
    orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }],
  });
  const nomes = Object.fromEntries(TURMAS_GERACAO_LANCAMENTO.map((t) => [t.codigo, t.nome]));

  return (
    <main className="pagina">
      <p><Link href="/admin/usina?setor=geracao">Usina</Link> → Geração → Venda direta</p>
      <h1>Venda direta de trilho da geração</h1>
      <p>Medições que não passam pelo pátio, como o trilho que ficou no trecho. Entram no real da equipe no dia lançado.</p>
      <FormularioVendaDireta turmas={TURMAS_GERACAO_LANCAMENTO} hoje={hoje} />
      <h2>Lançamentos do mês</h2>
      {lancamentos.length === 0 ? (
        <p>Nenhum lançamento neste mês.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Data</th><th>Equipe</th><th>Metros</th><th>Observação</th></tr>
          </thead>
          <tbody>
            {lancamentos.map((l) => (
              <tr key={l.id}>
                <td>{l.data.toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</td>
                <td>{nomes[l.turma] ?? l.turma}</td>
                <td>{Number(l.metros).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td>{l.observacao ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
