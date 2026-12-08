import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { versaoDoMes } from '@/lib/services/usina';
import { mesValido } from '@/lib/usina/escala';

/** Versão da escala do mês (?mes=yyyy-mm): a tela confere de tempos em tempos se alguém salvou. */
export async function GET(request: NextRequest) {
  await requireAdmin();
  const mes = request.nextUrl.searchParams.get('mes');
  if (!mesValido(mes)) return NextResponse.json({ erro: 'Mês inválido.' }, { status: 400 });
  return NextResponse.json(await versaoDoMes(mes), { headers: { 'Cache-Control': 'private, no-store' } });
}
