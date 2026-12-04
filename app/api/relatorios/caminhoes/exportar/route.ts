import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { dentroDoLimite } from '@/lib/services/limiteTaxa';
import { ipDoCliente } from '@/lib/services/clienteIp';
import { hojeSP, montarRelatorioSetor, periodoDoRelatorio } from '@/lib/services/relatorioSetor';
import { gerarExcelCaminhoes } from '@/lib/services/exportarExcelCaminhoes';

/** Excel dos caminhões de solda: o mesmo período do relatório em imagem (ano, mês ou ano até um mês). */
export async function GET(request: NextRequest) {
  if (!(await dentroDoLimite('exportar', 15, 60_000, await ipDoCliente()))) {
    return NextResponse.json({ erro: 'Muitas requisições. Aguarde um minuto.' }, { status: 429 });
  }
  await requireAdmin();

  const params = request.nextUrl.searchParams;
  const periodo = periodoDoRelatorio(
    params.get('ano') ?? undefined,
    params.get('mes') ?? undefined,
    hojeSP(),
    params.get('ate') ?? undefined,
  );

  const relatorio = await montarRelatorioSetor('caminhoes', periodo);
  const lancamentos =
    periodo.fim < periodo.inicio
      ? []
      : await prisma.caminhaoSoldaDia.findMany({
          where: { data: { gte: new Date(`${periodo.inicio}T00:00:00Z`), lte: new Date(`${periodo.fim}T00:00:00Z`) } },
          select: {
            data: true,
            caminhao: true,
            local: true,
            producaoDiaria: true,
            inicioMacro1: true,
            terminoMacro9: true,
            perdaDiaria: true,
            observacao: true,
          },
        });

  const buffer = await gerarExcelCaminhoes(relatorio, lancamentos);
  const sufixo = periodo.mes ? `-${String(periodo.mes).padStart(2, '0')}` : periodo.ate ? `-ate-${String(periodo.ate).padStart(2, '0')}` : '';

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="relatorio-caminhoes-${periodo.ano}${sufixo}.xlsx"`,
    },
  });
}
