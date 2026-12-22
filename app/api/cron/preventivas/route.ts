import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { limparAcessosVencidos } from '@/lib/services/tentativas';
import { avisarPreventivasVencidas } from '@/lib/services/manutencaoTrilheiro';

export const dynamic = 'force-dynamic';

function autorizado(request: NextRequest): boolean {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return false;
  const enviado = request.headers.get('authorization') ?? '';
  const esperado = `Bearer ${segredo}`;
  const a = Buffer.from(enviado);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Disparado todo dia de manhã pelo cron da Vercel (vercel.json), que manda Authorization: Bearer CRON_SECRET.
 * Avisa a manutenção das preventivas vencidas, num aviso só.
 */
export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ erro: 'CRON_SECRET não configurado.' }, { status: 503 });
  }
  if (!autorizado(request)) {
    return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 });
  }
  // Faxina diária dos acessos vencidos. Se falhar, os avisos saem do mesmo jeito.
  await limparAcessosVencidos().catch((e) => console.error('[cron] faxina de acessos falhou', e));
  const vencidas = await avisarPreventivasVencidas();
  return NextResponse.json({ ok: true, vencidas });
}
