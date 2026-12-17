import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { cookies } from 'next/headers';
import { validarSessao } from '@/lib/services/auth';
import { podeEntrar } from '@/lib/domain/acessos';

/**
 * Pedaço do Mapa da Rumo (documento interno): só sai para quem entrou no Administrativo. Fica fora de /admin para o
 * navegador poder guardar os pedaços (o /admin é sempre sem cache), mas o cache é só do próprio navegador (private).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ nivel: string; pedaco: string }> }) {
  const { nivel, pedaco } = await params;
  if (!/^[0-3]$/.test(nivel) || !/^\d{1,2}_\d{1,2}\.webp$/.test(pedaco)) return new Response('Não encontrado', { status: 404 });
  const token = (await cookies()).get('sessao_admin')?.value;
  const sessao = token ? await validarSessao(token) : null;
  if (!sessao || !podeEntrar(sessao.role, sessao.extras, 'ADMIN')) return new Response('Sem acesso', { status: 401 });
  try {
    const arquivo = await readFile(path.join(process.cwd(), 'dados', 'mapa-rumo', nivel, pedaco));
    return new Response(new Uint8Array(arquivo), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=604800, immutable' },
    });
  } catch {
    return new Response('Não encontrado', { status: 404 });
  }
}
