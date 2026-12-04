'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { salvarEscalaDoMes } from '@/lib/services/usina';
import { lerMudanca, mesValido } from '@/lib/usina/escala';

export interface ResultadoEscala {
  ok: boolean;
  erro?: string;
}

function atualizar() {
  revalidatePath('/admin/escala');
}

export async function salvarEscalaAction(_: ResultadoEscala | undefined, formData: FormData): Promise<ResultadoEscala> {
  await requireAdmin();
  const mes = String(formData.get('mes') ?? '');
  if (!mesValido(mes)) return { ok: false, erro: 'Mês inválido.' };
  let bruto: unknown;
  try {
    bruto = JSON.parse(String(formData.get('dados') ?? '{}'));
  } catch {
    return { ok: false, erro: 'Não foi possível ler a escala. Recarregue a página e tente de novo.' };
  }
  await salvarEscalaDoMes(mes, lerMudanca(mes, bruto));
  atualizar();
  return { ok: true };
}
