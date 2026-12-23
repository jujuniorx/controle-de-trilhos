import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { validarSessao } from '@/lib/services/auth';
import { validarAcessoPatio } from '@/lib/services/patioAcesso';
import { siglasUsadas } from '@/lib/services/estacoes';

/** Siglas usadas há pouco, para o topo da lista dos campos de local. Só para quem está com a sessão aberta. */
export async function GET() {
  const c = await cookies();
  const admin = c.get('sessao_admin')?.value;
  const patio = c.get('acesso_patio')?.value;
  const entrou = (admin && (await validarSessao(admin))) || (patio && (await validarAcessoPatio(patio)));
  if (!entrou) return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });
  return NextResponse.json({ siglas: await siglasUsadas() }, { headers: { 'Cache-Control': 'private, max-age=300' } });
}
