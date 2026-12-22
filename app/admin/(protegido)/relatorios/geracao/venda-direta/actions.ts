'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import type { TurmaGeracao } from '@prisma/client';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { TURMAS_GERACAO_LANCAMENTO } from '@/lib/domain/geracaoTurmas';

export interface ResultadoVendaDireta {
  ok: boolean;
  erro?: string;
}

/** Lança uma venda direta de geração. Só admin. */
export async function lancarVendaDiretaAction(
  _: ResultadoVendaDireta | undefined,
  formData: FormData,
): Promise<ResultadoVendaDireta> {
  await requireAdmin();

  const data = String(formData.get('data') ?? '');
  const turma = String(formData.get('turma') ?? '');
  const metros = Number(String(formData.get('metros') ?? '').replace(',', '.'));
  const observacao = String(formData.get('observacao') ?? '').trim() || null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { ok: false, erro: 'Informe a data.' };
  if (!TURMAS_GERACAO_LANCAMENTO.some((t) => t.codigo === turma)) return { ok: false, erro: 'Escolha a equipe.' };
  if (!Number.isFinite(metros) || metros <= 0) return { ok: false, erro: 'Informe os metros, com valor maior que zero.' };

  await prisma.vendaDiretaGeracao.create({
    data: { data: new Date(`${data}T00:00:00Z`), turma: turma as TurmaGeracao, metros, observacao },
  });
  revalidatePath('/admin/relatorios/geracao/venda-direta');
  revalidatePath('/admin/relatorios');
  revalidatePath('/admin/usina');
  return { ok: true };
}
