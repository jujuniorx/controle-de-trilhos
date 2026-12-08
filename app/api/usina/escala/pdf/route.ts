import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { escalaDoMes } from '@/lib/services/usina';
import { listarSituacoes } from '@/lib/services/situacoesEscala';
import { gerarEscalaPdf } from '@/lib/pdf/escala';
import { mesValido, linhasDoMes } from '@/lib/usina/escala';
import { listarLinhas } from '@/lib/services/linhasEscala';
import { ehIsoValido } from '@/lib/usina/periodo';
import { hojeSP } from '@/lib/services/relatorioSetor';

/** PDF da escala do mês (A4 paisagem). ?mes=yyyy-mm; ?semana=yyyy-mm-dd (links antigos) vira o mês da data. */
export async function GET(request: NextRequest) {
  await requireAdmin();
  const params = request.nextUrl.searchParams;
  const pedido = params.get('mes');
  const semana = params.get('semana') ?? undefined;
  const mes = mesValido(pedido) ? pedido : ehIsoValido(semana) ? semana.slice(0, 7) : hojeSP().slice(0, 7);
  const [escala, situacoes, linhas] = await Promise.all([escalaDoMes(mes), listarSituacoes(), listarLinhas()]);
  const emitido = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  const pdf = gerarEscalaPdf(escala, situacoes, emitido, linhasDoMes(linhas, escala.celulas));
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="escala-${mes}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
