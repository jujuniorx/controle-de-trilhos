'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { renomearLocal } from '@/lib/services/locais';

/** Corrige o nome de um local em todos os lançamentos (se o nome já existir, junta os dois). */
export async function renomearLocalAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const nome = String(formData.get('nome') ?? '').slice(0, 120);
  if (id && nome.trim()) await renomearLocal(id, nome);
  revalidatePath('/admin/locais');
}
