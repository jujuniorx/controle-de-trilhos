'use server';

import { revalidatePath } from 'next/cache';
import { criarChecklistVagao, criarChegadaVagao } from '@/lib/services/movimentacao';
import { requirePatioAcesso } from '@/lib/services/requirePatioAcesso';
import { chegadaVagaoSchema, checklistVagaoSchema } from '@/lib/validation/vagao';

export interface ResultadoVagao {
  ok: boolean;
  erro?: string;
}

export async function criarChegadaVagaoAction(input: unknown): Promise<ResultadoVagao> {
  await requirePatioAcesso();
  const parsed = chegadaVagaoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Revise os campos.' };
  try {
    await criarChegadaVagao(parsed.data);
    revalidatePath('/admin', 'layout');
    return { ok: true };
  } catch (erro) {
    console.error('Erro ao registrar chegada de vagão:', erro);
    return { ok: false, erro: 'Não foi possível registrar o vagão. Tente de novo.' };
  }
}

/** Checklist de descarregamento: a folha inteira (várias cargas e vagões) de uma vez. */
export async function criarChecklistVagaoAction(input: unknown): Promise<ResultadoVagao & { vagoes?: number }> {
  await requirePatioAcesso();
  const parsed = checklistVagaoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, erro: parsed.error.issues[0]?.message ?? 'Revise os campos.' };
  try {
    const r = await criarChecklistVagao(parsed.data);
    revalidatePath('/admin', 'layout');
    return { ok: true, vagoes: r.movimentacoes.length };
  } catch (erro) {
    console.error('Erro ao registrar checklist de vagões:', erro);
    return { ok: false, erro: 'Não foi possível registrar o checklist. Nada foi gravado. Tente de novo.' };
  }
}
