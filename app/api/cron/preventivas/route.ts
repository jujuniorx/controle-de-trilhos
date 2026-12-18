import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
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
  const vencidas = await avisarPreventivasVencidas();
  return NextResponse.json({ ok: true, vencidas });
}
