'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/requireAdmin';
import { lerWhatsApp } from '@/lib/domain/importar/whatsapp';
import { lerPlanilha } from '@/lib/domain/importar/planilha';
import { abasDaPlanilha, conferir, gravarImportacao, itemSchema, type LinhaConferencia } from '@/lib/services/importar';
import { hojeSaoPaulo } from '@/lib/domain/curvaAno';
import { somarDias } from '@/lib/usina/diasUteis';
import type { ItemImportado } from '@/lib/domain/importar/tipos';

export interface Conferencia {
  linhas: LinhaConferencia[];
  avisos: string[];
  erro?: string;
}

/** Lê a mensagem colada ou a planilha enviada e compara com o que já está no sistema. Não grava nada. */
export async function conferirImportacaoAction(formData: FormData): Promise<Conferencia> {
  await requireAdmin();
  const falha = (erro: string): Conferencia => ({ linhas: [], avisos: [], erro });
  const hoje = hojeSaoPaulo();
  const arquivo = formData.get('arquivo');
  const texto = String(formData.get('texto') ?? '');
  const dias = Number(formData.get('dias')) || 15;
  let lido: { itens: ItemImportado[]; avisos: string[] };
  if (arquivo instanceof File && arquivo.size > 0) {
    if (!/\.(xlsx|xlsm)$/i.test(arquivo.name)) return falha('Envie um arquivo do Excel (.xlsx ou .xlsm).');
    if (arquivo.size > 3_500_000) return falha('Arquivo grande demais (o limite é 3,5 MB).');
    try {
      lido = lerPlanilha(await abasDaPlanilha(await arquivo.arrayBuffer()), hoje);
    } catch {
      return falha('Não consegui abrir a planilha. Salve de novo no Excel e tente outra vez.');
    }
    // A planilha traz o ano inteiro: só os últimos dias entram na conferência.
    const desde = somarDias(hoje, -Math.min(Math.max(dias, 1), 62));
    lido.itens = lido.itens.filter((i) => i.data >= desde);
  } else if (texto.trim()) {
    if (texto.length > 200_000) return falha('Texto grande demais. Cole um período menor.');
    lido = lerWhatsApp(texto);
    lido.itens = lido.itens.filter((i) => i.data <= hoje);
  } else return falha('Cole as mensagens ou escolha a planilha.');

  if (lido.itens.length > 400) return falha('São lançamentos demais de uma vez. Escolha um período menor.');
  if (!lido.itens.length) return { linhas: [], avisos: lido.avisos, erro: 'Não encontrei nenhum lançamento nesse conteúdo.' };
  return { linhas: await conferir(lido.itens), avisos: lido.avisos };
}

export async function gravarImportacaoAction(itens: unknown): Promise<{ salvos: number; erros: string[] }> {
  await requireAdmin();
  const lidos = itemSchema.array().min(1).max(400).safeParse(itens);
  if (!lidos.success) return { salvos: 0, erros: ['Os dados não passaram na conferência. Leia de novo e tente outra vez.'] };
  const hoje = hojeSaoPaulo();
  const r = await gravarImportacao(lidos.data.filter((i) => i.data <= hoje));
  revalidatePath('/admin/usina');
  return r;
}
