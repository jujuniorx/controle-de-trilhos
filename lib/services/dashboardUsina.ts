import { prisma } from '@/lib/db';
import { montarDashboard, motivoDeCorte, motivoNaObservacao, diaDeReferencia, type Dashboard } from '@/lib/domain/dashboardUsina';
import { metasDoAno } from '@/lib/services/configuracao';
import { ehFeriadoNacional } from '@/lib/domain/lerMotivo';
import { conjuntoFeriados, ehDiaUtil } from '@/lib/usina/diasUteis';
import { apurar } from '@/lib/services/relatorioEstaleiro';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00.000Z`);

export interface CorteDoMes { id: string; data: string; hora: string; cortes: number; motivo: string }

export async function diaPadraoDoDashboard(hoje: string): Promise<string> {
  const d = await prisma.estaleiroDia.findFirst({ where: { data: { lt: dataBanco(hoje) }, soldas: { gt: 0 } }, orderBy: { data: 'desc' }, select: { data: true } });
  const feriados = conjuntoFeriados();
  return diaDeReferencia(hoje, d ? iso(d.data) : null, (x) => ehDiaUtil(x, feriados) && !ehFeriadoNacional(x));
}

export async function dashboardUsina(ref: string): Promise<{ dados: Dashboard; cortes: CorteDoMes[] }> {
  const ano = Number(ref.slice(0, 4));
  const [dias, metas, doDia, comCorte] = await Promise.all([
    apurar(ano, `${ano}-01-01`, `${ano}-12-31`),
    metasDoAno(ano),
    prisma.producaoDia.findUnique({ where: { data: dataBanco(ref) }, select: { linhas: { select: { hora: true, soldas: true, cortes: true } } } }),
    prisma.producaoLinha.findMany({
      where: { cortes: { gt: 0 }, dia: { data: { gte: dataBanco(`${ref.slice(0, 7)}-01`), lte: dataBanco(ref) } } },
      select: { id: true, hora: true, cortes: true, justificativaCorte: true, dia: { select: { data: true } } },
      orderBy: [{ dia: { data: 'desc' } }, { hora: 'asc' }],
    }),
  ]);
  // Sem motivo na hora, vale o que a observação do dia diz sobre os cortes.
  const observacao = new Map(dias.map((d) => [d.data, d.observacao]));
  const cortes = comCorte.map((l) => {
    const data = iso(l.dia.data);
    return { id: l.id, data, hora: l.hora, cortes: l.cortes, motivo: motivoDeCorte(l.justificativaCorte) ?? (l.justificativaCorte?.trim() || motivoNaObservacao(observacao.get(data)) || '') };
  });
  const dados = montarDashboard({ dias, ref, metaDoMes: metas.estaleiro.meses, horas: doDia?.linhas ?? [], motivos: cortes.map((c) => ({ texto: c.motivo, cortes: c.cortes })) });
  return { dados, cortes };
}

export async function salvarMotivoDoCorte(linhaId: string, motivo: string) {
  const escolhido = motivoDeCorte(motivo);
  if (!escolhido) return;
  await prisma.producaoLinha.update({ where: { id: linhaId }, data: { justificativaCorte: escolhido } });
}
