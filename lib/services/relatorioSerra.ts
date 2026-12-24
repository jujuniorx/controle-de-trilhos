import { prisma } from '@/lib/db';
import { metasDoAno, parametros } from '@/lib/services/configuracao';
import { BASE_RELATORIO_ANTERIOR, montarRelatorioSerra, type Composicao, type RelatorioSerra } from '@/lib/domain/relatorioSerra';

/** Relatório da serra até a data pedida (AAAA-MM-DD), com as barras lançadas na Usina (composições W61 e W62). */
export async function relatorioSerra(ate: string): Promise<RelatorioSerra> {
  const ano = Number(ate.slice(0, 4));
  const [metas, fatores] = await Promise.all([metasDoAno(ano), parametros()]);
  const linhas = await prisma.composicaoDia.findMany({
    where: { data: { gte: new Date(Date.UTC(ano, 0, 1)), lte: new Date(`${ate}T00:00:00Z`) } },
    select: { data: true, ativo: true, barras: true },
  });
  const infra = await prisma.trilhoInfra.findMany({
    where: { data: { gte: new Date(Date.UTC(ano, 0, 1)), lte: new Date(`${ate}T00:00:00Z`) } },
    select: { data: true, barras: true },
  });
  return montarRelatorioSerra(
    linhas.map((l) => ({ data: l.data.toISOString().slice(0, 10), ativo: l.ativo as Composicao, barras: l.barras })),
    ate,
    BASE_RELATORIO_ANTERIOR,
    { metaM: metas.serra.metaAnoM, metrosPorBarra: fatores.metrosPorBarra, infra: infra.map((i) => ({ data: i.data.toISOString().slice(0, 10), barras: i.barras })) },
  );
}
