import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { SETORES, hojeSP } from '@/lib/services/relatorioSetor';
import { CentralRelatorios, type RelatorioDaCentral } from '@/components/admin/CentralRelatorios';

export const dynamic = 'force-dynamic';

/** Filtros da antiga lista de movimentação. Um link antigo com eles vai para a página de Movimentações. */
const FILTROS_ANTIGOS = ['dataInicio', 'dataFim', 'tipo', 'perfil', 'material', 'classificacao', 'origemDestino', 'numeroDocumento', 'placa', 'status'];

const DESCRICAO_SETOR: Record<string, string> = {
  patio: 'Recebido e enviado pelo pátio no período.',
  serra: 'Recolhimento da serra no período.',
  geracao: 'Plano x real de trilho por equipe.',
  estaleiro: 'Produção do estaleiro de solda.',
  caminhoes: 'Produção dos caminhões de solda.',
  trilheiros: 'Barras descarregadas pelos trilheiros.',
};

/** Central de relatórios: cada relatório é um cartão; o período é escolhido no painel e o relatório é gerado. */
export default async function RelatoriosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const raw = await searchParams;
  if (FILTROS_ANTIGOS.some((k) => raw[k] !== undefined)) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(raw)) {
      const valor = Array.isArray(v) ? v[0] : v;
      if (valor !== undefined) qs.set(k, valor);
    }
    redirect(`/admin/movimentacoes?${qs.toString()}`);
  }

  const hoje = hojeSP();
  const anoAtual = Number(hoje.slice(0, 4));
  const relatorios: RelatorioDaCentral[] = [
    ...SETORES.map((s) => ({
      chave: `setor-${s.slug}`,
      grupo: 'setor' as const,
      titulo: s.slug === 'patio' ? 'Pátio' : s.titulo,
      descricao: DESCRICAO_SETOR[s.slug] ?? '',
      formato: 'PNG',
      slug: s.slug,
    })),
    {
      chave: 'rde',
      grupo: 'planilha' as const,
      titulo: 'RDE',
      descricao: 'Produção do ano e estoque de trilhos, pronto para o e-mail.',
      formato: 'PNG · PDF',
    },
    {
      chave: 'movimentacao',
      grupo: 'planilha' as const,
      titulo: 'Movimentação completa',
      descricao: 'Todas as carretas e vagões do período, com perfis e metros.',
      formato: 'Excel · PDF',
    },
    {
      chave: 'estoque',
      grupo: 'planilha' as const,
      titulo: 'Estoque de trilhos',
      descricao: 'Trilho novo, reemprego e sucata na data escolhida.',
      formato: 'PNG',
    },
    {
      chave: 'dashboard-usina',
      grupo: 'planilha' as const,
      titulo: 'Dashboard da usina',
      descricao: 'A imagem do e-mail diário: produção, produtividade e retrabalho.',
      formato: 'PNG',
    },
    {
      chave: 'trilho-infra',
      grupo: 'planilha' as const,
      titulo: 'Trilho infra',
      descricao: 'Trilhos que não serão recolhidos na serra, por dia e km.',
      formato: 'PNG',
    },
    {
      chave: 'serra',
      grupo: 'planilha' as const,
      titulo: 'Relatório da serra',
      descricao: 'Fechamento da serra até a data escolhida.',
      formato: 'PNG',
    },
  ];

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Relatórios</h1>
          <p className="page-sub">Escolha o relatório, o período e gere. Para ver as carretas do dia, use Movimentações.</p>
        </div>
      </div>
      <CentralRelatorios relatorios={relatorios} anos={[anoAtual, anoAtual - 1, anoAtual - 2]} hoje={hoje} />
    </main>
  );
}
