import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { validarSessao } from '@/lib/services/auth';
import { podeEntrar } from '@/lib/domain/acessos';
import { buscarFichaPortaria } from '@/lib/services/portaria';
import { gerarFichaPortariaSvg } from '@/lib/pdf/fichaPortariaSvg';

/** Ficha da Portaria como imagem, para compartilhar direto no grupo do WhatsApp (o navegador converte em PNG). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = (await cookies()).get('sessao_admin')?.value;
  const sessao = token ? await validarSessao(token) : null;
  // Ficha da Portaria: só a Portaria e o Dono; o escritório (ADMIN) não entra aqui.
  if (!sessao || !podeEntrar(sessao.role, sessao.extras, 'PORTARIA')) return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });

  const ficha = await buscarFichaPortaria((await params).id);
  if (!ficha) return NextResponse.json({ erro: 'Remetido não encontrado' }, { status: 404 });

  return new NextResponse(gerarFichaPortariaSvg(ficha), {
    headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}
