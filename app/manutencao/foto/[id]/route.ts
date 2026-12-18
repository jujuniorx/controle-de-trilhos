import { cookies } from 'next/headers';
import { validarSessao } from '@/lib/services/auth';
import { podeEntrar } from '@/lib/domain/acessos';
import { fotoPorId } from '@/lib/services/manutencaoTrilheiro';

/** Foto de defeito: só para quem entra na Manutenção (equipe do trilheiro, manutenção ou acesso extra liberado pelo dono). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const token = (await cookies()).get('sessao_admin')?.value;
  const sessao = token ? await validarSessao(token) : null;
  // O Administrativo acompanha a manutenção: vê as fotos e ouve os áudios dos defeitos (só leitura).
  if (!sessao || !(podeEntrar(sessao.role, sessao.extras, 'MANUTENCAO') || podeEntrar(sessao.role, sessao.extras, 'ADMIN'))) return new Response('Sem acesso', { status: 401 });
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return new Response('Não encontrada', { status: 404 });
  const foto = await fotoPorId(id);
  if (!foto) return new Response('Não encontrada', { status: 404 });
  return new Response(Buffer.from(foto.dados, 'base64'), {
    headers: { 'Content-Type': foto.mime, 'Cache-Control': 'private, max-age=604800, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
