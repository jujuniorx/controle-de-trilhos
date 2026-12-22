import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { validarAcessoPatio } from '@/lib/services/patioAcesso';
import { validarSessao } from '@/lib/services/auth';
import { removerInscricaoPush, salvarInscricaoPush, type SetorPush } from '@/lib/services/push';
import { dentroDoLimite } from '@/lib/services/limiteTaxa';
import { ipDoCliente } from '@/lib/services/clienteIp';
import { papelNaManutencao, podeEntrar } from '@/lib/domain/acessos';

// Só os serviços de aviso dos navegadores: o servidor manda mensagem para esse endereço, então ele não pode ser qualquer um.
const SERVICOS_DE_AVISO = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
function enderecoDeAviso(texto: string): boolean {
  try {
    const u = new URL(texto);
    return u.protocol === 'https:' && u.port === '' && !u.username && SERVICOS_DE_AVISO.test(u.hostname);
  } catch {
    return false;
  }
}

const inscricaoSchema = z.object({
  endpoint: z.string().max(1000).refine(enderecoDeAviso, 'Endereço de aviso desconhecido.'),
  keys: z.object({ p256dh: z.string().min(1).max(300), auth: z.string().min(1).max(100) }),
  // Tela onde a pessoa ligou os avisos: quem tem mais de um setor recebe os avisos dessa área.
  area: z.enum(['manutencao']).optional(),
});

/** Quem está pedindo: tablet do Pátio (PIN) ou usuário logado (Portaria, Manutenção, equipe do trilheiro). Null = sem acesso. */
async function setorDoPedido(area?: 'manutencao'): Promise<SetorPush | null> {
  const jar = await cookies();
  // Sessão primeiro: quem está logado no administrativo recebe o aviso do administrativo,
  // mesmo que o mesmo aparelho também tenha o acesso do Pátio gravado.
  const sessao = jar.get('sessao_admin')?.value;
  const usuario = sessao ? await validarSessao(sessao) : null;
  if (usuario && area === 'manutencao' && podeEntrar(usuario.role, usuario.extras, 'MANUTENCAO')) {
    return papelNaManutencao(usuario.role, usuario.extras) === 'TRILHEIRO' ? 'TRILHEIRO' : 'MANUTENCAO';
  }
  if (usuario?.role === 'PORTARIA') return 'PORTARIA';
  if (usuario?.role === 'TRILHEIRO') return 'TRILHEIRO';
  if (usuario?.role === 'MANUTENCAO') return 'MANUTENCAO';
  if (usuario) return 'ADMIN'; // ADMIN e DONO: painel administrativo
  const pin = jar.get('acesso_patio')?.value;
  if (pin && (await validarAcessoPatio(pin))) return 'PATIO';
  return null;
}

/** O aparelho se inscreve para receber avisos: o tablet do Pátio ou o computador/celular da Portaria. */
export async function POST(request: NextRequest) {
  if (!(await dentroDoLimite('push', 20, 60_000, await ipDoCliente()))) {
    return new Response(JSON.stringify({ erro: 'Muitas requisições. Aguarde um minuto.' }), { status: 429, headers: { 'Content-Type': 'application/json' } });
  }
  const parsed = inscricaoSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ erro: 'Inscrição inválida' }, { status: 400 });
  const setor = await setorDoPedido(parsed.data.area);
  if (!setor) return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });
  await salvarInscricaoPush(parsed.data.endpoint, parsed.data.keys.p256dh, parsed.data.keys.auth, setor);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  if (!(await setorDoPedido())) return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });
  const parsed = z.object({ endpoint: z.string().min(1).max(1000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ erro: 'Pedido inválido' }, { status: 400 });
  await removerInscricaoPush(parsed.data.endpoint);
  return NextResponse.json({ ok: true });
}
