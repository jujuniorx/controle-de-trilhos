import { NextRequest, NextResponse } from 'next/server';
import { ErroRegraNegocio } from '@/lib/services/errors';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { z } from 'zod';
import { dentroDoLimite } from '@/lib/services/limiteTaxa';
import { ipDoCliente } from '@/lib/services/clienteIp';
import { adicionarMedicao } from '@/lib/services/medicoes';

const corpoMedicao = z.object({
  grupoId: z.string().min(1).max(64),
  // Quantidade: barras inteiras por medição (1 a 10.000).
  quantidade: z.coerce.number().int().min(1).max(10000),
  // Comprimento em metros por barra: maior que zero e até 50 m.
  comprimento: z.coerce.number().positive().max(50),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await dentroDoLimite('medicao', 120, 60_000, await ipDoCliente()))) {
    return new Response(JSON.stringify({ erro: 'Muitas requisições. Aguarde um minuto.' }), { status: 429, headers: { 'Content-Type': 'application/json' } });
  }
  // Autorização fica fora do try: se a sessão expirar, o redirecionamento do Next passa direto
  // (antes era engolido pelo catch e virava erro 500).
  const user = await requireAdmin();

  try {
    const { id } = await params;
    const corpo = await req.json().catch(() => null);
    const entrada = corpoMedicao.safeParse(corpo);
    if (!entrada.success) {
      return NextResponse.json({ erro: 'Dados inválidos para a medição' }, { status: 400 });
    }
    const medicao = await adicionarMedicao(id, user, entrada.data);

    return NextResponse.json({ sucesso: true, medicao });
  } catch (err) {
    if (err instanceof ErroRegraNegocio) return NextResponse.json({ erro: err.message }, { status: 400 });
    console.error('Erro ao adicionar medição:', err);
    return NextResponse.json(
      { erro: 'Erro ao adicionar medição' },
      { status: 500 }
    );
  }
}
