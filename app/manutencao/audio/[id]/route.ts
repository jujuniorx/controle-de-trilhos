import { cookies } from 'next/headers';
import { validarSessao } from '@/lib/services/auth';
import { podeEntrar } from '@/lib/domain/acessos';
import { audioPorId } from '@/lib/services/manutencaoTrilheiro';

const TIPOS = new Set(['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/aac']);

/**
 * Áudio do relato: só para quem entra na Manutenção. Atende pedidos por pedaço (Range),
 * que o Safari do iPhone exige para tocar.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const token = (await cookies()).get('sessao_admin')?.value;
  const sessao = token ? await validarSessao(token) : null;
  // O Administrativo acompanha a manutenção: vê as fotos e ouve os áudios dos defeitos (só leitura).
  if (!sessao || !(podeEntrar(sessao.role, sessao.extras, 'MANUTENCAO') || podeEntrar(sessao.role, sessao.extras, 'ADMIN'))) return new Response('Sem acesso', { status: 401 });
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return new Response('Não encontrado', { status: 404 });
  const a = await audioPorId(id);
  if (!a) return new Response('Não encontrado', { status: 404 });
  const tipo = TIPOS.has(a.mime) ? a.mime : 'application/octet-stream';
  const bytes = Buffer.from(a.dados, 'base64');
  const base = { 'Content-Type': tipo, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=604800, immutable', 'X-Content-Type-Options': 'nosniff' };
  const faixa = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
  if (faixa) {
    const total = bytes.length;
    let ini = faixa[1] ? Number(faixa[1]) : total - Number(faixa[2] || 0);
    let fim = faixa[1] && faixa[2] ? Number(faixa[2]) : total - 1;
    if (!faixa[1]) fim = total - 1;
    ini = Math.max(0, ini);
    fim = Math.min(total - 1, fim);
    if (ini > fim) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
    return new Response(bytes.subarray(ini, fim + 1), { status: 206, headers: { ...base, 'Content-Range': `bytes ${ini}-${fim}/${total}`, 'Content-Length': String(fim - ini + 1) } });
  }
  return new Response(bytes, { headers: { ...base, 'Content-Length': String(bytes.length) } });
}
