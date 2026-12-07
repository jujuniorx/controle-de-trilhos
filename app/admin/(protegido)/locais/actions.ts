'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { aprovarLocal, juntarLocal, renomearLocal } from '@/lib/services/locais';

/** Local em revisão era outro já cadastrado: os lançamentos passam para o certo. */
export async function juntarLocalAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const destinoId = String(formData.get('destinoId') ?? '');
  if (id && destinoId) await juntarLocal(id, destinoId);
  revalidatePath('/admin/locais');
}

/** Local em revisão é uma cidade nova de verdade: entra no cadastro. */
export async function aprovarLocalAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  if (id) await aprovarLocal(id);
  revalidatePath('/admin/locais');
}

/** Corrige o nome de um local em todos os lançamentos (se o nome já existir, junta os dois). */
export async function renomearLocalAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const nome = String(formData.get('nome') ?? '').slice(0, 120);
  if (id && nome.trim()) await renomearLocal(id, nome);
  revalidatePath('/admin/locais');
}
