'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { salvarMotivoDoCorte } from '@/lib/services/dashboardUsina';

export async function salvarMotivosAction(formData: FormData) {
  await requireAdmin();
  for (const [chave, valor] of formData.entries()) {
    if (chave.startsWith('motivo_') && typeof valor === 'string' && valor) await salvarMotivoDoCorte(chave.slice(7), valor);
  }
  revalidatePath('/admin/relatorios/dashboard-usina');
}
